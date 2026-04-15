import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateLeadActivityDto } from './dto/create-lead-activity.dto';
import { UpdateLeadActivityDto } from './dto/update-lead-activity.dto';
import { ILeadActivity } from './types/lead-activity.types';
import { SupabaseClient } from '@supabase/supabase-js';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class LeadActivityService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = new SupabaseClient(supabaseUrl, supabaseServiceKey);
  }

  async create(
    createLeadActivityDto: CreateLeadActivityDto,
    userId: string,
  ): Promise<ILeadActivity> {
    const { data, error } = await this.supabase
      .from('lead_activities')
      .insert({ ...createLeadActivityDto, user_id: userId })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async findAll(customerId?: string): Promise<ILeadActivity[]> {
    let query = this.supabase
      .from('lead_activities')
      .select(
        `
        *,
        customer_id(*),
        stage:stages!lead_activities_stage_id_fkey(*),
        user_id(*)
      `,
      )
      .is('deleted_at', null);

    if (customerId) {
      query = query.eq('customer_id', customerId);
    }

    const { data, error } = await query.order('created_at', {
      ascending: false,
    });

    if (error) {
      throw error;
    }

    return data;
  }

  async findOne(id: string): Promise<ILeadActivity> {
    const { data, error } = await this.supabase
      .from('lead_activities')
      .select(
        `
        *,
        customer_id(*),
        stage:stages!lead_activities_stage_id_fkey(*),
        user_id(*)
      `,
      )
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (error) {
      throw error;
    }

    if (!data) {
      throw new NotFoundException(`Lead activity with ID ${id} not found`);
    }

    return data;
  }

  async update(
    id: string,
    updateLeadActivityDto: UpdateLeadActivityDto,
  ): Promise<ILeadActivity> {
    const { data, error } = await this.supabase
      .from('lead_activities')
      .update(updateLeadActivityDto)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    if (!data) {
      throw new NotFoundException(`Lead activity with ID ${id} not found`);
    }

    return data;
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('lead_activities')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      throw error;
    }
  }
}
