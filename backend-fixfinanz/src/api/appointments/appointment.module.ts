import { Module } from '@nestjs/common';
import { AppointmentController } from './appointment.controller';
import { PublicAppointmentController } from './public-appointment.controller'; // Add this import
import { AppointmentService } from './appointment.service';
import { PublicAppointmentService } from './public-appointment.service'; // Add this import
import { EmailModule } from '../email/email.module';
import { GoogleCalendarModule } from '../google-calendar/google-calendar.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LegalDocumentsModule } from '../legal-documents/legal-documents.module';

@Module({
  imports: [EmailModule, GoogleCalendarModule, NotificationsModule, LegalDocumentsModule],
  controllers: [
    AppointmentController,
    PublicAppointmentController, // Add the public appointment controller
  ],
  providers: [
    AppointmentService,
    PublicAppointmentService, // Add the public appointment service
  ],
  exports: [AppointmentService, PublicAppointmentService], // Export both if needed
})
export class AppointmentModule {}
