import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreateStageDto, UpdateStageDto } from './dto/stage.dto';
import { IStage } from '@api/types/stage.types';

@Injectable()
export class StageService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  private async getPipeline(pipelineId: string, userId: string): Promise<void> {
    const { data, error } = await this.supabase
      .from('pipelines')
      .select('id')
      .eq('id', pipelineId)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .single();

    if (error || !data)
      throw new NotFoundException('Pipeline not found or access denied');
  }

  // Stages
  async getStages(pipelineId: string, userId?: string): Promise<IStage[]> {
    const { data, error } = await this.supabase
      .from('stages')
      .select('*')
      .eq('pipeline_id', pipelineId)
      .eq('is_deleted', false)
      .order('position', { ascending: true });

    if (error) throw error;
    return data;
  }

  async getStage(id: string, userId: string): Promise<IStage> {
    const { data, error } = await this.supabase
      .from('stages')
      .select('*')
      .eq('pipeline_id', id)
      .single();

    if (error) throw new NotFoundException('Stage not found');
    return data;
  }

  async createStage(userId: string, dto: CreateStageDto): Promise<IStage> {
    // First verify the user owns the pipeline
    await this.getPipeline(dto.pipeline_id, userId);

    // Get the highest position if not provided
    if (!dto.position) {
      const { data: stages } = await this.supabase
        .from('stages')
        .select('position')
        .eq('pipeline_id', dto.pipeline_id)
        .eq('is_deleted', false)
        .order('position', { ascending: false })
        .limit(1);

      dto.position =
        stages && stages.length > 0 ? (stages[0].position || 0) + 1 : 0;
    }

    const { data, error } = await this.supabase
      .from('stages')
      .insert([
        {
          ...dto,
          is_deleted: false,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async createStageForPipeline(dto: CreateStageDto): Promise<IStage> {
    // Skip ownership verification for admin operations
    // Get the highest position if not provided
    if (!dto.position) {
      const { data: stages } = await this.supabase
        .from('stages')
        .select('position')
        .eq('pipeline_id', dto.pipeline_id)
        .eq('is_deleted', false)
        .order('position', { ascending: false })
        .limit(1);

      dto.position =
        stages && stages.length > 0 ? (stages[0].position || 0) + 1 : 0;
    }

    const { data, error } = await this.supabase
      .from('stages')
      .insert([
        {
          ...dto,
          is_deleted: false,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateStage(
    id: string,
    userId: string,
    dto: UpdateStageDto,
  ): Promise<IStage> {
    // First verify the user owns the pipeline
    // await this.getPipeline(dto.pipeline_id, userId);

    const { data, error } = await this.supabase
      .from('stages')
      .update(dto)
      .eq('id', id)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteStage(id: string, userId: string): Promise<void> {
    // First get the stage to verify ownership
    // await this.getStage(id, userId);

    const { error } = await this.supabase
      .from('stages')
      .update({ is_deleted: true })
      .eq('id', id)
      .eq('is_deleted', false);

    if (error) throw error;
  }

  async reorderStages(
    pipelineId: string,
    stageIds: string[],
    userId: string,
  ): Promise<IStage[]> {
    // NOTE: Do NOT enforce pipeline ownership here.
    // This endpoint is used by both advisors and admins via the UI,
    // and pipelines may belong to a different user than the actor.
    // We simply reorder stages that belong to the given pipeline.

    if (!stageIds || stageIds.length === 0) {
      return this.getStages(pipelineId, userId);
    }

    // Update each stage position based on its index in the array
    for (let index = 0; index < stageIds.length; index++) {
      const id = stageIds[index];

      const { error } = await this.supabase
        .from('stages')
        .update({ position: index })
        .eq('id', id)
        .eq('pipeline_id', pipelineId)
        .eq('is_deleted', false);

      if (error) {
        throw error;
      }
    }

    // Return the updated, ordered list of stages
    return this.getStages(pipelineId, userId);
  }
}
