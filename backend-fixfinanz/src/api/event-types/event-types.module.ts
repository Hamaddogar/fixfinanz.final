import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventTypesController, PublicEventTypesController } from './event-types.controller';
import { EventTypesService } from './event-types.service';

@Module({
  imports: [ConfigModule],
  controllers: [EventTypesController, PublicEventTypesController],
  providers: [EventTypesService],
  exports: [EventTypesService],
})
export class EventTypesModule {}
