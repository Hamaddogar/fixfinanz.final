import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { UserEmailDto } from './dto/user-email.dto';
import { UserEmail } from './types/user-email.types';

@Injectable()
export class UserEmailService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async create(createUserEmailDto: UserEmailDto): Promise<UserEmail> {
    const { data, error } = await this.supabase
      .from('user_email')
      .insert({
        user_id: createUserEmailDto.userId,
        email: createUserEmailDto.email,
        type: createUserEmailDto.type,
        verified: createUserEmailDto.verified || false,
        is_deleted: createUserEmailDto.isDeleted || false,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async findAll(): Promise<UserEmail[]> {
    const { data, error } = await this.supabase
      .from('user_email')
      .select('*')
      .eq('is_deleted', false);

    if (error) throw error;
    return data;
  }

  async findOne(id: string): Promise<UserEmail> {
    const { data, error } = await this.supabase
      .from('user_email')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', false)
      .single();

    if (error) throw error;
    if (!data)
      throw new NotFoundException(`User email with ID ${id} not found`);
    return data;
  }

  async findByUserId(userId: string): Promise<UserEmail[]> {
    const { data, error } = await this.supabase
      .from('user_email')
      .select('*')
      .eq('user_id', userId)
      .eq('is_deleted', false);

    if (error) throw error;
    return data;
  }

  async update(
    id: string,
    updateUserEmailDto: UserEmailDto,
  ): Promise<UserEmail> {
    const { data: existingEmail } = await this.supabase
      .from('user_email')
      .select('*')
      .eq('id', id)
      .single();

    if (!existingEmail) {
      throw new NotFoundException(`User email with ID ${id} not found`);
    }

    const { data, error } = await this.supabase
      .from('user_email')
      .update({
        email: updateUserEmailDto.email,
        type: updateUserEmailDto.type,
        verified: updateUserEmailDto.verified,
        is_deleted: updateUserEmailDto.isDeleted,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async verifyEmail(id: string): Promise<UserEmail> {
    const { data, error } = await this.supabase
      .from('user_email')
      .update({ verified: true })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    if (!data)
      throw new NotFoundException(`User email with ID ${id} not found`);
    return data;
  }

  async softDelete(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('user_email')
      .update({ is_deleted: true })
      .eq('id', id);

    if (error) throw error;
  }

  async hardDelete(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('user_email')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
}
