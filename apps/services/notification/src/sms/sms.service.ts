import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Twilio } from 'twilio';
import { maskPhone } from './validators/phone.validator';

/**
 * SMS send request interface
 */
export interface SendSmsRequest {
  to: string;
  body: string;
}

/**
 * SMS send response interface
 */
export interface SendSmsResponse {
  success: boolean;
  messageSid?: string;
  status?: string;
  error?: string;
  errorCode?: number;
  isRateLimited?: boolean;
  isRetryable?: boolean;
}

/**
 * Non-retryable Twilio error codes
 * These errors indicate permanent failures that won't be fixed by retrying
 */
const NON_RETRYABLE_ERROR_CODES = [
  20003, // Authentication failed
  21211, // Invalid 'To' phone number
  21212, // Invalid 'From' phone number
  21408, // Account suspended
  21610, // Unsubscribed recipient (STOP)
  30002, // Account suspended
  30004, // Message blocked
  30005, // Unknown destination
  30007, // Message filtering
];

/**
 * SMS service for Twilio integration
 * AC3: Twilio Integration
 */
@Injectable()
export class SmsService implements OnModuleInit {
  private readonly logger = new Logger(SmsService.name);
  private client: Twilio | null = null;
  private isConfigured = false;
  private fromNumber: string = '';

  constructor(private readonly configService: ConfigService) {}

  /**
   * Initialize Twilio client on module init
   */
  onModuleInit(): void {
    const accountSid = this.configService.get<string>('sms.twilioAccountSid');
    const authToken = this.configService.get<string>('sms.twilioAuthToken');
    this.fromNumber = this.configService.get<string>('sms.twilioFromNumber') || '';

    if (accountSid && authToken) {
      this.client = new Twilio(accountSid, authToken);
      this.isConfigured = true;
      this.logger.log('Twilio configured successfully');
    } else {
      this.isConfigured = false;
      this.logger.warn('Twilio credentials not configured - SMS will be logged but not sent');
    }
  }

  /**
   * Check if Twilio is properly configured
   */
  isReady(): boolean {
    return this.isConfigured;
  }

  /**
   * Send an SMS via Twilio
   * AC3: Uses the Twilio Programmable Messaging API
   */
  async send(request: SendSmsRequest): Promise<SendSmsResponse> {
    this.logger.log(`Sending SMS to ${maskPhone(request.to)}: ${request.body.substring(0, 30)}...`);

    // If not configured, log and return success (for development)
    if (!this.isConfigured || !this.client) {
      this.logger.warn('Twilio not configured - SMS logged but not sent');
      this.logger.debug('SMS content:', {
        to: maskPhone(request.to),
        bodyLength: request.body.length,
      });
      return {
        success: true,
        messageSid: `dev-${Date.now()}`,
        status: 'queued',
      };
    }

    try {
      const message = await this.client.messages.create({
        body: request.body,
        from: this.fromNumber,
        to: request.to,
      });

      // AC3: Records the Twilio Message SID for tracking
      this.logger.log(`SMS sent successfully: ${message.sid} (status: ${message.status})`);

      return {
        success: true,
        messageSid: message.sid,
        status: message.status,
      };
    } catch (error) {
      return this.handleSendError(error);
    }
  }

  /**
   * Handle Twilio API errors
   * AC3: Handles rate limiting gracefully
   * AC4: Error Handling
   */
  private handleSendError(error: unknown): SendSmsResponse {
    // Twilio RestException type
    const twilioError = error as {
      code?: number;
      status?: number;
      message?: string;
      moreInfo?: string;
    };

    const errorCode = twilioError.code;
    const statusCode = twilioError.status;
    const errorMessage = twilioError.message || 'Unknown Twilio error';

    this.logger.error(`Twilio error (code: ${errorCode}, status: ${statusCode}): ${errorMessage}`);

    // AC3: Handles rate limiting gracefully (429)
    if (statusCode === 429) {
      this.logger.warn('Twilio rate limit exceeded');
      return {
        success: false,
        error: 'Rate limit exceeded',
        errorCode,
        isRateLimited: true,
        isRetryable: true,
      };
    }

    // Check if error is non-retryable
    const isNonRetryable = errorCode && NON_RETRYABLE_ERROR_CODES.includes(errorCode);

    if (isNonRetryable) {
      this.logger.warn(`Non-retryable Twilio error: ${errorCode}`);
      return {
        success: false,
        error: errorMessage,
        errorCode,
        isRetryable: false,
      };
    }

    // Retryable errors (network issues, queue overflow, temporary failures)
    return {
      success: false,
      error: errorMessage,
      errorCode,
      isRetryable: true,
    };
  }
}
