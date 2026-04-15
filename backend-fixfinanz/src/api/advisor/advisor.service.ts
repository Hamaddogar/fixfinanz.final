import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
  HttpException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { IAdvisor } from '@api/types/advisor.types';
import { CreateAdvisorDto } from './dto/create-advisor.dto';
import { UpdateAdvisorDto } from './dto/update-advisor.dto';
import { AdvisorResponseDto } from './dto/advisor-response.dto';
import { AcceptAdvisorContractDto } from './dto/accept-advisor-contract.dto';

@Injectable()
export class AdvisorService {
  private publicAdvisorsCountCache: {
    value: number;
    expiresAt: number;
  } | null = null;

  private readonly PUBLIC_ADVISORS_COUNT_TTL_MS = 60_000; // 60s
  private readonly logger = new Logger(AdvisorService.name);
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  /**
   * Sanitize advisor data for public responses
   * Removes: email, phone, customer_id, appointment details, sensitive fields
   * Keeps: name, avatar, about, service info, ratings, schedule, availability
   */
  private sanitizeAdvisorForPublic(advisor: any): any {
    // Remove sensitive fields
    const publicAdvisor = { ...advisor };
    delete publicAdvisor.email;
    delete publicAdvisor.phone;
    delete publicAdvisor.broker;
    delete publicAdvisor.freelancer;
    delete publicAdvisor.commission_level_settler;
    delete publicAdvisor.commission_level_closer;
    delete publicAdvisor.advisor_contract_accepted;
    delete publicAdvisor.welcome_modal;
    delete publicAdvisor.terms_and_conditions;

    // Sanitize appointments: remove customer_id and sensitive details
    if (publicAdvisor.appointments && Array.isArray(publicAdvisor.appointments)) {
      publicAdvisor.appointments = publicAdvisor.appointments.map((apt: any) => ({
        // Only keep timing and basic info
        date: apt.date,
        start_time: apt.start_time,
        end_time: apt.end_time,
        status: apt.status,
        // REMOVE: customer_id, title, description, type
      }));
    }

    return publicAdvisor;
  }

  async create(
    createAdvisorDto: CreateAdvisorDto,
  ): Promise<AdvisorResponseDto> {
    try {
      // Check if advisor already exists for this user
      const { data: existingAdvisor, error: fetchError } = await this.supabase
        .from('advisors')
        .select('*')
        .eq('user_id', createAdvisorDto.user_id)
        .maybeSingle();

      if (existingAdvisor) {
        throw new ConflictException(
          `Advisor already exists for user: ${createAdvisorDto.user_id}`,
        );
      }

      const now = new Date().toISOString();

      // Create new advisor
      const { data, error } = await this.supabase
        .from('advisors')
        .insert({
          ...createAdvisorDto,
          welcome_modal:
            createAdvisorDto.welcome_modal !== undefined
              ? createAdvisorDto.welcome_modal
              : true,
          commission_level_settler:
            createAdvisorDto.commission_level_settler !== undefined
              ? createAdvisorDto.commission_level_settler
              : 0,
          commission_level_closer:
            createAdvisorDto.commission_level_closer !== undefined
              ? createAdvisorDto.commission_level_closer
              : 0,
          created_at: now,
          updated_at: now,
        })
        .select()
        .single();

      if (error) {
        this.logger.error(`Error creating advisor: ${error.message}`);
        if (error.code === '23505') {
          throw new ConflictException(
            'An advisor with this information already exists',
          );
        }
        throw new InternalServerErrorException('Failed to create advisor');
      }

      return data;
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      this.logger.error(`Unexpected error creating advisor: ${error.message}`);
      throw new InternalServerErrorException('Failed to create advisor');
    }
  }

  async findAll(
    isVisible?: boolean,
    companyId?: string,
    limit: number = 10,
    offset: number = 0,
  ): Promise<{ advisors: any[]; total: number }> {
    try {
      let query = this.supabase
        .from('advisors')
        .select('id, user_id, service_title', { count: 'exact' });

      if (isVisible !== undefined) {
        query = query.eq('is_visible', isVisible);
      }

      if (companyId) {
        query = query.eq('company_id', companyId);
      }

      const {
        data: advisors,
        error,
        count,
      } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        this.logger.error(`Error fetching advisors: ${error.message}`);
        throw new InternalServerErrorException('Failed to fetch advisors');
      }

      // Fetch all users at once for better performance
      const userIds = advisors
        .map((advisor) => advisor.user_id)
        .filter(Boolean);

      const usersMap = new Map();
      if (userIds.length > 0) {
        const { data: users, error: usersError } = await this.supabase
          .from('users')
          .select('id, first_name, last_name, email, avatar_url')
          .in('id', userIds);

        if (usersError) {
          this.logger.warn(`Could not fetch users: ${usersError.message}`);
        } else if (users) {
          // Create a map of user_id -> user data for quick lookup
          users.forEach((user) => {
            usersMap.set(user.id, {
              ...user,
              name: `${user.first_name} ${user.last_name}`.trim(),
            });
          });
        }
      }

      // Attach user data to each advisor
      const advisorsWithUsers = advisors.map((advisor) => ({
        ...advisor,
        user: usersMap.get(advisor.user_id) || null,
      }));


      return {
        advisors: advisorsWithUsers,
        total: count || 0,
      };
    } catch (error) {
      this.logger.error(`Unexpected error fetching advisors: ${error.message}`);
      throw new InternalServerErrorException('Failed to fetch advisors');
    }
  }

  async findOne(id: string): Promise<AdvisorResponseDto> {
    try {
      const { data, error } = await this.supabase
        .from('advisors')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        this.logger.error(`Error fetching advisor: ${error.message}`);
        throw new NotFoundException(`Advisor not found with ID: ${id}`);
      }

      if (!data) {
        throw new NotFoundException(`Advisor not found with ID: ${id}`);
      }

      return data;
    } catch (error) {
      this.logger.error(`Unexpected error fetching advisor: ${error.message}`);
      throw new NotFoundException(`Advisor not found with ID: ${id}`);
    }
  }

  async findByUserId(userId: string): Promise<AdvisorResponseDto> {
    try {
      const { data, error } = await this.supabase
        .from('advisors')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        this.logger.error(
          `Error fetching advisor by user ID: ${error.message}`,
        );
        throw new NotFoundException(`Advisor not found for user: ${userId}`);
      }

      if (!data) {
        throw new NotFoundException(`Advisor not found for user: ${userId}`);
      }

      // Fetch user address
      const { data: addressData, error: addressError } = await this.supabase
        .from('user_address')
        .select('postal_code, city, state, country, address')
        .eq('user_id', userId)
        .eq('is_deleted', false)
        .single();

      if (addressError) {
        this.logger.warn(
          `Error fetching user address: ${addressError.message}`,
        );
      }

      // Format location string and address object
      let locationString = '';
      let addressObject: {
        postal_code: string | null;
        city: string | null;
        state: string | null;
        country: string | null;
        full_address: string | null;
      } | null = null;

      if (addressData) {
        // Format location string as "postal_code city, state"
        const parts: string[] = [];
        if (addressData.postal_code) parts.push(addressData.postal_code);
        if (addressData.city) parts.push(addressData.city);
        if (parts.length > 0) {
          locationString = parts.join(' ');
          if (addressData.state) {
            locationString += `, ${addressData.state}`;
          }
        }
        locationString = locationString.trim();

        // Create address object for frontend
        addressObject = {
          postal_code: addressData.postal_code || null,
          city: addressData.city || null,
          state: addressData.state || null,
          country: addressData.country || null,
          full_address: addressData.address || null,
        };
      }

      return {
        ...data,
        location: locationString,
        address: addressObject,
      };
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching advisor by user ID: ${error.message}`,
      );
      throw new NotFoundException(`Advisor not found for user: ${userId}`);
    }
  }

  async update(
    id: string,
    updateAdvisorDto: UpdateAdvisorDto,
  ): Promise<AdvisorResponseDto> {
    try {
      // Check if advisor exists
      const { data: existingAdvisor, error: fetchError } = await this.supabase
        .from('advisors')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchError) {
        this.logger.error(`Error fetching advisor: ${fetchError.message}`);
        throw new NotFoundException(`Advisor not found with ID: ${id}`);
      }

      // Update advisor
      const { data, error } = await this.supabase
        .from('advisors')
        .update({
          ...updateAdvisorDto,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        this.logger.error(`Error updating advisor: ${error.message}`);
        throw new InternalServerErrorException('Failed to update advisor');
      }

      return data;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(`Unexpected error updating advisor: ${error.message}`);
      throw new InternalServerErrorException('Failed to update advisor');
    }
  }

  async updateByUserId(
    userId: string,
    updateAdvisorDto: UpdateAdvisorDto,
  ): Promise<AdvisorResponseDto> {
    try {
      // Check if advisor exists
      const { data: existingAdvisor, error: fetchError } = await this.supabase
        .from('advisors')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (fetchError) {
        this.logger.error(`Error fetching advisor: ${fetchError.message}`);
        throw new NotFoundException(`Advisor not found for user: ${userId}`);
      }

      // Update advisor
      const { data, error } = await this.supabase
        .from('advisors')
        .update({
          ...updateAdvisorDto,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        this.logger.error(`Error updating advisor: ${error.message}`);
        throw new InternalServerErrorException('Failed to update advisor');
      }

      // Fetch user address
      const { data: addressData, error: addressError } = await this.supabase
        .from('user_address')
        .select('postal_code, city, state, country, address')
        .eq('user_id', userId)
        .eq('is_deleted', false)
        .single();

      if (addressError) {
        this.logger.warn(
          `Error fetching user address: ${addressError.message}`,
        );
      }

      // Format location string and address object
      let locationString = '';
      let addressObject: {
        postal_code: string | null;
        city: string | null;
        state: string | null;
        country: string | null;
        full_address: string | null;
      } | null = null;

      if (addressData) {
        // Format location string as "postal_code city, state"
        const parts: string[] = [];
        if (addressData.postal_code) parts.push(addressData.postal_code);
        if (addressData.city) parts.push(addressData.city);
        if (parts.length > 0) {
          locationString = parts.join(' ');
          if (addressData.state) {
            locationString += `, ${addressData.state}`;
          }
        }
        locationString = locationString.trim();

        // Create address object for frontend
        addressObject = {
          postal_code: addressData.postal_code || null,
          city: addressData.city || null,
          state: addressData.state || null,
          country: addressData.country || null,
          full_address: addressData.address || null,
        };
      }

      return {
        ...data,
        location: locationString,
        address: addressObject,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(`Unexpected error updating advisor: ${error.message}`);
      throw new InternalServerErrorException('Failed to update advisor');
    }
  }

  async getAdvisorStatsByAdvisorOrUserId(
    advisorOrUserId: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<any> {
    const safePage = page && page > 0 ? page : 1;
    const safeLimit = limit && limit > 0 ? limit : 10;
    const offset = (safePage - 1) * safeLimit;

    // Resolve advisor user_id. Frontend sometimes passes advisors.id and sometimes users.id.
    const { data: advisorRow, error: advisorLookupError } = await this.supabase
      .from('advisors')
      .select('id, user_id')
      .or(`id.eq.${advisorOrUserId},user_id.eq.${advisorOrUserId}`)
      .maybeSingle();

    if (advisorLookupError && advisorLookupError.code !== 'PGRST116') {
      this.logger.error(
        `Error resolving advisor for stats (${advisorOrUserId}): ${advisorLookupError.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to resolve advisor for stats',
      );
    }

    const advisorUserId = advisorRow?.user_id || advisorOrUserId;

    // Ratings stats (not deleted). Prefer approved ratings, but include legacy rows
    // where moderation_status is NULL (older data) so the dashboard doesn't show 0.
    const { data: ratings, error: ratingsError } = await this.supabase
      .from('ratings')
      .select(
        'stars, moderation_status, is_deleted, invitation_status, source, message',
      )
      .eq('advisor_id', advisorUserId)
      .eq('is_deleted', false)
      // Only count approved reviews (include legacy NULL rows)
      .or('moderation_status.eq.approved,moderation_status.is.null');

    if (ratingsError) {
      this.logger.warn(
        `Failed to load ratings stats for advisor ${advisorUserId}: ${ratingsError.message}`,
      );
    }

    const starsList = (ratings || [])
      // Exclude invitation placeholders and incomplete rows from averages.
      .filter((r: any) => {
        const status = r?.invitation_status;
        const source = String(r?.source || '');
        const message = r?.message;

        if (source === 'invitation') {
          if (status !== 'submitted') return false;
        }

        // Don't count placeholder rows (message=null)
        if (message == null) return false;

        // For non-invitation sources, invitation_status is irrelevant
        return true;
      })
      .map((r: any) => Number(r?.stars))
      .filter((n: number) => Number.isFinite(n) && n > 0);

    const totalReviews = starsList.length;
    const avgRating =
      totalReviews > 0
        ? Number(
            (starsList.reduce((a, b) => a + b, 0) / totalReviews).toFixed(2),
          )
        : 0;

    // Assigned customers count
    const { count: assignedCount, error: countError } = await this.supabase
      .from('customers')
      .select('id', { count: 'exact', head: true })
      .eq('consultant_id', advisorUserId);

    if (countError) {
      this.logger.warn(
        `Failed to count assigned customers for advisor ${advisorUserId}: ${countError.message}`,
      );
    }

    // Assigned customers (paged)
    const {
      data: customerRows,
      count: customersTotal,
      error: customersError,
    } = await this.supabase
      .from('customers')
      .select(
        `
          id,
          user_id,
          users:users!inner(
            id,
            first_name,
            last_name,
            lead_email,
            lead_phone,
            avatar_url
          )
        `,
        { count: 'exact' },
      )
      .eq('consultant_id', advisorUserId)
      .order('created_at', { ascending: false })
      .range(offset, offset + safeLimit - 1);

    if (customersError) {
      this.logger.warn(
        `Failed to load assigned customers for advisor ${advisorUserId}: ${customersError.message}`,
      );
    }

    const customers = (customerRows || []).map((row: any) => {
      const u = row?.users || {};
      return {
        id: u.id || row.user_id || row.id,
        first_name: u.first_name || '',
        last_name: u.last_name || '',
        lead_email: u.lead_email || '',
        lead_phone: u.lead_phone || '',
        avatar_url: u.avatar_url || null,
      };
    });

    const total = customersTotal ?? customers.length;
    const totalPages = Math.max(1, Math.ceil((total || 0) / safeLimit));

    return {
      advisor_id: advisorUserId,
      average_rating: avgRating,
      total_reviews: totalReviews,
      assigned_customers_count: assignedCount || 0,
      total_views: 0,
      customers: {
        customers,
        pagination: {
          total: total || 0,
          page: safePage,
          limit: safeLimit,
          totalPages,
        },
      },
    };
  }

  async remove(id: string): Promise<void> {
    try {
      // Get advisor with user_id
      const { data: advisor, error: fetchError } = await this.supabase
        .from('advisors')
        .select('user_id')
        .eq('id', id)
        .single();

      if (fetchError || !advisor) {
        this.logger.error(`Advisor not found: ${id}`);
        throw new NotFoundException(`Advisor not found with ID: ${id}`);
      }

      const userId = advisor.user_id;
      this.logger.log(`Starting deletion for advisor ${id} (user: ${userId})`);

      // 1. PRESERVE real user accounts - set consultant_id to NULL
      const { error: customersError } = await this.supabase
        .from('customers')
        .update({ consultant_id: null })
        .eq('consultant_id', userId);

      if (customersError) {
        this.logger.warn(`Error updating customers: ${customersError.message}`);
      } else {
        this.logger.log(`Unlinked customers from advisor ${userId}`);
      }

      // 2. Delete advisor's appointments
      await this.supabase
        .from('appointments')
        .delete()
        .eq('created_by', userId);
      await this.supabase
        .from('appointments')
        .delete()
        .eq('advisor_id', userId);

      // 3. Delete advisor's pipelines (stages will cascade)
      const { error: pipelinesError } = await this.supabase
        .from('pipelines')
        .delete()
        .eq('user_id', userId);

      if (pipelinesError) {
        this.logger.warn(`Error deleting pipelines: ${pipelinesError.message}`);
      }

      // 4. Delete advisor's settings and data
      await this.supabase
        .from('calendar_settings')
        .delete()
        .eq('user_id', userId);
      await this.supabase
        .from('email_signatures')
        .delete()
        .eq('user_id', userId);
      await this.supabase.from('user_address').delete().eq('user_id', userId);
      await this.supabase.from('user_email').delete().eq('user_id', userId);
      await this.supabase.from('user_phone').delete().eq('user_id', userId);

      // 5. Delete advisor profile (ratings will cascade due to ON DELETE CASCADE)
      const { error: advisorError } = await this.supabase
        .from('advisors')
        .delete()
        .eq('id', id);

      if (advisorError) {
        this.logger.error(`Error deleting advisor: ${advisorError.message}`);
        throw new InternalServerErrorException('Failed to delete advisor');
      }

      // 6. Delete from users table
      const { error: userError } = await this.supabase
        .from('users')
        .delete()
        .eq('id', userId);

      if (userError) {
        this.logger.warn(`Error deleting user: ${userError.message}`);
      }

      // 7. Delete from auth.users (allows email reuse)
      const { error: authError } = await this.supabase.auth.admin.deleteUser(
        userId,
        false, // hard delete
      );

      if (authError) {
        this.logger.warn(`Error deleting auth user: ${authError.message}`);
      } else {
        this.logger.log(`Deleted auth account for user ${userId}`);
      }

      this.logger.log(
        `Successfully deleted advisor ${id} and all related data`,
      );
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(`Unexpected error deleting advisor: ${error.message}`);
      throw new InternalServerErrorException('Failed to delete advisor');
    }
  }

  /**
   * Get approved financial advisor users with their advisor profiles
   * @param params - Filter and pagination parameters
   * @returns Paginated list of approved financial advisors with complete profile data
   */

  async getPublicAdvisorsCount(): Promise<{ total: number }> {
    const now = Date.now();
    if (this.publicAdvisorsCountCache && this.publicAdvisorsCountCache.expiresAt > now) {
      return { total: this.publicAdvisorsCountCache.value };
    }

    try {
      // Count approved, active advisors (same role/approval/active rules as the public listing).
      const { count, error } = await this.supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .in('role', [
          'financial-advisor', // legacy premium
          'premium-financial-advisor', // new premium
          'free-financial-advisor', // free
          'agency-financial-advisor', // agency
        ])
        .eq('is_approved', true)
        .eq('is_active', true)
        .is('deactivated_at', null);

      if (error) {
        this.logger.error(
          `Error counting public advisors: ${error.message}`,
        );
        throw new InternalServerErrorException('Failed to count public advisors');
      }

      const total = typeof count === 'number' ? count : 0;
      this.publicAdvisorsCountCache = {
        value: total,
        expiresAt: now + this.PUBLIC_ADVISORS_COUNT_TTL_MS,
      };

      return { total };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      this.logger.error(
        `Unexpected error counting public advisors: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to count public advisors');
    }
  }

  async findPublicAdvisors(params: {
    page?: number;
    limit?: number;
    companyId?: string;
    serviceCategoryId?: string;
    minRating?: number;
    location?: string;
    name?: string;
  }): Promise<{
    advisors: any[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    try {
      const {
        page = 1,
        limit = 10,
        companyId,
        serviceCategoryId,
        minRating,
        location,
        name,
      } = params;
      const offset = (page - 1) * limit;

      this.logger.debug('Fetching approved financial advisors');

      // If we need to filter by advisor table columns (category/company), apply that
      // BEFORE paginating users; otherwise pages can contain inconsistent counts.
      let advisorFilteredUserIds: string[] | null = null;
      if (serviceCategoryId || companyId) {
        let advisorFilterQuery = this.supabase
          .from('advisors')
          .select('user_id')
          .eq('is_visible', true);

        if (serviceCategoryId) {
          advisorFilterQuery = advisorFilterQuery.eq(
            'service_category_id',
            serviceCategoryId,
          );
        }

        if (companyId) {
          advisorFilterQuery = advisorFilterQuery.eq('company_id', companyId);
        }

        const { data: advisorFilterRows, error: advisorFilterError } =
          await advisorFilterQuery;

        if (advisorFilterError) {
          this.logger.error(
            `Error pre-filtering advisors: ${advisorFilterError.message}`,
          );
          throw new InternalServerErrorException(
            'Failed to filter public advisors',
          );
        }

        advisorFilteredUserIds = (advisorFilterRows || [])
          .map((r: any) => r?.user_id)
          .filter(Boolean);

        if (advisorFilteredUserIds.length === 0) {
          return {
            advisors: [],
            total: 0,
            page,
            limit,
            totalPages: 0,
          };
        }
      }

      // Get users
      let userQuery = this.supabase
        .from('users')
        .select(
          `
          id,
          username,
          first_name,
          last_name,
          phone,
          email,
          avatar_url,
          is_active,
          is_approved,
          email_verified,
          role,
          last_login,
          created_at
        `,
          { count: 'exact' },
        )
        // Include all advisor role variants for public listing
        .in('role', [
          'financial-advisor', // legacy premium
          'premium-financial-advisor', // new premium
          'free-financial-advisor', // free
          'agency-financial-advisor', // agency
        ])
        .eq('is_approved', true)
        .eq('is_active', true)
        .is('deactivated_at', null);

      if (advisorFilteredUserIds) {
        userQuery = userQuery.in('id', advisorFilteredUserIds);
      }

      if (name) {
        userQuery = userQuery.or(
          `first_name.ilike.%${name}%,last_name.ilike.%${name}%`,
        );
      }

      const {
        data: users,
        error: usersError,
        count,
      } = await userQuery
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (usersError) {
        this.logger.error(
          `Error fetching financial advisor users: ${usersError.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to fetch financial advisors',
        );
      }

      if (!users || users.length === 0) {
        return {
          advisors: [],
          total: 0,
          page,
          limit,
          totalPages: 0,
        };
      }

      const userIds = users.map((user) => user.id);

      // Get advisor data
      const { data: advisors, error: advisorsError } = await this.supabase
        .from('advisors')
        .select('*')
        .in('user_id', userIds)
        .eq('is_visible', true);

      if (advisorsError) {
        this.logger.warn(
          `Error fetching advisor profiles: ${advisorsError.message}`,
        );
      }

      // Fetch user addresses
      const { data: addresses, error: addressesError } = await this.supabase
        .from('user_address')
        .select('*')
        .in('user_id', userIds)
        .eq('is_deleted', false);

      if (addressesError) {
        this.logger.warn(`Error fetching addresses: ${addressesError.message}`);
      }

      // ✅ Fetch categories from the correct table
      const serviceCategoryIds = [
        ...new Set(
          (advisors || []).map((a) => a.service_category_id).filter(Boolean),
        ),
      ];

      const categoriesMap = new Map();
      if (serviceCategoryIds.length > 0) {
        const { data: categories, error: categoriesError } = await this.supabase
          .from('categories') // ✅ Changed from 'service_categories' to 'categories'
          .select('id, name, image')
          .in('id', serviceCategoryIds);

        if (categoriesError) {
          this.logger.warn(
            `Error fetching categories: ${categoriesError.message}`,
          );
        } else if (categories) {
          this.logger.log(`✅ Fetched ${categories.length} categories`);
          categories.forEach((cat) => {
            categoriesMap.set(cat.id, cat);
            this.logger.debug(`Category: ${cat.id} - ${cat.name}`);
          });
        }
      }

      // Create maps
      const advisorsMap = new Map();
      (advisors || []).forEach((advisor) => {
        advisorsMap.set(advisor.user_id, advisor);
      });

      const addressesMap = new Map();
      (addresses || []).forEach((address) => {
        addressesMap.set(address.user_id, address);
      });

      // Query FixFinanz + Google ratings using advisor user IDs (ratings.advisor_id = users.id)
      this.logger.log(
        `Querying combined ratings for ${userIds.length} advisor user IDs`,
      );

      const { data: ratings, error: ratingsError } = await this.supabase
        .from('ratings')
        .select(
          'advisor_id, stars, user_id, source, invitation_status, message, moderation_status',
        )
        .in('advisor_id', userIds)
        .eq('is_deleted', false)
        // Include approved reviews and legacy rows where moderation_status is NULL.
        .or('moderation_status.eq.approved,moderation_status.is.null');

      if (ratingsError) {
        this.logger.error(`Error fetching ratings: ${ratingsError.message}`);
        this.logger.error(`Error details: ${JSON.stringify(ratingsError)}`);
      } else {
        this.logger.log(
          `✅ Successfully fetched ${ratings?.length || 0} FixFinanz ratings for ${userIds.length} advisors`,
        );
        if (ratings && ratings.length > 0) {
          this.logger.debug(`Sample rating: ${JSON.stringify(ratings[0])}`);
        }
      }

      const { data: googleReviews, error: googleReviewsError } =
        await this.supabase
          .from('google_reviews')
          .select('advisor_id, stars')
          .in('advisor_id', userIds)
          .eq('is_deleted', false);

      if (googleReviewsError) {
        this.logger.warn(
          `Error fetching google reviews: ${googleReviewsError.message}`,
        );
      } else {
        this.logger.log(
          `✅ Successfully fetched ${googleReviews?.length || 0} Google reviews for ${userIds.length} advisors`,
        );
      }

      // Calculate combined average ratings (FixFinanz ratings + Google reviews)
      const ratingsMap = new Map<
        string,
        { totalStars: number; count: number }
      >();

      const addRatingToMap = (advisorUserId: string, stars: unknown): void => {
        const parsedStars = Number(stars);
        if (!advisorUserId || !Number.isFinite(parsedStars) || parsedStars <= 0) {
          return;
        }

        if (!ratingsMap.has(advisorUserId)) {
          ratingsMap.set(advisorUserId, { totalStars: 0, count: 0 });
        }

        const current = ratingsMap.get(advisorUserId)!;
        current.totalStars += parsedStars;
        current.count += 1;
      };

      (ratings || []).forEach((rating: any) => {
        // Skip placeholders/incomplete rows (especially invitation placeholders)
        const source = String(rating?.source || '');
        const invitationStatus = rating?.invitation_status;
        const message = rating?.message;

        if (source === 'invitation' && invitationStatus !== 'submitted') {
          return;
        }

        // Invitation placeholders (and some legacy rows) can have message=null; don't count
        // those as real reviews.
        if (message == null) {
          return;
        }

        addRatingToMap(rating?.advisor_id, rating?.stars);
      });

      (googleReviews || []).forEach((googleReview: any) => {
        addRatingToMap(googleReview?.advisor_id, googleReview?.stars);
      });

      // Log ratings statistics for debugging
      this.logger.log(
        `✅ Calculated combined ratings (FixFinanz + Google) for ${ratingsMap.size} advisors with reviews`,
      );
      if (ratingsMap.size > 0) {
        ratingsMap.forEach((stats, userId) => {
          const avg = (stats.totalStars / stats.count).toFixed(1);
          this.logger.debug(
            `Advisor ${userId}: ${stats.count} reviews, average: ${avg} stars`,
          );
        });
      } else {
        this.logger.warn('⚠️  No ratings found for any advisors');
      }

      // Transform users into advisor format
      const transformedAdvisors = users.map((user) => {
        const advisor = advisorsMap.get(user.id);
        const address = addressesMap.get(user.id);
        const ratingStats = ratingsMap.get(user.id) || {
          totalStars: 0,
          count: 0,
        };

        // Calculate average rating the same way as in findPublicAdvisorProfile
        const averageRating =
          ratingStats.count > 0
            ? Number((ratingStats.totalStars / ratingStats.count).toFixed(1))
            : 0;

        // Get actual category data
        const categoryData = advisor?.service_category_id
          ? categoriesMap.get(advisor.service_category_id)
          : null;

        // Format location string from address
        let locationString = '';
        if (address) {
          const parts: string[] = [];
          if (address.postal_code) parts.push(address.postal_code);
          if (address.city) parts.push(address.city);
          if (parts.length > 0) {
            locationString = parts.join(' ');
            if (address.country) {
              locationString += `, ${address.country}`;
            }
          }
          locationString = locationString.trim();
        }

        // ✅ Build advisor object with calculated ratings
        // IMPORTANT: average_rating and total_reviews MUST come from calculations, not advisor table
        // DO NOT include email or phone in public listing
        return {
          // Basic IDs
          id: advisor?.id || user.id,
          user_id: user.id,

          // User information (NO email or phone for public)
          username: user.username || '',
          first_name: user.first_name || '',
          last_name: user.last_name || '',
          avatar_url: user.avatar_url || '/default-avatar.png',

          // Advisor flags
          broker: advisor?.broker || false,
          freelancer: advisor?.freelancer || false,

          // ⭐ CALCULATED RATINGS - These override any values from advisors table
          average_rating: averageRating,
          total_reviews: ratingStats.count,
          total_views: 0,

          // Location
          location: locationString || advisor?.location || '',

          // Category information
          categories: categoryData || {
            name: 'Finanzexperte',
            image: null,
          },
          service_category_id: advisor?.service_category_id || null,

          // Address information
          address: address
            ? {
                postal_code: address.postal_code || null,
                city: address.city || null,
                state: address.state || null,
                country: address.country || null,
                full_address: address.address || null,
              }
            : null,

          // Profile details
          about: advisor?.about || '',
          service_title:
            advisor?.service_title || categoryData?.name || 'Finanzexperte',
          experience: advisor?.experience || '',
          website: advisor?.website || '',
          languages: advisor?.languages || '',
          specialties: advisor?.specialties || '',
          company_id: advisor?.company_id || null,
        };
      });

      // Log a sample to verify
      if (transformedAdvisors.length > 0) {
        this.logger.debug(
          `Sample advisor: ${transformedAdvisors[0].first_name} ${transformedAdvisors[0].last_name} - Rating: ${transformedAdvisors[0].average_rating}, Reviews: ${transformedAdvisors[0].total_reviews}`,
        );
      }

      // Apply filters
      let filteredAdvisors = transformedAdvisors;

      if (companyId) {
        filteredAdvisors = filteredAdvisors.filter(
          (advisor) => advisor.company_id === companyId,
        );
      }

      if (serviceCategoryId) {
        filteredAdvisors = filteredAdvisors.filter(
          (advisor) => advisor.service_category_id === serviceCategoryId,
        );
      }

      if (location) {
        filteredAdvisors = filteredAdvisors.filter(
          (advisor) =>
            advisor.location?.toLowerCase().includes(location.toLowerCase()) ||
            advisor.address?.city
              ?.toLowerCase()
              .includes(location.toLowerCase()) ||
            advisor.address?.state
              ?.toLowerCase()
              .includes(location.toLowerCase()) ||
            advisor.address?.postal_code
              ?.toLowerCase()
              .includes(location.toLowerCase()) ||
            advisor.address?.country
              ?.toLowerCase()
              .includes(location.toLowerCase()),
        );
      }

      if (minRating) {
        filteredAdvisors = filteredAdvisors.filter(
          (advisor) => advisor.average_rating >= minRating,
        );
      }

      return {
        advisors: filteredAdvisors,
        total: count || filteredAdvisors.length,
        page,
        limit,
        totalPages: Math.ceil((count || filteredAdvisors.length) / limit),
      };
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching public advisors: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to fetch public advisors');
    }
  }
  /**
   * Get approved financial advisor profile by user ID
   * @param id - User ID of the financial advisor
   * @returns Complete advisor profile with user data
   */
  /**
   * ✅ Service Update – Advisor Profile Fetch
   * -------------------------------------------------------------
   * WHAT CHANGED:
   * 1️⃣ Now returns the **complete advisor profile** in one call
   *    (all personal info, availability, and appointments).
   *
   * 2️⃣ Added an **extra query** to fetch *all appointments* for
   *    this specific advisor and merge them into the response.
   *
   * 3️⃣ Weekly schedule is included in the response under
   *    `weekly_schedule` so the frontend can highlight booked days.
   *
   * 4️⃣ Final response shape is aligned with what the frontend
   *    expects, for example:
   *    {
   *      id: string,
   *      name: string,
   *      bio: string,
   *      weekly_schedule: [
   *        {
   *          weekday: "Monday",
   *          start: "09:00",
   *          end: "17:00",
   *          is_available: true,
   *          booked_slots: [
   *            { start_time: "10:00", end_time: "10:30", status: "booked" }
   *          ]
   *        },
   *        ...
   *      ],
   *      appointments: [
   *        {
   *          id: string,
   *          date: "2025-09-29",
   *          start_time: "10:00",
   *          end_time: "10:30",
   *          status: "confirmed"
   *        },
   *        ...
   *      ]
   *    }
   *
   * WHY:
   * - So the frontend can render the weekly calendar and mark
   *   booked slots/days without making extra API calls.
   *
   * NOTE:
   * - Keep the structure consistent with the example above.
   * - Any new fields added in the DB must be mapped here.
   */

  async findPublicAdvisorProfile(id: string): Promise<any> {
    try {
      this.logger.debug(`Fetching public advisor profile for user ID: ${id}`);

      // Get user data
      const { data: userData, error: userError } = await this.supabase
        .from('users')
        .select(
          'id, first_name, last_name, email, phone, avatar_url, is_active, is_approved, email_verified, role, created_at',
        )
        .eq('id', id)
        // Allow all advisor role variants for public profile
        .in('role', [
          'financial-advisor', // legacy premium
          'premium-financial-advisor', // new premium
          'free-financial-advisor', // free
          'agency-financial-advisor', // agency
        ])
        .eq('is_approved', true)
        .eq('is_active', true)
        .is('deactivated_at', null)
        .single();

      if (userError || !userData) {
        throw new NotFoundException(
          `Approved financial advisor not found with user ID: ${id}`,
        );
      }

      // Get advisor profile
      const { data: advisorData, error: advisorError } = await this.supabase
        .from('advisors')
        .select('*')
        .eq('user_id', id)
        .eq('is_visible', true)
        .single();

      if (advisorError || !advisorData) {
        this.logger.warn(`No advisor profile found for user ${id}`);
      }

      // Get service category if advisor exists
      let categoryData: {
        id: string;
        name: string;
        image: string | null;
      } | null = null;
      if (advisorData?.service_category_id) {
        const { data: category, error: categoryError } = await this.supabase
          .from('categories')
          .select('id, name, image')
          .eq('id', advisorData.service_category_id)
          .single();

        if (categoryError) {
          this.logger.warn(
            `Error fetching service category: ${categoryError.message}`,
          );
        } else if (category) {
          categoryData = category as {
            id: string;
            name: string;
            image: string | null;
          };
        }
      }

      // Get ALL appointments for the advisor (no date limit)
      let appointmentsData: any[] = [];
      if (advisorData) {
        const { data: appointments, error: appointmentsError } =
          await this.supabase
            .from('appointments')
            .select(
              'id, date, start_time, end_time, status, customer_id, title, description, type',
            )
            .eq('created_by', id) // Advisor's appointments
            .eq('is_deleted', false)
            .neq('status', 'cancelled')
            .order('date', { ascending: true })
            .order('start_time', { ascending: true });

        if (appointmentsError) {
          this.logger.warn(
            `Error fetching appointments: ${appointmentsError.message}`,
          );
        } else {
          appointmentsData = appointments || [];
        }
      }

      // Generate weekly schedule based ONLY on actual appointments data
      const weeklySchedule =
        this.generateWeeklyScheduleFromAppointments(appointmentsData);

      // Get advisor ratings
      let ratingsData: any[] = [];
      let googleReviewsData: any[] = [];
      let averageRating = 0;
      let totalReviews = 0;

      if (advisorData) {
        const { data: ratings, error: ratingsError } = await this.supabase
          .from('ratings')
          .select(
            `
          stars,
          message,
          created_at,
          rating_by,
          source,
          invitation_status,
          moderation_status
        `,
          )
          .eq('advisor_id', userData.id) // ratings.advisor_id stores user_id, not advisor.id
          .eq('is_deleted', false)
          // Only include approved reviews in profile rating stats (include legacy NULL rows)
          .or('moderation_status.eq.approved,moderation_status.is.null')
          .order('created_at', { ascending: false });

        if (ratingsError) {
          this.logger.warn(`Error fetching ratings: ${ratingsError.message}`);
        } else {
          const safeRatings = (ratings || []).filter((r: any) => {
            const status = r?.invitation_status;
            const source = String(r?.source || '');
            const message = r?.message;

            if (source === 'invitation') {
              if (status !== 'submitted') return false;
            }

            // Exclude placeholders/incomplete rows.
            if (message == null) return false;

            // For non-invitation sources, invitation_status is irrelevant
            return true;
          });

          ratingsData = safeRatings;
        }

        const { data: googleReviews, error: googleReviewsError } =
          await this.supabase
            .from('google_reviews')
            .select(
              'stars, comment, author_name, author_photo_url, review_date, created_at',
            )
            .eq('advisor_id', userData.id)
            .eq('is_deleted', false);

        if (googleReviewsError) {
          this.logger.warn(
            `Error fetching google reviews: ${googleReviewsError.message}`,
          );
        } else {
          googleReviewsData = googleReviews || [];
        }

        const fixfinanzStars = ratingsData
          .map((r: any) => Number(r?.stars))
          .filter((n: number) => Number.isFinite(n) && n > 0);

        const googleStars = googleReviewsData
          .map((r: any) => Number(r?.stars))
          .filter((n: number) => Number.isFinite(n) && n > 0);

        const allStars = [...fixfinanzStars, ...googleStars];
        totalReviews = allStars.length;
        averageRating =
          totalReviews > 0
            ? allStars.reduce((sum, value) => sum + value, 0) / totalReviews
            : 0;
      }

      // Get users for ratings to show reviewer names
      const ratingUserIds = [
        ...new Set(ratingsData.map((r) => r.rating_by).filter(Boolean)),
      ];
      let ratingUsers: any[] = [];

      if (ratingUserIds.length > 0) {
        const { data: users, error: usersError } = await this.supabase
          .from('users')
          .select('id, first_name, last_name, avatar_url')
          .in('id', ratingUserIds);

        if (usersError) {
          this.logger.warn(
            `Error fetching rating users: ${usersError.message}`,
          );
        } else {
          ratingUsers = users || [];
        }
      }

      const ratingUsersMap = new Map(
        ratingUsers.map((user) => [user.id, user]),
      );

      // Fetch user address
      const { data: addressData, error: addressError } = await this.supabase
        .from('user_address')
        .select('postal_code, city, state, country, address')
        .eq('user_id', id)
        .eq('is_deleted', false)
        .single();

      if (addressError) {
        this.logger.warn(
          `Error fetching user address: ${addressError.message}`,
        );
      }

      // Format location string and address object
      let locationString = '';
      let addressObject: {
        postal_code: string | null;
        city: string | null;
        state: string | null;
        country: string | null;
        full_address: string | null;
      } | null = null;

      if (addressData) {
        // Format location string as "postal_code city, state"
        const parts: string[] = [];
        if (addressData.postal_code) parts.push(addressData.postal_code);
        if (addressData.city) parts.push(addressData.city);
        if (parts.length > 0) {
          locationString = parts.join(' ');
          if (addressData.country) {
            locationString += `, ${addressData.country}`;
          }
        }
        locationString = locationString.trim();

        // Create address object for frontend
        addressObject = {
          postal_code: addressData.postal_code || null,
          city: addressData.city || null,
          state: addressData.state || null,
          country: addressData.country || null,
          full_address: addressData.address || null,
        };
      }

      // For PUBLIC profile, sanitize sensitive data
      // Remove: email, phone, customer_id from appointments, appointment titles/descriptions
      const publicAppointments = appointmentsData.map((apt) => ({
        // ONLY return timing - no customer_id, title, or description
        date: apt.date,
        start_time: apt.start_time,
        end_time: apt.end_time,
        status: apt.status,
      }));

      const combinedRatings = [
        ...ratingsData.map((rating) => {
          const ratingUser = ratingUsersMap.get(rating.rating_by);
          return {
            rating: rating.stars,
            review: rating.message,
            created_at: rating.created_at,
            user_name: ratingUser
              ? `${ratingUser.first_name} ${ratingUser.last_name}`.trim()
              : 'Anonymous',
            user_avatar: ratingUser?.avatar_url || null,
          };
        }),
        ...googleReviewsData.map((googleReview: any) => ({
          rating: googleReview.stars,
          review: googleReview.comment,
          created_at: googleReview.review_date || googleReview.created_at,
          user_name: googleReview.author_name || 'Google User',
          user_avatar: googleReview.author_photo_url || null,
        })),
      ].sort(
        (a: any, b: any) =>
          new Date(b?.created_at || 0).getTime() -
          new Date(a?.created_at || 0).getTime(),
      );

      return {
        // User data (NO email or phone for public profile)
        id: userData.id,
        user_id: userData.id,
        first_name: userData.first_name,
        last_name: userData.last_name,
        avatar_url: userData.avatar_url,

        // Advisor data (if exists)
        ...(advisorData || {}),

        // Location data
        location: locationString,
        address: addressObject,

        // Category data
        category_name: categoryData?.name || 'Finanzexperte',
        category_image: categoryData?.image || null,

        // Weekly schedule derived ONLY from appointments
        weekly_schedule: weeklySchedule,

        // Appointments: SANITIZED (no customer_id, titles, descriptions)
        appointments: publicAppointments,

        // Available dates (only dates that have appointments)
        available_dates: [...new Set(appointmentsData.map((apt) => apt.date))],

        // Rating data
        average_rating: Number(averageRating.toFixed(1)),
        total_reviews: totalReviews,
        ratings: combinedRatings,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(
        `Unexpected error fetching public advisor profile: ${error.message}`,
      );
      throw new NotFoundException(
        `Public advisor profile not found with user ID: ${id}`,
      );
    }
  }

  /**
   * Generate weekly schedule based ONLY on actual appointments data
   * No hardcoded data - only enable dates that have appointments
   */
  private generateWeeklyScheduleFromAppointments(appointments: any[]): any[] {
    const weekDays = [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ];

    // Group appointments by weekday
    const appointmentsByWeekday = weekDays.map((weekday) => {
      const dayAppointments = appointments.filter((apt) => {
        const aptDate = new Date(apt.date);
        const dayName = weekDays[aptDate.getDay()];
        return dayName === weekday;
      });

      // If there are appointments for this day, it's available
      const hasAppointments = dayAppointments.length > 0;

      // Find earliest start time and latest end time for this weekday
      let earliestStart = '23:59';
      let latestEnd = '00:00';

      if (hasAppointments) {
        earliestStart = dayAppointments.reduce((earliest, apt) => {
          return apt.start_time < earliest ? apt.start_time : earliest;
        }, '23:59');

        latestEnd = dayAppointments.reduce((latest, apt) => {
          return apt.end_time > latest ? apt.end_time : latest;
        }, '00:00');
      }

      return {
        weekday: weekday,
        start: hasAppointments ? earliestStart.substring(0, 5) : '09:00', // Remove seconds if present
        end: hasAppointments ? latestEnd.substring(0, 5) : '17:00', // Remove seconds if present
        is_available: hasAppointments, // Only available if has appointments
        booked_slots: dayAppointments.map((apt) => ({
          start_time: apt.start_time,
          end_time: apt.end_time,
          status: apt.status,
          appointment_id: apt.id,
        })),
      };
    });

    return appointmentsByWeekday;
  }

  // Add this method to your advisor.service.ts

  /**
   * Accept advisor contract and record acceptance timestamp.
   * Also persists the exact HTML document that was accepted.
   */
  async acceptContract(
    userId: string,
    dto?: AcceptAdvisorContractDto,
    ipAddress?: string,
  ): Promise<{
    success: boolean;
    contract_accepted_at: string;
    message: string;
  }> {
    try {
      this.logger.debug(`Processing contract acceptance for user: ${userId}`);

      // Check if advisor exists
      const { data: existingAdvisor, error: fetchError } = await this.supabase
        .from('advisors')
        .select('id, contract_accepted_at, advisor_contract_accepted')
        .eq('user_id', userId)
        .single();

      if (fetchError || !existingAdvisor) {
        this.logger.error(`Advisor not found for user: ${userId}`);
        throw new NotFoundException(`Advisor not found for user: ${userId}`);
      }

      // If already accepted, just return existing timestamp
      if (existingAdvisor.contract_accepted_at) {
        this.logger.debug(`Contract already accepted by user: ${userId}`);
        return {
          success: true,
          contract_accepted_at: existingAdvisor.contract_accepted_at,
          message: 'Contract was already accepted',
        };
      }

      const acceptanceTimestamp = new Date().toISOString();

      // Update advisor with acceptance timestamp and flag
      const { error: updateError } = await this.supabase
        .from('advisors')
        .update({
          advisor_contract_accepted: true,
          contract_accepted_at: acceptanceTimestamp,
          updated_at: acceptanceTimestamp,
        })
        .eq('user_id', userId);

      if (updateError) {
        this.logger.error(`Error accepting contract: ${updateError.message}`);
        throw new InternalServerErrorException('Failed to accept contract');
      }

      // Try to persist the accepted contract HTML into storage + a dedicated table.
      // If the bucket/table/columns do not exist yet, log a warning but do not fail
      // the acceptance flow.
      if (dto?.html) {
        let storagePath: string | null = null;

        try {
          const safeTimestamp = acceptanceTimestamp
            .replace(/[:.]/g, '-')
            .replace('T', '_')
            .replace('Z', '');
          storagePath = `advisor-${existingAdvisor.id}/contract-${safeTimestamp}.html`;

          const { error: storageError } = await this.supabase.storage
            .from('advisor-contracts')
            .upload(storagePath, Buffer.from(dto.html, 'utf-8'), {
              contentType: 'text/html',
              upsert: false,
            });

          if (storageError) {
            this.logger.warn(
              `Failed to upload accepted contract HTML to storage for user ${userId}: ${storageError.message}`,
            );
            storagePath = null;
          } else {
            this.logger.debug(
              `Uploaded accepted contract HTML to storage at path ${storagePath} for user ${userId}`,
            );
          }
        } catch (storageUnexpectedError: any) {
          this.logger.warn(
            `Unexpected error while uploading accepted contract HTML for user ${userId}: ${storageUnexpectedError?.message}`,
          );
          storagePath = null;
        }

        const { error: acceptanceError } = await this.supabase
          .from('advisor_contract_acceptances')
          .insert({
            user_id: userId,
            advisor_id: existingAdvisor.id,
            contract_html: dto.html,
            accepted_at: acceptanceTimestamp,
            created_at: acceptanceTimestamp,
            accepted_ip: ipAddress || null,
            storage_path: storagePath,
          });

        if (acceptanceError) {
          this.logger.warn(
            `Failed to persist accepted contract metadata for user ${userId}: ${acceptanceError.message}`,
          );
        } else {
          this.logger.debug(
            `Persisted accepted contract metadata for user ${userId} at ${acceptanceTimestamp}`,
          );
        }
      }

      this.logger.debug(`Contract accepted successfully for user: ${userId}`);

      return {
        success: true,
        contract_accepted_at: acceptanceTimestamp,
        message: 'Contract accepted successfully',
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(
        `Unexpected error accepting contract: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to accept contract');
    }
  }

  /**
   * Check if advisor has accepted contract
   */
  async hasAcceptedContract(userId: string): Promise<{
    accepted: boolean;
    contract_accepted_at: string | null;
  }> {
    try {
      const { data, error } = await this.supabase
        .from('advisors')
        .select('advisor_contract_accepted, contract_accepted_at')
        .eq('user_id', userId)
        .single();

      if (error) {
        this.logger.error(`Error checking contract status: ${error.message}`);
        throw new NotFoundException(`Advisor not found for user: ${userId}`);
      }

      return {
        accepted:
          data.advisor_contract_accepted && data.contract_accepted_at !== null,
        contract_accepted_at: data.contract_accepted_at,
      };
    } catch (error) {
      this.logger.error(`Unexpected error checking contract: ${error.message}`);
      throw new InternalServerErrorException('Failed to check contract status');
    }
  }
}
