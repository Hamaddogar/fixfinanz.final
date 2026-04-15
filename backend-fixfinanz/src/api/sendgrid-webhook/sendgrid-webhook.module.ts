import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LeadTrackingModule } from '@api/lead-tracking/lead-tracking.module';
import { SendgridWebhookController } from './sendgrid-webhook.controller';
import { SendgridWebhookService } from './sendgrid-webhook.service';

@Module({
  imports: [ConfigModule, LeadTrackingModule],
  controllers: [SendgridWebhookController],
  providers: [SendgridWebhookService],
})
export class SendgridWebhookModule {}
