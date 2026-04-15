import { Module } from '@nestjs/common';
import { AppointmentService } from './appointment.service';
import { AppointmentController } from './appointment.controller';
import { PublicAppointmentService } from './public-appointment.service';
import { PublicAppointmentController } from './public-appointment.controller';
import { EmailModule } from '../email/email.module';
import { GoogleCalendarModule } from '../google-calendar/google-calendar.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LegalDocumentsModule } from '../legal-documents/legal-documents.module';

@Module({
  imports: [
    EmailModule,
    GoogleCalendarModule,
    NotificationsModule,
    LegalDocumentsModule,
  ],
  controllers: [AppointmentController, PublicAppointmentController],
  providers: [AppointmentService, PublicAppointmentService],
  exports: [AppointmentService, PublicAppointmentService],
})
export class AppointmentsModule { }
