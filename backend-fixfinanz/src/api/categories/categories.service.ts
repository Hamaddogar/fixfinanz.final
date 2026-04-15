import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { ConfigService } from '@nestjs/config';
import { ICategory } from '@api/types/category.types';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CategoriesService {
  private supabase: SupabaseClient;
  private readonly AVATAR_BUCKET = 'categories';
  private readonly ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/svg+xml',
  ];
  private readonly MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = new SupabaseClient(supabaseUrl, supabaseServiceKey);
  }

  async getAllCategories(): Promise<ICategory[]> {
    const { data, error } = await this.supabase
      .from('categories')
      .select('*')
      .is('deleted_at', null)
      .order('sort_order', { ascending: true });

    if (error) throw error;
    return data;
  }

  async getCategoryById(id: string): Promise<ICategory> {
    const { data, error } = await this.supabase
      .from('categories')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (error || !data) {
      if (
        error?.message?.includes('multiple') ||
        error?.message?.includes('no rows')
      ) {
        throw new NotFoundException(`Category with ID ${id} not found`);
      }
      throw error || new NotFoundException(`Category with ID ${id} not found`);
    }
    return data;
  }

  async createCategory(
    userId: string,
    name: string,
    description: string,
    file: Express.Multer.File,
  ): Promise<ICategory> {
    // Validate file
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!this.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Invalid file type. Only JPEG, PNG, and WebP are allowed',
      );
    }

    if (file.size > this.MAX_FILE_SIZE) {
      throw new BadRequestException('File size too large. Maximum size is 5MB');
    }

    // Generate unique filename
    const fileExt = path.extname(file.originalname);
    const fileName = `${uuidv4()}${fileExt}`;
    const filePath = `categories/${userId}/${fileName}`;

    try {
      // Upload to Supabase Storage
      const { data: uploadData, error: uploadError } =
        await this.supabase.storage
          .from(this.AVATAR_BUCKET)
          .upload(filePath, file.buffer, {
            contentType: file.mimetype,
            upsert: true,
          });

      if (uploadError) {
        throw new BadRequestException(
          'Failed to upload file: ' + uploadError.message,
        );
      }

      // Get public URL
      const { data: urlData } = this.supabase.storage
        .from(this.AVATAR_BUCKET)
        .getPublicUrl(filePath);

      // Determine next sort order (append to end)
      const { data: maxRow, error: maxErr } = await this.supabase
        .from('categories')
        .select('sort_order')
        .is('deleted_at', null)
        .order('sort_order', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (maxErr) throw maxErr;

      const nextSortOrder =
        typeof maxRow?.sort_order === 'number' ? maxRow.sort_order + 1 : 1;

      // Create category in database
      const { data, error } = await this.supabase
        .from('categories')
        .insert([
          {
            name,
            description,
            user_id: userId,
            image: urlData.publicUrl,
            sort_order: nextSortOrder,
          },
        ])
        .select()
        .single();

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      throw error;
    }
  }

  async updateCategory(
    id: string,
    userId: string,
    name?: string,
    description?: string,
    file?: Express.Multer.File,
  ): Promise<ICategory> {
    // Categories are standardized (global). Allow ADMIN icon updates regardless of user_id.
    const { data: existingCategory, error: existingError } = await this.supabase
      .from('categories')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (existingError || !existingCategory) {
      throw new NotFoundException('Category not found');
    }

    // Do not allow renaming/changing description of standardized categories.
    if (name && name !== existingCategory.name) {
      throw new BadRequestException(
        'Category name is standardized and cannot be changed.',
      );
    }

    if (
      description !== undefined &&
      description !== null &&
      description !== existingCategory.description
    ) {
      throw new BadRequestException(
        'Category description is standardized and cannot be changed.',
      );
    }

    // Prepare update data (icon only)
    const updateData: any = {};

    // Handle file upload if provided
    if (file) {
      // Validate file
      if (!this.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        throw new BadRequestException(
          'Invalid file type. Only JPEG, PNG, and WebP are allowed',
        );
      }

      if (file.size > this.MAX_FILE_SIZE) {
        throw new BadRequestException(
          'File size too large. Maximum size is 5MB',
        );
      }

      // Generate unique filename
      const fileExt = path.extname(file.originalname);
      const fileName = `${uuidv4()}${fileExt}`;
      const filePath = `categories/${userId}/${fileName}`;

      try {
        // Upload to Supabase Storage
        const { data: uploadData, error: uploadError } =
          await this.supabase.storage
            .from(this.AVATAR_BUCKET)
            .upload(filePath, file.buffer, {
              contentType: file.mimetype,
              upsert: true,
            });

        if (uploadError) {
          throw new BadRequestException(
            'Failed to upload file: ' + uploadError.message,
          );
        }

        // Get public URL
        const { data: urlData } = this.supabase.storage
          .from(this.AVATAR_BUCKET)
          .getPublicUrl(filePath);

        // Add image URL to update data
        updateData.image = urlData.publicUrl;
      } catch (error) {
      throw new BadRequestException('Failed to upload file');
    }
  }

  // Update category in database
  const { data, error } = await this.supabase
      .from('categories')
      .update(updateData)
      .eq('id', id)
      .is('deleted_at', null)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async deleteCategory(id: string, userId: string): Promise<void> {
    const { error } = await this.supabase
      .from('categories')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .is('deleted_at', null);

    if (error) {
      if (
        error.message.includes('multiple') ||
        error.message.includes('no rows')
      ) {
        throw new NotFoundException(`Category with ID ${id} not found`);
      }
      throw error;
    }
  }
}
