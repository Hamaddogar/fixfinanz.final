import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TeamProController } from './teampro.controller';
import { TeamProService } from './teampro.service';

@Module({
  imports: [ConfigModule],
  controllers: [TeamProController],
  providers: [TeamProService],
  exports: [TeamProService],
})
export class TeamProModule {}
