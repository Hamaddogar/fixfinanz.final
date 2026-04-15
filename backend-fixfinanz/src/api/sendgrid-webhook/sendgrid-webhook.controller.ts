import {
  Body,
  Controller,
  Headers,
  HttpException,
  HttpStatus,
  Logger,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { SendgridWebhookService } from './sendgrid-webhook.service';

@Controller('sendgrid-webhook')
export class SendgridWebhookController {
  private readonly logger = new Logger(SendgridWebhookController.name);

  constructor(private readonly sendgridWebhookService: SendgridWebhookService) {}

  @Post('events')
  async handleEvents(
    @Req() req: RawBodyRequest<Request>,
    @Body() body: any,
    @Headers('x-twilio-email-event-webhook-signature') signature?: string,
    @Headers('x-twilio-email-event-webhook-timestamp') timestamp?: string,
  ): Promise<{ status: string; processed: number }> {
    const rawBody = req.rawBody;
    if (!rawBody) {
      throw new HttpException('Missing raw body', HttpStatus.BAD_REQUEST);
    }

    try {
      const processed = await this.sendgridWebhookService.processEvents({
        rawBody,
        body,
        signature,
        timestamp,
      });

      return { status: 'success', processed };
    } catch (error: any) {
      this.logger.error('SendGrid webhook processing failed', error?.message || error);
      throw new HttpException('Webhook processing failed', HttpStatus.BAD_REQUEST);
    }
  }
}
