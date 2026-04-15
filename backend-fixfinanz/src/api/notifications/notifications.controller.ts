import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  UseFilters,
  UsePipes,
  ValidationPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { AuthUser } from '@api/auth/decorators/auth-user.decorator';
import { NotificationsService } from './notifications.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { CreatePipelineTemplateDto } from './dto/create-pipeline-template.dto';
import { CreateEventTypeTemplateDto } from './dto/create-event-type-template.dto';

import { UpdateNotificationSettingDto } from './dto/update-notification-setting.dto';
import { NotificationCategory } from '@api/types/notification.types';
import { DuplicateTemplateFilter } from './filters/duplicate-template.filter';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { UpdatePipelineTemplateDto } from './dto/update-pipeline-template.dto';
import { UpdateTemplateStatusDto } from './dto/update-template-status.dto';
import { EmailService } from '../email/email.service';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

class TestNotificationDto {
  @ApiProperty({ description: 'Primary recipient email', example: 'lead@test.de' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ description: 'Subject line for the test email' })
  @IsString()
  @IsNotEmpty()
  subject: string;

  @ApiProperty({ description: 'HTML body for the test email' })
  @IsString()
  @IsNotEmpty()
  body: string;

  @ApiProperty({
    description: 'Optional list of additional recipient emails (no strict validation, test-only)',
    required: false,
    type: [String],
  })
  @IsOptional()
  ccEmails?: string[];
}

@ApiTags('Notifications')
@Controller('notifications')
@UseGuards(AuthGuard)
@ApiBearerAuth('access-token')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService,
  ) {}

  @Get('templates')
  @ApiOperation({ summary: 'Get all notification templates for the user' })
  async getTemplates(@AuthUser() user: any) {
    return this.notificationsService.getTemplates(user.id);
  }

  @Post('test-notification')
  @ApiOperation({ summary: 'Send a test email for a notification template' })
  @ApiResponse({ status: 200, description: 'Test email sent successfully' })
  async sendTestNotification(
    @AuthUser() user: any,
    @Body() dto: TestNotificationDto,
  ): Promise<{ message: string }> {
    // Send to primary recipient
    await this.emailService.sendEmail(dto.email, dto.subject, dto.body);

    // Optionally send to any additional test recipients (advisor, team, etc.)
    if (dto.ccEmails?.length) {
      for (const extra of dto.ccEmails) {
        await this.emailService.sendEmail(extra, dto.subject, dto.body);
      }
    }

    return { message: 'Test email sent successfully' };
  }

  @Post('templates')
  @UseFilters(DuplicateTemplateFilter)
  @ApiOperation({ summary: 'Create a new notification template' })
  async createTemplate(
    @AuthUser() user: any,
    @Body() template: CreateTemplateDto,
  ) {
    return this.notificationsService.createTemplate(user.id, template);
  }

  // Pipeline-specific template endpoints
  @Get('pipelines/:pipelineId/templates')
  @ApiOperation({
    summary: 'Get notification templates for a specific pipeline',
  })
  @ApiParam({ name: 'pipelineId', description: 'The pipeline ID' })
  @ApiQuery({
    name: 'category',
    required: false,
    description: 'Filter by category',
  })
  @ApiQuery({ name: 'type', required: false, description: 'Filter by type' })
  @ApiQuery({
    name: 'is_default',
    required: false,
    type: Boolean,
    description: 'Filter by default status',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Search in title and body',
  })
  @ApiQuery({
    name: 'hasSignature',
    required: false,
    type: Boolean,
    description: 'Filter by signature presence',
  })
  @ApiQuery({ name: 'sortBy', required: false, description: 'Sort by field' })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of results to return',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Number of results to skip',
  })
  async getPipelineTemplates(
    @AuthUser() user: any,
    @Param('pipelineId') pipelineId: string,
    @Query('category') category?: string,
    @Query('type') type?: string,
    @Query('is_default') is_default?: boolean,
    @Query('search') search?: string,
    @Query('hasSignature') hasSignature?: boolean,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.notificationsService.getPipelineTemplates(user.id, pipelineId, {
      category,
      type,
      is_default,
      search,
      hasSignature,
      sortBy,
      sortOrder,
      limit,
      offset,
    });
  }
  @Post('pipelines/:pipelineId/templates')
  @ApiOperation({
    summary: 'Create a notification template for a specific pipeline',
  })
  @ApiParam({ name: 'pipelineId', description: 'The pipeline ID' })
  @ApiResponse({
    status: 201,
    description:
      'The pipeline notification template has been successfully created.',
  })
  @ApiResponse({
    status: 409,
    description:
      'A template for this category and type already exists for this pipeline.',
  })
  async createPipelineTemplate(
    @AuthUser() user: any,
    @Param('pipelineId') pipelineId: string,
    @Body() template: CreatePipelineTemplateDto,
  ) {
    // Extract pipeline_id from template since we get it from URL params
    const { pipeline_id, ...templateData } = template;

    return this.notificationsService.createPipelineTemplate(
      user.id,
      pipelineId,
      templateData,
    );
  }

  @Put('pipelines/:pipelineId/templates/:templateId')
  @ApiOperation({
    summary: 'Update a notification template for a specific pipeline',
  })
  @ApiParam({ name: 'pipelineId', description: 'The pipeline ID' })
  @ApiParam({ name: 'templateId', description: 'The template ID' })
  @ApiResponse({
    status: 200,
    description: 'Pipeline template updated successfully',
  })
  async updatePipelineTemplate(
    @AuthUser() user: any,
    @Param('pipelineId') pipelineId: string,
    @Param('templateId') templateId: string,
    @Body() updateTemplateDto: UpdatePipelineTemplateDto,
  ) {
    return this.notificationsService.updatePipelineTemplate(
      user.id,
      pipelineId,
      templateId,
      updateTemplateDto,
    );
  }

  @Put('settings/:category/:type')
  @ApiOperation({ summary: 'Update notification settings' })
  @ApiParam({
    name: 'category',
    enum: NotificationCategory,
    description: 'The notification category',
  })
  @ApiParam({
    name: 'type',
    description: 'The notification type',
  })
  async updateNotificationSetting(
    @AuthUser() user: any,
    @Param('category') category: NotificationCategory,
    @Param('type') type: string,
    @Body() data: UpdateNotificationSettingDto,
  ) {
    return this.notificationsService.updateNotificationSetting(
      user.id,
      category,
      type,
      data.is_enabled,
    );
  }

  @Get('outbox')
  @ApiOperation({ summary: 'Get notification outbox for the user' })
  async getOutbox(@AuthUser() user: any) {
    return this.notificationsService.getOutbox(user.id);
  }

  @Put('templates/:templateId')
  @ApiOperation({ summary: 'Update a notification template' })
  @ApiResponse({
    status: 200,
    description: 'Template updated successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  @ApiResponse({
    status: 404,
    description: 'Template not found',
  })
  async updateTemplate(
    @AuthUser() user: any,
    @Param('templateId') templateId: string,
    @Body() updateTemplateDto: UpdateTemplateDto,
  ) {
    return this.notificationsService.updateTemplate(
      user.id,
      templateId,
      updateTemplateDto,
    );
  }

  // Add this new endpoint to your controller class:
  @Put('pipelines/:pipelineId/templates/:templateId/status')
  @ApiOperation({
    summary: 'Update template enabled status for a specific pipeline',
  })
  @ApiParam({ name: 'pipelineId', description: 'The pipeline ID' })
  @ApiParam({ name: 'templateId', description: 'The template ID' })
  @ApiResponse({
    status: 200,
    description: 'Template status updated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Template or pipeline not found',
  })
  async updatePipelineTemplateStatus(
    @AuthUser() user: any,
    @Param('pipelineId') pipelineId: string,
    @Param('templateId') templateId: string,
    @Body() statusDto: UpdateTemplateStatusDto,
  ) {
    return this.notificationsService.updatePipelineTemplateStatus(
      user.id,
      pipelineId,
      templateId,
      statusDto.is_enabled,
    );
  }

  // Also add a simpler endpoint to update template status by pipeline (all templates in a pipeline)
  @Put('pipelines/:pipelineId/status')
  @ApiOperation({
    summary: 'Update all templates status for a specific pipeline',
  })
  @ApiParam({ name: 'pipelineId', description: 'The pipeline ID' })
  @ApiResponse({
    status: 200,
    description: 'Pipeline templates status updated successfully',
  })
  async updatePipelineStatus(
    @AuthUser() user: any,
    @Param('pipelineId') pipelineId: string,
    @Body() statusDto: UpdateTemplateStatusDto,
  ) {
    return this.notificationsService.updatePipelineStatus(
      user.id,
      pipelineId,
      statusDto.is_enabled,
    );
  }

  // ─── Event-Type Notification Templates ───────────────────────────────────────────

  @Get('event-types/:eventTypeId/templates')
  @ApiOperation({ summary: 'Get notification templates for a specific event type' })
  @ApiParam({ name: 'eventTypeId', description: 'The event type ID' })
  async getEventTypeTemplates(
    @AuthUser() user: any,
    @Param('eventTypeId') eventTypeId: string,
  ) {
    return this.notificationsService.getEventTypeTemplates(user.id, eventTypeId);
  }

  @Post('event-types/:eventTypeId/templates')
  @ApiOperation({ summary: 'Create a notification template for a specific event type' })
  @ApiParam({ name: 'eventTypeId', description: 'The event type ID' })
  async createEventTypeTemplate(
    @AuthUser() user: any,
    @Param('eventTypeId') eventTypeId: string,
    @Body() dto: CreateEventTypeTemplateDto,
  ) {
    return this.notificationsService.createEventTypeTemplate(user.id, eventTypeId, dto);
  }

  @Put('event-types/:eventTypeId/templates/:templateId')
  @ApiOperation({ summary: 'Update a notification template for a specific event type' })
  @ApiParam({ name: 'eventTypeId', description: 'The event type ID' })
  @ApiParam({ name: 'templateId', description: 'The template ID' })
  async updateEventTypeTemplate(
    @AuthUser() user: any,
    @Param('eventTypeId') eventTypeId: string,
    @Param('templateId') templateId: string,
    @Body() dto: UpdatePipelineTemplateDto,
  ) {
    return this.notificationsService.updateEventTypeTemplate(user.id, eventTypeId, templateId, dto);
  }

  @Put('event-types/:eventTypeId/templates/:templateId/status')
  @ApiOperation({ summary: 'Update is_enabled status for a specific event-type template' })
  @ApiParam({ name: 'eventTypeId', description: 'The event type ID' })
  @ApiParam({ name: 'templateId', description: 'The template ID' })
  async updateEventTypeTemplateStatus(
    @AuthUser() user: any,
    @Param('eventTypeId') eventTypeId: string,
    @Param('templateId') templateId: string,
    @Body() statusDto: UpdateTemplateStatusDto,
  ) {
    return this.notificationsService.updateEventTypeTemplateStatus(
      user.id,
      eventTypeId,
      templateId,
      statusDto.is_enabled,
    );
  }

  // ─── Event-Type Notification Settings ─────────────────────────────────────────────

  @Get('event-types/:eventTypeId/settings')
  @ApiOperation({ summary: 'Get notification settings for an event type' })
  async getEventTypeSettings(
    @AuthUser() user: any,
    @Param('eventTypeId') eventTypeId: string,
  ) {
    return this.notificationsService.getEventTypeNotificationSettings(user.id, eventTypeId);
  }

  @Put('event-types/:eventTypeId/settings/:type')
  @ApiOperation({ summary: 'Enable or disable a notification type for an event type' })
  async setEventTypeSetting(
    @AuthUser() user: any,
    @Param('eventTypeId') eventTypeId: string,
    @Param('type') type: string,
    @Body() body: { is_enabled: boolean },
  ) {
    await this.notificationsService.setEventTypeNotificationSetting(
      user.id,
      eventTypeId,
      type,
      body.is_enabled,
    );
    return { success: true };
  }
}
