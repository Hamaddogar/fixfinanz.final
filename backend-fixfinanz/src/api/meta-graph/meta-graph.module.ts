// src/meta-graph/meta-graph.module.ts
import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { MetaGraphController } from './meta-graph.controller';
import { MetaGraphService } from './meta-graph.service';

@Module({
  imports: [HttpModule],
  controllers: [MetaGraphController],
  providers: [MetaGraphService],
  exports: [MetaGraphService],
})
export class MetaGraphModule {}
