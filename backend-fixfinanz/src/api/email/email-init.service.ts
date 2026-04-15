import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EmailService } from './email.service';

@Injectable()
export class EmailInitService implements OnModuleInit {
  private readonly logger = new Logger(EmailInitService.name);

  constructor(private readonly emailService: EmailService) {}

  async onModuleInit() {
    try {
      const isVerified = await this.emailService.verifyEmailConnection();
      if (isVerified) {
        this.logger.log('Email service initialized successfully');
      } else {
        this.logger.warn(
          'Email service initialization failed. Email notifications will not work.',
        );
      }
    } catch (error) {
      this.logger.error(`Email service initialization error: ${error.message}`);
    }
  }
}
