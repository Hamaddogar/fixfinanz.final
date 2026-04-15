import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LeadTrackingService } from './lead-tracking.service';
import { LeadTrackingDto } from './dto/lead-tracking.dto';
import { LeadActivity } from './types/lead-activity.enum';
import { LeadTracking } from '@api/types/lead-tracking.types';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('Lead Tracking')
@Controller('lead-tracking')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class LeadTrackingController {
  constructor(private readonly leadTrackingService: LeadTrackingService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new lead tracking record' })
  @ApiResponse({
    status: 201,
    description: 'The record has been successfully created.',
    type: LeadTrackingDto,
  })
  create(
    @Body() createLeadTrackingDto: LeadTrackingDto,
  ): Promise<LeadTracking> {
    return this.leadTrackingService.create(createLeadTrackingDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all lead tracking records' })
  findAll(): Promise<LeadTracking[]> {
    return this.leadTrackingService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a lead tracking record by ID' })
  findOne(@Param('id') id: string): Promise<LeadTracking> {
    return this.leadTrackingService.findOne(id);
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get lead tracking records by user ID' })
  findByUserId(@Param('userId') userId: string): Promise<LeadTracking[]> {
    return this.leadTrackingService.findByUserId(userId);
  }

  @Get('activity/:activity')
  @ApiOperation({ summary: 'Get lead tracking records by activity type' })
  findByActivity(
    @Param('activity') activity: LeadActivity,
  ): Promise<LeadTracking[]> {
    return this.leadTrackingService.findByActivity(activity);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a lead tracking record' })
  @ApiResponse({
    status: 200,
    description: 'The record has been successfully deleted.',
  })
  remove(@Param('id') id: string): Promise<void> {
    return this.leadTrackingService.remove(id);
  }
}
