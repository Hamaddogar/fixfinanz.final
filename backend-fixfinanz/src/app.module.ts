import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { WinstonModule } from 'nest-winston';
import { AuthModule } from '@api/auth/auth.module';
import { SupabaseModule } from '@api/supabase/supabase.module';
import { CategoriesModule } from '@api/categories/categories.module';
import { createLoggerConfig } from '@api/config/logger.config';
import { EventTypesModule } from '@api/event-types/event-types.module';
import { CalendarSettingsModule } from '@api/calendar-settings/calendar-settings.module';
import { BusinessModule } from '@api/business/business.module';
import { PipelineModule } from '@api/pipelines/pipeline.module';
import { StageModule } from '@api/stages/stage.module';
import { SupportCategoryModule } from '@api/support-categories/support-category.module';
import { ContractModule } from '@api/contracts/contract.module';
import { AdvisorContractModule } from '@api/advisor-contract/advisor-contract.module';
import { AppointmentModule } from '@api/appointments/appointment.module';
import { UserDayTargetModule } from '@api/user-day-targets/user-day-target.module';
import { EmailModule } from './api/email/email.module';
import { SupportFaqModule } from '@api/support-faqs/support-faq.module';
import { SupportWelcomeMessageModule } from '@api/support-welcome-message/support-welcome-message.module';
import { EmailSignatureModule } from '@api/email-signatures/email-signature.module';
import { MetaModule } from '@api/meta/meta.module';
import { LeadTrackingModule } from './api/lead-tracking/lead-tracking.module';
import { UserAddressModule } from './api/user-address/user-address.module';
import { UserPhoneModule } from './api/user-phone/user-phone.module';
import { UserEmailModule } from './api/user-email/user-email.module';
import { CustomerModule } from './api/customer/customer.module';
import { AdvisorModule } from './api/advisor/advisor.module';
import { AdvisorSocialModule } from './api/advisor-social/advisor-social.module';
import { UsersModule } from '@api/users/users.module';
import { RatingsModule } from '@api/ratings/ratings.module';
import { MulterModule } from '@nestjs/platform-express';
import { LeadActivityModule } from './api/lead-activity/lead-activity.module';
import { HubSpotModule } from './api/hubspot/hubspot.module';
import { NotificationsModule } from './api/notifications/notifications.module';
import { SchedulerModule } from './api/scheduler/scheduler.module';
import { MetaGraphModule } from './api/meta-graph/meta-graph.module';
import { MetaWebhookModule } from './api/meta-webhook/meta-webhook.module';
import { HealthModule } from './api/common/health.module';
import { MetaCampaignsModule } from '@api/meta-campaigns/meta-campaigns.module';
import { FunnelModule } from '@api/funnels/funnel.module';
import { AdminModule } from '@api/admin/admin.module';
import { DemoCampaignsModule } from '@api/demo-campaigns/demo-campaigns.module';
import { DemoTypesModule } from '@api/demo-types/demo-types.module';
import { LeadActivitiesModule } from '@api/lead-activities/lead-activities.module';
import { MessagesModule } from '@api/messages/Messages.module';
import { LegalDocumentsModule } from '@api/legal-documents/legal-documents.module';
import { SendgridWebhookModule } from '@api/sendgrid-webhook/sendgrid-webhook.module';
import { TeamProModule } from '@api/teampro/teampro.module';
import { InsurancePolicyTemplatesModule } from '@api/insurance-policy-templates/insurance-policy-templates.module';
import { GoogleIntegrationsModule } from '@api/google-integrations/google-integrations.module';
import { OfferSubmissionsModule } from '@api/offer-submissions/offer-submissions.module';
@Module({
  imports: [
    ConfigModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    WinstonModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        createLoggerConfig(configService),
    }),
    SupabaseModule,
    AuthModule,
    CategoriesModule,
    EventTypesModule,
    CalendarSettingsModule,
    BusinessModule,
    PipelineModule,
    StageModule,
    SupportCategoryModule,
    SupportFaqModule,
    SupportWelcomeMessageModule,
    ContractModule,
    AdvisorContractModule,
    AppointmentModule,
    UserDayTargetModule,
    EmailModule,
    EmailSignatureModule,
    MetaModule,
    LeadTrackingModule,
    UserAddressModule,
    UserPhoneModule,
    UserEmailModule,
    CustomerModule,
    AdvisorModule,
    AdvisorSocialModule,
    UsersModule,
    RatingsModule,
    MulterModule.register({
      dest: './uploads',
    }),
    LeadActivityModule,
    HubSpotModule,
    NotificationsModule,
    SchedulerModule,
    HealthModule,
    MetaGraphModule,
    MetaWebhookModule,
    MetaCampaignsModule,
    FunnelModule,
    AdminModule,
    DemoCampaignsModule,
    DemoTypesModule,
    LeadActivitiesModule,
    MessagesModule,
    LegalDocumentsModule,
    SendgridWebhookModule,
    TeamProModule,
    InsurancePolicyTemplatesModule,
    GoogleIntegrationsModule,
    OfferSubmissionsModule
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
