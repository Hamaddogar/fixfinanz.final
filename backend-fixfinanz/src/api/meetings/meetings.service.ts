import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreateMeetingDto, UpdateMeetingDto } from './dto/meeting.dto';
import { IMeeting } from '@api/types/meeting.types';
import { UserRole } from '@api/types/user.types';
import { MeetingSource } from '@api/appointments/dto/appointment.dto';

@Injectable()
export class MeetingsService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async createMeeting(
    userId: string,
    userRole: string,
    dto: CreateMeetingDto,
  ): Promise<IMeeting> {
    // Validate that either link or location is provided based on source
    if (dto.source === MeetingSource.OFFICE_LOCATION) {
      if (!dto.location) {
        throw new BadRequestException(
          'Location details are required for office meetings',
        );
      }
      if (dto.link) {
        throw new BadRequestException(
          'Link should not be provided for office meetings',
        );
      }
    } else {
      if (!dto.link) {
        throw new BadRequestException('Link is required for virtual meetings');
      }
      if (dto.location) {
        throw new BadRequestException(
          'Location should not be provided for virtual meetings',
        );
      }
    }

    const meetingData = {
      user_id: userId,
      title: dto.title,
      source: dto.source,
      link: dto.link,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      // Add location details if it's an office meeting
      ...(dto.source === MeetingSource.OFFICE_LOCATION && dto.location
        ? {
            address1: dto.location.address1,
            address2: dto.location.address2,
            city: dto.location.city,
            state: dto.location.state,
            zip: dto.location.zip,
            country: dto.location.country,
            latitude: dto.location.latitude,
            longitude: dto.location.longitude,
          }
        : {}),
      is_deleted: false,
    };

    const { data, error } = await this.supabase
      .from('meetings')
      .insert([meetingData])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getMeetings(userId: string, userRole: string): Promise<IMeeting[]> {
    let query = this.supabase
      .from('meetings')
      .select('*')
      .eq('is_deleted', false);

    // If not admin, only show user's own meetings
    if (userRole !== UserRole.ADMIN) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query.order('created_at', {
      ascending: false,
    });

    if (error) throw error;
    return data;
  }

  async getMeeting(
    userId: string,
    userRole: string,
    meetingId: string,
  ): Promise<IMeeting> {
    let query = this.supabase
      .from('meetings')
      .select('*')
      .eq('id', meetingId)
      .eq('is_deleted', false);

    // If not admin, only allow viewing own meetings
    if (userRole !== UserRole.ADMIN) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query.single();

    if (error) throw new NotFoundException('Meeting not found');
    return data;
  }

  async updateMeeting(
    userId: string,
    userRole: string,
    meetingId: string,
    dto: UpdateMeetingDto,
  ): Promise<IMeeting> {
    // First check if meeting exists and user has access
    await this.getMeeting(userId, userRole, meetingId);

    // If source is being updated, validate location/link requirements
    if (dto.source) {
      if (dto.source === MeetingSource.OFFICE_LOCATION) {
        if (!dto.location) {
          throw new BadRequestException(
            'Location details are required for office meetings',
          );
        }
        dto.link = undefined; // Remove link for office meetings
      } else {
        if (!dto.link) {
          throw new BadRequestException(
            'Link is required for virtual meetings',
          );
        }
        // Remove location details for virtual meetings
        dto['address1'] = undefined;
        dto['address2'] = undefined;
        dto['city'] = undefined;
        dto['state'] = undefined;
        dto['zip'] = undefined;
        dto['country'] = undefined;
        dto['latitude'] = undefined;
        dto['longitude'] = undefined;
      }
    }

    const updateData = {
      ...dto,
      ...(dto.location
        ? {
            address1: dto.location.address1,
            address2: dto.location.address2,
            city: dto.location.city,
            state: dto.location.state,
            zip: dto.location.zip,
            country: dto.location.country,
            latitude: dto.location.latitude,
            longitude: dto.location.longitude,
          }
        : {}),
      updated_at: new Date().toISOString(),
    };

    delete updateData.location; // Remove the location object as we've extracted its properties

    const { data, error } = await this.supabase
      .from('meetings')
      .update(updateData)
      .eq('id', meetingId)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteMeeting(
    userId: string,
    userRole: string,
    meetingId: string,
  ): Promise<void> {
    // First check if meeting exists and user has access
    await this.getMeeting(userId, userRole, meetingId);

    const { error } = await this.supabase
      .from('meetings')
      .update({ is_deleted: true })
      .eq('id', meetingId)
      .eq('is_deleted', false);

    if (error) throw error;
  }
}
