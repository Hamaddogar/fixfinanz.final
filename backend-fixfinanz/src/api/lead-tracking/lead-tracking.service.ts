import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { LeadTrackingDto } from './dto/lead-tracking.dto';
import { LeadTracking } from '@api/types/lead-tracking.types';
import { LeadActivity } from './types/lead-activity.enum';

@Injectable()
export class LeadTrackingService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async create(createLeadTrackingDto: LeadTrackingDto): Promise<LeadTracking> {
    const { data, error } = await this.supabase
      .from('lead_tracking')
      .insert({
        user_id: createLeadTrackingDto.userId,
        activity: createLeadTrackingDto.activity,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async findAll(): Promise<LeadTracking[]> {
    const { data, error } = await this.supabase
      .from('lead_tracking')
      .select('*');

    if (error) throw error;
    return data;
  }

  async findOne(id: string): Promise<LeadTracking> {
    const { data, error } = await this.supabase
      .from('lead_tracking')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    if (!data)
      throw new NotFoundException(
        `Lead tracking record with ID ${id} not found`,
      );
    return data;
  }

  async findByUserId(userId: string): Promise<LeadTracking[]> {
    const { data, error } = await this.supabase
      .from('lead_tracking')
      .select('*')
      .eq('user_id', userId);

    if (error) throw error;
    return data;
  }

  async findByActivity(activity: LeadActivity): Promise<LeadTracking[]> {
    const { data, error } = await this.supabase
      .from('lead_tracking')
      .select('*')
      .eq('activity', activity);

    if (error) throw error;
    return data;
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('lead_tracking')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
}
