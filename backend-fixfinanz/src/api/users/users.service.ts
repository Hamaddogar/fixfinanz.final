
import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { UserFilterDto } from './dto/user-filter.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { CustomerService } from '../customer/customer.service';
import { IUser, UserRole } from '@api/types/user.types';
import { isFinancialAdvisorRole } from '@api/types/role-helpers';
import { UserResponseDto } from './dto/user-response.dto';
import { CreateUserDto, Platform } from './dto/create-user.dto';
import * as XLSX from 'xlsx';
import {
  PipelinesWithCustomerCountResponseDto,
  PipelineWithCustomerCountDto,
} from './dto/pipeline-customer-count.dto';
import {
  InactiveFilter,
  LoginActivityFilter,
  RegistrationDateFilter,
  UserInfoFilterDto,
} from './dto/user-info-filter.dto';
import {
  PaginatedUserInfoResponseDto,
  UserInfoResponseDto,
} from './dto/user-info-response.dto';
import {
  FinancialAdvisorUserFilterDto,
  FinancialAdvisorUserResponseDto,
  PaginatedFinancialAdvisorUserResponseDto,
} from './dto/financial-advisor-user.dto';
import { GeneratePdfContractDto } from './dto/pdf-contract.dto';
import { ContractData, PdfService } from 'src/common/services/pdf.service';

interface UserWithAuth extends IUser {
  user?: {
    email: string;
  };
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly supabase: SupabaseClient;

  constructor(
    private configService: ConfigService,
    private pdfService: PdfService,
    private notificationsService: NotificationsService,
    private customerService: CustomerService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  private mapToResponseDto(user: UserWithAuth): UserResponseDto {
    return {
      ...user,
      email: user.user?.email || '',
      created_at: user.created_at ? new Date(user.created_at) : new Date(),
      updated_at: user.updated_at ? new Date(user.updated_at) : new Date(),
      deleted_at: user.deleted_at ? new Date(user.deleted_at) : undefined,
    };
  }

  /**
   * Check if an email already exists in the system
   * Checks: public.users (email & lead_email), deactivated status, and auth.users
   * @param email - Email address to check
   * @returns Object with exists status and message
   */
  async checkEmailExists(
    email: string,
  ): Promise<{ exists: boolean; message: string }> {
    try {
      // Validate email format
      if (!email || !this.isValidEmail(email)) {
        throw new BadRequestException('Invalid email format');
      }

      this.logger.debug(`Checking email existence for: ${email}`);

      // Normalize email to lowercase for consistent checking
      const normalizedEmail = email.toLowerCase().trim();

      // Check if email exists in users table (both email and lead_email fields)
      const { data: existingUser, error: userError } = await this.supabase
        .from('users')
        .select('id, email, lead_email, is_active, deactivated_at, role')
        .or(`email.eq.${normalizedEmail},lead_email.eq.${normalizedEmail}`)
        .maybeSingle();

      if (userError && userError.code !== 'PGRST116') {
        this.logger.error(`Error checking users table: ${userError.message}`);
        throw new InternalServerErrorException(
          'Failed to check email availability',
        );
      }

      // User exists in public.users table
      if (existingUser) {
        // Check if user is deactivated
        if (existingUser.deactivated_at) {
          this.logger.debug(
            `Email ${normalizedEmail} belongs to a deactivated user`,
          );
          return {
            exists: true,
            message:
              'This account has been deactivated. Please contact support to reactivate.',
          };
        }

        // Check if user is inactive but not deactivated
        if (!existingUser.is_active) {
          this.logger.debug(
            `Email ${normalizedEmail} belongs to an inactive user`,
          );
          return {
            exists: true,
            message:
              'Email is already registered but account is inactive. Please verify your email or contact support.',
          };
        }

        // User exists and is active
        this.logger.debug(
          `Email ${normalizedEmail} is already registered and active`,
        );
        return {
          exists: true,
          message: 'Email is already registered',
        };
      }

      // Check if email exists in auth.users (orphaned or pending verification)
      try {
        const { data: authUsers } = await this.supabase.auth.admin.listUsers();
        const authUser = authUsers?.users?.find(
          (u: any) => u.email?.toLowerCase() === normalizedEmail,
        );

        if (authUser) {
          this.logger.debug(
            `Email ${normalizedEmail} exists in auth.users (orphaned or pending)`,
          );
          return {
            exists: true,
            message:
              'Email is already registered but not verified. Please check your email for verification link or request a new one.',
          };
        }
      } catch (authError) {
        this.logger.error(`Error checking auth.users: ${authError.message}`);
        // Don't throw - continue to return available
      }

      // Email is available
      this.logger.debug(
        `Email ${normalizedEmail} is available for registration`,
      );
      return {
        exists: false,
        message: 'Email is available',
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      this.logger.error(`Unexpected error checking email: ${error.message}`);
      throw new InternalServerErrorException(
        'Failed to check email availability',
      );
    }
  }

  /**
   * Validate email format using regex
   * @param email - Email to validate
   * @returns Boolean indicating if email is valid
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
  async findUsersByStageAndConsultant(
    stageId: string,
    consultantId: string,
  ): Promise<any> {
    try {
      // Start from customer_stage table to properly filter by stage first
      // Then join with customers and users tables
      const { data, error } = await this.supabase
        .from('customer_stage')
        .select(
          `
                    id,
                    stage_id,
                    customer_id,
                    created_at,
                    updated_at,
                    stages!inner(
                        id,
                        name,
                        color,
                        position,
                        pipelines(
                            id,
                            name,
                            type
                        )
                    ),
                    users!inner(
                        id,
                        first_name,
                        last_name,
                        lead_email,
                        lead_phone,
                        avatar_url,
                        role,
                        is_active,
                        email_verified,
                        is_approved,
                        created_at,
                        updated_at,
                        customers!inner(
                            id,
                            user_id,
                            consultant_id,
                            deal_id,
                            deal_name,
                            company_name,
                            platform,
                            website,
                            title,
                            status,
                            is_converted,
                            lead_type,
                            additional_data,
                            created_at,
                            updated_at
                        )
                    )
                `,
        )
        .eq('stage_id', stageId)
        // Ensure we only load customers assigned to the given consultant.
        // This significantly reduces payload size for busy stages and avoids
        // long-running queries that can hit the 60s HTTP timeout on the
        // frontend when opening the lead overview modal.
        .eq('users.customers.consultant_id', consultantId)
        .order('created_at', { ascending: false });

      if (error) {
        this.logger.error(
          `Error fetching customers by stage and consultant: ${error.message}`,
        );
        throw error;
      }
      // Transform the data to a cleaner structure
      const transformedData =
        data?.map((item: any) => ({
          // Customer information
          customer: {
            id: item.users.customers.id,
            user_id: item.users.customers.user_id,
            consultant_id: item.users.customers.consultant_id,
            deal_id: item.users.customers.deal_id,
            deal_name: item.users.customers.deal_name,
            company_name: item.users.customers.company_name,
            platform: item.users.customers.platform,
            website: item.users.customers.website,
            title: item.users.customers.title,
            is_converted: item.users.customers.is_converted,
            created_at: item.users.customers.created_at,
            updated_at: item.users.customers.updated_at,
            additional_data: item.users.customers.additional_data,
            status: item.users.customers.status,
          },
          // User information
          user: {
            id: item.users.id,
            first_name: item.users.first_name,
            last_name: item.users.last_name,
            lead_email: item.users.lead_email,
            lead_phone: item.users.lead_phone,
            avatar_url: item.users.avatar_url,
            role: item.users.role,
            is_active: item.users.is_active,
            is_approved: item.users.is_approved,
            email_verified: item.users.email_verified,
            created_at: item.users.created_at,
            updated_at: item.users.updated_at,
            status: item.users.status,
          },
          // Stage assignment information
          stage_assignment: {
            id: item.id,
            stage_id: item.stage_id,
            customer_id: item.customer_id,
            created_at: item.created_at,
            updated_at: item.updated_at,
          },
          // Stage information
          stage: item.stages
            ? {
                id: item.stages.id,
                name: item.stages.name,
                color: item.stages.color,
                position: item.stages.position,
                pipeline: item.stages.pipelines,
              }
            : null,
        })) || [];

      return transformedData;
    } catch (error) {
      throw new InternalServerErrorException(
        'Failed to fetch customers by stage and consultant',
      );
    }
  }

  async findContactsByConsultant(
    consultantId: string,
    search?: string,
    limit: number = 20,
    offset: number = 0,
    extraFilters?: {
      pipelineId?: string;
      stageId?: string;
      source?: string;
      customerType?: string;
    },
  ): Promise<any> {
    try {
      // Build a single join to users and traverse to stages → pipelines
      // NOTE: For pipeline-scoped queries we must use INNER joins on
      // users.customer_stage (and stages) so that the filter actually restricts
      // the parent customers rows.
      const customerStageJoin = extraFilters?.pipelineId
        ? 'customer_stage!inner'
        : 'customer_stage';
      const stagesJoin = extraFilters?.pipelineId ? 'stages!inner' : 'stages';

      let query = this.supabase
        .from('customers')
        .select(
          `
          id, user_id, consultant_id, company_name, platform, website, status, is_converted, lead_type, additional_data, created_at, updated_at,
          users:users!inner(
            id,
            first_name,
            last_name,
            email,
            phone,
            lead_email,
            lead_phone,
            last_login,
            email_verified,
            created_at,
            updated_at,
            ${customerStageJoin}(
              id,
              stage_id,
              created_at,
              updated_at,
              ${stagesJoin}(
                id,
                name,
                pipeline_id,
                pipelines(id,name)
              )
            )
          )
        `,
          { count: 'exact' },
        )
        .eq('consultant_id', consultantId)
        .order('created_at', { ascending: false });

      // Apply pipeline and stage filters via related users.customer_stage
      if (extraFilters?.stageId) {
        query = query.eq('users.customer_stage.stage_id', extraFilters.stageId);
      }

      // Apply pipeline filter at DB level.
      // We filter via users.customer_stage.stage_id for all stages in the pipeline.
      // This is more reliable than trying to filter on nested stages.pipeline_id.
      if (extraFilters?.pipelineId) {
        const { data: stages, error: stagesError } = await this.supabase
          .from('stages')
          .select('id')
          .eq('pipeline_id', extraFilters.pipelineId);

        if (stagesError) {
          this.logger.error(
            `Error fetching stages for pipeline: ${stagesError.message}`,
          );
          throw stagesError;
        }

        const stageIds: string[] = Array.isArray(stages)
          ? stages.map((s: any) => s.id).filter(Boolean)
          : [];

        if (stageIds.length === 0) {
          return { data: [], total: 0 };
        }

        const orExpr = stageIds.map((id) => `stage_id.eq.${id}`).join(',');
        query = query.or(orExpr, { foreignTable: 'users.customer_stage' });
      }

      // Customer type filter: 'user' vs 'lead'. Apply at DB level so pagination
      // remains efficient.
      if (extraFilters?.customerType) {
        if (extraFilters.customerType === 'user') {
          query = query.eq('is_converted', true);
        } else if (extraFilters.customerType === 'lead') {
          // Some records may have NULL; treat NULL as lead as well.
          query = query.or('is_converted.is.null,is_converted.eq.false');
        }
      }

      // Apply source filter at DB level on customers.platform
      if (extraFilters?.source) {
        const src = (extraFilters.source || '').toLowerCase();
        if (src === 'fb') {
          query = query.eq('platform', 'fb');
        } else if (src === 'ig') {
          query = query.eq('platform', 'ig');
        } else if (src === 'funnel') {
          query = query.eq('platform', 'funnel');
        } else if (src === 'profile') {
          query = query.eq('platform', 'profile');
        } else if (src === 'manual') {
          // include NULL as manual
          query = query.or('platform.is.null,platform.eq.manual');
        }
      }
      // Remove legacy alias handling; only fb, ig, funnel, profile, manual are supported

      let nameParts: string[] = [];
      if (search && search.trim()) {
        const q = search.trim();
        nameParts = q.split(/\s+/).filter(Boolean);
        if (nameParts.length < 2) {
          query = query.or(
            `first_name.ilike.%${q}%,last_name.ilike.%${q}%,lead_email.ilike.%${q}%`,
            { foreignTable: 'users' },
          );
        }
      }

      // Post-fetch filtering is ONLY needed for multi-word full-name search.
      // Pipeline and customer type filters are applied at DB level above.
      const hasPostFetchFilters = Boolean(
        search && search.trim().split(/\s+/).length >= 2,
      );

      const { data, error, count } = hasPostFetchFilters
        ? await query
        : await query.range(offset, offset + limit - 1);
      if (error) throw error;

      // Normalize platform/source to short codes: fb, ig, funnel, profile, manual
      const normalize = (val?: string | null): string => {
        const v = (val || '').toString().toLowerCase();
        if (v === 'fb' || v === 'facebook') return 'fb';
        if (v === 'ig' || v === 'instagram') return 'ig';
        if (v === 'meta') return 'fb'; // Meta leads default to Facebook
        if (v === 'funnel' || v === 'form' || v === 'form builder')
          return 'funnel';
        if (v === 'profile' || v === 'profile leads' || v === 'profile_leads')
          return 'profile';
        // Fallback and explicit manual
        return 'manual';
      };
      let normalized = (data || []).map((row: any) => ({
        ...row,
        platform: normalize(row.platform),
        // expose nested users.last_login at root for clients expecting top-level field
        last_login: row?.users?.last_login ?? null,
      }));

      // Apply full-name filter after fetch when two tokens are provided
      if (nameParts.length >= 2) {
        const first = nameParts[0].toLowerCase();
        const last = nameParts.slice(1).join(' ').toLowerCase();
        normalized = normalized.filter(
          (r: any) =>
            (r.users?.first_name || '').toLowerCase().includes(first) &&
            (r.users?.last_name || '').toLowerCase().includes(last),
        );
      }

      // If any post-fetch filters were applied, paginate after filtering
      // Otherwise, use DB count and already paginated data
      let finalData = normalized;
      let finalTotal = count ?? normalized.length;

      if (hasPostFetchFilters) {
        // Calculate total from filtered results
        finalTotal = normalized.length;
        // Apply pagination after filtering
        finalData = normalized.slice(offset, offset + limit);
      }

      return { data: finalData, total: finalTotal };
    } catch (error) {
      this.logger.error(
        `Error fetching contacts by consultant: ${error.message}`,
      );
      throw error;
    }
  }

  async findAll(filters: UserFilterDto): Promise<any> {
    // Check if role is any financial advisor type
    const isAdvisorRole = [
      UserRole.FINANCE_ADVISOR,
      UserRole.PREMIUM_FINANCE_ADVISOR,
      UserRole.FREE_FINANCE_ADVISOR,
      UserRole.AGENCY_FINANCE_ADVISOR,
    ].includes(filters.role as UserRole);

    const columns = isAdvisorRole
      ? '*, advisors(*), customers(*, consultant_id, stages(*, pipelines(*, companies(*))))'
      : '*, customers(*, consultant_id, stages(*, pipelines(*, companies(*))))';
    let query = this.supabase.from('users').select(columns);

    // Apply filters
    if (filters.role) {
      query = query.eq('role', filters.role);
    }

    if (typeof filters.is_active === 'boolean') {
      query = query.eq('is_active', filters.is_active);
    }

    if (typeof filters.is_approved === 'boolean') {
      query = query.eq('is_approved', filters.is_approved);
    }

    if (filters.search) {
      query = query.or(
        `first_name.ilike.%${filters.search}%,` +
          `last_name.ilike.%${filters.search}%,` +
          `user.email.ilike.%${filters.search}%`,
      );
    }

    // Filter by consultant_id in customers table
    if (filters.consultant_id) {
      query = query.eq('customers.consultant_id', filters.consultant_id);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data; //(data as unknown as UserWithAuth[]).map(user => this.mapToResponseDto(user));
  }

  async findAllCustomers(filters?: UserFilterDto): Promise<any> {
    let query = this.supabase
      .from('users')
      .select('id, first_name, last_name, email, role');

    // Apply role filter if provided, otherwise default to regular user roles
    if (filters?.role) {
      if (filters.role === UserRole.USER) {
        query = query.in('role', [UserRole.USER, UserRole.CEO]);
      } else {
        query = query.eq('role', filters.role);
      }
    } else {
      // Default behavior: only get users with regular end-customer roles
      query = query.in('role', [UserRole.USER, UserRole.CEO]);
    }

    // Apply other filters if provided
    if (filters?.search) {
      query = query.or(
        `first_name.ilike.%${filters.search}%,` +
          `last_name.ilike.%${filters.search}%,` +
          `email.ilike.%${filters.search}%`,
      );
    }

    if (typeof filters?.is_active === 'boolean') {
      query = query.eq('is_active', filters.is_active);
    }

    if (typeof filters?.is_approved === 'boolean') {
      query = query.eq('is_approved', filters.is_approved);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data;
  }

  async findOne(id: string): Promise<UserResponseDto> {
    const { data, error } = await this.supabase
      .from('users')
      .select(
        '*, advisors(*), customers(*), calendar_settings(id, weekly_schedule)',
      )
      .eq('id', id)
      .single();

    if (error) throw error;
    return this.mapToResponseDto(data as unknown as UserWithAuth);
  }

  /**
   * Get user's last login information
   * @param id - User ID
   * @returns User's last login timestamp
   */
  async getUserLastLogin(id: string): Promise<{ last_login: Date | null }> {
    const { data, error } = await this.supabase
      .from('users')
      .select('last_login')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException('User not found');
    }

    return {
      last_login: data.last_login ? new Date(data.last_login) : null,
    };
  }

  async update(
    id: string,
    updateData: Partial<UserResponseDto>,
  ): Promise<UserResponseDto> {
    const { data, error } = await this.supabase
      .from('users')
      .update(updateData)
      .eq('id', id)
      .select(
        '*, advisors(*), customers(*), calendar_settings(id, weekly_schedule)',
      )
      .single();

    if (error) throw error;
    return this.mapToResponseDto(data as unknown as UserWithAuth);
  }

  async delete(id: string): Promise<void> {
    try {
      // Step 1: Delete all related data
      // Note: appointments will CASCADE delete automatically after migration

      // Delete user-owned data
      await this.supabase.from('pipelines').delete().eq('user_id', id);
      await this.supabase.from('customer_stage').delete().eq('customer_id', id);
      await this.supabase.from('calendar_settings').delete().eq('user_id', id);
      await this.supabase.from('email_signatures').delete().eq('user_id', id);
      await this.supabase.from('user_address').delete().eq('user_id', id);
      await this.supabase.from('user_email').delete().eq('user_id', id);
      await this.supabase.from('user_phone').delete().eq('user_id', id);
      await this.supabase.from('lead_activities').delete().eq('user_id', id);
      await this.supabase.from('customers').delete().eq('user_id', id);
      await this.supabase.from('advisors').delete().eq('user_id', id);

      // Step 2: Delete from users table
      const { error: userError } = await this.supabase
        .from('users')
        .delete()
        .eq('id', id);

      if (userError) {
        this.logger.error(`Users table delete failed: ${userError.message}`);
        throw userError;
      }

      // Step 3: Delete from auth.users (allows email reuse, CASCADE deletes appointments)
      try {
        const { error: authError } = await this.supabase.auth.admin.deleteUser(
          id,
          false, // hard delete to allow email reuse
        );

        if (authError) {
          this.logger.error(
            `Failed to delete from auth.users: ${authError.message}`,
          );
          // Don't throw - user might not exist in auth.users (e.g., unverified lead)
          // Just log the error and continue
        } else {
          this.logger.log(`Deleted user ${id} from auth.users`);
        }
      } catch (authDeleteError) {
        this.logger.error(
          `Exception deleting from auth.users: ${authDeleteError.message}`,
        );
        // Don't throw - continue with public.users deletion
      }

      this.logger.log(
        `Successfully deleted user ${id} from public.users and related tables`,
      );
    } catch (error) {
      this.logger.error(`Failed to delete user ${id}: ${error.message}`);
      throw new InternalServerErrorException(
        `Failed to delete user: ${error.message}`,
      );
    }
  }

  /**
   * Find an existing lead user (role=user, signup=false) by normalized
   * email/phone using the `get_user_id_by_email_or_phone` Postgres
   * function.
   */
  private async findExistingLeadUserIdByEmailOrPhone(
    email?: string | null,
    phone?: string | null,
  ): Promise<string | null> {
    const normalizedEmail = email ? email.toLowerCase().trim() : null;
    const rawPhone = phone ? phone.toString().trim() : null;

    if (!normalizedEmail && !rawPhone) {
      return null;
    }

    try {
      const { data, error } = await this.supabase.rpc(
        'get_user_id_by_email_or_phone',
        {
          p_lead_email: normalizedEmail,
          p_lead_phone: rawPhone,
        },
      );

      if (error) {
        this.logger.error(
          `Error calling get_user_id_by_email_or_phone: ${error.message}`,
        );
        return null;
      }

      if (data && Array.isArray(data) && data.length > 0 && data[0]?.id) {
        return data[0].id as string;
      }

      return null;
    } catch (err: any) {
      this.logger.error(
        `Unexpected error in findExistingLeadUserIdByEmailOrPhone: ${err.message}`,
      );
      return null;
    }
  }

  /**
   * Consultant-scoped lead dedupe.
   *
   * Why: Global dedupe can cause leads from campaign A to be "reused" from
   * another advisor/campaign, which means they never get a customer_stage in
   * the target advisor's pipeline (exactly the 27 vs 9 discrepancy).
   */
  private async findExistingLeadUserIdByEmailOrPhoneForConsultant(
    email: string | null | undefined,
    phone: string | null | undefined,
    consultantId: string,
  ): Promise<string | null> {
    const normalizedEmail = email ? email.toLowerCase().trim() : null;
    const rawPhone = phone ? phone.toString().trim() : null;

    if (!normalizedEmail && !rawPhone) return null;

    try {
      const { data, error } = await this.supabase.rpc(
        'get_lead_user_id_by_email_or_phone_for_consultant',
        {
          p_consultant_id: consultantId,
          p_lead_email: normalizedEmail,
          p_lead_phone: rawPhone,
        },
      );

      if (error) {
        // Backward compatible fallback: if the function isn't deployed yet.
        this.logger.warn(
          `Lead dedupe RPC get_lead_user_id_by_email_or_phone_for_consultant failed (falling back to global): ${error.message}`,
        );
        return await this.findExistingLeadUserIdByEmailOrPhone(
          normalizedEmail,
          rawPhone,
        );
      }

      if (data && Array.isArray(data) && data.length > 0 && data[0]?.id) {
        return data[0].id as string;
      }

      return null;
    } catch (err: any) {
      this.logger.warn(
        `Unexpected error in consultant-scoped dedupe (falling back to global): ${err.message}`,
      );
      return await this.findExistingLeadUserIdByEmailOrPhone(
        normalizedEmail,
        rawPhone,
      );
    }
  }

  private async hasAnyLeadActivity(customerId: string): Promise<boolean> {
    try {
      const { count, error } = await this.supabase
        .from('lead_activities')
        .select('id', { count: 'exact', head: true })
        .eq('customer_id', customerId)
        .is('deleted_at', null);

      if (error) {
        this.logger.warn(
          `Failed to check lead_activities for customer ${customerId}: ${error.message}`,
        );
        return false;
      }

      return (count || 0) > 0;
    } catch (err: any) {
      this.logger.warn(
        `Unexpected error checking lead_activities for customer ${customerId}: ${err.message}`,
      );
      return false;
    }
  }

  async createUser(dto: CreateUserDto, consultantId: string): Promise<IUser> {
    // Check if email belongs to an existing financial advisor
    // Financial advisors cannot be added as customers/leads
    const { data: existingUser, error: checkError } = await this.supabase
      .from('users')
      .select('id, email, lead_email, role')
      .or(`email.eq.${dto.email},lead_email.eq.${dto.email}`)
      .maybeSingle();

    if (checkError && checkError.code !== 'PGRST116') {
      this.logger.error(`Error checking existing user: ${checkError.message}`);
      throw new BadRequestException('Failed to validate user email');
    }

    // If user exists and is an advisor/admin, prevent creation as customer
    const existingRole = existingUser?.role as string | undefined;
    const isAdvisorOrAdminRole =
      !!existingRole &&
      (existingRole === UserRole.ADMIN ||
        existingRole.endsWith('financial-advisor'));

    if (existingUser && isAdvisorOrAdminRole) {
      throw new BadRequestException(
        'Financial advisors/admins cannot be added as customers. This email belongs to an existing advisor/admin.',
      );
    }

    // 🔒 Deduplicate by email/phone across lead users (role=user, signup=false)
    // so the same real person cannot be created multiple times via manual
    // entry or Excel import. If a matching lead user exists, we re-use that
    // user and only ensure customer + customer_stage records are correct.
    const existingLeadUserId =
      await this.findExistingLeadUserIdByEmailOrPhoneForConsultant(
        dto.email,
        dto.phone,
        consultantId,
      );

    if (existingLeadUserId) {
      this.logger.log(
        `Reusing existing lead user ${existingLeadUserId} instead of creating duplicate for email=${dto.email} phone=${dto.phone}`,
      );

      // Ensure customer record exists for this user
      const { data: existingCustomer, error: existingCustomerError } =
        await this.supabase
          .from('customers')
          .select('id, consultant_id, company_id, is_converted')
          .eq('user_id', existingLeadUserId)
          .maybeSingle();

      if (existingCustomerError && existingCustomerError.code !== 'PGRST116') {
        this.logger.error(
          `Error checking existing customer for user ${existingLeadUserId}: ${existingCustomerError.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to validate existing customer for lead',
        );
      }

      if (!existingCustomer) {
        // Auto-generate deal_name from incoming DTO
        let dealName = '';
        if (dto.first_name && dto.last_name) {
          dealName = `${dto.first_name} ${dto.last_name} - Deal`;
        } else if (dto.first_name) {
          dealName = `${dto.first_name} - Deal`;
        } else if (dto.last_name) {
          dealName = `${dto.last_name} - Deal`;
        }

        const { error: customerInsertError } = await this.supabase
          .from('customers')
          .insert([
            {
              user_id: existingLeadUserId,
              consultant_id: consultantId,
              company_id: dto.company_id,
              deal_name: dealName,
              platform: dto.platform,
              additional_data: dto.additional_data || null,
            },
          ]);

        if (customerInsertError) {
          this.logger.error(
            `Error creating customer for existing lead user ${existingLeadUserId}: ${customerInsertError.message}`,
          );
          throw new InternalServerErrorException(
            'Failed to create customer for existing lead',
          );
        }
      }

      // Ensure there is a single customer_stage.
      // IMPORTANT: for Meta leads (fb/ig/meta), do NOT move an existing lead
      // between stages within the SAME pipeline, because advisors may have already
      // worked the lead.
      //
      // However: if the existing lead is "stuck" in a DIFFERENT pipeline (or in a
      // deleted/invalid stage) and it has not been worked yet, we must repair the
      // stage assignment so the lead shows up in the campaign's pipeline.
      const isMetaSource =
        dto.platform === 'fb' ||
        dto.platform === 'ig' ||
        dto.platform === 'meta';

      const { data: existingStage, error: existingStageError } =
        await this.supabase
          .from('customer_stage')
          .select(
            `
            id,
            stage_id,
            stages(
              id,
              pipeline_id,
              is_deleted,
              pipelines(
                id,
                user_id,
                type,
                is_deleted
              )
            )
          `,
          )
          .eq('customer_id', existingLeadUserId)
          .maybeSingle();

      if (existingStageError && existingStageError.code !== 'PGRST116') {
        this.logger.error(
          `Error checking existing customer_stage for user ${existingLeadUserId}: ${existingStageError.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to validate existing customer stage for lead',
        );
      }

      if (existingStage) {
        if (dto.stage_id && existingStage.stage_id !== dto.stage_id) {
          if (isMetaSource) {
            // Supabase can return nested relations as arrays depending on the FK direction.
            const stageRel: any = Array.isArray((existingStage as any)?.stages)
              ? (existingStage as any).stages[0]
              : (existingStage as any)?.stages;

            const pipelineRel: any = Array.isArray(stageRel?.pipelines)
              ? stageRel.pipelines[0]
              : stageRel?.pipelines;

            const currentPipelineId = stageRel?.pipeline_id || null;
            const currentStageDeleted = !!stageRel?.is_deleted;
            const currentPipelineDeleted = !!pipelineRel?.is_deleted;

            const pipelineMismatch =
              !!currentPipelineId &&
              !!dto.pipeline_id &&
              currentPipelineId !== dto.pipeline_id;

            // Only repair when the lead has not been touched and is not converted.
            const hasActivity =
              await this.hasAnyLeadActivity(existingLeadUserId);
            const isConverted = !!existingCustomer?.is_converted;

            if (
              (pipelineMismatch ||
                currentStageDeleted ||
                currentPipelineDeleted) &&
              !hasActivity &&
              !isConverted
            ) {
              this.logger.warn(
                `Repairing customer_stage for Meta lead ${existingLeadUserId}: current_pipeline=${currentPipelineId} requested_pipeline=${dto.pipeline_id} current_stage=${existingStage.stage_id} requested_stage=${dto.stage_id}`,
              );

              const { error: stageUpdateError } = await this.supabase
                .from('customer_stage')
                .update({
                  stage_id: dto.stage_id,
                  updated_at: new Date().toISOString(),
                })
                .eq('customer_id', existingLeadUserId);

              if (stageUpdateError) {
                this.logger.error(
                  `Error repairing customer_stage for existing lead user ${existingLeadUserId}: ${stageUpdateError.message}`,
                );
                throw new InternalServerErrorException(
                  'Failed to repair lead stage for existing customer',
                );
              }
            } else {
              this.logger.debug(
                `Skipping stage move for existing Meta lead user ${existingLeadUserId}: current_stage=${existingStage.stage_id} requested_stage=${dto.stage_id} pipelineMismatch=${pipelineMismatch} hasActivity=${hasActivity} isConverted=${isConverted}`,
              );
            }
          } else {
            const { error: stageUpdateError } = await this.supabase
              .from('customer_stage')
              .update({
                stage_id: dto.stage_id,
                updated_at: new Date().toISOString(),
              })
              .eq('customer_id', existingLeadUserId);

            if (stageUpdateError) {
              this.logger.error(
                `Error updating customer_stage for existing lead user ${existingLeadUserId}: ${stageUpdateError.message}`,
              );
              throw new InternalServerErrorException(
                'Failed to update lead stage for existing customer',
              );
            }
          }
        }
      } else if (dto.stage_id) {
        const { error: stageInsertError } = await this.supabase
          .from('customer_stage')
          .insert([
            {
              customer_id: existingLeadUserId,
              stage_id: dto.stage_id,
            },
          ]);

        if (stageInsertError) {
          this.logger.error(
            `Error creating customer_stage for existing lead user ${existingLeadUserId}: ${stageInsertError.message}`,
          );
          throw new InternalServerErrorException(
            'Failed to create lead stage for existing customer',
          );
        }
      }

      // After ensuring customer + stage are correct for this existing lead,
      // trigger lead notifications (customer + advisor) according to pipeline settings,
      // same as we do for brand new leads.
      try {
        const { data: advisorUser } = await this.supabase
          .from('users')
          .select('id, first_name, last_name, email')
          .eq('id', consultantId)
          .maybeSingle();

        await this.notificationsService.sendLeadNotificationsForNewLead({
          pipelineId: dto.pipeline_id,
          leadUserId: existingLeadUserId,
          leadEmail: dto.email,
          leadName: `${dto.first_name} ${dto.last_name}`.trim(),
          leadPhone: dto.phone,
          advisorUserId: consultantId,
          advisorEmail: advisorUser?.email || null,
          advisorName: advisorUser
            ? `${advisorUser.first_name || ''} ${advisorUser.last_name || ''}`.trim() ||
              null
            : null,
        });
      } catch (error) {
        this.logger.error(
          `Failed to send lead notifications for existing user ${existingLeadUserId}: ${error.message}`,
        );
      }

      // Fetch and return the existing user row so callers get consistent shape
      const { data: existingLeadUser, error: existingLeadUserFetchError } =
        await this.supabase
          .from('users')
          .select('*')
          .eq('id', existingLeadUserId)
          .single();

      if (existingLeadUserFetchError) {
        this.logger.error(
          `Error fetching existing lead user ${existingLeadUserId}: ${existingLeadUserFetchError.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to load existing lead user',
        );
      }

      return existingLeadUser as IUser;
    }

    // Get all stages for the pipeline
    const { data: stages, error: stagesError } = await this.supabase
      .from('stages')
      .select('id')
      .eq('pipeline_id', dto.pipeline_id);

    if (stagesError) throw stagesError;
    if (!stages || stages.length === 0) {
      throw new NotFoundException('No stages found for the given pipeline');
    }

    // Create user in users table
    const { data: user, error: userError } = await this.supabase
      .from('users')
      .insert([
        {
          first_name: dto.first_name,
          last_name: dto.last_name,
          lead_email: dto.email,
          lead_phone: dto.phone,
          role: UserRole.USER,
          is_active: false,
          is_approved: false,
          email_verified: false,
          signup: false,
          //meta_campaign_id: dto.meta_campaign_id, // Track campaign source
        },
      ])
      .select()
      .single();

    if (userError) throw userError;

    // Auto-generate deal_name from user's first and last name
    let dealName = '';
    if (dto.first_name && dto.last_name) {
      dealName = `${dto.first_name} ${dto.last_name} - Deal`;
    } else if (dto.first_name) {
      dealName = `${dto.first_name} - Deal`;
    } else if (dto.last_name) {
      dealName = `${dto.last_name} - Deal`;
    }

    const normalizedLeadType = dto.lead_type
      ? (() => {
          const v = String(dto.lead_type).toLowerCase().trim();
          if (v === 'ceo') return 'ceo';
          if (v === 'advisor') return 'advisor';
          return 'normal';
        })()
      : undefined;

    const additionalData = dto.additional_data
      ? ({ ...(dto.additional_data as any) } as Record<string, any>)
      : null;

    // Ensure we always persist campaign-type metadata, so environments that
    // haven't migrated customers.lead_type yet can still derive advisor/CEO.
    const additionalDataWithLeadType: Record<string, any> | null =
      normalizedLeadType
        ? ({ ...(additionalData || {}) } as Record<string, any>)
        : additionalData;

    if (additionalDataWithLeadType && normalizedLeadType) {
      if (additionalDataWithLeadType.meta_campaign_type === undefined) {
        additionalDataWithLeadType.meta_campaign_type = normalizedLeadType;
      }
      if (additionalDataWithLeadType.lead_type === undefined) {
        additionalDataWithLeadType.lead_type = normalizedLeadType;
      }
      if (
        additionalDataWithLeadType.meta_campaign === undefined ||
        additionalDataWithLeadType.meta_campaign === null
      ) {
        additionalDataWithLeadType.meta_campaign = { type: normalizedLeadType };
      } else if (
        typeof additionalDataWithLeadType.meta_campaign === 'object' &&
        additionalDataWithLeadType.meta_campaign.type === undefined
      ) {
        additionalDataWithLeadType.meta_campaign.type = normalizedLeadType;
      }
    }

    this.logger.debug(`lead platfrom: ${dto.platform}`);

    const customerInsertRow: Record<string, any> = {
      user_id: user.id,
      consultant_id: consultantId,
      company_id: dto.company_id,
      deal_name: dealName, // Auto-generated deal name
      platform: dto.platform,
      additional_data: additionalDataWithLeadType || null,
    };

    if (normalizedLeadType) {
      customerInsertRow.lead_type = normalizedLeadType;
    }

    // Create customer record with auto-generated deal_name
    let customerError: any = null;
    {
      const { error } = await this.supabase
        .from('customers')
        .insert([customerInsertRow]);
      customerError = error;
    }

    // Backward-compatible fallback: if the DB CHECK constraint rejects lead_type,
    // retry without setting lead_type so lead creation doesn't fail.
    const isLeadTypeConstraintViolation =
      !!customerError &&
      (((customerError as any)?.code === '23514' &&
        String((customerError as any)?.constraint || '') ===
          'customers_lead_type_check') ||
        String((customerError as any)?.message || '').includes(
          'customers_lead_type_check',
        ));

    if (isLeadTypeConstraintViolation) {
      this.logger.warn(
        `customers.lead_type CHECK constraint rejected lead_type=${normalizedLeadType}; retrying insert without lead_type (user_id=${user.id})`,
      );

      const retryRow: Record<string, any> = { ...customerInsertRow };
      // Ensure lead_type is truly omitted
      delete retryRow.lead_type;

      const { error: retryError } = await this.supabase
        .from('customers')
        .insert([retryRow]);
      if (retryError) throw retryError;
    } else if (customerError) {
      throw customerError;
    }

    // If this is marked as a CEO lead, trigger the CEO invitation flow so
    // manually created CEO leads get the same registration email process as
    // Meta CEO campaigns.
    if (dto.lead_type && String(dto.lead_type).toLowerCase() === 'ceo') {
      try {
        await this.customerService.autoInviteCeoLeadByUserId(user.id);
      } catch (e) {
        this.logger.warn(
          `autoInviteCeoLeadByUserId (manual lead) failed for user ${user.id}: ${
            e instanceof Error ? e.message : String(e)
          }`,
        );
      }
    }

    // Create customer_stage record
    this.logger.log(
      `Creating customer_stage for user ${user.id} with stage ${dto.stage_id}`,
    );
    const { data: stageData, error: stageError } = await this.supabase
      .from('customer_stage')
      .insert([
        {
          customer_id: user.id,
          stage_id: dto.stage_id,
        },
      ])
      .select();

    if (stageError) {
      this.logger.error(
        `❌ FAILED to create customer_stage: ${JSON.stringify(stageError)}`,
      );
      this.logger.error(
        `Details - User: ${user.id}, Stage: ${dto.stage_id}, Pipeline: ${dto.pipeline_id}`,
      );
      throw stageError;
    }

    this.logger.log(
      `✅ Successfully created customer_stage for user ${user.id}: ${JSON.stringify(stageData)}`,
    );

    // After the lead has been fully created and placed into a pipeline stage,
    // trigger lead notifications (customer + advisor) according to pipeline
    // settings.
    //
    // CEO lead behaviour:
    // - CEO notifications (MitarbeiterPro template with magic link) should
    //   only be sent for Meta-sourced leads (fb/ig/meta platform).
    // - Manually created CEO leads inside FixFinanz should NOT trigger the
    //   CEO lead notification template at all.
    const isCeoLead =
      dto.lead_type && String(dto.lead_type).toLowerCase() === 'ceo';
    const isMetaSource =
      dto.platform === Platform.FB ||
      dto.platform === Platform.IG ||
      dto.platform === Platform.META;

    try {
      // Fetch advisor (consultant) basic data for email notifications
      const { data: advisorUser } = await this.supabase
        .from('users')
        .select('id, first_name, last_name, email')
        .eq('id', consultantId)
        .maybeSingle();

      // Normal leads: always send both customer + advisor notifications.
      // CEO leads: only send notifications when the lead source is Meta
      // (campaign-imported), never for manually created CEO leads.
      if (!isCeoLead || (isCeoLead && isMetaSource)) {
        await this.notificationsService.sendLeadNotificationsForNewLead({
          pipelineId: dto.pipeline_id,
          leadUserId: user.id,
          leadEmail: dto.email,
          leadName: `${dto.first_name} ${dto.last_name}`.trim(),
          leadPhone: dto.phone,
          advisorUserId: consultantId,
          advisorEmail: advisorUser?.email || null,
          advisorName: advisorUser
            ? `${advisorUser.first_name || ''} ${advisorUser.last_name || ''}`.trim() ||
              null
            : null,
        });
      }
    } catch (error) {
      this.logger.error(
        `Failed to send lead notifications for new user ${user.id}: ${error.message}`,
      );
    }

    return user;
  }

  async importUsersFromExcel(
    file: Express.Multer.File,
    pipelineId: string,
    stageId: string,
    consultantId: string,
  ): Promise<{
    total: number;
    success: number;
    failed: number;
    errors: any[];
  }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (
      file.mimetype !==
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' &&
      file.mimetype !== 'application/vnd.ms-excel'
    ) {
      throw new BadRequestException(
        'Invalid file type. Only Excel files are allowed',
      );
    }

    // Get all stages for the pipeline to validate
    const { data: stages, error: stagesError } = await this.supabase
      .from('stages')
      .select('id')
      .eq('pipeline_id', pipelineId);

    if (stagesError) throw stagesError;
    if (!stages || stages.length === 0) {
      throw new NotFoundException('No stages found for the given pipeline');
    }

    // Parse Excel file
    const workbook = XLSX.read(file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    interface ExcelRow {
      first_name: string;
      last_name: string;
      email: string;
      phone: string;
      companyId: string;
    }

    const data = XLSX.utils.sheet_to_json<ExcelRow>(worksheet);

    if (!data || data.length === 0) {
      throw new BadRequestException('Excel file is empty or invalid');
    }

    // Process each row
    const results = {
      total: data.length,
      success: 0,
      failed: 0,
      errors: [] as any[],
    };

    for (const row of data) {
      try {
        // Validate row data
        if (!row.first_name || !row.last_name || !row.email || !row.phone) {
          throw new BadRequestException(
            'Missing required fields (first_name, last_name, email, phone)',
          );
        }

        // Check if email belongs to a financial advisor before attempting import
        const { data: existingUser } = await this.supabase
          .from('users')
          .select('role')
          .or(
            `email.eq.${String(row.email)},lead_email.eq.${String(row.email)}`,
          )
          .maybeSingle();

        if (existingUser && existingUser.role === UserRole.FINANCE_ADVISOR) {
          throw new BadRequestException(
            `Financial advisor cannot be added as customer: ${row.email}`,
          );
        }

        // Create user dto
        const userDto: CreateUserDto = {
          first_name: String(row.first_name),
          last_name: String(row.last_name),
          email: String(row.email),
          phone: String(row.phone),
          pipeline_id: pipelineId,
          stage_id: stageId,
          company_id: row.companyId,
          // Ensure imported leads have a defined platform/source
          platform: Platform.MANUAL,
        };

        // Create user
        await this.createUser(userDto, consultantId);
        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push({
          row,
          error: error.message || 'Unknown error',
        });
      }
    }

    return results;
  }

  /**
   * Get users information with advanced filtering and pagination
   * @param filters - Filter and pagination parameters
   * @returns Paginated list of users with specified information
   */

  async getUsersInfo(
    filters: UserInfoFilterDto,
  ): Promise<PaginatedUserInfoResponseDto> {
    const { page = 1, limit = 10 } = filters;
    const offset = (page - 1) * limit;

    // Get all users with contracts first if we need to filter by contract_uploaded
    let userIdsWithContracts: string[] = [];
    if (typeof filters.contract_uploaded === 'boolean') {
      this.logger.debug(
        `Applying contract_uploaded filter: ${filters.contract_uploaded}`,
      );

      const { data: contracts, error: contractsError } = await this.supabase
        .from('contracts')
        .select('created_by');

      if (contractsError) {
        this.logger.error(
          `Error fetching contracts: ${contractsError.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to fetch contract information',
        );
      }

      userIdsWithContracts = [
        ...new Set((contracts || []).map((contract) => contract.created_by)),
      ];
      this.logger.debug(
        `Found ${userIdsWithContracts.length} users with contracts`,
      );
    }

    // Build the base query.
    // IMPORTANT: PostgREST only filters parent rows by a related table column
    // (e.g. customers.lead_type) when the relation is joined as !inner.
    // Without !inner, the filter only affects the embedded relation payload,
    // which would cause the "CEO Leads" tab to still return non-CEO leads.
    const customersJoin = filters.lead_type
      ? 'customers!inner(lead_type,additional_data)'
      : 'customers(lead_type,additional_data)';

    const selectFields = `
            id,
            first_name,
            last_name,
            phone,
            email,
            lead_phone,
            lead_email,
            avatar_url,
            is_active,
            is_approved,
            email_verified,
            signup,
            role,
            last_login,
            created_at,
            ${customersJoin}
        `;

    let query = this.supabase
      .from('users')
      .select(selectFields, { count: 'exact' })
      .is('deactivated_at', null);

    // When filtering by lead_type (CEO leads tab), do NOT use the broad OR clause
    // intended for the "All Users" mixed view. We want a strict lead-only dataset.
    if (filters.lead_type) {
      query = query.eq('role', UserRole.USER).eq('signup', false);
    } else {
      query = query.or(
        [
          // 1) Always include non-USER roles (admins, advisors, etc.)
          `role.neq.${UserRole.USER}`,
          // 2) Include fully registered users (role=user, signup=true) that have
          //    proper primary email + first name filled in.
          `and(role.eq.${UserRole.USER},signup.eq.true,email.not.is.null,first_name.not.is.null,email.neq.,first_name.neq.)`,
          // 3) Always include lead users (role=user, signup=false) so they can
          //    appear in the Leads tab even if they only have lead_email/lead_phone.
          `and(role.eq.${UserRole.USER},signup.eq.false)`,
        ].join(','),
      );
    }

    query = query
      .order('created_at', { ascending: false }) // Consistent ordering to prevent duplicates
      .order('id', { ascending: true }); // Secondary sort for consistency

    // Apply contract_uploaded filter
    if (typeof filters.contract_uploaded === 'boolean') {
      if (filters.contract_uploaded) {
        if (userIdsWithContracts.length > 0) {
          query = query.in('id', userIdsWithContracts);
        } else {
          // No users have contracts, return empty result
          return {
            data: [],
            page,
            limit,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: false,
          };
        }
      } else {
        if (userIdsWithContracts.length > 0) {
          query = query.or(
            `role.neq.${UserRole.USER},and(role.eq.${UserRole.USER},id.not.in.(${userIdsWithContracts.join(',')}))`,
          );
        }
      }
    }

    // Apply other filters...
    if (filters.registration_date) {
      const now = new Date();
      let startDate: Date;

      switch (filters.registration_date) {
        case RegistrationDateFilter.LAST_7_DAYS:
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case RegistrationDateFilter.LAST_MONTH:
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case RegistrationDateFilter.LAST_YEAR:
          startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
          break;
      }
      query = query.gte('created_at', startDate.toISOString());
    }

    if (filters.last_login) {
      const now = new Date();
      let startDate: Date;

      switch (filters.last_login) {
        case LoginActivityFilter.LAST_7_DAYS:
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case LoginActivityFilter.LAST_30_DAYS:
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case LoginActivityFilter.LAST_365_DAYS:
          startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
          break;
      }
      query = query.gte('last_login', startDate.toISOString());
    }

    if (typeof filters.email_verified === 'boolean') {
      query = query.eq('email_verified', filters.email_verified);
    }

    if (filters.role_group === 'advisors') {
      // Grouped advisor roles for the Advisors tab
      query = query.in('role', [
        UserRole.FINANCE_ADVISOR,
        UserRole.PREMIUM_FINANCE_ADVISOR,
        UserRole.FREE_FINANCE_ADVISOR,
        UserRole.AGENCY_FINANCE_ADVISOR,
        UserRole.MANAGER,
        UserRole.CO_ADMIN,
        UserRole.ADMIN,
      ]);
    } else if (filters.role) {
      // For the Users tab, treat CEO role as a regular user so both
      // appear together. Other role filters remain exact.
      if (filters.role === UserRole.USER) {
        query = query.in('role', [UserRole.USER, UserRole.CEO]);
      } else {
        query = query.eq('role', filters.role);
      }
    }

    if (typeof filters.is_active === 'boolean') {
      query = query.eq('is_active', filters.is_active);
    }

    // If the UI sends a signup flag (Users vs Leads tabs), apply it directly
    // at the SQL level so a single database row can never belong to both
    // result sets. This keeps pagination and counts consistent.
    if (filters.signup !== undefined && filters.signup !== null) {
      // Be defensive: depending on DTO/pipe config, signup might arrive as a
      // string "true"/"false" instead of a real boolean.
      const signupFilterValue =
        filters.signup === true ||
        filters.signup === ('true' as any) ||
        filters.signup === ('1' as any);

      query = query.eq('signup', signupFilterValue);
    }

    // Optional lead_type filter (e.g. to show only CEO leads in All Users view).
    if (filters.lead_type) {
      query = query.eq('customers.lead_type', filters.lead_type);
    }

    // Apply pagination AFTER all filters.
    const {
      data: rawUsers,
      error,
      count,
    } = (await query.range(offset, offset + limit - 1)) as {
      data: any[] | null;
      error: any;
      count: number | null;
    };

    if (error) {
      this.logger.error(`Error fetching users info: ${error.message}`);
      throw new InternalServerErrorException(
        'Failed to fetch users information',
      );
    }

    const pageUsers = rawUsers || [];

    // Compute totals and paging information from Supabase count
    const total = count || 0;
    const totalPages = Math.ceil(total / limit);

    // Rest of the method remains the same...
    const userIds =
      pageUsers
        ?.filter((user) => user.role === UserRole.USER)
        .map((user) => user.id) || [];
    let contractsData: any[] = [];

    if (userIds.length > 0) {
      const { data: contracts, error: contractsError } = await this.supabase
        .from('contracts')
        .select('created_by')
        .in('created_by', userIds);

      if (contractsError) {
        this.logger.error(
          `Error fetching contracts: ${contractsError.message}`,
        );
      } else {
        contractsData = contracts || [];
      }
    }

    const usersWithContracts = new Set(
      contractsData.map((contract) => contract.created_by),
    );

    let transformedUsers: UserInfoResponseDto[] = (pageUsers || []).map(
      (user) => {
        // For the /users/info endpoint, keep the real DB role "user" in the
        // database, but expose non-registered users (signup=false) as role
        // "lead" in the API response so the frontend can distinguish them.
        const roleForResponse =
          user.role === UserRole.USER && user.signup === false
            ? UserRole.LEAD
            : user.role;

        // customers relation is 1:1 via customers.user_id UNIQUE, but Supabase
        // may still return it as array. Normalize to a single object.
        const customerRel = Array.isArray(user.customers)
          ? user.customers[0]
          : user.customers;

        // Derive lead_type from the dedicated column when present,
        // otherwise fall back to campaign metadata stored in customers.additional_data.
        const derivedLeadTypeRaw =
          customerRel?.lead_type ??
          customerRel?.additional_data?.meta_campaign_type ??
          customerRel?.additional_data?.meta_campaign?.type ??
          undefined;

        const derivedLeadType = derivedLeadTypeRaw
          ? (() => {
              const v = String(derivedLeadTypeRaw).toLowerCase();
              if (v === 'ceo') return 'ceo';
              if (v === 'advisor') return 'advisor';
              return 'normal';
            })()
          : undefined;

        const transformedUser: UserInfoResponseDto = {
          id: user.id,
          first_name: user.first_name,
          last_name: user.last_name,
          phone: user.phone,
          email: user.email,
          lead_phone: user.lead_phone,
          lead_email: user.lead_email,
          avatar_url: user.avatar_url,
          is_active: user.is_active,
          is_approved: user.is_approved,
          email_verified: user.email_verified,
          signup: user.signup,
          role: roleForResponse,
          last_login: user.last_login ? new Date(user.last_login) : undefined,
          created_at: new Date(user.created_at),
          lead_type: derivedLeadType,
        };

        if (user.role === UserRole.USER) {
          transformedUser.contract_uploaded = usersWithContracts.has(user.id);
        }

        return transformedUser;
      },
    );

    // Safety net: even if the PostgREST relation filter ever regresses,
    // never allow non-matching leads into the CEO Leads tab.
    if (filters.lead_type) {
      transformedUsers = transformedUsers.filter(
        (u) => u.role === UserRole.LEAD && u.lead_type === filters.lead_type,
      );
    }

    return {
      data: transformedUsers,
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }

  /**
   * Get users information for financial advisors with basic data
   * @param filters - Filter and pagination parameters
   * @returns Paginated list of users with basic information
   */
  async getFinancialAdvisorUsers(
    filters: FinancialAdvisorUserFilterDto,
  ): Promise<PaginatedFinancialAdvisorUserResponseDto> {
    const { page = 1, limit = 10, role } = filters;
    const offset = (page - 1) * limit;

    const advisorRoles = [
      UserRole.FINANCE_ADVISOR,
      UserRole.PREMIUM_FINANCE_ADVISOR,
      UserRole.FREE_FINANCE_ADVISOR,
      UserRole.AGENCY_FINANCE_ADVISOR,
    ];

    // Build the base query with only the required fields.
    // NOTE: We also embed customers.platform so the UI can show Lead-Herkunft
    // (manual vs meta/fb/ig) for advisor accounts that originally came from a lead.
    let query = this.supabase
      .from('users')
      .select(
        `
                id,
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
                created_at,
                customers(
                  platform
                )
            `,
        { count: 'exact' },
      )
      .is('deactivated_at', null);

    // Optional role filtering (e.g. agency-financial-advisor only)
    if (role) {
      if (!advisorRoles.includes(role)) {
        throw new BadRequestException('role must be a financial advisor role');
      }
      query = query.eq('role', role);
    } else {
      query = query.in('role', advisorRoles);
    }

    // Apply pagination
    query = query.range(offset, offset + limit - 1);

    // Apply email verified filter
    if (typeof filters.email_verified === 'boolean') {
      query = query.eq('email_verified', filters.email_verified);
    }

    const { data: users, error, count } = await query;

    if (error) {
      this.logger.error(
        `Error fetching users for financial advisor: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to fetch users information',
      );
    }

    // Transform users data to match the response DTO
    const transformedUsers: FinancialAdvisorUserResponseDto[] = (
      users || []
    ).map((user: any) => {
      const customerRel = Array.isArray(user.customers)
        ? user.customers[0]
        : user.customers;

      return {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        phone: user.phone,
        email: user.email,
        avatar_url: user.avatar_url,
        is_active: user.is_active,
        is_approved: user.is_approved,
        email_verified: user.email_verified,
        role: user.role,
        last_login: user.last_login ? new Date(user.last_login) : undefined,
        created_at: new Date(user.created_at),
        platform: customerRel?.platform ?? null,
      };
    });

    const total = count || 0;
    const totalPages = Math.ceil(total / limit);

    return {
      data: transformedUsers,
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }

  /**
   * Get all pipelines with their customer counts for the logged-in user
   * @param userId - The logged-in user's ID
   * @returns List of pipelines with customer counts
   */

  async getPipelinesWithCustomerCount(
    userId: string,
    requesterRole?: string | null,
  ): Promise<PipelinesWithCustomerCountResponseDto> {
    try {
      // IMPORTANT: visibility rules must be based on the REQUESTING user's role.
      // If not provided, fall back to the target user's role.
      let roleForVisibility: string | null = requesterRole ?? null;

      if (!roleForVisibility) {
        const { data: userRow } = await this.supabase
          .from('users')
          .select('role')
          .eq('id', userId)
          .maybeSingle();
        roleForVisibility = userRow?.role ?? null;
      }

      // First, get all pipelines for the user
      let pipelinesQuery = this.supabase
        .from('pipelines')
        .select(
          `
                id,
                name,
                source,
                type,
                slug,
                company_id,
                created_at,
                updated_at
            `,
        )
        .eq('user_id', userId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false });

      // Only admins can see Agency pipelines
      if (roleForVisibility && roleForVisibility !== UserRole.ADMIN) {
        pipelinesQuery = pipelinesQuery.neq('type', 'agency');
      }

      // Financial advisors should NOT see Lead Pool pipelines
      if (roleForVisibility && isFinancialAdvisorRole(roleForVisibility)) {
        pipelinesQuery = pipelinesQuery.neq('type', 'leadpool');
      }

      const { data: pipelines, error: pipelinesError } = await pipelinesQuery;

      if (pipelinesError) {
        this.logger.error(
          `Error fetching pipelines: ${pipelinesError.message}`,
        );
        throw new InternalServerErrorException('Failed to fetch pipelines');
      }

      if (!pipelines || pipelines.length === 0) {
        return {
          pipelines: [],
          total_pipelines: 0,
          total_customers: 0,
        };
      }

      // Get all stages for these pipelines
      const pipelineIds = pipelines.map((p) => p.id);
      const { data: stages, error: stagesError } = await this.supabase
        .from('stages')
        .select(
          `
                id,
                name,
                color,
                position,
                pipeline_id,
                created_at,
                updated_at
            `,
        )
        .in('pipeline_id', pipelineIds)
        .order('position', { ascending: true });

      if (stagesError) {
        this.logger.error(`Error fetching stages: ${stagesError.message}`);
        throw new InternalServerErrorException(
          'Failed to fetch pipeline stages',
        );
      }

      // Group stages by pipeline_id
      const stagesByPipelineId: Record<string, any[]> = {};
      const allStageIds: string[] = [];

      stages?.forEach((stage) => {
        if (!stagesByPipelineId[stage.pipeline_id]) {
          stagesByPipelineId[stage.pipeline_id] = [];
        }
        stagesByPipelineId[stage.pipeline_id].push(stage);
        allStageIds.push(stage.id);
      });

      // Count customers per pipeline/stage based on UNIQUE leads, not raw
      // customer_stage rows. We de-duplicate by normalized phone/email so a
      // single person appearing multiple times is only counted once.
      const customerCountByPipeline: { [key: string]: number } = {};
      const customerCountByStage: { [key: string]: number } = {};

      if (allStageIds.length > 0) {
        // Get all customer_stage records for stages belonging to user's pipelines,
        // joined with users so we can build a stable dedupe key.
        const { data: customerStages, error: customerStageError } =
          await this.supabase
            .from('customer_stage')
            .select(
              `
                    id,
                    stage_id,
                    customer_id,
                    users:customer_id (
                        id,
                        email,
                        lead_email,
                        phone,
                        lead_phone,
                        customers!inner(
                          consultant_id
                        )
                    ),
                    stages!inner(
                        id,
                        pipeline_id
                    )
                `,
            )
            .in('stage_id', allStageIds)
            // Only count leads/customers that actually belong to this consultant.
            // Otherwise the UI can show pipelines with non-zero counts but the
            // advisor dashboard/pipeline views (which are consultant-scoped)
            // will show an empty list.
            .eq('users.customers.consultant_id', userId);

        if (customerStageError) {
          this.logger.error(
            `Error fetching customer stages: ${customerStageError.message}`,
          );
          throw new InternalServerErrorException(
            'Failed to fetch customer stage counts',
          );
        }

        const seenByStage: { [stageId: string]: Set<string> } = {};
        const seenByPipeline: { [pipelineId: string]: Set<string> } = {};

        const normalizePhone = (val?: string | null): string =>
          (val || '').toString().replace(/\D/g, '');

        customerStages?.forEach((cs: any) => {
          const pipelineId = cs.stages?.pipeline_id;
          const stageId = cs.stage_id;
          const u = cs.users || {};

          const rawPhone = normalizePhone(u.lead_phone || u.phone || '');
          const rawEmail = (u.lead_email || u.email || '')
            .toString()
            .toLowerCase()
            .trim();

          // Build dedupe key for this real lead
          let key = '';
          if (rawPhone) {
            key = `phone:${rawPhone}`;
          } else if (rawEmail) {
            key = `email:${rawEmail}`;
          } else if (cs.customer_id) {
            key = `customer:${cs.customer_id}`;
          } else {
            key = `row:${cs.id}`;
          }

          if (stageId) {
            if (!seenByStage[stageId]) {
              seenByStage[stageId] = new Set<string>();
            }
            if (!seenByStage[stageId].has(key)) {
              seenByStage[stageId].add(key);
            }
          }

          if (pipelineId) {
            if (!seenByPipeline[pipelineId]) {
              seenByPipeline[pipelineId] = new Set<string>();
            }
            if (!seenByPipeline[pipelineId].has(key)) {
              seenByPipeline[pipelineId].add(key);
            }
          }
        });

        // Convert sets to numeric counts
        Object.entries(seenByStage).forEach(([stageId, set]) => {
          customerCountByStage[stageId] = set.size;
        });

        Object.entries(seenByPipeline).forEach(([pipelineId, set]) => {
          customerCountByPipeline[pipelineId] = set.size;
        });
      }

      // Transform the pipeline data with stages and customer counts
      const pipelinesWithCounts: PipelineWithCustomerCountDto[] = pipelines.map(
        (pipeline) => ({
          id: pipeline.id,
          name: pipeline.name,
          source: pipeline.source,
          type: pipeline.type,
          slug: pipeline.slug,
          company_id: pipeline.company_id,
          stages:
            stagesByPipelineId[pipeline.id]?.map((stage) => {
              const count = customerCountByStage[stage.id] || 0;
              this.logger.log(
                `Building stage ${stage.name} with count: ${count}`,
              );
              return {
                id: stage.id,
                name: stage.name,
                color: stage.color,
                position: stage.position,
                customer_count: count,
                created_at: stage.created_at,
                updated_at: stage.updated_at,
              };
            }) || [],
          customer_count: customerCountByPipeline[pipeline.id] || 0,
          created_at: new Date(pipeline.created_at),
          updated_at: new Date(pipeline.updated_at),
        }),
      );

      const totalCustomers = Object.values(customerCountByPipeline).reduce(
        (sum, count) => sum + count,
        0,
      );

      return {
        pipelines: pipelinesWithCounts,
        total_pipelines: pipelines.length,
        total_customers: totalCustomers,
      };
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }
      this.logger.error(
        `Unexpected error fetching pipelines with customer counts: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to fetch pipelines with customer counts',
      );
    }
  }

  /**
   * Generate PDF contract for a user/customer
   * @param dto - Contract generation parameters
   * @returns PDF buffer
   */
  async generateUserContract(dto: GeneratePdfContractDto): Promise<Buffer> {
    try {
      this.logger.debug(
        `Generating contract PDF for customer: ${dto.customerId}`,
      );

      // First, try to get customer data by customer ID
      let customerData: any = null;
      let userData: any = null;

      // Try to get customer by ID first
      const { data: customer, error: customerError } = await this.supabase
        .from('customers')
        .select(
          `
                    *,
                    users!inner(
                        id,
                        first_name,
                        last_name,
                        email,
                        phone
                    )
                `,
        )
        .eq('id', dto.customerId)
        .single();

      if (customer && !customerError) {
        customerData = customer;
        userData = customer.users;
      } else {
        // If not found by customer ID, try by user ID
        const { data: userCustomer, error: userError } = await this.supabase
          .from('customers')
          .select(
            `
                        *,
                        users!inner(
                            id,
                            first_name,
                            last_name,
                            email,
                            phone
                        )
                    `,
          )
          .eq('user_id', dto.customerId)
          .single();

        if (userCustomer && !userError) {
          customerData = userCustomer;
          userData = userCustomer.users;
        } else {
          // If still not found, try to get user data directly
          const { data: directUser, error: directUserError } =
            await this.supabase
              .from('users')
              .select('*')
              .eq('id', dto.customerId)
              .single();

          if (directUser && !directUserError) {
            userData = directUser;
            customerData = {}; // Empty customer data
          } else {
            throw new Error(
              `Customer/User not found with ID: ${dto.customerId}`,
            );
          }
        }
      }

      // Get user address if available
      const { data: userAddress } = await this.supabase
        .from('user_address')
        .select('*')
        .eq('user_id', userData.id)
        .single();

      // Get advisor data if provided or if customer has assigned consultant
      let advisorData: any = null;
      const advisorId = dto.advisorId || customerData?.consultant_id;

      if (advisorId) {
        const { data: advisor } = await this.supabase
          .from('advisors')
          .select(
            `
                        *,
                        users!inner(
                            id,
                            first_name,
                            last_name,
                            email,
                            phone
                        )
                    `,
          )
          .eq('user_id', advisorId)
          .single();

        if (advisor) {
          advisorData = advisor;

          // Get advisor address
          const { data: advisorAddress } = await this.supabase
            .from('user_address')
            .select('*')
            .eq('user_id', advisorId)
            .single();

          if (advisorAddress) {
            advisorData.address_info = advisorAddress;
          }
        }
      }

      // Prepare contract data
      const contractData: ContractData = {
        customer: {
          salutation: customerData?.title || userData?.salutation,
          first_name: userData?.first_name,
          last_name: userData?.last_name,
          address: userAddress?.address || customerData?.address,
          postal_code: userAddress?.postal_code || customerData?.postal_code,
          city: userAddress?.city || customerData?.city,
          signature: customerData?.signature,
        },
        advisor: advisorData
          ? {
              company_name:
                advisorData.company_name ||
                `${advisorData.users?.first_name} ${advisorData.users?.last_name}`,
              address: advisorData.address_info?.address || advisorData.address,
              postal_code:
                advisorData.address_info?.postal_code ||
                advisorData.postal_code,
              city: advisorData.address_info?.city || advisorData.city,
            }
          : {
              company_name: '',
              address: '',
              postal_code: '',
              city: '',
            },
        contract: {
          created_at: new Date(),
        },
      };

      this.logger.debug('Contract data prepared, generating PDF');

      // Generate PDF using the PDF service
      const pdfBuffer =
        await this.pdfService.generateUserContract(contractData);

      this.logger.debug(
        `Contract PDF generated successfully for customer: ${dto.customerId}`,
      );
      return pdfBuffer;
    } catch (error) {
      this.logger.error(`Error generating contract PDF: ${error.message}`);
      throw new InternalServerErrorException(
        `Failed to generate contract PDF: ${error.message}`,
      );
    }
  }

  /**
   * Update user approval status
   * @param userId - User ID to update
   * @param isApproved - New approval status (true/false)
   * @returns Updated user information
   */
  async userUpdateApproval(
    userId: string,
    isApproved: boolean,
  ): Promise<{ success: boolean; user: any }> {
    try {
      this.logger.debug(
        `Updating approval status for user ${userId} to ${isApproved}`,
      );

      // Update user approval status
      const { data: updatedUser, error } = await this.supabase
        .from('users')
        .update({
          is_approved: isApproved,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        this.logger.error(`Error updating user approval: ${error.message}`);
        throw new InternalServerErrorException(
          'Failed to update user approval status',
        );
      }

      this.logger.debug(
        `Successfully updated user approval status: ${JSON.stringify(updatedUser)}`,
      );

      return {
        success: true,
        user: updatedUser,
      };
    } catch (error) {
      this.logger.error(
        `Unexpected error updating user approval: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to update user approval status',
      );
    }
  }
}
