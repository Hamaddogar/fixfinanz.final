import { Module, forwardRef } from '@nestjs/common';
import { GoogleCalendarService } from './google-calendar.service';
import { GoogleCalendarController } from './google-calendar.controller';
import { GoogleIntegrationsModule } from '@api/google-integrations/google-integrations.module';

@Module({
  imports: [forwardRef(() => GoogleIntegrationsModule)],
  controllers: [GoogleCalendarController],
  providers: [GoogleCalendarService],
  exports: [GoogleCalendarService, GoogleIntegrationsModule],
})
export class GoogleCalendarModule {}
