import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { IAdvisorSocial } from '@api/types/advisor-social.types';
import { CreateAdvisorSocialDto } from './dto/create-advisor-social.dto';
import { UpdateAdvisorSocialDto } from './dto/update-advisor-social.dto';
import { AdvisorSocialResponseDto } from './dto/advisor-social-response.dto';

@Injectable()
export class AdvisorSocialService {
  private readonly logger = new Logger(AdvisorSocialService.name);
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async create(
    createAdvisorSocialDto: CreateAdvisorSocialDto,
  ): Promise<AdvisorSocialResponseDto> {
    try {
      // Check if social profile already exists for this user
      const { data: existingSocial, error: fetchError } = await this.supabase
        .from('advisor_social')
        .select('*')
        .eq('user_id', createAdvisorSocialDto.user_id)
        .maybeSingle();

      if (existingSocial) {
        throw new ConflictException(
          `Social profile already exists for user: ${createAdvisorSocialDto.user_id}`,
        );
      }

      const now = new Date().toISOString();

      // Create new advisor social profile
      const { data, error } = await this.supabase
        .from('advisor_social')
        .insert({
          ...createAdvisorSocialDto,
          created_at: now,
          updated_at: now,
        })
        .select()
        .single();

      if (error) {
        this.logger.error(
          `Error creating advisor social profile: ${error.message}`,
        );
        if (error.code === '23505') {
          throw new ConflictException(
            'A social profile with this information already exists',
          );
        }
        throw new InternalServerErrorException(
          'Failed to create advisor social profile',
        );
      }

      return data;
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      this.logger.error(
        `Unexpected error creating advisor social profile: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to create advisor social profile',
      );
    }
  }

  async findAll(): Promise<AdvisorSocialResponseDto[]> {
    try {
      const { data, error } = await this.supabase
        .from('advisor_social')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        this.logger.error(
          `Error fetching advisor social profiles: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to fetch advisor social profiles',
        );
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching advisor social profiles: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to fetch advisor social profiles',
      );
    }
  }

  async findOne(id: string): Promise<AdvisorSocialResponseDto> {
    try {
      const { data, error } = await this.supabase
        .from('advisor_social')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        this.logger.error(
          `Error fetching advisor social profile: ${error.message}`,
        );
        throw new NotFoundException(
          `Advisor social profile not found with ID: ${id}`,
        );
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching advisor social profile: ${error.message}`,
      );
      throw new NotFoundException(
        `Advisor social profile not found with ID: ${id}`,
      );
    }
  }

  async findByUserId(userId: string): Promise<AdvisorSocialResponseDto> {
    try {
      const { data, error } = await this.supabase
        .from('advisor_social')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        this.logger.error(
          `Error fetching advisor social profile by user ID: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to fetch advisor social profile',
        );
      }

      if (!data) {
        throw new NotFoundException(
          `Advisor social profile not found for user: ${userId}`,
        );
      }

      return data;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(
        `Unexpected error fetching advisor social profile by user ID: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to fetch advisor social profile',
      );
    }
  }

  async update(
    id: string,
    updateAdvisorSocialDto: UpdateAdvisorSocialDto,
  ): Promise<AdvisorSocialResponseDto> {
    try {
      // Check if social profile exists
      const { data: existingSocial, error: fetchError } = await this.supabase
        .from('advisor_social')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchError) {
        this.logger.error(
          `Error fetching advisor social profile: ${fetchError.message}`,
        );
        throw new NotFoundException(
          `Advisor social profile not found with ID: ${id}`,
        );
      }

      // Update social profile
      const { data, error } = await this.supabase
        .from('advisor_social')
        .update({
          ...updateAdvisorSocialDto,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        this.logger.error(
          `Error updating advisor social profile: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to update advisor social profile',
        );
      }

      return data;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(
        `Unexpected error updating advisor social profile: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to update advisor social profile',
      );
    }
  }

  async updateByUserId(
    userId: string,
    updateAdvisorSocialDto: UpdateAdvisorSocialDto,
  ): Promise<AdvisorSocialResponseDto> {
    try {
      // Check if social profile exists
      const { data: existingSocial, error: fetchError } = await this.supabase
        .from('advisor_social')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (fetchError) {
        // If not found, create a new one
        const createDto: CreateAdvisorSocialDto = {
          user_id: userId,
          ...updateAdvisorSocialDto,
        };
        return this.create(createDto);
      }

      // Update social profile
      const { data, error } = await this.supabase
        .from('advisor_social')
        .update({
          ...updateAdvisorSocialDto,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        this.logger.error(
          `Error updating advisor social profile: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to update advisor social profile',
        );
      }

      return data;
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      this.logger.error(
        `Unexpected error updating advisor social profile: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to update advisor social profile',
      );
    }
  }

  async remove(id: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('advisor_social')
        .delete()
        .eq('id', id);

      if (error) {
        this.logger.error(
          `Error deleting advisor social profile: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to delete advisor social profile',
        );
      }
    } catch (error) {
      this.logger.error(
        `Unexpected error deleting advisor social profile: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to delete advisor social profile',
      );
    }
  }

  async removeByUserId(userId: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('advisor_social')
        .delete()
        .eq('user_id', userId);

      if (error) {
        this.logger.error(
          `Error deleting advisor social profile by user ID: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to delete advisor social profile',
        );
      }
    } catch (error) {
      this.logger.error(
        `Unexpected error deleting advisor social profile by user ID: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to delete advisor social profile',
      );
    }
  }

  /**
   * Upsert social profile by user ID - creates if not exists, updates if exists
   */
  async upsertByUserId(
    userId: string,
    updateAdvisorSocialDto: UpdateAdvisorSocialDto,
  ): Promise<AdvisorSocialResponseDto> {
    try {
      // Process the DTO - keep empty strings to allow clearing social media links
      // Only filter out undefined/null values, but allow empty strings for clearing
      const processedDto = Object.entries(updateAdvisorSocialDto)
        .filter(([_, value]) => value !== undefined && value !== null)
        .reduce((acc, [key, value]) => {
          // Trim strings but preserve empty strings after trimming
          acc[key as keyof UpdateAdvisorSocialDto] =
            typeof value === 'string' ? value.trim() : value;
          return acc;
        }, {} as Partial<UpdateAdvisorSocialDto>);

      console.log('Processing social media update:', {
        userId,
        originalDto: updateAdvisorSocialDto,
        processedDto,
      });

      // First check if profile exists
      const { data: existingSocial } = await this.supabase
        .from('advisor_social')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      const now = new Date().toISOString();

      if (existingSocial) {
        // Update existing profile - process all provided fields (including empty strings for clearing)
        if (Object.keys(processedDto).length === 0) {
          // If no fields provided, return existing data
          return existingSocial;
        }

        const { data, error } = await this.supabase
          .from('advisor_social')
          .update({
            ...processedDto,
            updated_at: now,
          })
          .eq('user_id', userId)
          .select()
          .single();

        if (error) {
          this.logger.error(
            `Error updating advisor social profile: ${error.message}`,
          );
          throw new InternalServerErrorException(
            'Failed to update advisor social profile',
          );
        }

        return data;
      } else {
        // Create new profile - allow creation with empty strings (user wants to clear all)
        if (Object.keys(processedDto).length === 0) {
          // If no fields provided at all, don't create empty profile
          throw new InternalServerErrorException(
            'No social media data provided to save',
          );
        }

        const createDto: CreateAdvisorSocialDto = {
          user_id: userId,
          ...processedDto,
        };

        const { data, error } = await this.supabase
          .from('advisor_social')
          .insert({
            ...createDto,
            created_at: now,
            updated_at: now,
          })
          .select()
          .single();

        if (error) {
          this.logger.error(
            `Error creating advisor social profile: ${error.message}`,
          );
          if (error.code === '23505') {
            throw new ConflictException(
              'A social profile with this information already exists',
            );
          }
          throw new InternalServerErrorException(
            'Failed to create advisor social profile',
          );
        }

        return data;
      }
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }
      this.logger.error(
        `Unexpected error upserting advisor social profile: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to save advisor social profile',
      );
    }
  }
}
