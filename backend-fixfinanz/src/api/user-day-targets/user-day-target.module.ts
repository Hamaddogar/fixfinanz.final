import { Module } from '@nestjs/common';
import { UserDayTargetController } from './user-day-target.controller';
import { UserDayTargetService } from './user-day-target.service';

@Module({
  controllers: [UserDayTargetController],
  providers: [UserDayTargetService],
  exports: [UserDayTargetService],
})
export class UserDayTargetModule {}
