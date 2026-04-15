import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
  Query,
  ParseUUIDPipe,
  ForbiddenException, // Add this import
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiQuery,
  ApiParam, // Add this import
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { PipelineService } from './pipeline.service';
import { CreatePipelineDto, UpdatePipelineDto } from './dto/pipeline.dto';
import {
  IPipeline,
  PipelineResponse,
  PipelineType,
  PipelineSource,
} from '@api/types/pipeline.types';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';
import { isFinancialAdvisorRole } from '@api/types/role-helpers';
import { PipelineFilterDto } from './dto/pipeline-filter.dto';

@ApiTags('Pipeline')
@Controller('pipeline')
@UseGuards(AuthGuard, RolesGuard)
@Roles(
  UserRole.ADMIN,
  UserRole.FINANCE_ADVISOR,
  UserRole.PREMIUM_FINANCE_ADVISOR,
  UserRole.FREE_FINANCE_ADVISOR,
  UserRole.AGENCY_FINANCE_ADVISOR,
)
@ApiBearerAuth('access-token')
export class PipelineController {
  constructor(private readonly pipelineService: PipelineService) {}

  @Get()
  @ApiOperation({ summary: 'Get all pipelines for the user' })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: PipelineType,
    description: 'Filter by pipeline type',
  })
  @ApiQuery({
    name: 'source',
    required: false,
    enum: PipelineSource,
    description: 'Filter by pipeline source',
  })
  @ApiQuery({
    name: 'company_id',
    required: false,
    description: 'Filter by company ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Pipelines retrieved successfully',
    type: [PipelineResponse],
  })
  async getPipelines(
    @Req() req: AuthenticatedRequest,
    @Query('type') type?: PipelineType,
    @Query('source') source?: PipelineSource,
    @Query('company_id') company_id?: string,
  ): Promise<IPipeline[]> {
    const filters: PipelineFilterDto = {
      type,
      source,
      company_id,
    };
    return this.pipelineService.getPipelines(req.user.id, filters);
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get all pipelines for a specific user' })
  @ApiParam({ name: 'userId', description: 'Target user ID' })
  @ApiResponse({
    status: 200,
    description: 'Pipelines retrieved successfully',
    type: [PipelineResponse],
  })
  async getPipelinesByUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<IPipeline[]> {
    return this.pipelineService.getPipelinesByUser(userId, req.user.role);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific pipeline' })
  @ApiParam({ name: 'id', description: 'Pipeline ID' })
  @ApiResponse({
    status: 200,
    description: 'Pipeline retrieved successfully',
    type: PipelineResponse,
  })
  async getPipeline(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<IPipeline> {
    return this.pipelineService.getPipeline(id, req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new pipeline' })
  @ApiResponse({
    status: 201,
    description: 'Pipeline created successfully',
    type: PipelineResponse,
  })
  async createPipeline(
    @Body() dto: CreatePipelineDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IPipeline> {
    // Prevent any financial advisor role from creating Meta pipelines
    if (
      isFinancialAdvisorRole(req.user.role) &&
      dto.type === PipelineType.META
    ) {
      throw new ForbiddenException(
        'Financial advisors are not allowed to create Meta pipelines',
      );
    }

    // Prevent any financial advisor role from creating Lead Pool pipelines
    if (
      isFinancialAdvisorRole(req.user.role) &&
      dto.type === PipelineType.LEADPOOL
    ) {
      throw new ForbiddenException(
        'Financial advisors are not allowed to create Lead Pool pipelines',
      );
    }

    // Agency pipelines can only be created by ADMIN
    if (dto.type === PipelineType.AGENCY && req.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Only admins are allowed to create Agency pipelines',
      );
    }

    return this.pipelineService.createPipeline(req.user.id, dto);
  }

  @Post('for-user/:userId')
  @ApiOperation({ summary: 'Create a new pipeline for a specific user' })
  @ApiParam({ name: 'userId', description: 'Target user ID' })
  @ApiResponse({
    status: 201,
    description: 'Pipeline created successfully for specified user',
    type: PipelineResponse,
  })
  async createPipelineForUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: CreatePipelineDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IPipeline> {
    // Prevent any financial advisor role from creating Meta pipelines
    if (
      isFinancialAdvisorRole(req.user.role) &&
      dto.type === PipelineType.META
    ) {
      throw new ForbiddenException(
        'Financial advisors are not allowed to create Meta pipelines',
      );
    }

    // Prevent any financial advisor role from creating Lead Pool pipelines
    if (
      isFinancialAdvisorRole(req.user.role) &&
      dto.type === PipelineType.LEADPOOL
    ) {
      throw new ForbiddenException(
        'Financial advisors are not allowed to create Lead Pool pipelines',
      );
    }

    // Agency pipelines can only be created by ADMIN
    if (dto.type === PipelineType.AGENCY && req.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Only admins are allowed to create Agency pipelines',
      );
    }

    return this.pipelineService.createPipeline(userId, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a pipeline' })
  @ApiParam({ name: 'id', description: 'Pipeline ID' })
  @ApiResponse({
    status: 200,
    description: 'Pipeline updated successfully',
    type: PipelineResponse,
  })
  async updatePipeline(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePipelineDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IPipeline> {
    return this.pipelineService.updatePipeline(id, req.user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a pipeline' })
  @ApiParam({ name: 'id', description: 'Pipeline ID' })
  @ApiResponse({
    status: 200,
    description: 'Pipeline deleted successfully',
  })
  async deletePipeline(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    return this.pipelineService.deletePipeline(id, req.user.id);
  }
}
