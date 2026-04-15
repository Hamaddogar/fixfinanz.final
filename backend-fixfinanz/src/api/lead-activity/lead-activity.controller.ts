import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LeadActivityService } from './lead-activity.service';
import { CreateLeadActivityDto } from './dto/create-lead-activity.dto';
import { UpdateLeadActivityDto } from './dto/update-lead-activity.dto';
import { ILeadActivity } from './types/lead-activity.types';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { AuthUser } from '@api/auth/decorators/auth-user.decorator';
import { IUser } from '@api/types/user.types';

@ApiTags('lead-activities')
@Controller('lead-activities')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard, RolesGuard)
export class LeadActivityController {
  constructor(private readonly leadActivityService: LeadActivityService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new lead activity' })
  @ApiResponse({
    status: 201,
    description: 'The lead activity has been successfully created.',
  })
  @ApiResponse({ status: 400, description: 'Bad Request.' })
  create(
    @Body() createLeadActivityDto: CreateLeadActivityDto,
    @AuthUser() user: IUser,
  ): Promise<ILeadActivity> {
    return this.leadActivityService.create(createLeadActivityDto, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Get all lead activities' })
  @ApiQuery({
    name: 'customerId',
    required: false,
    description: 'Filter by customer ID',
  })
  @ApiResponse({ status: 200, description: 'Return all lead activities.' })
  findAll(@Query('customerId') customerId?: string): Promise<ILeadActivity[]> {
    return this.leadActivityService.findAll(customerId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a lead activity by id' })
  @ApiParam({ name: 'id', description: 'The lead activity ID' })
  @ApiResponse({ status: 200, description: 'Return the lead activity.' })
  @ApiResponse({ status: 404, description: 'Lead activity not found.' })
  findOne(@Param('id') id: string): Promise<ILeadActivity> {
    return this.leadActivityService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a lead activity' })
  @ApiParam({ name: 'id', description: 'The lead activity ID' })
  @ApiResponse({
    status: 200,
    description: 'The lead activity has been successfully updated.',
  })
  @ApiResponse({ status: 404, description: 'Lead activity not found.' })
  update(
    @Param('id') id: string,
    @Body() updateLeadActivityDto: UpdateLeadActivityDto,
  ): Promise<ILeadActivity> {
    return this.leadActivityService.update(id, updateLeadActivityDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a lead activity' })
  @ApiParam({ name: 'id', description: 'The lead activity ID' })
  @ApiResponse({
    status: 200,
    description: 'The lead activity has been successfully deleted.',
  })
  @ApiResponse({ status: 404, description: 'Lead activity not found.' })
  remove(@Param('id') id: string): Promise<void> {
    return this.leadActivityService.remove(id);
  }
}
