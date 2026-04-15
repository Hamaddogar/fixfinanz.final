import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';

@Injectable()
export class AdminService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getRatingsForModeration() {
    // Get all ratings that need moderation
    const { data, error } = await this.supabase
      .from('ratings')
      .select(`
        id,
        user_id,
        advisor_id(id, first_name, last_name, avatar_url),
        source,
        rating_by,
        message,
        stars,
        created_at,
        updated_at,
        is_deleted,
        moderation_status,
        rating_user:users!ratings_rating_by_fkey(id, first_name, last_name, avatar_url)
      `)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) {
      throw new BadRequestException(`Failed to fetch ratings: ${error.message}`);
    }

    return data || [];
  }

  async approveRating(ratingId: string): Promise<{ message: string }> {
    // Check if rating exists
    const { data: rating, error: ratingError } = await this.supabase
      .from('ratings')
      .select('id, moderation_status')
      .eq('id', ratingId)
      .eq('is_deleted', false)
      .single();

    if (ratingError || !rating) {
      throw new NotFoundException('Rating not found');
    }

    // Update moderation status to approved
    const { error: updateError } = await this.supabase
      .from('ratings')
      .update({ 
        moderation_status: 'approved',
        updated_at: new Date().toISOString()
      })
      .eq('id', ratingId);

    if (updateError) {
      throw new BadRequestException(`Failed to approve rating: ${updateError.message}`);
    }

    return { message: 'Rating approved successfully' };
  }

  async rejectRating(ratingId: string, reason?: string): Promise<{ message: string }> {
    // Check if rating exists
    const { data: rating, error: ratingError } = await this.supabase
      .from('ratings')
      .select('id')
      .eq('id', ratingId)
      .eq('is_deleted', false)
      .single();

    if (ratingError || !rating) {
      throw new NotFoundException('Rating not found');
    }

    // Update moderation status and soft delete
    const { error: updateError } = await this.supabase
      .from('ratings')
      .update({ 
        moderation_status: 'rejected',
        is_deleted: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', ratingId);

    if (updateError) {
      throw new BadRequestException(`Failed to reject rating: ${updateError.message}`);
    }

    return { message: 'Rating rejected and deleted successfully' };
  }

  async deleteRating(ratingId: string): Promise<{ message: string }> {
    // Check if rating exists
    const { data: rating, error: ratingError } = await this.supabase
      .from('ratings')
      .select('id')
      .eq('id', ratingId)
      .eq('is_deleted', false)
      .single();

    if (ratingError || !rating) {
      throw new NotFoundException('Rating not found');
    }

    // Soft delete the rating
    const { error: deleteError } = await this.supabase
      .from('ratings')
      .update({ 
        is_deleted: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', ratingId);

    if (deleteError) {
      throw new BadRequestException(`Failed to delete rating: ${deleteError.message}`);
    }

    return { message: 'Rating deleted successfully' };
  }
}

