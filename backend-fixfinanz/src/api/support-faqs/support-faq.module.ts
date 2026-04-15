import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupportFaqController } from './support-faq.controller';
import { SupportFaqService } from './support-faq.service';

@Module({
  imports: [ConfigModule],
  controllers: [SupportFaqController],
  providers: [SupportFaqService],
  exports: [SupportFaqService],
})
export class SupportFaqModule {}
