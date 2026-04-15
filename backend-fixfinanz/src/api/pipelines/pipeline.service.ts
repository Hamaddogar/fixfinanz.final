import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreatePipelineDto, UpdatePipelineDto } from './dto/pipeline.dto';
import { IPipeline } from '@api/types/pipeline.types';
import { v4 as uuidv4 } from 'uuid';
import { PipelineFilterDto } from './dto/pipeline-filter.dto';

@Injectable()
export class PipelineService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  /**
   * Get user role to apply pipeline filtering
   */
  private async getUserRole(userId: string): Promise<string | null> {
    const { data, error } = await this.supabase
      .from('users')
      .select('role')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching user role:', error);
      return null;
    }

    return data?.role || null;
  }

  async getPipelines(
    userId: string,
    filters?: PipelineFilterDto,
  ): Promise<IPipeline[]> {
    // Get user role to apply filtering
    const userRole = await this.getUserRole(userId);

    let query = this.supabase
      .from('pipelines')
      .select(
        `
        *, 
        stages!inner(*)
      `,
      )
      .eq('user_id', userId)
      .eq('stages.is_deleted', false); // Filter out deleted stages

    // Only admins can see Agency pipelines
    if (userRole && userRole !== 'admin') {
      query = query.neq('type', 'agency');
    }

    // Financial Advisors should NOT see Lead Pool pipelines
    if (
      userRole &&
      (userRole === 'financial-advisor' || userRole.endsWith('financial-advisor'))
    ) {
      query = query.neq('type', 'leadpool');
    }

    if (filters) {
      if (filters.type) {
        query = query.eq('type', filters.type);
      }
      if (filters.source) {
        query = query.eq('source', filters.source);
      }
      if (filters.company_id) {
        query = query.eq('company_id', filters.company_id);
      }
    }

    const { data, error } = await query.order('created_at', {
      ascending: false,
    });

    if (error) {
      throw error;
    }

    return data;
  }

  async getPipeline(id: string, userId: string): Promise<IPipeline> {
    const { data, error } = await this.supabase
      .from('pipelines')
      .select('*, stages(*)')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error) throw new NotFoundException('Pipeline not found');
    return data;
  }

  async getPipelinesByUser(
    userId: string,
    requesterRole?: string | null,
  ): Promise<IPipeline[]> {
    // IMPORTANT: visibility rules must be based on the REQUESTING user's role,
    // not the target user's role.
    const roleForVisibility =
      requesterRole ?? (await this.getUserRole(userId)) ?? null;

    let query = this.supabase
      .from('pipelines')
      .select('*, stages(*)')
      .eq('user_id', userId);

    // Only admins can see Agency pipelines
    if (roleForVisibility && roleForVisibility !== 'admin') {
      query = query.neq('type', 'agency');
    }

    // Financial Advisors should NOT see Lead Pool pipelines
    if (
      roleForVisibility &&
      (roleForVisibility === 'financial-advisor' ||
        roleForVisibility.endsWith('financial-advisor'))
    ) {
      query = query.neq('type', 'leadpool');
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw new NotFoundException('No pipelines found for this user');
    return data;
  }

  async createPipeline(
    userId: string,
    dto: CreatePipelineDto,
  ): Promise<IPipeline> {
    const slug = uuidv4();
    const { data, error } = await this.supabase
      .from('pipelines')
      .insert([{ ...dto, user_id: userId, slug }])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updatePipeline(
    id: string,
    userId: string,
    dto: UpdatePipelineDto,
  ): Promise<IPipeline> {
    const { data, error } = await this.supabase
      .from('pipelines')
      .update(dto)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deletePipeline(id: string, userId: string): Promise<void> {
    const { error } = await this.supabase
      .from('pipelines')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;
  }
}
