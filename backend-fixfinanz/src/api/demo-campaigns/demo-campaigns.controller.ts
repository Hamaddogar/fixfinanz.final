import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DemoCampaignsService } from './demo-campaigns.service';
import { CreateDemoCampaignDto, UpdateDemoCampaignDto } from './dto/demo-campaign.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../types/user.types';

@Controller('demo-campaigns')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class DemoCampaignsController {
  constructor(private readonly demoCampaignsService: DemoCampaignsService) {}

  @Get()
  async getAllCampaigns() {
    return this.demoCampaignsService.getAllDemoCampaigns();
  }

  @Get(':id')
  async getCampaign(@Param('id') id: string) {
    return this.demoCampaignsService.getDemoCampaign(id);
  }

  @Post()
  async createCampaign(@Body() dto: CreateDemoCampaignDto) {
    return this.demoCampaignsService.createDemoCampaign(dto);
  }

  @Post('upload-image')
  @UseInterceptors(FileInterceptor('file'))
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    const imageUrl = await this.demoCampaignsService.uploadImage(file);
    return { imageUrl };
  }

  @Put(':id')
  async updateCampaign(
    @Param('id') id: string,
    @Body() dto: UpdateDemoCampaignDto,
  ) {
    return this.demoCampaignsService.updateDemoCampaign(id, dto);
  }

  @Delete(':id')
  async deleteCampaign(@Param('id') id: string) {
    return this.demoCampaignsService.deleteDemoCampaign(id);
  }

  @Get(':id/leads/count')
  async getCampaignLeadsCount(
    @Param('id') id: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.demoCampaignsService.getCampaignLeadsCount(id, { startDate, endDate });
  }

  @Get(':id/leads')
  async getCampaignLeads(
    @Param('id') id: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.demoCampaignsService.getCampaignLeads(id, { startDate, endDate });
  }

  @Get(':id/statistics')
  async getCampaignStatistics(
    @Param('id') id: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.demoCampaignsService.getCampaignStatistics(id, { startDate, endDate });
  }
  
  @Put('leads/:leadId')
  async updateDemoLead(
    @Param('leadId') leadId: string,
    @Body() updates: any,
  ) {
    return this.demoCampaignsService.updateDemoLead(leadId, updates);
  }
}
