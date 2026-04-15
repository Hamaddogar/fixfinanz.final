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
import { LeadActivitiesService } from './lead-activities.service';
import { CreateLeadActivityDto } from './dto/create-lead-activity.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('Lead Activities')
@Controller('lead-activities')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class LeadActivitiesController {
  constructor(
    private readonly leadActivitiesService: LeadActivitiesService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new lead activity' })
  @ApiResponse({
    status: 201,
    description: 'The activity has been successfully created.',
  })
  @ApiResponse({ status: 400, description: 'Bad Request' })
  create(
    @Body() createLeadActivityDto: CreateLeadActivityDto,
  ): Promise<any> {
    return this.leadActivitiesService.create(createLeadActivityDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all lead activities' })
  @ApiResponse({
    status: 200,
    description: 'Return all lead activities',
  })
  findAll(): Promise<any[]> {
    return this.leadActivitiesService.findAll();
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get lead activities by user ID' })
  @ApiResponse({
    status: 200,
    description: 'Return activities for specific user',
  })
  findByUserId(@Param('userId') userId: string): Promise<any[]> {
    return this.leadActivitiesService.findByUserId(userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a lead activity by ID' })
  @ApiResponse({
    status: 200,
    description: 'Return the activity',
  })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  findOne(@Param('id') id: string): Promise<any> {
    return this.leadActivitiesService.findOne(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a lead activity' })
  @ApiResponse({
    status: 200,
    description: 'The activity has been successfully deleted.',
  })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  remove(@Param('id') id: string): Promise<void> {
    return this.leadActivitiesService.remove(id);
  }
}
