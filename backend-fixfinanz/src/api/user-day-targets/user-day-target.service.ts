import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import {
  CreateUserDayTargetDto,
  UpdateUserDayTargetDto,
} from './dto/user-day-target.dto';
import { IUserDayTarget } from '@api/types/user-day-target.types';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class UserDayTargetService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getUserDayTargets(userId: string): Promise<IUserDayTarget[]> {
    const { data, error } = await this.supabase
      .from('user_day_targets')
      .select('*')
      .eq('user_id', userId)
      .eq('is_deleted', false);

    if (error) throw error;
    return data;
  }

  async getUserDayTarget(id: string): Promise<IUserDayTarget> {
    const { data, error } = await this.supabase
      .from('user_day_targets')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', false)
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('User day target not found');
    return data;
  }

  async createUserDayTarget(
    dto: CreateUserDayTargetDto,
  ): Promise<IUserDayTarget> {
    const { data, error } = await this.supabase
      .from('user_day_targets')
      .insert({
        ...dto,
        id: uuidv4(),
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateUserDayTarget(
    id: string,
    dto: UpdateUserDayTargetDto,
  ): Promise<IUserDayTarget> {
    const { data, error } = await this.supabase
      .from('user_day_targets')
      .update(dto)
      .eq('id', id)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('User day target not found');
    return data;
  }

  async deleteUserDayTarget(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('user_day_targets')
      .update({ is_deleted: true })
      .eq('id', id)
      .eq('is_deleted', false);

    if (error) throw error;
  }
}
