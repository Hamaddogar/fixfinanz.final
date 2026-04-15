import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreateRatingDto } from './dto/create-rating.dto';
import { UpdateRatingDto } from './dto/update-rating.dto';
import { RatingResponseDto } from './dto/rating-response.dto';
import { RatingSortOptions } from './dto/get-advisor-ratings.dto';
import { AdvisorRatingsOverviewDto } from './dto/advisor-ratings-overview.dto';
import { EmailService } from '../email/email.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class RatingsService {
  private readonly supabase: SupabaseClient;

  constructor(
    private configService: ConfigService,
    private readonly emailService: EmailService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  private mapToResponseDto(rating: any): RatingResponseDto {
    return {
      id: rating.id,
      user_id: rating.user_id,
      advisor_id: rating.advisor_id
        ? {
            id: rating.advisor_id.id,
            first_name: rating.advisor_id.first_name,
            last_name: rating.advisor_id.last_name,
            avatar_url: rating.advisor_id.avatar_url,
          }
        : undefined,
      source: rating.source,
      rating_by: rating.rating_by,
      message: rating.message,
      stars: rating.stars,
      created_at: new Date(rating.created_at),
      updated_at: new Date(rating.updated_at),
      is_deleted: rating.is_deleted,
      moderation_status: rating.moderation_status,
      rating_user: rating.rating_user
        ? {
            id: rating.rating_user.id,
            first_name: rating.rating_user.first_name,
            last_name: rating.rating_user.last_name,
            avatar_url: rating.rating_user.avatar_url,
          }
        : undefined,
    };
  }

  private mapGoogleReviewToResponseDto(r: any): RatingResponseDto {
    const fullName = String(r?.author_name || '').trim() || 'Google User';
    const parts = fullName.split(' ').filter(Boolean);
    const first = parts[0] || 'Google';
    const last = parts.slice(1).join(' ') || 'Review';

    const created = r?.review_date || r?.created_at;
    const updated = r?.updated_at || r?.created_at || r?.review_date;

    return {
      id: `google:${r?.google_review_id}`,
      user_id: '',
      advisor_id: undefined,
      source: 'google',
      rating_by: '',
      message: r?.comment || null,
      stars: r?.stars || 5,
      created_at: created ? new Date(created) : new Date(),
      updated_at: updated ? new Date(updated) : new Date(),
      is_deleted: Boolean(r?.is_deleted),
      moderation_status: 'approved',
      rating_user: {
        id: `google:${r?.google_review_id}`,
        first_name: first,
        last_name: last,
        avatar_url: r?.author_photo_url || null,
      },
    };
  }

  async create(
    createRatingDto: CreateRatingDto,
    userId: string,
  ): Promise<RatingResponseDto> {
    // Check if the advisor exists
    const { data: advisorData, error: advisorError } = await this.supabase
      .from('advisors')
      .select('id')
      .eq('user_id', createRatingDto.advisor_id)
      .single();

    if (advisorError || !advisorData) {
      throw new NotFoundException('Advisor not found');
    }

    // Check if the user being rated exists
    const { data: ratedUserData, error: ratedUserError } = await this.supabase
      .from('users')
      .select('id')
      .eq('id', createRatingDto.user_id)
      .single();

    if (ratedUserError || !ratedUserData) {
      throw new NotFoundException('User being rated not found');
    }

    // Check if the reviewer user exists and is valid
    const { data: reviewerUser, error: reviewerUserError } = await this.supabase
      .from('users')
      .select('id, role, is_active, is_approved')
      .eq('id', userId)
      .single();

    if (reviewerUserError || !reviewerUser) {
      throw new NotFoundException('Reviewer user not found');
    }

    // Check user has a role
    if (!reviewerUser.role) {
      throw new BadRequestException('User has no role assigned');
    }

    // Check user is active
    if (!reviewerUser.is_active) {
      throw new BadRequestException('User account is not active');
    }

    // Check user is approved
    if (!reviewerUser.is_approved) {
      throw new BadRequestException('User account is not approved');
    }

    // Prevent financial advisors from rating other advisors
    if (reviewerUser.role === 'financial-advisor') {
      throw new BadRequestException(
        'Financial advisors cannot rate other advisors',
      );
    }

    // Prevent self-review - check if user is trying to review themselves
    // createRatingDto.advisor_id is the user_id of the advisor
    if (createRatingDto.advisor_id === userId) {
      throw new BadRequestException('You cannot review yourself');
    }

    // Check message minimum length (10 characters)
    if (createRatingDto.message && createRatingDto.message.length < 10) {
      throw new BadRequestException(
        'Review message must be at least 10 characters long',
      );
    }

    // Check if the user has already rated this advisor
    const { data: existingRating, error: existingRatingError } =
      await this.supabase
        .from('ratings')
        .select('id')
        .eq('user_id', createRatingDto.user_id)
        .eq('advisor_id', createRatingDto.advisor_id)
        .eq('rating_by', userId)
        .eq('is_deleted', false)
        .maybeSingle();

    if (existingRatingError) {
      throw new BadRequestException('Error checking existing rating');
    }

    if (existingRating) {
      throw new BadRequestException('You have already rated this advisor');
    }

    // Create the rating
    const { data, error } = await this.supabase
      .from('ratings')
      .insert({
        ...createRatingDto,
        rating_by: userId,
      })
      .select(
        '*, user_id(first_name, last_name, avatar_url), advisor_id(first_name, last_name, avatar_url)',
      )
      .single();

    if (error) {
      throw new BadRequestException(
        `Failed to create rating: ${error.message}`,
      );
    }

    return this.mapToResponseDto(data);
  }

  async findAll(): Promise<RatingResponseDto[]> {
    const { data, error } = await this.supabase
      .from('ratings')
      .select(
        '*, rating_user:users!ratings_rating_by_fkey(id, first_name, last_name, avatar_url), advisor_id(id, first_name, last_name, avatar_url)',
      )
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) {
      throw new BadRequestException(
        `Failed to fetch ratings: ${error.message}`,
      );
    }

    return data.map((rating) => this.mapToResponseDto(rating));
  }

  async findOne(id: string): Promise<RatingResponseDto> {
    const { data, error } = await this.supabase
      .from('ratings')
      .select(
        '*, rating_user:users!ratings_rating_by_fkey(id, first_name, last_name, avatar_url)',
      )
      .eq('id', id)
      .eq('is_deleted', false)
      .single();

    if (error) {
      throw new NotFoundException(`Rating not found: ${error.message}`);
    }

    return this.mapToResponseDto(data);
  }

  async findByUser(userId: string): Promise<RatingResponseDto[]> {
    const { data, error } = await this.supabase
      .from('ratings')
      .select(
        '*, user_id(first_name, last_name, avatar_url), advisor_id(first_name, last_name, avatar_url)',
      )
      .eq('rating_by', userId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) {
      throw new BadRequestException(
        `Failed to fetch ratings: ${error.message}`,
      );
    }

    return data.map((rating) => this.mapToResponseDto(rating));
  }

  async findByAdvisor(advisorId: string): Promise<RatingResponseDto[]> {
    const { data, error } = await this.supabase
      .from('ratings')
      .select(
        '*, rating_user:users!ratings_rating_by_fkey(id, first_name, last_name, avatar_url)',
      )
      .eq('advisor_id', advisorId)
      .eq('is_deleted', false)
      // Public display should not include pending/rejected moderation items.
      // Include legacy rows where moderation_status is NULL.
      .or('moderation_status.eq.approved,moderation_status.is.null')
      .order('created_at', { ascending: false });

    if (error) {
      throw new BadRequestException(
        `Failed to fetch advisor ratings: ${error.message}`,
      );
    }

    const filtered = (data || []).filter((r: any) => {
      // Invitations create placeholder rating rows (stars=1, message=null) which must not
      // be returned as public reviews.
      const status = r?.invitation_status;
      const source = String(r?.source || '');

      if (source === 'invitation') {
        return status === 'submitted';
      }

      // For non-invitation sources, invitation_status is irrelevant
      return true;
    });

    // Merge Google reviews
    const { data: googleReviews } = await this.supabase
      .from('google_reviews')
      .select('*')
      .eq('advisor_id', advisorId)
      .eq('is_deleted', false);

    const merged: RatingResponseDto[] = [
      ...filtered.map((rating) => this.mapToResponseDto(rating)),
      ...(googleReviews || []).map((r: any) => this.mapGoogleReviewToResponseDto(r)),
    ];

    merged.sort(
      (a: any, b: any) =>
        new Date(b.created_at as any).getTime() -
        new Date(a.created_at as any).getTime(),
    );

    return merged;
  }

  async update(
    id: string,
    updateRatingDto: UpdateRatingDto,
    userId: string,
  ): Promise<RatingResponseDto> {
    // Check if the rating exists and belongs to the user
    const { data: existingRating, error: existingRatingError } =
      await this.supabase
        .from('ratings')
        .select('rating_by')
        .eq('id', id)
        .eq('is_deleted', false)
        .single();

    if (existingRatingError || !existingRating) {
      throw new NotFoundException('Rating not found');
    }

    if (existingRating.rating_by !== userId) {
      throw new BadRequestException('You can only update your own ratings');
    }

    // Update the rating
    const { data, error } = await this.supabase
      .from('ratings')
      .update(updateRatingDto)
      .eq('id', id)
      .select(
        '*, rating_user:users!ratings_rating_by_fkey(id, first_name, last_name, avatar_url)',
      )
      .single();

    if (error) {
      throw new BadRequestException(
        `Failed to update rating: ${error.message}`,
      );
    }

    return this.mapToResponseDto(data);
  }

  async remove(id: string, userId: string): Promise<void> {
    // Check if the rating exists and belongs to the user
    const { data: existingRating, error: existingRatingError } =
      await this.supabase
        .from('ratings')
        .select('rating_by')
        .eq('id', id)
        .eq('is_deleted', false)
        .single();

    if (existingRatingError || !existingRating) {
      throw new NotFoundException('Rating not found');
    }

    if (existingRating.rating_by !== userId) {
      throw new BadRequestException('You can only delete your own ratings');
    }

    // Soft delete the rating
    const { error } = await this.supabase
      .from('ratings')
      .update({ is_deleted: true })
      .eq('id', id);

    if (error) {
      throw new BadRequestException(
        `Failed to delete rating: ${error.message}`,
      );
    }
  }

  async getAdvisorRatingsWithOverview(
    advisorId: string,
    sort: RatingSortOptions,
  ): Promise<AdvisorRatingsOverviewDto> {
    // Fetch FixFinanz ratings for this advisor
    const { data, error } = await this.supabase
      .from('ratings')
      .select(
        '*, rating_user:users!ratings_rating_by_fkey(id, first_name, last_name, avatar_url)',
      )
      .eq('advisor_id', advisorId)
      .eq('is_deleted', false)
      // Only count approved reviews in averages (include legacy NULL rows)
      .or('moderation_status.eq.approved,moderation_status.is.null');

    if (error) {
      throw new BadRequestException(
        `Failed to fetch advisor ratings: ${error.message}`,
      );
    }

    const filteredFixfinanz = (data || []).filter((r: any) => {
      // Invitations are stored as placeholder rows in the ratings table.
      // Only count them once the invitation was actually submitted.
      const status = r?.invitation_status;
      const source = String(r?.source || '');
      const message = r?.message;

      if (source === 'invitation') {
        if (status !== 'submitted') return false;
      }

      // Exclude placeholders/incomplete rows (invitation placeholders have message=null)
      if (message == null) return false;

      // For non-invitation sources, invitation_status is irrelevant
      return true;
    });

    // Fetch Google reviews
    const { data: googleReviews } = await this.supabase
      .from('google_reviews')
      .select('*')
      .eq('advisor_id', advisorId)
      .eq('is_deleted', false);

    const merged: RatingResponseDto[] = [
      ...filteredFixfinanz.map((r) => this.mapToResponseDto(r)),
      ...(googleReviews || []).map((r: any) => this.mapGoogleReviewToResponseDto(r)),
    ];

    if (merged.length === 0) {
      return { average_rating: 0, total_reviews: 0, reviews: [] };
    }

    // Sort merged list
    const sortKey = String(sort || '').toLowerCase();
    merged.sort((a: any, b: any) => {
      if (sortKey === 'oldest') {
        return (
          new Date(a.created_at as any).getTime() -
          new Date(b.created_at as any).getTime()
        );
      }
      if (sortKey === 'highest') {
        return (b.stars || 0) - (a.stars || 0);
      }
      if (sortKey === 'lowest') {
        return (a.stars || 0) - (b.stars || 0);
      }
      // newest
      return (
        new Date(b.created_at as any).getTime() -
        new Date(a.created_at as any).getTime()
      );
    });

    const totalStars = merged.reduce((sum, r: any) => sum + (r.stars || 0), 0);
    const average_rating = parseFloat((totalStars / merged.length).toFixed(2));
    const total_reviews = merged.length;

    return {
      average_rating,
      total_reviews,
      reviews: merged,
    };
  }

  async sendReviewInvitation(
    advisorId: string,
    customerId: string,
  ): Promise<{ message: string; invitation_token: string }> {
    // Check if advisor exists
    const { data: advisor, error: advisorError } = await this.supabase
      .from('advisors')
      .select('id, user_id')
      .eq('user_id', advisorId)
      .single();

    if (advisorError || !advisor) {
      throw new NotFoundException('Advisor not found');
    }

    // Get advisor user details
    const { data: advisorUser, error: userError } = await this.supabase
      .from('users')
      .select('id, first_name, last_name, email')
      .eq('id', advisorId)
      .single();

    if (userError || !advisorUser) {
      throw new NotFoundException('Advisor user not found');
    }

    // Check if customer exists and is connected to advisor
    const { data: customer, error: customerError } = await this.supabase
      .from('customers')
      .select('id, user_id, consultant_id')
      .eq('id', customerId)
      .eq('consultant_id', advisorId)
      .single();

    if (customerError || !customer) {
      throw new NotFoundException(
        'Customer not found or not connected to this advisor',
      );
    }

    // Get customer's email
    const { data: customerUser, error: customerUserError } = await this.supabase
      .from('users')
      .select('id, email')
      .eq('id', customer.user_id)
      .single();

    if (customerUserError || !customerUser) {
      throw new NotFoundException('Customer user not found');
    }

    // Generate invitation token
    const invitation_token = uuidv4();
    const expires_at = new Date();
    expires_at.setDate(expires_at.getDate() + 7); // 7 days from now

    // Create invitation record in ratings table
    const { data: invitationData, error: invitationError } = await this.supabase
      .from('ratings')
      .insert({
        user_id: customer.user_id,
        advisor_id: advisorId,
        source: 'invitation',
        rating_by: customer.user_id,
        stars: 1, // Placeholder value (will be updated when customer submits actual rating)
        message: null,
        invitation_token,
        invitation_status: 'sent',
        invitation_sent_at: new Date().toISOString(),
        invitation_expires_at: expires_at.toISOString(),
        moderation_status: 'pending', // Needs admin approval
      })
      .select();

    if (invitationError) {
      // If duplicate key error, update the existing invitation
      if (invitationError.code === '23505') {
        const { error: updateError } = await this.supabase
          .from('ratings')
          .update({
            invitation_token,
            invitation_status: 'sent',
            invitation_sent_at: new Date().toISOString(),
            invitation_expires_at: expires_at.toISOString(),
            source: 'invitation',
            moderation_status: 'pending', // Reset to pending when resending
            is_deleted: false, // Restore if was rejected/deleted
            stars: 1, // Reset stars placeholder
            message: null, // Clear old message
          })
          .eq('user_id', customer.user_id)
          .eq('advisor_id', advisorId)
          .eq('rating_by', customer.user_id);

        if (updateError) {
          throw new BadRequestException(
            `Failed to update invitation: ${updateError.message}`,
          );
        }
      } else {
        // Any other error, throw it
        throw new BadRequestException(
          `Failed to create invitation: ${invitationError.message}`,
        );
      }
    }

    // Send invitation email
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    const invitationUrl = `${frontendUrl}/reviews/invite/${invitation_token}`;

    await this.sendReviewInvitationEmail(
      customerUser.email,
      invitationUrl,
      advisorUser.first_name + ' ' + advisorUser.last_name,
    );

    return {
      message: 'Review invitation sent successfully',
      invitation_token,
    };
  }

  async trackInvitationOpen(
    token: string,
  ): Promise<{ valid: boolean; message: string }> {
    // Find the invitation
    const { data: rating, error } = await this.supabase
      .from('ratings')
      .select('id, invitation_status')
      .eq('invitation_token', token)
      .maybeSingle();

    if (error || !rating) {
      return { valid: false, message: 'Invalid invitation token' };
    }

    // Update status to opened
    await this.supabase
      .from('ratings')
      .update({
        invitation_status: 'opened',
        invitation_opened_at: new Date().toISOString(),
      })
      .eq('id', rating.id);

    return { valid: true, message: 'Invitation is valid' };
  }

  async submitReviewFromInvitation(
    token: string,
    stars: number,
    message: string,
  ): Promise<{ message: string }> {
    // Find the invitation by token
    const { data: rating, error } = await this.supabase
      .from('ratings')
      .select(
        'id, user_id, advisor_id, invitation_status, invitation_expires_at',
      )
      .eq('invitation_token', token)
      .single();

    if (error || !rating) {
      throw new BadRequestException('Invalid invitation token');
    }

    // Check if already submitted - CRITICAL CHECK
    if (rating.invitation_status === 'submitted') {
      throw new BadRequestException('This invitation has already been used');
    }

    // Check if expired
    if (rating.invitation_expires_at) {
      const expiresAt = new Date(rating.invitation_expires_at);
      if (new Date() > expiresAt) {
        throw new BadRequestException('This invitation has expired');
      }
    }

    // ATOMIC UPDATE: Capture current status and update with WHERE clause
    const currentStatus = rating.invitation_status;
    console.log(
      `🔍 DEBUG: Current status="${currentStatus}", id="${rating.id}"`,
    );

    const { data: updatedRows, error: updateError } = await this.supabase
      .from('ratings')
      .update({
        stars,
        message,
        invitation_status: 'submitted',
        invitation_token: null, // Expire the token
        updated_at: new Date().toISOString(),
      })
      .eq('id', rating.id)
      .eq('invitation_status', currentStatus) // Only update if status hasn't changed
      .select('id');

    console.log(
      `🔍 DEBUG: Updated rows=${updatedRows?.length}, error=${updateError ? updateError.message : 'null'}`,
    );

    if (updateError) {
      throw new BadRequestException(
        `Failed to submit review: ${updateError.message}`,
      );
    }

    // Check if any rows were updated
    if (!updatedRows || updatedRows.length === 0) {
      throw new BadRequestException('This invitation has already been used');
    }

    // Send notification to advisor
    await this.notifyAdvisorOnReview(rating.advisor_id, rating.id);

    return { message: 'Review submitted successfully' };
  }

  private async notifyAdvisorOnReview(
    advisorId: string,
    ratingId: string,
  ): Promise<void> {
    try {
      // Get advisor info
      const { data: advisor } = await this.supabase
        .from('users')
        .select('id, email, first_name, last_name')
        .eq('id', advisorId)
        .single();

      if (!advisor) return;

      // Create notification
      await this.supabase.from('notifications').insert({
        user_id: advisorId,
        type: 'review_submitted',
        title: 'New Review Submitted',
        message: 'A customer has submitted a review for you',
        data: { rating_id: ratingId },
        is_read: false,
      });
    } catch {
      // Silently fail - notification is non-critical
    }
  }

  async getInvitationsByAdvisor(advisorId: string): Promise<any[]> {
    // Get all invitations for this advisor
    const { data, error } = await this.supabase
      .from('ratings')
      .select(
        `
        id,
        invitation_token,
        invitation_status,
        invitation_sent_at,
        invitation_opened_at,
        created_at,
        user_id
      `,
      )
      .eq('advisor_id', advisorId)
      .eq('source', 'invitation')
      .order('invitation_sent_at', { ascending: false });

    if (error) {
      throw new BadRequestException(
        `Failed to fetch invitations: ${error.message}`,
      );
    }

    return data || [];
  }

  private async sendReviewInvitationEmail(
    to: string,
    invitationUrl: string,
    advisorName: string,
  ): Promise<void> {
    const subject = 'Please Leave a Review';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
        <table role="presentation" style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 20px 0; text-align: center;">
              <table role="presentation" style="width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <tr>
                  <td style="padding: 40px 20px; text-align: center;">
                    <h1 style="color: #002d51; margin: 0 0 20px 0;">Share Your Experience!</h1>
                    <p style="color: #666; font-size: 16px; line-height: 24px; margin: 0 0 20px 0;">
                      ${advisorName} would love to hear about your experience.
                    </p>
                    <p style="color: #666; font-size: 16px; line-height: 24px; margin: 0 0 30px 0;">
                      Click the button below to leave your review.
                    </p>
                    <table role="presentation" style="margin: 30px 0;">
                      <tr>
                        <td style="background-color: #002d51; border-radius: 6px;">
                          <a href="${invitationUrl}" style="display: inline-block; padding: 14px 30px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: bold;">
                            Leave a Review
                          </a>
                        </td>
                      </tr>
                    </table>
                    <p style="color: #999; font-size: 12px; margin: 30px 0 0 0;">
                      This link will expire in 7 days.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    await this.emailService.sendEmail(to, subject, html);
  }
}
