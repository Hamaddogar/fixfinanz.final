// src/modules/funnel/funnel.controller.ts
import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import {
  UseInterceptors,
  UploadedFile,
  FileTypeValidator,
  MaxFileSizeValidator,
  ParseFilePipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiConsumes,
  ApiBody,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';
import { UserRole } from '@api/types/user.types';
import { FunnelService } from './funnel.service';
import {
  CreateFunnelDto,
  UpdateFunnelDto,
  UpdateFunnelStatusDto,
  DuplicateFunnelDto,
  FunnelFilterDto,
  TrackViewDto,
  SubmitLeadDto,
  FunnelAnalyticsQueryDto,
  ExportFunnelDto,
} from './dto/funnel.dto';
import {
  FunnelResponse,
  FunnelListResponse,
  FunnelAnalyticsResponse,
} from './funnel.types';

@ApiTags('Funnel')
@Controller('funnel')
export class FunnelController {
  constructor(private readonly funnelService: FunnelService) {}

  // PUBLIC ENDPOINTS (NO AUTH REQUIRED) - Put these FIRST to avoid route conflicts

  @Get('public/:slug')
  @ApiOperation({ summary: 'Get funnel by public slug (no auth required)' })
  @ApiParam({ name: 'slug', description: 'Public funnel slug' })
  @ApiResponse({
    status: 200,
    description: 'Funnel retrieved successfully',
    type: FunnelResponse,
  })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  async getFunnelBySlug(@Param('slug') slug: string): Promise<FunnelResponse> {
    console.log('🔍 Getting funnel by slug:', slug);
    try {
      const result = await this.funnelService.getFunnelBySlug(slug);
      console.log('✅ Funnel found:', result?.name);
      return result;
    } catch (error) {
      console.error('❌ Error getting funnel by slug:', error);
      throw error;
    }
  }

  @Post('public/:slug/track-view')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Track funnel view (public endpoint, no auth required)',
  })
  @ApiParam({ name: 'slug', description: 'Public funnel slug' })
  @ApiResponse({
    status: 200,
    description: 'View tracked successfully',
    schema: {
      type: 'object',
      properties: {
        views: { type: 'number' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  async trackView(@Param('slug') slug: string, @Body() dto: TrackViewDto) {
    console.log('📊 Tracking view for slug:', slug);
    return this.funnelService.trackView(slug, dto);
  }

  @Post('public/:slug/submit-lead')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit lead through funnel (public endpoint, no auth required)',
  })
  @ApiParam({ name: 'slug', description: 'Public funnel slug' })
  @ApiResponse({
    status: 200,
    description: 'Lead submitted successfully',
    schema: {
      type: 'object',
      properties: {
        leads: { type: 'number' },
        conversions: { type: 'number' },
        conversionRate: { type: 'number' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  async submitLead(@Param('slug') slug: string, @Body() dto: SubmitLeadDto) {
    console.log('🎯 Submitting lead for slug:', slug);
    return this.funnelService.submitLead(slug, dto);
  }

  @Get('templates')
  @ApiOperation({ summary: 'Get funnel templates' })
  @ApiResponse({
    status: 200,
    description: 'Templates retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        templates: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              description: { type: 'string' },
              preview: { type: 'string' },
            },
          },
        },
      },
    },
  })
  async getTemplates() {
    return {
      templates: [
        {
          id: 'lead-generation',
          name: 'Lead Generation',
          description: 'Simple lead capture funnel',
          preview: '/templates/lead-generation.png',
        },
        {
          id: 'product-showcase',
          name: 'Product Showcase',
          description: 'Showcase your product features',
          preview: '/templates/product-showcase.png',
        },
        {
          id: 'webinar-registration',
          name: 'Webinar Registration',
          description: 'Register attendees for webinars',
          preview: '/templates/webinar-registration.png',
        },
      ],
    };
  }

  // PROTECTED ENDPOINTS (AUTH REQUIRED)

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new funnel' })
  @ApiResponse({
    status: 201,
    description: 'Funnel created successfully',
    type: FunnelResponse,
  })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createFunnel(
    @Body() dto: CreateFunnelDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelResponse> {
    return this.funnelService.createFunnel(req.user.id, dto);
  }

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get all funnels with filters and pagination' })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Items per page',
    example: 10,
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filter by status',
  })
  @ApiQuery({
    name: 'pipeline_id',
    required: false,
    description: 'Filter by pipeline ID',
  })
  @ApiQuery({ name: 'search', required: false, description: 'Search term' })
  @ApiQuery({ name: 'sortBy', required: false, description: 'Sort field' })
  @ApiQuery({ name: 'sortOrder', required: false, description: 'Sort order' })
  @ApiQuery({
    name: 'company_id',
    required: false,
    description: 'Filter by company ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Funnels retrieved successfully',
    type: FunnelListResponse,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFunnels(
    @Query() filters: FunnelFilterDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelListResponse> {
    return this.funnelService.getFunnels(req.user.id, filters);
  }

  @Get('pipeline/:pipelineId')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get funnels by pipeline' })
  @ApiParam({ name: 'pipelineId', description: 'Pipeline ID' })
  @ApiResponse({
    status: 200,
    description: 'Funnels retrieved successfully',
    type: [FunnelResponse],
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFunnelsByPipeline(
    @Param('pipelineId') pipelineId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelResponse[]> {
    return this.funnelService.getFunnelsByPipeline(pipelineId, req.user.id);
  }

  @Get(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get a specific funnel by ID' })
  @ApiParam({ name: 'id', description: 'Funnel ID' })
  @ApiResponse({
    status: 200,
    description: 'Funnel retrieved successfully',
    type: FunnelResponse,
  })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFunnel(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelResponse> {
    return this.funnelService.getFunnel(id, req.user.id);
  }

  @Put(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a funnel' })
  @ApiParam({ name: 'id', description: 'Funnel ID' })
  @ApiResponse({
    status: 200,
    description: 'Funnel updated successfully',
    type: FunnelResponse,
  })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateFunnel(
    @Param('id') id: string,
    @Body() dto: UpdateFunnelDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelResponse> {
    return this.funnelService.updateFunnel(id, req.user.id, dto);
  }

  @Patch(':id/status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update funnel status' })
  @ApiParam({ name: 'id', description: 'Funnel ID' })
  @ApiResponse({
    status: 200,
    description: 'Funnel status updated successfully',
    type: FunnelResponse,
  })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateFunnelStatus(
    @Param('id') id: string,
    @Body() dto: UpdateFunnelStatusDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelResponse> {
    return this.funnelService.updateFunnelStatus(id, req.user.id, dto);
  }

  @Post(':originalFunnelId/duplicate')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Duplicate a funnel' })
  @ApiParam({
    name: 'originalFunnelId',
    description: 'Original funnel ID to duplicate',
  })
  @ApiResponse({
    status: 201,
    description: 'Funnel duplicated successfully',
    type: FunnelResponse,
  })
  @ApiResponse({ status: 404, description: 'Original funnel not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async duplicateFunnel(
    @Param('originalFunnelId') originalFunnelId: string,
    @Body() dto: DuplicateFunnelDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelResponse> {
    return this.funnelService.duplicateFunnel(
      originalFunnelId,
      req.user.id,
      dto,
    );
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete a funnel' })
  @ApiParam({ name: 'id', description: 'Funnel ID' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiResponse({ status: 204, description: 'Funnel deleted successfully' })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async deleteFunnel(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.funnelService.deleteFunnel(id, req.user.id);
  }

  @Post(':id/generate-url')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Generate new public URL for funnel' })
  @ApiParam({ name: 'id', description: 'Funnel ID' })
  @ApiResponse({
    status: 200,
    description: 'New URL generated successfully',
    type: FunnelResponse,
  })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async generateNewUrl(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelResponse> {
    return this.funnelService.generateNewUrl(id, req.user.id);
  }

  @Get(':id/analytics')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get funnel analytics' })
  @ApiParam({ name: 'id', description: 'Funnel ID' })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'Start date for analytics',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: 'End date for analytics',
  })
  @ApiResponse({
    status: 200,
    description: 'Analytics retrieved successfully',
    type: FunnelAnalyticsResponse,
  })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFunnelAnalytics(
    @Param('id') id: string,
    @Query() query: FunnelAnalyticsQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FunnelAnalyticsResponse> {
    return this.funnelService.getFunnelAnalytics(
      id,
      req.user.id,
      query.startDate,
      query.endDate,
    );
  }

  @Get(':id/export')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Export funnel data' })
  @ApiParam({ name: 'id', description: 'Funnel ID' })
  @ApiQuery({
    name: 'format',
    required: true,
    enum: ['json', 'pdf'],
    description: 'Export format',
  })
  @ApiResponse({ status: 200, description: 'Funnel exported successfully' })
  @ApiResponse({ status: 404, description: 'Funnel not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async exportFunnel(
    @Param('id') id: string,
    @Query() query: ExportFunnelDto,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const data = await this.funnelService.exportFunnel(
      id,
      req.user.id,
      query.format,
    );

    if (query.format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="funnel-${id}.json"`,
      );
      return res.send(JSON.stringify(data, null, 2));
    }

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="funnel-${id}.${query.format}"`,
    );
    return res.send(data);
  }

  @Post('upload/image')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @UseInterceptors(FileInterceptor('image'))
  @ApiOperation({ summary: 'Upload image for funnel component' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Image uploaded successfully',
    schema: {
      type: 'object',
      properties: {
        imageUrl: { type: 'string' },
      },
    },
  })
  async uploadFunnelImage(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB
          new FileTypeValidator({
            fileType: /^image\/(jpeg|jpg|png|gif|webp)$/,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ imageUrl: string }> {
    return this.funnelService.uploadFunnelImage(file, req.user.id);
  }
}
