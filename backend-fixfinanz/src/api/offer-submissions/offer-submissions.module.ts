import { Module } from '@nestjs/common';
import { OfferSubmissionsController } from './offer-submissions.controller';
import { ConfigModule } from '@nestjs/config';
import { OfferSubmissionsService } from './offer-submissions.service';

@Module({
  imports: [ConfigModule],
  controllers: [OfferSubmissionsController],
  providers: [OfferSubmissionsService],
  exports: [OfferSubmissionsService],
})
export class OfferSubmissionsModule {}
