import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { UserPhoneDto } from './dto/user-phone.dto';
import { UserPhone } from './types/user-phone.types';

@Injectable()
export class UserPhoneService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async create(createUserPhoneDto: UserPhoneDto): Promise<UserPhone> {
    const { data, error } = await this.supabase
      .from('user_phone')
      .insert({
        user_id: createUserPhoneDto.userId,
        phone: createUserPhoneDto.phone,
        type: createUserPhoneDto.type,
        verified: createUserPhoneDto.verified || false,
        is_deleted: createUserPhoneDto.isDeleted || false,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async findAll(): Promise<UserPhone[]> {
    const { data, error } = await this.supabase
      .from('user_phone')
      .select('*')
      .eq('is_deleted', false);

    if (error) throw error;
    return data;
  }

  async findOne(id: string): Promise<UserPhone> {
    const { data, error } = await this.supabase
      .from('user_phone')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', false)
      .single();

    if (error) throw error;
    if (!data)
      throw new NotFoundException(`User phone with ID ${id} not found`);
    return data;
  }

  async findByUserId(userId: string): Promise<UserPhone[]> {
    const { data, error } = await this.supabase
      .from('user_phone')
      .select('*')
      .eq('user_id', userId)
      .eq('is_deleted', false);

    if (error) throw error;
    return data;
  }

  async update(
    id: string,
    updateUserPhoneDto: UserPhoneDto,
  ): Promise<UserPhone> {
    const { data: existingPhone } = await this.supabase
      .from('user_phone')
      .select('*')
      .eq('id', id)
      .single();

    if (!existingPhone) {
      throw new NotFoundException(`User phone with ID ${id} not found`);
    }

    const { data, error } = await this.supabase
      .from('user_phone')
      .update({
        phone: updateUserPhoneDto.phone,
        type: updateUserPhoneDto.type,
        verified: updateUserPhoneDto.verified,
        is_deleted: updateUserPhoneDto.isDeleted,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async verifyPhone(id: string): Promise<UserPhone> {
    const { data, error } = await this.supabase
      .from('user_phone')
      .update({ verified: true })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    if (!data)
      throw new NotFoundException(`User phone with ID ${id} not found`);
    return data;
  }

  async softDelete(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('user_phone')
      .update({ is_deleted: true })
      .eq('id', id);

    if (error) throw error;
  }

  async hardDelete(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('user_phone')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
}
