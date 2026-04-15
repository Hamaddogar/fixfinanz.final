import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { UserAddressDto } from './dto/user-address.dto';
import { UserAddress } from './types/user-address.types';

@Injectable()
export class UserAddressService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async create(createUserAddressDto: UserAddressDto): Promise<UserAddress> {
    const { data, error } = await this.supabase
      .from('user_address')
      .insert({
        user_id: createUserAddressDto.userId,
        lat: createUserAddressDto.lat,
        lng: createUserAddressDto.lng,
        address: createUserAddressDto.address,
        city: createUserAddressDto.city,
        postal_code: createUserAddressDto.postal_code,
        state: createUserAddressDto.state,
        country: createUserAddressDto.country,
        is_deleted: createUserAddressDto.isDeleted || false,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async findAll(): Promise<UserAddress[]> {
    const { data, error } = await this.supabase
      .from('user_address')
      .select('*')
      .eq('is_deleted', false);

    if (error) throw error;
    return data;
  }

  async findOne(id: string): Promise<UserAddress> {
    const { data, error } = await this.supabase
      .from('user_address')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', false)
      .maybeSingle();

    if (error) throw error;
    if (!data)
      throw new NotFoundException(`User address with ID ${id} not found`);
    return data;
  }

  async findByUserId(userId: string): Promise<UserAddress[]> {
    const { data, error } = await this.supabase
      .from('user_address')
      .select('*')
      .eq('user_id', userId)
      .eq('is_deleted', false);

    if (error) throw error;
    return data || [];
  }

  async update(
    id: string,
    updateUserAddressDto: UserAddressDto,
  ): Promise<UserAddress> {
    const { data: existingAddress } = await this.supabase
      .from('user_address')
      .select('*')
      .eq('id', id)
      .single();

    if (!existingAddress) {
      throw new NotFoundException(`User address with ID ${id} not found`);
    }

    const { data, error } = await this.supabase
      .from('user_address')
      .update({
        lat: updateUserAddressDto.lat,
        lng: updateUserAddressDto.lng,
        address: updateUserAddressDto.address,
        city: updateUserAddressDto.city,
        postal_code: updateUserAddressDto.postal_code,
        state: updateUserAddressDto.state,
        country: updateUserAddressDto.country,
        is_deleted: updateUserAddressDto.isDeleted,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async softDelete(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('user_address')
      .update({ is_deleted: true })
      .eq('id', id);

    if (error) throw error;
  }

  async hardDelete(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('user_address')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
}
