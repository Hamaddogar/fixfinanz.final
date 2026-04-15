import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import {
  CreateSupportCategoryDto,
  UpdateSupportCategoryDto,
} from './dto/support-category.dto';
import { ISupportCategory } from '@api/types/support-category.types';
import { slugify } from 'src/utils/slugify';

@Injectable()
export class SupportCategoryService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getCategories(userId: string): Promise<ISupportCategory[]> {
    const { data, error } = await this.supabase
      .from('support_categories')
      .select('*')
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .order('name', { ascending: true });

    if (error) throw error;
    return data;
  }

  async getCategory(id: string, userId: string): Promise<ISupportCategory> {
    const { data, error } = await this.supabase
      .from('support_categories')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .single();

    if (error) throw new NotFoundException('Support category not found');
    return data;
  }

  async createCategory(
    userId: string,
    dto: CreateSupportCategoryDto,
  ): Promise<ISupportCategory> {
    const slug = slugify(dto.name);
    const { data, error } = await this.supabase
      .from('support_categories')
      .insert([
        {
          ...dto,
          slug,
          user_id: userId,
          is_deleted: false,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateCategory(
    id: string,
    userId: string,
    dto: UpdateSupportCategoryDto,
  ): Promise<ISupportCategory> {
    // First verify the category exists and belongs to the user
    await this.getCategory(id, userId);

    const updateData: any = { ...dto };
    if (dto.name) {
      updateData.slug = slugify(dto.name);
    }

    const { data, error } = await this.supabase
      .from('support_categories')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteCategory(id: string, userId: string): Promise<void> {
    // First verify the category exists and belongs to the user
    await this.getCategory(id, userId);

    const { error } = await this.supabase
      .from('support_categories')
      .update({ is_deleted: true })
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false);

    if (error) throw error;
  }
}
