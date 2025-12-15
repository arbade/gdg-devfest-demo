import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import { readFile, readdir } from 'fs/promises';
import * as path from 'path';

/**
 * Template context for reservation confirmation emails
 */
export interface ReservationConfirmationContext {
  guestName: string;
  confirmationCode: string;
  restaurantName: string;
  restaurantAddress?: string;
  restaurantPhone?: string;
  slotStart: string;
  partySize: number;
  reservationId: string;
  // URLs
  manageUrl?: string;
  cancelUrl?: string;
  unsubscribeUrl?: string;
  preferencesUrl?: string;
  companyAddress?: string;
}

/**
 * Template service for Handlebars rendering
 * AC3: Email Template with Handlebars
 */
@Injectable()
export class TemplateService implements OnModuleInit {
  private readonly logger = new Logger(TemplateService.name);
  private readonly templates: Map<string, Handlebars.TemplateDelegate> = new Map();
  private readonly templateDir: string;
  private appBaseUrl: string;
  private unsubscribeUrl: string;
  private companyAddress: string;

  constructor(private readonly configService: ConfigService) {
    this.templateDir = path.join(__dirname, 'email');
  }

  /**
   * Initialize template engine and register helpers
   */
  onModuleInit(): void {
    this.appBaseUrl = this.configService.get<string>('app.baseUrl') || 'http://localhost:3000';
    this.unsubscribeUrl = this.configService.get<string>('app.unsubscribeUrl') || `${this.appBaseUrl}/unsubscribe`;
    this.companyAddress = this.configService.get<string>('app.companyAddress') || '123 Main St, City, State 12345';

    this.registerHelpers();
    this.loadTemplates();

    this.logger.log('Template service initialized');
  }

  /**
   * Register custom Handlebars helpers
   * AC3: Template variables are properly escaped
   */
  private registerHelpers(): void {
    // Date formatting helper
    // AC2: Reservation date and time (formatted for user's locale)
    Handlebars.registerHelper('formatDate', (dateString: string, format: string) => {
      return this.formatDate(dateString, format);
    });

    // Pluralization helper
    // AC2: Party size formatting
    Handlebars.registerHelper('pluralize', (count: number, singular: string, plural: string) => {
      return count === 1 ? singular : plural;
    });

    // Safe URL helper (ensures URLs are safe)
    Handlebars.registerHelper('safeUrl', (url: string) => {
      if (!url) return '';
      // Only allow http/https URLs
      if (url.startsWith('http://') || url.startsWith('https://')) {
        return new Handlebars.SafeString(Handlebars.Utils.escapeExpression(url));
      }
      return '';
    });

    // Year helper for copyright
    Handlebars.registerHelper('currentYear', () => {
      return new Date().getFullYear();
    });

    // Story 6.1: Format field names for change display
    Handlebars.registerHelper('formatFieldName', (field: string) => {
      const fieldNames: Record<string, string> = {
        slotStart: 'Date & Time',
        partySize: 'Party Size',
        specialRequests: 'Special Requests',
        guestPhone: 'Phone Number',
        guestName: 'Guest Name',
        guestEmail: 'Email',
      };
      return fieldNames[field] || field.replace(/([A-Z])/g, ' $1').trim();
    });

    // Story 6.1: Format change values for display
    Handlebars.registerHelper('formatChangeValue', (field: string, value: unknown) => {
      if (value === null || value === undefined) {
        return '(not set)';
      }

      // Format dates
      if (field === 'slotStart' && typeof value === 'string') {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          return date.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          });
        }
      }

      // Format party size
      if (field === 'partySize' && typeof value === 'number') {
        return `${value} ${value === 1 ? 'guest' : 'guests'}`;
      }

      return String(value);
    });

    this.logger.debug('Handlebars helpers registered');
  }

  /**
   * Format date string to specified format
   * Simplified formatting without external dependencies
   */
  formatDate(dateString: string, format: string): string {
    try {
      const date = new Date(dateString);

      if (isNaN(date.getTime())) {
        this.logger.warn(`Invalid date string: ${dateString}`);
        return dateString;
      }

      const options: Intl.DateTimeFormatOptions = {};

      // Parse format string and set options
      if (format.includes('MMMM')) {
        options.month = 'long';
      } else if (format.includes('MMM')) {
        options.month = 'short';
      } else if (format.includes('MM')) {
        options.month = '2-digit';
      }

      if (format.includes('d')) {
        options.day = 'numeric';
      }

      if (format.includes('yyyy')) {
        options.year = 'numeric';
      }

      if (format.includes('h:mm')) {
        options.hour = 'numeric';
        options.minute = '2-digit';
        if (format.includes('a')) {
          options.hour12 = true;
        }
      } else if (format.includes('HH:mm')) {
        options.hour = '2-digit';
        options.minute = '2-digit';
        options.hour12 = false;
      }

      // For time-only formats
      if (format === 'h:mm a') {
        return date.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
      }

      // For date-only formats with weekday
      if (format === 'EEEE, MMMM d, yyyy') {
        return date.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        });
      }

      // For date-only formats without weekday
      if (format === 'MMMM d, yyyy') {
        return date.toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        });
      }

      return date.toLocaleString('en-US', options);
    } catch (error) {
      this.logger.error(`Error formatting date: ${error}`);
      return dateString;
    }
  }

  /**
   * Load and compile templates from disk
   */
  private loadTemplates(): void {
    try {
      // Load base layout first
      const layoutPath = path.join(this.templateDir, 'layouts', 'base.hbs');
      if (fs.existsSync(layoutPath)) {
        const layoutContent = fs.readFileSync(layoutPath, 'utf-8');
        Handlebars.registerPartial('layouts/base', layoutContent);
        this.logger.debug('Loaded base layout partial');
      }

      // Load email templates
      const templatesPath = this.templateDir;
      if (fs.existsSync(templatesPath)) {
        const files = fs.readdirSync(templatesPath);
        for (const file of files) {
          if (file.endsWith('.hbs') && !file.startsWith('_')) {
            const templateName = file.replace('.hbs', '');
            const templatePath = path.join(templatesPath, file);
            const templateContent = fs.readFileSync(templatePath, 'utf-8');
            this.templates.set(templateName, Handlebars.compile(templateContent));
            this.logger.debug(`Loaded template: ${templateName}`);
          }
        }
      }

      this.logger.log(`Loaded ${this.templates.size} templates`);
    } catch (error) {
      this.logger.warn(`Error loading templates: ${error}. Templates will be loaded on-demand.`);
    }
  }

  /**
   * Render a template with context
   * AC3: Handlebars templating with proper escaping
   */
  async render(templateId: string, context: Record<string, unknown>): Promise<string> {
    let template = this.templates.get(templateId);

    // Try to load template on-demand if not cached
    if (!template) {
      const loadedTemplate = await this.loadTemplate(templateId);
      if (loadedTemplate) {
        template = loadedTemplate;
      }
    }

    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    // Add default context values
    const enrichedContext = {
      ...context,
      appBaseUrl: this.appBaseUrl,
      unsubscribeUrl: context.unsubscribeUrl || this.unsubscribeUrl,
      preferencesUrl: context.preferencesUrl || `${this.appBaseUrl}/profile/notifications`,
      companyAddress: context.companyAddress || this.companyAddress,
    };

    // Add URLs for manage/cancel if reservationId is provided
    if (context.reservationId) {
      (enrichedContext as Record<string, unknown>).manageUrl = context.manageUrl || `${this.appBaseUrl}/reservations/${context.reservationId}`;
      (enrichedContext as Record<string, unknown>).cancelUrl = context.cancelUrl || `${this.appBaseUrl}/reservations/${context.reservationId}/cancel`;
      // Story 6.1: URLs for modification email
      (enrichedContext as Record<string, unknown>).manageReservationUrl = context.manageReservationUrl || `${this.appBaseUrl}/reservations/${context.reservationId}`;
      (enrichedContext as Record<string, unknown>).addToCalendarUrl = context.addToCalendarUrl || `${this.appBaseUrl}/reservations/${context.reservationId}/calendar`;
    }

    return template(enrichedContext);
  }

  /**
   * Load a template on-demand (async to avoid blocking event loop)
   */
  private async loadTemplate(templateId: string): Promise<Handlebars.TemplateDelegate | null> {
    const templatePath = path.join(this.templateDir, `${templateId}.hbs`);

    try {
      // Check if file exists using sync for simplicity (path check is fast)
      if (!fs.existsSync(templatePath)) {
        return null;
      }

      // Use async file read to avoid blocking event loop during request processing
      const templateContent = await readFile(templatePath, 'utf-8');
      const template = Handlebars.compile(templateContent);
      this.templates.set(templateId, template);
      return template;
    } catch (error) {
      this.logger.error(`Error loading template ${templateId}: ${error}`);
      return null;
    }
  }

  /**
   * Check if a template exists
   */
  hasTemplate(templateId: string): boolean {
    if (this.templates.has(templateId)) {
      return true;
    }

    const templatePath = path.join(this.templateDir, `${templateId}.hbs`);
    return fs.existsSync(templatePath);
  }

  /**
   * Render inline template (for testing or dynamic templates)
   */
  renderInline(templateString: string, context: Record<string, unknown>): string {
    const template = Handlebars.compile(templateString);
    const enrichedContext: Record<string, unknown> = {
      ...context,
      appBaseUrl: this.appBaseUrl,
      unsubscribeUrl: context.unsubscribeUrl || this.unsubscribeUrl,
      companyAddress: context.companyAddress || this.companyAddress,
    };

    // Add URLs for manage/cancel if reservationId is provided
    if (context.reservationId) {
      enrichedContext.manageUrl = context.manageUrl || `${this.appBaseUrl}/reservations/${context.reservationId}`;
      enrichedContext.cancelUrl = context.cancelUrl || `${this.appBaseUrl}/reservations/${context.reservationId}/cancel`;
    }

    return template(enrichedContext);
  }
}
