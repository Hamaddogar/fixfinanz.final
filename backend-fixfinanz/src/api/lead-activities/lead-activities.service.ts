import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreateLeadActivityDto } from './dto/create-lead-activity.dto';

@Injectable()
export class LeadActivitiesService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey = this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async create(createLeadActivityDto: CreateLeadActivityDto): Promise<any> {
    console.log('Attempting to insert lead activity:', createLeadActivityDto);
    
    const { data, error } = await this.supabase
      .from('lead_activities')
      .insert([createLeadActivityDto])
      .select()
      .single();

    if (error) {
      console.error('Supabase error details:', JSON.stringify(error, null, 2));
      throw error;
    }
    
    console.log('Successfully created activity:', data);
    return data;
  }

  async findAll(): Promise<any[]> {
    const { data, error } = await this.supabase
      .from('lead_activities')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async findByUserId(userId: string): Promise<any[]> {
    const { data, error } = await this.supabase
      .from('lead_activities')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async findOne(id: string): Promise<any> {
    const { data, error } = await this.supabase
      .from('lead_activities')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      throw new NotFoundException(`Lead activity with ID ${id} not found`);
    }

    return data;
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('lead_activities')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
}
