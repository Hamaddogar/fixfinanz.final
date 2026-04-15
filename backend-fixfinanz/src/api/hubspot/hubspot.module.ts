import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HubSpotController } from './hubspot.controller';
import { HubSpotService } from './hubspot.service';

@Module({
  imports: [ConfigModule],
  controllers: [HubSpotController],
  providers: [HubSpotService],
  exports: [HubSpotService],
})
export class HubSpotModule {}
