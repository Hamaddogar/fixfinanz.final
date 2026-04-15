import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { MetaWebhookController } from './meta-webhook.controller';
import { MetaWebhookService } from './meta-webhook.service';
import { MetaGraphModule } from '../meta-graph/meta-graph.module';
import { UsersModule } from '../users/users.module';
import { SchedulerModule } from '../scheduler/scheduler.module';
import { MetaLeadsModule } from '../meta-leads/meta-leads.module';
import { CustomerModule } from '../customer/customer.module';

@Module({
  imports: [
    ConfigModule,
    HttpModule,
    MetaGraphModule,
    UsersModule,
    SchedulerModule,
    MetaLeadsModule,
    CustomerModule,
  ],
  controllers: [MetaWebhookController],
  providers: [MetaWebhookService],
  exports: [MetaWebhookService],
})
export class MetaWebhookModule {}
