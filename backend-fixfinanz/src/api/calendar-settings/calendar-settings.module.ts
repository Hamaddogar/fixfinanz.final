import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CalendarSettingsController } from './calendar-settings.controller';
import { CalendarSettingsService } from './calendar-settings.service';

@Module({
  imports: [ConfigModule],
  controllers: [CalendarSettingsController],
  providers: [CalendarSettingsService],
  exports: [CalendarSettingsService],
})
export class CalendarSettingsModule {}
