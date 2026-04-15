import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MetaLeadsService } from './meta-leads.service';
import { MetaLeadsController } from './meta-leads.controller';

@Module({
  imports: [ConfigModule],
  controllers: [MetaLeadsController],
  providers: [MetaLeadsService],
  exports: [MetaLeadsService],
})
export class MetaLeadsModule {}
