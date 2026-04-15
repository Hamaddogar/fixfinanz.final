import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupportWelcomeMessageController } from './support-welcome-message.controller';
import { SupportWelcomeMessageService } from './support-welcome-message.service';

@Module({
  imports: [ConfigModule],
  controllers: [SupportWelcomeMessageController],
  providers: [SupportWelcomeMessageService],
  exports: [SupportWelcomeMessageService],
})
export class SupportWelcomeMessageModule {}
