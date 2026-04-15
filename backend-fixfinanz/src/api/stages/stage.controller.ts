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
  ParseUUIDPipe, // Add this import
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiParam, // Add this import
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { StageService } from './stage.service';
import { CreateStageDto, UpdateStageDto, ReorderStagesDto } from './dto/stage.dto';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { IStage } from '@api/types/stage.types';
import { StageResponse } from '@api/types/stage.types';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';

@ApiTags('Stage')
@Controller('stage')
@UseGuards(AuthGuard, RolesGuard)
@Roles(
  UserRole.ADMIN,
  UserRole.FINANCE_ADVISOR,
  UserRole.PREMIUM_FINANCE_ADVISOR,
  UserRole.FREE_FINANCE_ADVISOR,
  UserRole.AGENCY_FINANCE_ADVISOR,
)
@ApiBearerAuth('access-token')
export class StageController {
  constructor(private readonly stageService: StageService) {}

  @Get('pipelines/:pipelineId')
  @ApiOperation({ summary: 'Get all stages for a pipeline' })
  @ApiResponse({
    status: 200,
    description: 'Stages retrieved successfully',
    type: [StageResponse],
  })
  async getStages(
    @Param('pipelineId') pipelineId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<IStage[]> {
    return this.stageService.getStages(pipelineId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific stage' })
  @ApiResponse({
    status: 200,
    description: 'Stage retrieved successfully',
    type: StageResponse,
  })
  async getStage(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<IStage> {
    return this.stageService.getStage(id, req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new stage' })
  @ApiResponse({
    status: 201,
    description: 'Stage created successfully',
    type: StageResponse,
  })
  async createStage(
    @Body() dto: CreateStageDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IStage> {
    return this.stageService.createStage(req.user.id, dto);
  }

  @Post('for-pipeline/:pipelineId')
  @ApiOperation({
    summary: 'Create a new stage for a specific pipeline (admin)',
  })
  @ApiParam({ name: 'pipelineId', description: 'Target pipeline ID' })
  @ApiResponse({
    status: 201,
    description: 'Stage created successfully for specified pipeline',
    type: StageResponse,
  })
  async createStageForPipeline(
    @Param('pipelineId', ParseUUIDPipe) pipelineId: string,
    @Body() dto: Omit<CreateStageDto, 'pipeline_id'>, // Remove pipeline_id from DTO since it's in the URL
    @Req() req: AuthenticatedRequest,
  ): Promise<IStage> {
    // Create the full DTO with pipeline_id from URL
    const stageDto: CreateStageDto = {
      ...dto,
      pipeline_id: pipelineId,
    };

    return this.stageService.createStageForPipeline(stageDto);
  }

  @Post('pipelines/:pipelineId/reorder')
  @ApiOperation({ summary: 'Reorder stages within a pipeline' })
  @ApiResponse({
    status: 200,
    description: 'Stages reordered successfully',
    type: [StageResponse],
  })
  async reorderStages(
    @Param('pipelineId') pipelineId: string,
    @Body() dto: ReorderStagesDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IStage[]> {
    return this.stageService.reorderStages(pipelineId, dto.stageIds, req.user.id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a stage' })
  @ApiResponse({
    status: 200,
    description: 'Stage updated successfully',
    type: StageResponse,
  })
  async updateStage(
    @Param('id') id: string,
    @Body() dto: UpdateStageDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IStage> {
    return this.stageService.updateStage(id, req.user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a stage' })
  @ApiResponse({
    status: 200,
    description: 'Stage deleted successfully',
  })
  async deleteStage(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    return this.stageService.deleteStage(id, req.user.id);
  }
}
