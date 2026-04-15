import { Module, forwardRef } from '@nestjs/common';
import { GoogleIntegrationsController } from './google-integrations.controller';
import { GoogleIntegrationsService } from './google-integrations.service';
import { EncryptionService } from './encryption.service';
import { GoogleBusinessService } from './google-business.service';
import { GoogleReviewsService } from './google-reviews.service';
import { GoogleCalendarIntegrationService } from './google-calendar-integration.service';
import { GoogleCalendarModule } from '@api/google-calendar/google-calendar.module';
import { AdvisorModule } from '@api/advisor/advisor.module';

@Module({
  imports: [forwardRef(() => GoogleCalendarModule), AdvisorModule],
  controllers: [GoogleIntegrationsController],
  providers: [
    GoogleIntegrationsService,
    EncryptionService,
    GoogleBusinessService,
    GoogleReviewsService,
    GoogleCalendarIntegrationService,
  ],
  exports: [
    GoogleIntegrationsService,
    GoogleReviewsService,
    GoogleCalendarIntegrationService,
  ],
})
export class GoogleIntegrationsModule {}
