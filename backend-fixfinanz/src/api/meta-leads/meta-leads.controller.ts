import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { LeadTransferStatus, MetaLeadsService } from './meta-leads.service';

interface LeadStatusRequestDto {
  meta_campaign_id: string;
  meta_lead_ids: string[];
}

@Controller('meta-leads')
export class MetaLeadsController {
  constructor(private readonly metaLeadsService: MetaLeadsService) {}

  @Post('status')
  async getLeadStatuses(
    @Body() body: LeadStatusRequestDto,
  ): Promise<LeadTransferStatus[]> {
    const metaCampaignId = body?.meta_campaign_id;
    const ids = body?.meta_lead_ids;

    if (!metaCampaignId || !Array.isArray(ids)) {
      throw new BadRequestException(
        'meta_campaign_id and meta_lead_ids are required',
      );
    }

    return this.metaLeadsService.getLeadTransferStatuses(metaCampaignId, ids);
  }
}
