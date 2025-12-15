import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as sgMail from '@sendgrid/mail';

/**
 * Mask email address for logging (PII protection)
 * e.g., "john.doe@example.com" -> "j***@e***.com"
 */
function maskEmail(email: string): string {
  const [localPart, domain] = email.split('@');
  if (!domain) return '***@***.***';

  const [domainName, tld] = domain.split('.');
  const maskedLocal = localPart ? `${localPart[0]}***` : '***';
  const maskedDomain = domainName ? `${domainName[0]}***` : '***';

  return `${maskedLocal}@${maskedDomain}.${tld || '***'}`;
}

/**
 * Basic email format validation
 * Returns true if email appears to be valid format
 */
function isValidEmailFormat(email: string): boolean {
  // Basic RFC 5322 compliant email regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Email send request interface
 */
export interface SendEmailRequest {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

/**
 * Email send response interface
 */
export interface SendEmailResponse {
  success: boolean;
  messageId?: string;
  statusCode?: number;
  error?: string;
  errorCode?: string;
  isRateLimited?: boolean;
  isRetryable?: boolean;
}

/**
 * Email service for SendGrid integration
 * AC4: SendGrid Integration
 */
@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private isConfigured = false;
  private fromEmail: string;
  private fromName: string;
  private replyToEmail: string;

  constructor(private readonly configService: ConfigService) {}

  /**
   * Initialize SendGrid with API key on module init
   */
  onModuleInit(): void {
    const apiKey = this.configService.get<string>('email.sendgridApiKey');
    this.fromEmail = this.configService.get<string>('email.fromAddress') || 'noreply@example.com';
    this.fromName = this.configService.get<string>('email.fromName') || 'Restaurant Reservations';
    this.replyToEmail = this.configService.get<string>('email.replyTo') || this.fromEmail;

    if (apiKey) {
      sgMail.setApiKey(apiKey);
      this.isConfigured = true;
      this.logger.log('SendGrid configured successfully');
    } else {
      this.isConfigured = false;
      this.logger.warn('SendGrid API key not configured - emails will be logged but not sent');
    }
  }

  /**
   * Check if SendGrid is properly configured
   */
  isReady(): boolean {
    return this.isConfigured;
  }

  /**
   * Send an email via SendGrid
   * AC4: Uses the SendGrid v3 Mail Send API
   */
  async send(request: SendEmailRequest): Promise<SendEmailResponse> {
    // Validate email format early to catch issues before hitting SendGrid
    if (!isValidEmailFormat(request.to)) {
      this.logger.error(`Invalid email format: ${maskEmail(request.to)}`);
      return {
        success: false,
        error: 'Invalid email format',
        errorCode: 'INVALID_EMAIL',
        isRetryable: false, // Invalid format won't be fixed by retrying
      };
    }

    this.logger.log(`Sending email to ${maskEmail(request.to)}: ${request.subject}`);

    // If not configured, log and return success (for development)
    if (!this.isConfigured) {
      this.logger.warn('SendGrid not configured - email logged but not sent');
      this.logger.debug('Email content:', {
        to: maskEmail(request.to),
        subject: request.subject,
        htmlLength: request.html.length,
      });
      return {
        success: true,
        messageId: `dev-${Date.now()}`,
        statusCode: 202,
      };
    }

    try {
      const msg: sgMail.MailDataRequired = {
        to: request.to,
        from: {
          email: this.fromEmail,
          name: this.fromName,
        },
        replyTo: request.replyTo || this.replyToEmail,
        subject: request.subject,
        html: request.html,
        trackingSettings: {
          openTracking: { enable: true },
          clickTracking: { enable: true, enableText: false },
        },
      };

      const [response] = await sgMail.send(msg);

      // Extract message ID from headers
      // AC4: Records the provider message ID for tracking
      const messageId = response.headers['x-message-id'] as string | undefined;

      this.logger.log(`Email sent successfully: ${messageId || 'no-message-id'}`);

      return {
        success: true,
        messageId,
        statusCode: response.statusCode,
      };
    } catch (error) {
      return this.handleSendError(error);
    }
  }

  /**
   * Handle SendGrid API errors
   * AC4: Handles rate limiting gracefully
   * AC5: Error Handling
   */
  private handleSendError(error: unknown): SendEmailResponse {
    // SendGrid ResponseError type
    const sgError = error as {
      code?: number;
      response?: {
        statusCode?: number;
        body?: {
          errors?: Array<{ message?: string; field?: string }>;
        };
      };
      message?: string;
    };

    const statusCode = sgError.response?.statusCode || sgError.code;
    const errorMessages = sgError.response?.body?.errors?.map((e) => e.message).join(', ');
    const errorMessage = errorMessages || sgError.message || 'Unknown SendGrid error';

    this.logger.error(`SendGrid error (${statusCode}): ${errorMessage}`);

    // AC4: Handles rate limiting gracefully (429)
    if (statusCode === 429) {
      this.logger.warn('SendGrid rate limit exceeded');
      return {
        success: false,
        statusCode,
        error: 'Rate limit exceeded',
        errorCode: 'RATE_LIMITED',
        isRateLimited: true,
        isRetryable: true,
      };
    }

    // Server errors are retryable
    if (statusCode && statusCode >= 500) {
      return {
        success: false,
        statusCode,
        error: errorMessage,
        errorCode: 'SERVER_ERROR',
        isRetryable: true,
      };
    }

    // Client errors (4xx except 429) are not retryable
    return {
      success: false,
      statusCode,
      error: errorMessage,
      errorCode: 'CLIENT_ERROR',
      isRetryable: false,
    };
  }
}
