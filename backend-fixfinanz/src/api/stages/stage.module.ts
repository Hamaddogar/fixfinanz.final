import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { StageController } from './stage.controller';
import { StageService } from './stage.service';

@Module({
  imports: [ConfigModule],
  controllers: [StageController],
  providers: [StageService],
  exports: [StageService],
})
export class StageModule {}
