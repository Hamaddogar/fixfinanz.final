// src/scheduler/scheduler.module.ts (Updated existing module)
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { ReminderScheduler } from './reminder.scheduler';
import { NotificationTemplateService } from '@api/notifications/notification-template.service';
import { EmailModule } from '@api/email/email.module';
import { LeadsSyncService } from './leads-sync.service';
import { LeadsSyncController } from './leads-sync.controller';
import { MetaGraphService } from '../meta-graph/meta-graph.service';
import { UsersModule } from '../users/users.module';
import { MetaLeadsModule } from '../meta-leads/meta-leads.module';
import { CustomerModule } from '../customer/customer.module';
import { NotificationsModule } from '@api/notifications/notifications.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    HttpModule, // Add this for MetaGraphService
    ConfigModule, // Add this for config access
    EmailModule,
    UsersModule, // Import UsersModule to use UsersService with its dependencies
    MetaLeadsModule,
    CustomerModule,
    NotificationsModule,
  ],
  controllers: [
    LeadsSyncController, // Add the leads sync controller
  ],
  providers: [
    ReminderScheduler,
    NotificationTemplateService,
    LeadsSyncService, // Add the leads sync service
    MetaGraphService, // Add the meta graph service
  ],
  exports: [
    LeadsSyncService, // Export if needed by other modules
  ],
})
export class SchedulerModule {}
