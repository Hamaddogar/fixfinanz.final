import { Module } from '@nestjs/common';
import { DemoTypesController } from './demo-types.controller';
import { DemoTypesService } from './demo-types.service';

@Module({
  controllers: [DemoTypesController],
  providers: [DemoTypesService],
  exports: [DemoTypesService],
})
export class DemoTypesModule {}
