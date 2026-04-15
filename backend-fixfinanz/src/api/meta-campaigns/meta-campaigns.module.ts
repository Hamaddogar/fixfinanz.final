import { Module } from '@nestjs/common';
import { MetaCampaignsController } from './meta-campaigns.controller';
import { MetaCampaignsService } from './meta-campaigns.service';
import { MetaGraphModule } from '@api/meta-graph/meta-graph.module';

@Module({
  imports: [MetaGraphModule],
  controllers: [MetaCampaignsController],
  providers: [MetaCampaignsService],
  exports: [MetaCampaignsService],
})
export class MetaCampaignsModule {}
