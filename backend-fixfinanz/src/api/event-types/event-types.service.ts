import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreateEventTypeDto, UpdateEventTypeDto } from './dto/event-type.dto';
import { IEventType } from '@api/types/event-type.types';
import { UserRole } from '@api/types/user.types';
import { MeetingSource } from '@api/appointments/dto/appointment.dto';

@Injectable()
export class EventTypesService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  /** Convert a title into a URL-friendly slug */
  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[\u00e4]/g, 'ae')
      .replace(/[\u00f6]/g, 'oe')
      .replace(/[\u00fc]/g, 'ue')
      .replace(/[\u00df]/g, 'ss')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  /** Ensure the slug is unique for this user (appends -2, -3 … if needed) */
  private async ensureUniqueSlug(
    userId: string,
    baseSlug: string,
    excludeId?: string,
  ): Promise<string> {
    let slug = baseSlug;
    let counter = 1;
    while (true) {
      let query = this.supabase
        .from('event_types')
        .select('id')
        .eq('user_id', userId)
        .eq('slug', slug)
        .eq('is_deleted', false);

      if (excludeId) {
        query = query.neq('id', excludeId);
      }

      const { data } = await query.maybeSingle();
      if (!data) return slug;
      slug = `${baseSlug}-${++counter}`;
    }
  }

  /** Public lookup: find an event type by advisor username OR user_id + slug (no auth required) */
  async getPublicEventTypeBySlug(
    advisorIdentifier: string,
    slug: string,
  ): Promise<IEventType | null> {
    // Resolve: try username lookup first, then treat as direct user_id (UUID)
    let advisorUserId = advisorIdentifier;
    const { data: userByUsername } = await this.supabase
      .from('users')
      .select('id')
      .eq('username', advisorIdentifier)
      .maybeSingle();
    if (userByUsername?.id) {
      advisorUserId = userByUsername.id;
    }

    const { data } = await this.supabase
      .from('event_types')
      .select('*')
      .eq('user_id', advisorUserId)
      .eq('slug', slug)
      .eq('is_deleted', false)
      .maybeSingle();
    return data;
  }

  private validateDto(dto: { source?: MeetingSource; link?: string; location?: any }) {
    if (!dto.source) return;

    // Phone: no link, no location
    if (dto.source === MeetingSource.PHONE) {
      if (dto.link) {
        throw new BadRequestException(
          'Für Telefon-Termine darf kein Link angegeben werden',
        );
      }
      if (dto.location) {
        throw new BadRequestException(
          'Für Telefon-Termine darf kein Standort angegeben werden',
        );
      }
      return;
    }

    // Office: requires location, no link
    if (dto.source === MeetingSource.OFFICE_LOCATION) {
      if (!dto.location) {
        throw new BadRequestException(
          'Standortdaten sind für Vor-Ort-Termine erforderlich',
        );
      }
      if (dto.link) {
        throw new BadRequestException(
          'Für Vor-Ort-Termine darf kein Link angegeben werden',
        );
      }
      return;
    }

    // Video platforms: requires link, no location
    if (!dto.link) {
      throw new BadRequestException('Link ist für Video-Termine erforderlich');
    }
    if (dto.location) {
      throw new BadRequestException(
        'Für Video-Termine darf kein Standort angegeben werden',
      );
    }
  }

  async ensureDefaultEventType(userId: string): Promise<void> {
    // System default is immutable and must always exist.
    const SYSTEM_DEFAULT = {
      title: '30 Minuten Telefontermin',
      duration_minutes: 30,
      source: MeetingSource.PHONE,
      link: null,
    };

    const { data: existingDefaults, error: queryError } = await this.supabase
      .from('event_types')
      .select('*')
      .eq('user_id', userId)
      .eq('is_default', true)
      .eq('is_deleted', false);

    if (queryError) {
      throw new BadRequestException(queryError.message);
    }

    // If there is already a default, repair it to the system values
    const existing = Array.isArray(existingDefaults) ? existingDefaults[0] : null;

    if (existing?.id) {
      // Ensure no other rows are default
      const { error: unsetOthersError } = await this.supabase
        .from('event_types')
        .update({ is_default: false, updated_at: new Date().toISOString() })
        .eq('user_id', userId)
        .neq('id', existing.id)
        .eq('is_default', true)
        .eq('is_deleted', false);

      if (unsetOthersError) {
        throw new BadRequestException(unsetOthersError.message);
      }

      // Repair system default fields if needed (also backfill slug if missing)
      const defaultBaseSlug = '30-minuten-telefontermin';
      const needsRepair =
        existing.title !== SYSTEM_DEFAULT.title ||
        existing.duration_minutes !== SYSTEM_DEFAULT.duration_minutes ||
        existing.source !== SYSTEM_DEFAULT.source ||
        existing.link !== SYSTEM_DEFAULT.link ||
        existing.address1 ||
        existing.city ||
        existing.zip ||
        existing.latitude ||
        existing.longitude ||
        !existing.slug;

      if (needsRepair) {
        const repairSlug = existing.slug || await this.ensureUniqueSlug(userId, defaultBaseSlug, existing.id);
        const { error: repairError } = await this.supabase
          .from('event_types')
          .update({
            title: SYSTEM_DEFAULT.title,
            duration_minutes: SYSTEM_DEFAULT.duration_minutes,
            source: SYSTEM_DEFAULT.source,
            link: SYSTEM_DEFAULT.link,
            slug: repairSlug,
            address1: null,
            address2: null,
            city: null,
            state: null,
            zip: null,
            country: null,
            latitude: null,
            longitude: null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
          .eq('user_id', userId)
          .eq('is_deleted', false);

        if (repairError) {
          throw new BadRequestException(repairError.message);
        }
      }

      return;
    }

    // No default exists → create it with a slug
    const defaultSlug = await this.ensureUniqueSlug(userId, '30-minuten-telefontermin');
    const { error: insertError } = await this.supabase.from('event_types').insert({
      user_id: userId,
      title: SYSTEM_DEFAULT.title,
      duration_minutes: SYSTEM_DEFAULT.duration_minutes,
      source: SYSTEM_DEFAULT.source,
      link: SYSTEM_DEFAULT.link,
      slug: defaultSlug,
      is_default: true,
      is_deleted: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    if (insertError) {
      throw new BadRequestException(insertError.message);
    }
  }

  async createEventType(
    userId: string,
    userRole: string,
    dto: CreateEventTypeDto,
  ): Promise<IEventType> {
    this.validateDto(dto);

    // Only admins and advisor roles can create
    const allowedAdvisorRoles = [
      UserRole.FINANCE_ADVISOR,
      UserRole.PREMIUM_FINANCE_ADVISOR,
      UserRole.FREE_FINANCE_ADVISOR,
      UserRole.AGENCY_FINANCE_ADVISOR,
    ];

    if (userRole !== UserRole.ADMIN && !allowedAdvisorRoles.includes(userRole as any)) {
      throw new BadRequestException('Keine Berechtigung');
    }

    // System default is fixed; user-created templates cannot be default
    if (dto.is_default) {
      throw new BadRequestException(
        'Der Standard-Ereignistyp ist fest vorgegeben und kann nicht geändert werden',
      );
    }

    // Generate slug from title if not provided
    const baseSlug = dto.slug?.trim()
      ? this.generateSlug(dto.slug.trim())
      : this.generateSlug(dto.title);
    const uniqueSlug = await this.ensureUniqueSlug(userId, baseSlug);

    const eventTypeData: any = {
      user_id: userId,
      title: dto.title,
      duration_minutes: dto.duration_minutes,
      source: dto.source,
      link: dto.link ?? null,
      description: dto.description ?? null,
      slug: uniqueSlug,
      pipeline_id: dto.pipeline_id ?? null,
      stage_id: dto.stage_id ?? null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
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
      is_default: false,
      is_deleted: false,
    };

    const { data, error } = await this.supabase
      .from('event_types')
      .insert([eventTypeData])
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async getEventTypes(userId: string, userRole: string): Promise<IEventType[]> {
    await this.ensureDefaultEventType(userId);

    // Requirement: Admins do NOT need to see event types of other users.
    // Scope event types to the authenticated user for ALL roles.
    const { data, error } = await this.supabase
      .from('event_types')
      .select('*')
      .eq('is_deleted', false)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new BadRequestException(error.message);
    }

    return data;
  }

  async getEventType(userId: string, userRole: string, id: string): Promise<IEventType> {
    // Requirement: Admins do NOT need access to other users' event types.
    // Scope reads to the authenticated user for ALL roles.
    const { data, error } = await this.supabase
      .from('event_types')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .single();

    if (error || !data) {
      throw new NotFoundException('Ereignistyp nicht gefunden');
    }

    return data;
  }

  async updateEventType(
    userId: string,
    userRole: string,
    id: string,
    dto: UpdateEventTypeDto,
  ): Promise<IEventType> {
    // check access
    const existing = await this.getEventType(userId, userRole, id);

    if (existing.is_default) {
      throw new BadRequestException(
        'Standard-Ereignistyp kann nicht bearbeitet werden',
      );
    }

    if (dto.is_default !== undefined) {
      throw new BadRequestException(
        'Der Standard-Ereignistyp ist fest vorgegeben und kann nicht geändert werden',
      );
    }

    // Validate if source/link/location touched
    // IMPORTANT: `null` must be treated as an intentional value on updates (do NOT fall back to existing)
    const effectiveSource = (dto.source ?? existing.source) as any;

    const existingLocation =
      existing.source === MeetingSource.OFFICE_LOCATION
        ? {
            address1: existing.address1,
            address2: existing.address2,
            city: existing.city,
            state: existing.state,
            zip: existing.zip,
            country: existing.country,
            latitude: existing.latitude,
            longitude: existing.longitude,
          }
        : null;

    const effectiveLocation =
      effectiveSource === MeetingSource.OFFICE_LOCATION
        ? (dto.location ?? existingLocation)
        : dto.location;

    const effectiveLink =
      effectiveSource === MeetingSource.PHONE ||
      effectiveSource === MeetingSource.OFFICE_LOCATION
        ? null
        : dto.link !== undefined
          ? dto.link
          : (existing.link as any);

    this.validateDto({
      source: effectiveSource,
      link: effectiveLink as any,
      location: effectiveLocation,
    });

    // Handle slug update if title changed or slug explicitly provided
    let slugUpdate: string | undefined;
    if (dto.slug !== undefined) {
      const base = this.generateSlug(dto.slug.trim() || (dto.title ?? existing.title));
      slugUpdate = await this.ensureUniqueSlug(userId, base, id);
    } else if (dto.title && dto.title !== existing.title && !existing.slug) {
      // Auto-generate slug only if the event type doesn't have one yet
      const base = this.generateSlug(dto.title);
      slugUpdate = await this.ensureUniqueSlug(userId, base, id);
    }

    const updateData: any = {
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
      ...(slugUpdate ? { slug: slugUpdate } : {}),
      updated_at: new Date().toISOString(),
    };

    delete updateData.location;

    // If switching away from office location, null out address fields
    if (dto.source && dto.source !== MeetingSource.OFFICE_LOCATION) {
      updateData.address1 = null;
      updateData.address2 = null;
      updateData.city = null;
      updateData.state = null;
      updateData.zip = null;
      updateData.country = null;
      updateData.latitude = null;
      updateData.longitude = null;
    }

    // If switching to phone or office location, ensure link is cleared
    if (dto.source === MeetingSource.PHONE || dto.source === MeetingSource.OFFICE_LOCATION) {
      updateData.link = null;
    }

    const { data, error } = await this.supabase
      .from('event_types')
      .update(updateData)
      .eq('id', id)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async deleteEventType(userId: string, userRole: string, id: string): Promise<void> {
    const existing = await this.getEventType(userId, userRole, id);
    if (existing.is_default) {
      throw new BadRequestException('Standard-Ereignistyp kann nicht gelöscht werden');
    }

    const { error } = await this.supabase
      .from('event_types')
      .update({ is_deleted: true, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('is_deleted', false);

    if (error) {
      throw new BadRequestException(error.message);
    }
  }
}
