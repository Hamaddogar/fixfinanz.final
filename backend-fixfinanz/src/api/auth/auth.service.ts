import {
  Injectable,
  UnauthorizedException,
  Logger,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import {
  LoginDto,
  RegisterDto,
  GoogleAuthUrlDto,
  GoogleAuthCallbackDto,
  UpdateSocialLinksDto,
  UpdateBasicInfoDto,
  UpdateBusinessInfoDto,
  UpdatePasswordDto,
  DeactivateAccountDto,
  VerifyEmailDto,
  ToggleAdvisorContractDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  RepairAuthUserUuidDto,
} from './dto/auth.dto';
import { IUser, UserRole, IUserProfile } from '@api/types/user.types';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { EmailService } from '../email/email.service';
import { PipelineSource } from '../appointments/dto/appointment.dto';
import { InvitationVerifyEmailDto } from './dto/verify-email.dto';
import { randomBytes } from 'crypto';
import { CustomerService } from '../customer/customer.service';
import { LegalDocumentsService } from '@api/legal-documents/legal-documents.service';
import { LegalDocumentType } from '@api/types/legal-document.types';
import { TeamProService } from '@api/teampro/teampro.service';
import { EventTypesService } from '@api/event-types/event-types.service';

type File = any;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly supabase: SupabaseClient;
  private readonly AVATAR_BUCKET = 'avatars';
  private readonly ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ];
  private readonly MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

  constructor(
    private configService: ConfigService,
    private emailService: EmailService,
    private customerService: CustomerService,
    private legalDocumentsService: LegalDocumentsService,
    private teamProService: TeamProService,
    private eventTypesService: EventTypesService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async impersonateUser(userId: string) {
    // 1) Validate that the target user exists in our application database
    const { data: appUser, error: appUserError } = await this.supabase
      .from('users')
      .select('id, email, lead_email, is_active, is_approved, email_verified')
      .eq('id', userId)
      .maybeSingle();

    if (appUserError || !appUser) {
      throw new BadRequestException('User not found');
    }

    // 2) Business rules: only impersonate users with a fully active, approved, verified account
    if (!appUser.is_active) {
      throw new BadRequestException(
        'Cannot impersonate this user because their account is not active.',
      );
    }

    if (!appUser.is_approved) {
      throw new BadRequestException(
        'Cannot impersonate this user because their account is not approved.',
      );
    }

    if (!appUser.email_verified) {
      throw new BadRequestException(
        'Cannot impersonate this user because their email is not verified.',
      );
    }

    // 3) Determine which email should be used to log in this user
    const loginEmail = (appUser.email || appUser.lead_email)?.toLowerCase();

    if (!loginEmail) {
      throw new BadRequestException(
        'Cannot impersonate this user because there is no login email configured.',
      );
    }

    // 4) Ensure that there is an auth user for this email or ID.
    // FIRST: Try to get auth user by ID directly (most common case - IDs match)
    this.logger.debug(`Attempting to get auth user by ID: ${userId}`);
    const { data: authUserById, error: authByIdError } =
      await this.supabase.auth.admin.getUserById(userId);

    let matchingAuthUser: any = null;

    if (authUserById?.user) {
      this.logger.debug(
        `Found auth user by ID. Auth email: ${authUserById.user.email}, Expected email: ${loginEmail}`,
      );
      matchingAuthUser = authUserById.user;
    } else {
      // FALLBACK: If ID lookup fails, search by email (for legacy cases where IDs don't match)
      this.logger.debug(
        `Auth user not found by ID (${authByIdError?.message || 'user not found'}). Falling back to email search.`,
      );

      const { data: authUsers, error: authListError } =
        await this.supabase.auth.admin.listUsers();

      if (authListError) {
        this.logger.error(
          `Failed to list auth users while impersonating ${userId}: ${authListError.message ?? authListError}`,
        );
        throw new InternalServerErrorException(
          'Failed to start impersonation for this user. Please try again or contact support.',
        );
      }

      matchingAuthUser = authUsers?.users?.find(
        (u: any) => u.email?.toLowerCase() === loginEmail,
      ) || null;

      if (matchingAuthUser) {
        this.logger.debug(
          `Found auth user by email search. Auth ID: ${matchingAuthUser.id}, Public ID: ${userId}`,
        );
      }
    }

    if (!matchingAuthUser) {
      // Log detailed diagnostic information about why impersonation failed
      this.logger.error(
        `===== IMPERSONATION FAILED: No auth account found =====`,
      );
      this.logger.error(`Target User ID: ${userId}`);
      this.logger.error(`App User Data:`, {
        id: appUser.id,
        email: appUser.email,
        lead_email: appUser.lead_email,
        loginEmail: loginEmail,
        is_active: appUser.is_active,
        is_approved: appUser.is_approved,
        email_verified: appUser.email_verified,
      });
      this.logger.error(
        `Searched for auth user with email: ${loginEmail}`,
      );
      this.logger.error(
        `DIAGNOSIS: User exists in public.users table but has NO corresponding record in auth.users table.`,
      );
      this.logger.error(
        `POSSIBLE CAUSES:`,
      );
      this.logger.error(
        `  1. User was created directly in database without Supabase signup`,
      );
      this.logger.error(
        `  2. User registration failed partway through (auth user was never created)`,
      );
      this.logger.error(
        `  3. Auth user was deleted but public.users record remained (orphaned user)`,
      );
      this.logger.error(
        `  4. Email mismatch between public.users and auth.users tables`,
      );
      this.logger.error(
        `REQUIRED ACTION: Create auth.users record for email: ${loginEmail}`,
      );
      this.logger.error(`=================================================`);

      // The app user exists but there is no auth account for their login email
      throw new BadRequestException(
        'Cannot impersonate this user because they do not have a login account yet.',
      );
    }

    // 5) Generate a magic link for the resolved login email
    // Decide where the browser should land after Supabase verifies the magic link.
    // We now hardcode the redirect to the production frontend domain
    // to avoid any environment/configuration issues.
    const desiredRedirect = 'https://fixfinanz.de/auth/google/callback';

    const { data: session, error: sessionError } =
      await this.supabase.auth.admin.generateLink({
        type: 'magiclink',
        email: loginEmail,
        // NOTE: We intentionally do NOT rely on Supabase's redirectTo handling
        // here, because some versions ignore this parameter and always use
        // the configured Site URL. Instead we rewrite the returned action_link
        // below to enforce our desired redirect domain.
      });

    if (sessionError) {
      this.logger.error(
        `Failed to create impersonation session for user ${userId} (${loginEmail}): ${
          sessionError.message ?? sessionError
        }`,
      );
      throw new InternalServerErrorException(
        'Failed to start impersonation for this user. Please try again or contact support.',
      );
    }

    let magicLink = session.properties.action_link;

    // Safely rewrite the redirect_to query parameter to point to the
    // desired frontend domain, while keeping the Supabase verify host
    // and path intact.
    if (desiredRedirect) {
      try {
        const url = new URL(magicLink);
        url.searchParams.set('redirect_to', desiredRedirect);
        magicLink = url.toString();
      } catch (e) {
        this.logger.warn(
          `Failed to rewrite impersonation magic link redirect: ${(e as Error).message}`,
        );
      }
    }

    return {
      magic_link: magicLink,
    };
  }

  // Updated register method in your auth.service.ts
  // Replace the existing pipeline creation section with this enhanced version

  async register(
    dto: RegisterDto,
    context?: { ipAddress?: string | null; userAgent?: string | null },
  ): Promise<{ user: IUser; access_token: string; refresh_token: string }> {
    this.logger.debug(`Starting registration process for email: ${dto.email}`);

    // STEP 1: Check if email already exists in public.users table
    const { data: existingUser, error: checkError } = await this.supabase
      .from('users')
      .select('id, email, lead_email, is_active, deactivated_at, role')
      .or(`email.eq.${dto.email},lead_email.eq.${dto.email}`)
      .maybeSingle();

    if (checkError && checkError.code !== 'PGRST116') {
      this.logger.error(`Error checking existing user: ${checkError.message}`);
      throw new InternalServerErrorException('Failed to check user existence');
    }

    if (existingUser) {
      // Check if user is deactivated
      if (existingUser.deactivated_at) {
        this.logger.warn(
          `Registration attempt for deactivated user: ${dto.email}`,
        );
        throw new ConflictException(
          'This account has been deactivated. Please contact support to reactivate your account.',
        );
      }

      // Check if user is inactive (not verified)
      if (!existingUser.is_active) {
        this.logger.warn(
          `Registration attempt for inactive user: ${dto.email}`,
        );
        throw new ConflictException(
          'Email is already registered but not verified. Please check your email for verification link or request a new one.',
        );
      }

      // User exists and is active
      this.logger.warn(
        `Registration attempt for existing active user: ${dto.email}`,
      );
      throw new ConflictException(
        'User with this email already exists. Please login instead.',
      );
    }

    // STEP 2: Check if email exists in auth.users (orphaned user)
    this.logger.debug('Checking for orphaned auth user');
    const { data: authUsers } = await this.supabase.auth.admin.listUsers();
    const orphanedAuthUser = authUsers?.users?.find(
      (u: any) => u.email === dto.email,
    );

    if (orphanedAuthUser) {
      this.logger.warn(
        `Found orphaned auth user with email: ${dto.email}, cleaning up`,
      );
      // Clean up orphaned auth user with hard delete to allow email reuse
      const { error: deleteError } = await this.supabase.auth.admin.deleteUser(
        orphanedAuthUser.id,
        false, // shouldSoftDelete = false for hard delete
      );

      if (deleteError) {
        this.logger.error(
          `Failed to delete orphaned auth user: ${deleteError.message}`,
        );
        // Don't throw - try to continue with registration
      } else {
        this.logger.debug('Orphaned auth user cleaned up successfully');
      }
    }

    // STEP 3: Create the auth user in Supabase
    this.logger.debug('Creating auth user in Supabase');
    const { data: authData, error: authError } =
      await this.supabase.auth.signUp({
        email: dto.email,
        password: dto.password,
      });

    if (authError) {
      this.logger.error(`Auth user creation failed: ${authError.message}`);
      if (authError.message.includes('already registered')) {
        throw new ConflictException('User with this email already exists');
      }
      throw authError;
    }

    this.logger.debug(
      `Auth user created successfully with ID: ${authData.user?.id}`,
    );

    if (!authData.user) {
      this.logger.error('Auth data user is null or undefined');
      throw new BadRequestException('Failed to create user');
    }

    try {
      // Generate verification token
      this.logger.debug('Generating verification token');
      const { data: tokenData, error: tokenError } = await this.supabase.rpc(
        'generate_verification_token',
      );

      if (tokenError) {
        this.logger.error(`Token generation failed: ${tokenError.message}`);
        throw tokenError;
      }
      this.logger.debug(`Verification token generated: ${tokenData}`);



      // Create the profile with first_name and last_name for username
      const sanitize = (str: string) =>
        (str || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[^\w\s-]/g, '')
          .replace(/\s+/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-+|-+$/g, '');

      const firstName = sanitize(dto.first_name || '');
      const lastName = sanitize(dto.last_name || '');
      let baseUsername = `${firstName}${firstName && lastName ? '-' : ''}${lastName}`;
      if (!baseUsername) baseUsername = 'user';
      this.logger.debug(`Generated base username: ${baseUsername}`);

      // Ensure username is unique
      let uniqueUsername = baseUsername;
      let suffix = 2;
      while (true) {
        const { data: existingUser } = await this.supabase
          .from('users')
          .select('id')
          .eq('username', uniqueUsername)
          .maybeSingle();
        if (!existingUser) break;
        uniqueUsername = `${baseUsername}-${suffix}`;
        suffix++;
      }
      this.logger.debug(`Final unique username: ${uniqueUsername}`);

      // Create the user in users table
      this.logger.debug('Creating user record in users table');

      // If registering as financial advisor, use premium-financial-advisor role by default
      let userRole = dto.role;
      if (dto.role === UserRole.FINANCE_ADVISOR) {
        userRole = UserRole.PREMIUM_FINANCE_ADVISOR;
        this.logger.debug(
          'Converting financial-advisor to premium-financial-advisor role',
        );
      }

      const { data: userData, error: userError } = await this.supabase
        .from('users')
        .insert([
          {
            id: authData.user.id,
            email: dto.email,
            username: uniqueUsername,
            first_name: dto.first_name,
            last_name: dto.last_name,
            phone: dto.phone,
            role: userRole,
            is_active: false,
            is_approved: false,
            signup: true, // Mark as fully registered user (not a lead)
            category_id: dto.category_id ? dto.category_id : null,
            verification_token: tokenData,
            verification_token_expires_at: new Date(
              Date.now() + 24 * 60 * 60 * 1000,
            ), // 24 hours
          },
        ])
        .select()
        .single();

      if (userError) {
        this.logger.error(`User record creation failed: ${userError.message}`);
        throw userError;
      }
      this.logger.debug(
        `User record created successfully with ID: ${userData.id}`,
      );

      // Check if user is any type of financial advisor or admin
      const isAdvisorRole = [
        UserRole.FINANCE_ADVISOR,
        UserRole.PREMIUM_FINANCE_ADVISOR,
        UserRole.FREE_FINANCE_ADVISOR,
        UserRole.AGENCY_FINANCE_ADVISOR,
        UserRole.ADMIN,
      ].includes(dto.role);

      if (isAdvisorRole) {
        this.logger.debug(`Creating advisor record for role: ${dto.role}`);
        this.logger.debug(
          `Attempting to insert advisor record with user_id: ${userData.id}`,
        );

        // Resolve optional company_id from the provided company name
        let companyId: string | null = null;
        if (dto.company) {
          const { data: company, error: companyError } = await this.supabase
            .from('companies')
            .select('id')
            .ilike('name', dto.company)
            .maybeSingle();

          if (companyError) {
            this.logger.warn(
              `Company lookup failed for name "${dto.company}": ${companyError.message}`,
            );
          } else if (company?.id) {
            companyId = company.id;
          }
        }

        const { data: advisorData, error: advisorError } = await this.supabase
          .from('advisors')
          .insert({
            user_id: userData.id,
            average_rating: 0,
            website: dto.website ? dto.website : null,
            terms_and_conditions: dto.accept_terms ? dto.accept_terms : false,
            broker: dto.isBroker ?? false,
            company_id: companyId,
            service_category_id: dto.category_id ?? null,
          })
          .select()
          .single();

        if (advisorError) {
          this.logger.error(
            `Advisor record creation failed with error: ${advisorError.message}`,
          );
          this.logger.error(`Error code: ${advisorError.code}`);
          this.logger.error(
            `Error details: ${JSON.stringify(advisorError.details)}`,
          );
          this.logger.error(`Error hint: ${advisorError.hint}`);
          throw advisorError;
        }
        this.logger.debug(
          `Advisor record created successfully for user: ${userData.id}`,
        );

        // Create user address
        this.logger.debug('Creating user address record');
        const { error: addressError } = await this.supabase
          .from('user_address')
          .insert({
            user_id: authData.user.id,
            lat: dto.lat ?? 0,
            lng: dto.lng ?? 0,
            address: dto.address || '',
            city: dto.city || '',
            state: dto.state || '',
            postal_code: dto.postal_code || '',
            country: dto.country || '',
          })
          .select()
          .single();

        if (addressError) {
          this.logger.error(
            `User address creation failed: ${addressError.message}`,
          );
          this.logger.error(
            `Address error details: ${JSON.stringify(addressError)}`,
          );
          // Do not throw here – advisor account can still be created without address
        }

        // 2. ✅ Create "Public Profile" pipeline (NEW)
        this.logger.debug('Creating "Public Profile" pipeline for advisor');
        const { data: profilePipelineData, error: profilePipelineError } =
          await this.supabase
            .from('pipelines')
            .insert({
              user_id: authData.user.id,
              name: 'Öffentliches Profil',
              type: 'profile',
              slug: uuidv4(),
              source: 'profile', // Using string instead of enum
            })
            .select()
            .single();

        if (profilePipelineError) {
          this.logger.error(
            `Public Profile pipeline creation failed: ${profilePipelineError.message}`,
          );
          throw profilePipelineError;
        }
        this.logger.debug(
          `Public Profile pipeline created successfully with ID: ${profilePipelineData?.id}`,
        );

        // Create "Standard" stage for Public Profile pipeline
        if (profilePipelineData) {
          this.logger.debug(
            'Creating "Standard" stage for Public Profile pipeline',
          );
          const { error: profileStageError } = await this.supabase
            .from('stages')
            .insert({
              pipeline_id: profilePipelineData?.id,
              name: 'Standard',
              position: 1,
              color: '#3B82F6', // Blue color for profile stage
            });

          if (profileStageError) {
            this.logger.error(
              `Public Profile stage creation failed: ${profileStageError.message}`,
            );
            throw profileStageError;
          }
          this.logger.debug(
            `Standard stage created successfully for Public Profile pipeline: ${profilePipelineData.id}`,
          );
        }

        // Ensure the immutable system default event type exists for advisors/admins
        try {
          await this.eventTypesService.ensureDefaultEventType(userData.id);
        } catch (e) {
          this.logger.warn(
            `Default event type ensure (register) skipped for ${userData.id}: ${e?.message ?? e}`,
          );
        }
      } else if (dto.role === UserRole.USER || dto.role === UserRole.CEO) {
        this.logger.debug('Creating customer profile for regular user/CEO');
        const { error: customerError } = await this.supabase
          .from('customers')
          .insert({
            user_id: userData.id,
            dob: dto.dob ? dto.dob : null,
          })
          .select()
          .single();

        if (customerError) {
          // If the customer row already exists, ignore.
          if (!String(customerError.message || '').includes('duplicate')) {
            this.logger.error(
              `Customer record creation failed: ${customerError.message}`,
            );
          }
        }

        // Optionally store address for regular users if any address fields were provided
        if (
          dto.address ||
          dto.city ||
          dto.state ||
          dto.postal_code ||
          dto.country
        ) {
          this.logger.debug('Creating user address record for regular user');
          const { error: userAddressError } = await this.supabase
            .from('user_address')
            .insert({
              user_id: authData.user.id,
              lat: dto.lat ?? 0,
              lng: dto.lng ?? 0,
              address: dto.address || '',
              city: dto.city || '',
              state: dto.state || '',
              postal_code: dto.postal_code || '',
              country: dto.country || '',
            })
            .select()
            .single();

          if (userAddressError) {
            this.logger.error(
              `User address creation failed for regular user: ${userAddressError.message}`,
            );
          }
        }
      }

      // Record initial legal consents if provided (terms + privacy)
      try {
        const consentTypes: LegalDocumentType[] = [];
        if (dto.accept_terms) {
          consentTypes.push('terms_and_conditions');
        }
        if (dto.accept_privacy_policy) {
          consentTypes.push('privacy_policy');
        }

        if (consentTypes.length > 0) {
          this.logger.debug(
            `Recording initial legal consents for user ${userData.id}: ${consentTypes.join(', ')}`,
          );
          await this.legalDocumentsService.recordUserConsents({
            userId: userData.id,
            types: consentTypes,
            ipAddress: context?.ipAddress ?? null,
            userAgent: context?.userAgent ?? null,
          });
        }
      } catch (consentError) {
        this.logger.warn(
          `Failed to record legal consents during registration for user ${userData.id}: ${
            consentError?.message ?? consentError
          }`,
        );
      }

      // Send verification email
      this.logger.debug(`Sending verification email to: ${dto.email}`);
      await this.emailService.sendVerificationEmail(dto.email, tokenData);
      this.logger.debug('Verification email sent successfully');

      // Get session tokens
      this.logger.debug('Getting session tokens');
      const { data: sessionData, error: sessionError } =
        await this.supabase.auth.signInWithPassword({
          email: dto.email,
          password: dto.password,
        });

      if (sessionError) {
        this.logger.error(`Session creation failed: ${sessionError.message}`);
        throw sessionError;
      }
      this.logger.debug('Session tokens obtained successfully');

      this.logger.debug('Registration process completed successfully');
      return {
        user: { ...userData },
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
      };
    } catch (error) {
      // If user profile creation fails, clean up the auth user
      this.logger.error(`Registration process failed: ${error.message}`);
      this.logger.debug(`Cleaning up auth user: ${authData.user.id}`);
      await this.supabase.auth.admin.deleteUser(authData.user.id);
      throw error;
    }
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<{ message: string }> {
    const { data, error } = await this.supabase.rpc('verify_email', {
      token: dto.token,
    });

    if (error) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    if (!data) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    return { message: 'Email verified successfully' };
  }

  async resendVerificationEmail(email: string): Promise<{ message: string }> {
    // Get user data
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single();

    if (userError || !userData) {
      throw new BadRequestException('User not found');
    }

    // Check if email is already verified
    if (userData.email_verified) {
      throw new BadRequestException('Email is already verified');
    }

    // Generate new verification token
    const { data: tokenData, error: tokenError } = await this.supabase.rpc(
      'generate_verification_token',
    );

    if (tokenError) throw tokenError;

    // Update user with new verification token
    const { error: updateError } = await this.supabase
      .from('users')
      .update({
        verification_token: tokenData,
        verification_token_expires_at: new Date(
          Date.now() + 24 * 60 * 60 * 1000,
        ), // 24 hours
      })
      .eq('id', userData.id);

    if (updateError) throw updateError;

    // Send new verification email
    await this.emailService.sendVerificationEmail(email, tokenData);

    return { message: 'Verification email sent successfully' };
  }

  async login(
    dto: LoginDto,
  ): Promise<{ user: IUser; access_token: string; refresh_token: string }> {
    const { data: sessionData, error: sessionError } =
      await this.supabase.auth.signInWithPassword({
        email: dto.email,
        password: dto.password,
      });

    if (sessionError) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Get user data with profile
    // First try to find by ID (normal login)
    let { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('*')
      .eq('id', sessionData.user.id)
      .single();

    // If not found, try to find by email (for converted leads)
    if (userError || !userData) {
      const { data: userByEmail, error: emailError } = await this.supabase
        .from('users')
        .select('*')
        .eq('email', sessionData.user.email)
        .single();

      if (!emailError && userByEmail) {
        userData = userByEmail;
        userError = null;
      }
    }

    if (userError || !userData) {
      throw new UnauthorizedException('User profile not found');
    }

    if (userData.deactivated_at) {
      throw new UnauthorizedException('Your account is deactivated');
    }

    // Check if user is active and approved
    if (!userData.is_active) {
      throw new UnauthorizedException('Your account is not active');
    }

    if (!userData.is_approved) {
      throw new UnauthorizedException('Your account is pending approval');
    }

    // Check if email is verified
    if (!userData.email_verified) {
      throw new UnauthorizedException(
        'Please verify your email address before logging in',
      );
    }

    // Update last_login timestamp
    try {
      await this.supabase
        .from('users')
        .update({ last_login: new Date().toISOString() })
        .eq('id', userData.id);
    } catch (e) {
      this.logger.warn(
        `Failed to update last_login for ${userData.id}: ${e?.message ?? e}`,
      );
    }

    // Ensure CEOs (and regular users) always have a customer profile row.
    // Additionally: CEOs must always have professional_group auto-assigned.
    try {
      if (userData.role === UserRole.USER || userData.role === UserRole.CEO) {
        const { data: existingCustomer } = await this.supabase
          .from('customers')
          .select('id, professional_group')
          .eq('user_id', userData.id)
          .maybeSingle();

        if (!existingCustomer) {
          await this.supabase.from('customers').insert({
            user_id: userData.id,
            ...(userData.role === UserRole.CEO
              ? { professional_group: 'ceo_company_owner' }
              : {}),
          });
        } else if (
          userData.role === UserRole.CEO &&
          !(existingCustomer as any).professional_group
        ) {
          await this.supabase
            .from('customers')
            .update({ professional_group: 'ceo_company_owner' })
            .eq('user_id', userData.id);
        }
      }
    } catch (e) {
      this.logger.warn(
        `Customer row ensure / CEO professional_group auto-assign skipped for ${userData.id}: ${e?.message ?? e}`,
      );
    }

    // Auto-relink any customer records from an old lead user with the same email
    try {
      const loginEmail = sessionData.user.email as string;
      if (loginEmail) {
        const { data: oldLeadUser } = await this.supabase
          .from('users')
          .select('id')
          .eq('lead_email', loginEmail)
          .neq('id', userData.id)
          .maybeSingle();

        if (oldLeadUser?.id) {
          await this.supabase
            .from('customers')
            .update({
              user_id: userData.id,
              is_converted: true,
              updated_at: new Date().toISOString(),
            })
            .eq('user_id', oldLeadUser.id);
        }
      }
    } catch (e) {
      this.logger.warn(`Relink on login skipped: ${e?.message ?? e}`);
    }

    return {
      user: userData,
      access_token: sessionData.session.access_token,
      refresh_token: sessionData.session.refresh_token,
    };
  }

  async getGoogleAuthUrl(dto: GoogleAuthUrlDto): Promise<{ url: string }> {
    const { data, error } = await this.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: dto.redirectUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });

    if (error) throw error;
    return { url: data.url };
  }

  async handleGoogleCallback(
    dto: GoogleAuthCallbackDto,
  ): Promise<{ user: IUser; access_token: string; refresh_token: string }> {
    // Exchange the code for session
    const { data: sessionData, error: sessionError } =
      await this.supabase.auth.exchangeCodeForSession(dto.access_token);

    if (sessionError) {
      throw new UnauthorizedException('Invalid or expired code');
    }

    const { user: authUser, session } = sessionData;

    if (!authUser || !session || !authUser.email) {
      throw new UnauthorizedException('Failed to authenticate with Google');
    }

    // Check if user exists in our database
    const { data: existingUser, error: userError } = await this.supabase
      .from('users')
      .select('*')
      .eq('id', authUser.id)
      .single();

    if (userError && !userError.message.includes('no rows')) {
      throw userError;
    }

    let userData: IUser;

    if (!existingUser) {
      // Create profile for Google user
      const nameParts = authUser.user_metadata?.full_name?.split(' ') || [
        '',
        '',
      ];
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(' ');
      const baseUsername = authUser.email
        .split('@')[0]
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

      // Create new user
      const { data: newUser, error: createError } = await this.supabase
        .from('users')
        .insert([
          {
            id: authUser.id,
            email: authUser.email,
            username: baseUsername,
            first_name: firstName,
            last_name: lastName,
            role: dto.role,
            is_active: true,
            is_approved: dto.role === UserRole.USER, // Auto-approve regular users
          },
        ])
        .select()
        .single();

      if (createError) throw createError;
      userData = newUser;

      // Ensure customer row exists for regular users and CEOs.
      // Additionally: CEOs must always have professional_group auto-assigned.
      try {
        if (dto.role === UserRole.USER || dto.role === UserRole.CEO) {
          await this.supabase.from('customers').insert({
            user_id: authUser.id,
            ...(dto.role === UserRole.CEO
              ? { professional_group: 'ceo_company_owner' }
              : {}),
          });
        }
      } catch (e) {
        // Ignore duplicates or any non-critical failures
        this.logger.warn(
          `Customer row ensure (Google) skipped for ${authUser.id}: ${e?.message ?? e}`,
        );
      }

      // If the customer row already existed, still ensure CEO professional_group is set.
      try {
        if (dto.role === UserRole.CEO) {
          const { data: existingCustomer } = await this.supabase
            .from('customers')
            .select('id, professional_group')
            .eq('user_id', authUser.id)
            .maybeSingle();

          if (existingCustomer && !(existingCustomer as any).professional_group) {
            await this.supabase
              .from('customers')
              .update({ professional_group: 'ceo_company_owner' })
              .eq('user_id', authUser.id);
          }
        }
      } catch (e) {
        this.logger.warn(
          `CEO professional_group ensure (Google) skipped for ${authUser.id}: ${e?.message ?? e}`,
        );
      }
    } else {
      userData = existingUser;
    }

    // Check if user is active and approved
    if (!userData.is_active) {
      throw new UnauthorizedException('Your account is not active');
    }

    if (!userData.is_approved) {
      throw new UnauthorizedException('Your account is pending approval');
    }

    // Update last_login timestamp for Google auth
    try {
      await this.supabase
        .from('users')
        .update({ last_login: new Date().toISOString() })
        .eq('id', userData.id);
    } catch (e) {
      this.logger.warn(
        `Failed to update last_login for ${userData.id}: ${e?.message ?? e}`,
      );
    }

    // Auto-relink any customer records from an old lead user with the same email (Google)
    try {
      const loginEmail = authUser.email;
      if (loginEmail) {
        const { data: oldLeadUser } = await this.supabase
          .from('users')
          .select('id')
          .eq('lead_email', loginEmail)
          .neq('id', userData.id)
          .maybeSingle();

        if (oldLeadUser?.id) {
          await this.supabase
            .from('customers')
            .update({
              user_id: userData.id,
              is_converted: true,
              updated_at: new Date().toISOString(),
            })
            .eq('user_id', oldLeadUser.id);
        }
      }
    } catch (e) {
      this.logger.warn(`Relink on Google login skipped: ${e?.message ?? e}`);
    }

    return {
      user: { ...userData },
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    };
  }

  async updateProfile(
    userId: string,
    // We accept a loose payload here because different frontends may send
    // additional fields like `dob` that do not live on the `users` table.
    updates: Partial<IUser> & { dob?: string },
  ): Promise<IUser> {
    // Handle date of birth separately: it belongs to the customers profile,
    // not the users table. This avoids errors like
    // "Could not find the 'dob' column of 'users' in the schema cache".
    const rawDob = (updates as any).dob as string | undefined;
    if (rawDob) {
      // Remove dob from the payload before updating the users table
      delete (updates as any).dob;

      try {
        const { error: dobError } = await this.supabase
          .from('customers')
          .update({ dob: rawDob })
          .eq('user_id', userId);

        if (dobError) {
          this.logger.error(
            `Error updating DOB for user ${userId} on customers table: ${dobError.message}`,
          );
          // We throw here so the client sees a clear failure instead of a silent mismatch
          throw new InternalServerErrorException(
            'Failed to update date of birth',
          );
        }
      } catch (e) {
        if (e instanceof InternalServerErrorException) {
          throw e;
        }
        this.logger.error(
          `Unexpected error while updating DOB for user ${userId}: ${
            e instanceof Error ? e.message : String(e)
          }`,
        );
        throw new InternalServerErrorException(
          'Failed to update date of birth',
        );
      }
    }

    // Build a clean payload for the users table:
    // - remove sensitive fields
    // - drop keys with `undefined` values (NestJS DTOs often include them)
    const userUpdatePayload: Partial<IUser> = {};
    for (const [key, value] of Object.entries(updates || {})) {
      if (
        value === undefined ||
        key === 'id' ||
        key === 'role' ||
        key === 'is_active' ||
        key === 'is_approved'
      ) {
        continue;
      }
      (userUpdatePayload as any)[key] = value;
    }

    const hasUserUpdates = Object.keys(userUpdatePayload).length > 0;

    // If there are no direct user fields to update (e.g. request only sent `dob`),
    // we already updated related tables (e.g. `customers`) above and can simply
    // return a minimal success response without touching the `users` table.
    // This avoids Supabase `.single()` errors when no rows are updated.
    if (!hasUserUpdates) {
      return { id: userId } as unknown as IUser;
    }

    const { data, error } = await this.supabase
      .from('users')
      .update(userUpdatePayload)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getProfile(userId: string): Promise<IUser> {
    const { data, error } = await this.supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) {
      throw new UnauthorizedException('User profile not found');
    }

    // Also include address fields stored in user_address (used by Profile settings UI)
    const { data: addressData } = await this.supabase
      .from('user_address')
      .select('address, city, state, postal_code, country, lat, lng')
      .eq('user_id', userId)
      .maybeSingle();

    return {
      ...data,
      ...(addressData || {}),
    };
  }

    /**
   * Checks if a username is available (not taken by any user)
   */
  async isUsernameAvailable(username: string): Promise<boolean> {
    if (!username) return false;
    const { data: existingUser } = await this.supabase
      .from('users')
      .select('id')
      .eq('username', username)
      .maybeSingle();
    return !existingUser;
  }

  async uploadProfilePicture(
    userId: string,
    file: File,
  ): Promise<{ url: string }> {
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
    const filePath = `${userId}/${fileName}`;

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await this.supabase.storage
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

    // Update user profile with new avatar URL
    const { error: updateError } = await this.supabase
      .from('users')
      .update({ avatar_url: urlData.publicUrl })
      .eq('id', userId);

    if (updateError) {
      // If profile update fails, delete the uploaded file
      await this.supabase.storage.from(this.AVATAR_BUCKET).remove([filePath]);
      throw updateError;
    }

    return { url: urlData.publicUrl };
  }

  async updateSocialLinks(
    userId: string,
    dto: UpdateSocialLinksDto,
  ): Promise<IUserProfile> {
    const { data, error } = await this.supabase
      .from('advisor_social')
      .upsert({
        user_id: userId,
        facebook_url: dto.facebook_url,
        instagram_url: dto.instagram_url,
        linkedin_url: dto.linkedin_url,
        tiktok_url: dto.tiktok_url,
        twitter_url: dto.twitter_url,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      this.logger.error(`Error updating social links: ${error.message}`);
      throw new InternalServerErrorException('Failed to update social links');
    }

    return data;
  }

  async updateBasicInfo(
    userId: string,
    dto: UpdateBasicInfoDto,
  ): Promise<IUserProfile> {
    // Check if username is taken if it's being updated
    if (dto.username) {
      const { data: existingUser, error: checkError } = await this.supabase
        .from('users')
        .select('id')
        .eq('username', dto.username)
        .neq('id', userId)
        .single();

      if (existingUser) {
        throw new ConflictException('Username is already taken');
      }
    }

    const { data, error } = await this.supabase
      .from('users')
      .update({
        username: dto.username,
        first_name: dto.first_name,
        last_name: dto.last_name,
        updated_at: new Date(),
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateBusinessInfo(
    userId: string,
    dto: UpdateBusinessInfoDto,
  ): Promise<any> {
    this.logger.debug(`Updating business info for user: ${userId}`);
    this.logger.debug(
      `Broker status: ${dto.broker}, Company ID: ${dto.company_id}`,
    );

    // Ensure mutual exclusivity: if broker is true, company_id should be null
    const companyId = dto.broker ? null : dto.company_id;
    const brokerStatus = dto.company_id ? false : dto.broker;

    this.logger.debug(
      `Final values - Company ID: ${companyId}, Broker: ${brokerStatus}`,
    );

    // Update advisor table if an advisor row exists. For regular USER/CEO accounts
    // there may be no advisor, so we treat "no row" as a valid case.
    const { data: advisorData, error: advisorError } = await this.supabase
      .from('advisors')
      .update({
        website: dto.website,
        company_id: companyId, // Use the processed company_id
        broker: brokerStatus, // Use the processed broker status
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .maybeSingle();

    if (advisorError) {
      this.logger.error(`Error updating advisor: ${advisorError.message}`);
      throw new InternalServerErrorException(
        'Failed to update advisor information',
      );
    }

    if (advisorData) {
      this.logger.debug(
        `Advisor updated successfully: ${JSON.stringify(advisorData)}`,
      );
    } else {
      this.logger.debug(
        `No advisor record for user ${userId}; skipped advisor business update (valid for USER/CEO roles).`,
      );
    }

    // Update user phone and legal URLs
    const { error: userError } = await this.supabase
      .from('users')
      .update({
        phone: dto.phone,
        imprint_url: dto.imprint_url,
        privacy_policy_url: dto.privacy_policy_url,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (userError) {
      this.logger.error(`Error updating user phone: ${userError.message}`);
      throw new InternalServerErrorException('Failed to update user phone');
    }

    // Update or insert user address in user_address.
    // Some users (especially fresh USER/CEO accounts) might not have an
    // address row yet, so we perform an explicit upsert-style operation.
    const { data: existingAddress, error: addressFetchError } =
      await this.supabase
        .from('user_address')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

    if (addressFetchError) {
      this.logger.error(
        `Error fetching existing address for user ${userId}: ${addressFetchError.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to load address information',
      );
    }

    let addressError: any = null;

    if (existingAddress) {
      const { error } = await this.supabase
        .from('user_address')
        .update({
          address: dto.address,
          city: dto.city,
          state: dto.state,
          country: dto.country,
          postal_code: dto.postal_code,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingAddress.id);

      addressError = error;
    } else {
      const { error } = await this.supabase
        .from('user_address')
        .insert({
          user_id: userId,
          address: dto.address || '',
          city: dto.city || '',
          state: dto.state || '',
          country: dto.country || '',
          postal_code: dto.postal_code || '',
          lat: 0,
          lng: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .single();

      addressError = error;
    }

    if (addressError) {
      this.logger.error(`Error updating address: ${addressError.message}`);
      throw new InternalServerErrorException('Failed to update address');
    }

    this.logger.debug('Business info updated successfully');

    // Return the updated advisor data merged with address/contact fields so the
    // frontend can refresh its view if needed.
    return {
      ...(advisorData || {}),
      phone: dto.phone,
      address: dto.address,
      city: dto.city,
      state: dto.state,
      country: dto.country,
      postal_code: dto.postal_code,
    };
  }

  async updatePassword(userId: string, dto: UpdatePasswordDto): Promise<void> {
    // First verify the current password
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('email')
      .eq('id', userId)
      .single();

    if (userError) {
      throw new UnauthorizedException('User not found');
    }

    if (dto.new_password === dto.current_password) {
      throw new BadRequestException(
        'New password cannot be the same as the current password',
      );
    }

    //also check if new and confirm password are not the same
    if (dto.new_password !== dto.confirm_password) {
      throw new BadRequestException(
        'New password and confirm password do not match',
      );
    }

    // Verify current password
    const { data: signInData, error: signInError } =
      await this.supabase.auth.signInWithPassword({
        email: userData.email,
        password: dto.current_password,
      });

    if (signInError) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    // Update password
    const { error: updateError } =
      await this.supabase.auth.admin.updateUserById(userId, {
        password: dto.new_password,
      });

    if (updateError) {
      throw new BadRequestException('Failed to update password');
    }
  }

  async activateAccount(
    requestUser: { id: string; role: string },
    dto: DeactivateAccountDto,
  ): Promise<void> {
    const targetUserId = dto.user_id || requestUser.id;

    // Only allow admins to activate other users
    if (requestUser.role !== UserRole.ADMIN) {
      throw new UnauthorizedException('Only admins can activate other users');
    }

    // Get the target user
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('*')
      .eq('id', targetUserId)
      .single();

    if (userError || !userData) {
      throw new BadRequestException('User not found');
    }

    if (userData.deactivated_at) {
      throw new BadRequestException('User is already deactivated');
    }

    // Update user status
    const { error: updateError } = await this.supabase
      .from('users')
      .update({
        is_active: true,
        deactivated_at: null,
        deactivated_by: null,
      })
      .eq('id', targetUserId);

    if (updateError) {
      throw new InternalServerErrorException('Failed to activate account');
    }
  }

  async deactivateAccount(
    requestUser: { id: string; role: string },
    dto: DeactivateAccountDto,
  ): Promise<void> {
    const targetUserId = dto.user_id || requestUser.id;

    // Only allow admins to deactivate other users
    if (
      dto.user_id &&
      requestUser.role !== UserRole.ADMIN &&
      requestUser.id !== targetUserId
    ) {
      throw new UnauthorizedException('Only admins can deactivate other users');
    }

    // Don't allow deactivating your own account if you're the last admin
    if (
      requestUser.role === UserRole.ADMIN &&
      targetUserId === requestUser.id
    ) {
      const { data: adminCount, error: countError } = await this.supabase
        .from('users')
        .select('id', { count: 'exact' })
        .eq('role', UserRole.ADMIN)
        .eq('is_active', true);

      if (countError) throw countError;

      if ((adminCount?.length ?? 0) <= 1) {
        throw new BadRequestException(
          'Cannot deactivate the last active admin account',
        );
      }
    }

    // Get the target user
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('*')
      .eq('id', targetUserId)
      .single();

    if (userError || !userData) {
      throw new BadRequestException('User not found');
    }

    if (userData.deactivated_at) {
      throw new BadRequestException('User is already deactivated');
    }

    // Update user status
    // First get the current email
    const { data: user, error: fetchError } = await this.supabase
      .from('users')
      .select('email')
      .eq('id', targetUserId)
      .single();

    if (fetchError) throw fetchError;

    // Then update with the modified email
    const { error: updateError } = await this.supabase
      .from('users')
      .update({
        is_active: false,
        deactivated_at: new Date().toISOString(),
        deactivated_by: requestUser.id,
        email: `${user.email}`,
      })
      .eq('id', targetUserId);

    if (updateError) {
      throw new InternalServerErrorException('Failed to deactivate account');
    }

    // Invalidate all sessions for the deactivated user
    await this.supabase.auth.admin.signOut(targetUserId);
  }

  async deleteUserCompletely(
    requestUser: { id: string; role: string },
    targetUserId: string,
  ): Promise<void> {
    // Only admins can delete users
    if (requestUser.role !== UserRole.ADMIN) {
      throw new UnauthorizedException('Only admins can delete users');
    }

    // Get the target user to check their role
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('*, advisors(*), customers(*)')
      .eq('id', targetUserId)
      .single();

    if (userError || !userData) {
      throw new BadRequestException('User not found');
    }

    // Don't allow deleting your own account
    if (targetUserId === requestUser.id) {
      throw new BadRequestException('Cannot delete your own account');
    }

    // Check if user is any type of financial advisor
    const isAdvisorRole = [
      UserRole.FINANCE_ADVISOR,
      UserRole.PREMIUM_FINANCE_ADVISOR,
      UserRole.FREE_FINANCE_ADVISOR,
      UserRole.AGENCY_FINANCE_ADVISOR,
    ].includes(userData.role);

    // If deleting a financial advisor, keep real users connected to them
    if (isAdvisorRole) {
      // Don't delete customers table records for real users
      // They will remain in the system but without an assigned advisor
    }

    // 1. FIRST: Try to delete from auth.users (do this before other deletions)
    // This allows email reuse and prevents orphaned auth records
    const { error: authDeleteError } =
      await this.supabase.auth.admin.deleteUser(
        targetUserId,
        false, // shouldSoftDelete = false means hard delete
      );

    if (authDeleteError) {
      this.logger.warn(
        `Could not delete from auth.users: ${authDeleteError.message}`,
      );
      // Don't throw - user might not exist in auth.users (unverified users)
      // Continue with database cleanup
    } else {
      this.logger.log(
        `Successfully deleted user from auth.users: ${targetUserId}`,
      );
    }

    // 2. Delete all user-related data from database tables
    await this.supabase
      .from('appointments')
      .delete()
      .eq('customer_id', targetUserId);
    await this.supabase
      .from('appointments')
      .delete()
      .eq('advisor_id', targetUserId);
    await this.supabase.from('pipelines').delete().eq('user_id', targetUserId);
    await this.supabase
      .from('email_signatures')
      .delete()
      .eq('user_id', targetUserId);
    await this.supabase
      .from('calendar_settings')
      .delete()
      .eq('user_id', targetUserId);
    await this.supabase.from('event_types').delete().eq('user_id', targetUserId);
    await this.supabase.from('contracts').delete().eq('user_id', targetUserId);
    await this.supabase.from('stages').delete().eq('user_id', targetUserId);
    await this.supabase
      .from('lead_activities')
      .delete()
      .eq('user_id', targetUserId);
    await this.supabase
      .from('user_address')
      .delete()
      .eq('user_id', targetUserId);
    await this.supabase.from('user_email').delete().eq('user_id', targetUserId);
    await this.supabase.from('user_phone').delete().eq('user_id', targetUserId);

    // 3. Delete advisor-specific data if they're an advisor
    const isAdvisorRoleForDeletion = [
      UserRole.FINANCE_ADVISOR,
      UserRole.PREMIUM_FINANCE_ADVISOR,
      UserRole.FREE_FINANCE_ADVISOR,
      UserRole.AGENCY_FINANCE_ADVISOR,
    ].includes(userData.role);

    if (isAdvisorRoleForDeletion) {
      await this.supabase.from('advisors').delete().eq('user_id', targetUserId);
    }

    // 4. Delete customer-specific data if they're a regular or CEO user
    if (userData.role === UserRole.USER || userData.role === UserRole.CEO) {
      await this.supabase
        .from('customers')
        .delete()
        .eq('user_id', targetUserId);
    }

    // 5. Delete profiles
    await this.supabase.from('profiles').delete().eq('user_id', targetUserId);

    // 6. Delete from users table
    const { error: userDeleteError } = await this.supabase
      .from('users')
      .delete()
      .eq('id', targetUserId);

    if (userDeleteError) {
      this.logger.error(
        `Failed to delete from users table: ${JSON.stringify(userDeleteError)}`,
      );
      throw new InternalServerErrorException(
        `Failed to delete user: ${userDeleteError.message || userDeleteError.details || 'Foreign key constraint violation'}`,
      );
    }

    this.logger.log(
      `User ${targetUserId} deleted successfully by admin ${requestUser.id}`,
    );
  }

  async logout(userId: string): Promise<{ message: string }> {
    const { error } = await this.supabase.auth.signOut();

    if (error) {
      throw new UnauthorizedException('Failed to logout');
    }

    return { message: 'Logged out successfully' };
  }

  async toggleAdvisorContract(
    userId: string,
    dto: ToggleAdvisorContractDto,
  ): Promise<void> {
    this.logger.debug(
      `Toggling advisor contract acceptance for user: ${userId}`,
    );

    // First verify the user is an advisor
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('role')
      .eq('id', userId)
      .single();

    if (userError) {
      this.logger.error(`Error fetching user: ${userError.message}`);
      throw new UnauthorizedException('User not found');
    }

    // Check if user is advisor or admin
    const canAcceptContract = [
      UserRole.FINANCE_ADVISOR,
      UserRole.PREMIUM_FINANCE_ADVISOR,
      UserRole.FREE_FINANCE_ADVISOR,
      UserRole.AGENCY_FINANCE_ADVISOR,
      UserRole.ADMIN,
    ].includes(userData.role);

    if (!canAcceptContract) {
      this.logger.error(`User ${userId} is not an advisor`);
      throw new UnauthorizedException('Only advisors can accept contracts');
    }

    // Update the advisor record
    const { error: updateError } = await this.supabase
      .from('advisors')
      .update({ advisor_contract_accepted: dto.advisor_contract_accepted })
      .eq('user_id', userId);

    if (updateError) {
      this.logger.error(
        `Error updating advisor contract: ${updateError.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to update advisor contract',
      );
    }

    this.logger.debug(
      `Successfully updated advisor contract acceptance for user: ${userId}`,
    );
  }

  async userInvited(userId: string): Promise<IUser> {
    const { data } = await this.supabase
      .from('users')
      .select('*, customers(*)')
      .eq('id', userId)
      .single();
    // const toEmail="test@gmail.com";
    const toEmail = data.email;
    await this.emailService.sendEmail(toEmail, 'test', 'this is a test');
    return data as IUser;
  }

  async verifyEmailAndSetPassword(
    verifyEmailDto: InvitationVerifyEmailDto,
  ): Promise<void> {
    try {
      // Get user data
      const { data: user, error: userError } = await this.supabase
        .from('users')
        .select('lead_email')
        .eq('id', verifyEmailDto.user_id)
        .single();

      if (userError || !user) {
        this.logger.error(`Error fetching user: ${userError?.message}`);
        throw new UnauthorizedException('Invalid verification token');
      }

      const publicUserId = verifyEmailDto.user_id;
      const loginEmail = (user.lead_email || '').toLowerCase().trim();

      if (!loginEmail) {
        throw new BadRequestException('Missing lead email for invited user');
      }

      // Ensure the auth.users UUID matches the existing public.users UUID.
      // This is critical because the app uses the Supabase auth UUID as the FK
      // for all user-scoped rows.
      let authUser: any = null;

      // 1) Try by ID first (expected case)
      const { data: authById, error: authByIdError } =
        await this.supabase.auth.admin.getUserById(publicUserId);
      authUser = authById?.user ?? null;

      // 2) Fallback: find by email (legacy / bugged case)
      if (!authUser) {
        this.logger.debug(
          `verifyEmailAndSetPassword: auth user not found by id ${publicUserId} (${authByIdError?.message || 'not found'}), falling back to email search`,
        );

        const { data: authUsers, error: listError } =
          await this.supabase.auth.admin.listUsers();

        if (listError) {
          this.logger.error(
            `verifyEmailAndSetPassword: failed to list auth users: ${listError.message}`,
          );
          throw new InternalServerErrorException('Failed to create user account');
        }

        authUser =
          authUsers?.users?.find(
            (u: any) => (u.email || '').toLowerCase() === loginEmail,
          ) ?? null;
      }

      // 3) If we found a user by email but the UUID doesn't match public.users,
      // delete and recreate with the correct UUID.
      if (authUser && authUser.id !== publicUserId) {
        this.logger.warn(
          `verifyEmailAndSetPassword: auth/public UUID mismatch for ${loginEmail} (auth=${authUser.id}, public=${publicUserId}). Recreating auth user with correct UUID.`,
        );

        const { error: deleteError } = await this.supabase.auth.admin.deleteUser(
          authUser.id,
          false,
        );

        if (deleteError) {
          this.logger.error(
            `verifyEmailAndSetPassword: failed to delete mismatched auth user ${authUser.id}: ${deleteError.message}`,
          );
          throw new InternalServerErrorException('Failed to create user account');
        }

        authUser = null;
      }

      if (authUser) {
        const { error: updateError } =
          await this.supabase.auth.admin.updateUserById(publicUserId, {
            email: loginEmail,
            password: verifyEmailDto.password,
            email_confirm: true,
            user_metadata: {
              ...(authUser.user_metadata || {}),
              public_user_id: publicUserId,
              id: publicUserId,
            },
          });

        if (updateError) {
          this.logger.error(
            `verifyEmailAndSetPassword: error updating auth user ${publicUserId}: ${updateError.message}`,
          );
          throw new InternalServerErrorException('Failed to create user account');
        }
      } else {
        const { data: createdAuth, error: createError } =
          await this.supabase.auth.admin.createUser({
            id: publicUserId,
            email: loginEmail,
            password: verifyEmailDto.password,
            email_confirm: true,
            user_metadata: {
              public_user_id: publicUserId,
              id: publicUserId,
            },
          });

        if (createError) {
          this.logger.error(
            `verifyEmailAndSetPassword: error creating auth user: ${createError.message}`,
          );
          throw new InternalServerErrorException('Failed to create user account');
        }

        if (!createdAuth?.user) {
          throw new InternalServerErrorException('Failed to create auth user');
        }
      }

      // Update customer invitation status
      const { error: customerError } = await this.supabase
        .from('customers')
        .update({
          invitation_status: 'accepted',
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', verifyEmailDto.user_id);

      if (customerError) {
        this.logger.error(`Error updating customer: ${customerError.message}`);
        throw new InternalServerErrorException(
          'Failed to update customer status',
        );
      }
    } catch (error) {
      this.logger.error(
        `Unexpected error in verifyEmailAndSetPassword: ${error.message}`,
      );
      throw error;
    }
  }

  // Add this method to your AuthService class
  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    try {
      this.logger.debug(
        `[STEP 1] Processing forgot password request for email: ${dto.email}`,
      );

      // Check if user exists
      this.logger.debug(
        `[STEP 2] Querying database for user with email: ${dto.email}`,
      );
      const { data: userData, error: userError } = await this.supabase
        .from('users')
        .select('id, email, first_name, last_name, is_active')
        .eq('email', dto.email)
        .single();

      if (userError) {
        this.logger.error(
          `[STEP 2 ERROR] Database query failed: ${userError.message}`,
        );
        this.logger.error(`[STEP 2 ERROR] Error code: ${userError.code}`);
        this.logger.error(
          `[STEP 2 ERROR] Error details: ${JSON.stringify(userError)}`,
        );

        if (userError.code === 'PGRST116') {
          this.logger.debug(`[STEP 2] User not found for email: ${dto.email}`);
          return {
            message:
              'If an account with this email exists, you will receive a password reset link.',
          };
        }

        throw new InternalServerErrorException(
          `Database query failed: ${userError.message}`,
        );
      }

      if (!userData) {
        this.logger.debug(`[STEP 2] User data is null for email: ${dto.email}`);
        return {
          message:
            'If an account with this email exists, you will receive a password reset link.',
        };
      }

      this.logger.debug(
        `[STEP 3] User found - ID: ${userData.id}, Active: ${userData.is_active}`,
      );

      // Generate password reset token using crypto.randomBytes
      this.logger.debug('[STEP 4] Generating password reset token');
      let tokenData: string;

      try {
        tokenData = randomBytes(32).toString('hex');
        this.logger.debug(
          `[STEP 4] Password reset token generated successfully: ${tokenData.substring(0, 8)}...`,
        );
      } catch (tokenError) {
        this.logger.error(
          `[STEP 4 ERROR] Token generation failed: ${tokenError.message}`,
        );
        throw new InternalServerErrorException(
          `Token generation failed: ${tokenError.message}`,
        );
      }

      // Store reset token with expiration (24 hours)
      this.logger.debug('[STEP 5] Storing reset token in database');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      try {
        const { error: updateError } = await this.supabase
          .from('users')
          .update({
            password_reset_token: tokenData,
            password_reset_token_expires_at: expiresAt.toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', userData.id);

        if (updateError) {
          this.logger.error(
            `[STEP 5 ERROR] Failed to store reset token: ${updateError.message}`,
          );
          this.logger.error(`[STEP 5 ERROR] Error code: ${updateError.code}`);
          this.logger.error(
            `[STEP 5 ERROR] Error details: ${JSON.stringify(updateError)}`,
          );
          throw new InternalServerErrorException(
            `Failed to store reset token: ${updateError.message}`,
          );
        }

        this.logger.debug(
          `[STEP 5] Reset token stored successfully for user: ${userData.id}`,
        );
      } catch (dbError) {
        this.logger.error(
          `[STEP 5 ERROR] Database update failed: ${dbError.message}`,
        );
        throw dbError;
      }

      // Send password reset email
      this.logger.debug(
        `[STEP 6] Sending password reset email to: ${dto.email}`,
      );

      try {
        await this.emailService.sendPasswordResetEmail(
          dto.email,
          tokenData,
          userData.first_name || 'User',
        );
        this.logger.debug('[STEP 6] Password reset email sent successfully');
      } catch (emailError) {
        this.logger.error(
          `[STEP 6 ERROR] Email sending failed: ${emailError.message}`,
        );
        this.logger.error(
          `[STEP 6 ERROR] Email error stack: ${emailError.stack}`,
        );
        // Don't throw here - token is saved, just log the email error
        this.logger.warn(
          '[STEP 6 WARNING] Email failed but token was saved successfully',
        );
      }

      this.logger.debug(
        '[STEP 7] Forgot password process completed successfully',
      );
      return {
        message:
          'If an account with this email exists, you will receive a password reset link.',
      };
    } catch (error) {
      this.logger.error(
        `[MAIN ERROR] Password reset process failed: ${error.message}`,
      );
      this.logger.error(`[MAIN ERROR] Error stack: ${error.stack}`);
      this.logger.error(`[MAIN ERROR] Error type: ${error.constructor.name}`);

      if (error instanceof InternalServerErrorException) {
        throw error; // Re-throw our custom errors
      }

      throw new InternalServerErrorException(
        `Unexpected error in password reset: ${error.message}`,
      );
    }
  }
  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    this.logger.debug('Processing password reset with token');

    // Validate passwords match
    if (dto.new_password !== dto.confirm_password) {
      throw new BadRequestException('Passwords do not match');
    }

    // Validate password strength
    if (dto.new_password.length < 8) {
      throw new BadRequestException(
        'Password must be at least 8 characters long',
      );
    }

    // Find user with valid reset token
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select(
        'id, email, password_reset_token, password_reset_token_expires_at, is_active',
      )
      .eq('password_reset_token', dto.token)
      .single();

    if (userError || !userData) {
      this.logger.debug('Invalid reset token provided');
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    // Check if token is expired
    const now = new Date();
    const expiresAt = new Date(userData.password_reset_token_expires_at);

    if (now > expiresAt) {
      this.logger.debug('Expired reset token used');
      // Clear expired token
      await this.supabase
        .from('users')
        .update({
          password_reset_token: null,
          password_reset_token_expires_at: null,
          deactivated_at: null,
          deactivated_by: null,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userData.id);

      throw new UnauthorizedException('Reset token has expired');
    }

    try {
      // Update password in Supabase Auth
      this.logger.debug(`Updating password for user: ${userData.id}`);
      const { error: passwordError } =
        await this.supabase.auth.admin.updateUserById(userData.id, {
          password: dto.new_password,
        });

      if (passwordError) {
        this.logger.error(`Password update failed: ${passwordError.message}`);
        throw new InternalServerErrorException('Failed to update password');
      }

      // Clear reset token and reactivate account after successful password update
      const { error: clearTokenError } = await this.supabase
        .from('users')
        .update({
          password_reset_token: null,
          password_reset_token_expires_at: null,
          deactivated_at: null,
          deactivated_by: null,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userData.id);

      if (clearTokenError) {
        this.logger.error(
          `Failed to clear reset token: ${clearTokenError.message}`,
        );
        // Don't throw error here as password was successfully updated
      }

      // Invalidate all existing sessions for security
      await this.supabase.auth.admin.signOut(userData.id);

      this.logger.debug('Password reset completed successfully');
      return { message: 'Password reset successfully' };
    } catch (error) {
      this.logger.error(`Password reset failed: ${error.message}`);
      throw new InternalServerErrorException('Failed to reset password');
    }
  }

  async validateResetToken(
    token: string,
  ): Promise<{ valid: boolean; message: string }> {
    this.logger.debug('Validating password reset token');

    if (!token) {
      return { valid: false, message: 'Token is required' };
    }

    // Find user with this reset token
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('id, password_reset_token_expires_at, is_active')
      .eq('password_reset_token', token)
      .single();

    if (userError || !userData) {
      this.logger.debug('Invalid reset token provided for validation');
      return { valid: false, message: 'Invalid reset token' };
    }

    // Check if token is expired
    const now = new Date();
    const expiresAt = new Date(userData.password_reset_token_expires_at);

    if (now > expiresAt) {
      this.logger.debug('Expired reset token validated');
      // Clear expired token
      await this.supabase
        .from('users')
        .update({
          password_reset_token: null,
          password_reset_token_expires_at: null,
          deactivated_at: null,
          deactivated_by: null,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userData.id);

      return { valid: false, message: 'Reset token has expired' };
    }

    this.logger.debug('Reset token validation successful');
    return { valid: true, message: 'Token is valid' };
  }

  async completeRegistration(
    token: string,
    password: string,
    options?: {
      acceptTerms?: boolean;
      acceptPrivacyPolicy?: boolean;
      ipAddress?: string | null;
      userAgent?: string | null;
    },
  ): Promise<{ message: string; user_id: string }> {
    try {
      // Find customer with this invitation token
      // Use LEFT JOIN in case user was deleted
      const { data: customer, error: customerError } = await this.supabase
        .from('customers')
        // Include users.role so we can safely adjust it for CEO leads
        .select('*, users(id, lead_email, lead_phone, email, role)')
        .eq('invitation_token', token)
        .single();

      if (customerError || !customer || !customer.users) {
        throw new BadRequestException('Invalid invitation token');
      }

      // Determine the invited lead type so we can promote them to the correct
      // FixFinanz role on successful registration.
      //
      // IMPORTANT: Some DB environments may still have a customers_lead_type_check
      // constraint that rejects 'advisor'. In that case we may intentionally omit
      // customers.lead_type during insert, and instead persist classification in
      // customers.additional_data (meta_campaign_type / meta_campaign.type / lead_type).
      const additionalData = (() => {
        const raw = (customer as any)?.additional_data;
        if (!raw) return null;
        if (typeof raw === 'object') return raw as Record<string, any>;
        if (typeof raw === 'string') {
          try {
            return JSON.parse(raw) as Record<string, any>;
          } catch {
            return null;
          }
        }
        return null;
      })();

      const rawLeadType = (() => {
        const fromColumn =
          typeof (customer as any)?.lead_type === 'string'
            ? String((customer as any).lead_type).trim().toLowerCase()
            : '';
        const fromAdditional = String(
          additionalData?.lead_type ??
            additionalData?.meta_campaign_type ??
            additionalData?.meta_campaign?.type ??
            '',
        )
          .trim()
          .toLowerCase();

        const v = fromColumn || fromAdditional;
        if (!v) return '';
        if (v.includes('ceo')) return 'ceo';
        if (v.includes('advisor')) return 'advisor';
        return 'normal';
      })();

      const isCeoLead = rawLeadType === 'ceo';
      const isAdvisorLead = rawLeadType === 'advisor';

      const promotedRole: UserRole = isCeoLead
        ? UserRole.CEO
        : isAdvisorLead
          ? UserRole.PREMIUM_FINANCE_ADVISOR
          : UserRole.USER;

      // Check if token has expired
      if (customer.invitation_expires_at) {
        const expiresAt = new Date(customer.invitation_expires_at);
        if (new Date() > expiresAt) {
          throw new BadRequestException('Invitation link has expired');
        }
      }

      // Ensure the auth.users UUID matches the existing public.users UUID.
      // If Supabase creates a *new* UUID here, it breaks all FK/user-scoped logic
      // because the JWT `sub` (auth UUID) no longer matches public.users.id.
      const publicUserId = customer.users.id;
      const loginEmail = (customer.users.lead_email || '').toLowerCase().trim();

      this.logger.log(`Creating/updating auth user for: ${loginEmail}`);
      this.logger.log(`Existing public user ID: ${publicUserId}`);

      if (!loginEmail) {
        throw new BadRequestException('Missing lead email for invited user');
      }

      let authUserId: string = publicUserId;
      let authUser: any = null;

      // 1) Try to get auth user by ID directly (expected case)
      const { data: authById, error: authByIdError } =
        await this.supabase.auth.admin.getUserById(publicUserId);
      authUser = authById?.user ?? null;

      // 2) Fallback: search by email (legacy / previously-bugged cases)
      if (!authUser) {
        this.logger.debug(
          `completeRegistration: auth user not found by id ${publicUserId} (${authByIdError?.message || 'not found'}), falling back to email search`,
        );

        const { data: authUsers, error: listError } =
          await this.supabase.auth.admin.listUsers();

        if (listError) {
          this.logger.error(
            `completeRegistration: failed to list auth users: ${listError.message}`,
          );
          throw new InternalServerErrorException('Failed to complete registration');
        }

        authUser =
          authUsers?.users?.find(
            (u: any) => (u.email || '').toLowerCase() === loginEmail,
          ) ?? null;
      }

      // 3) If we found an auth user by email but UUID mismatches, recreate it using publicUserId.
      if (authUser && authUser.id !== publicUserId) {
        this.logger.warn(
          `completeRegistration: auth/public UUID mismatch for ${loginEmail} (auth=${authUser.id}, public=${publicUserId}). Recreating auth user with correct UUID.`,
        );

        const { error: deleteError } = await this.supabase.auth.admin.deleteUser(
          authUser.id,
          false,
        );

        if (deleteError) {
          this.logger.error(
            `completeRegistration: failed to delete mismatched auth user ${authUser.id}: ${deleteError.message}`,
          );
          throw new InternalServerErrorException('Failed to complete registration');
        }

        authUser = null;
      }

      if (authUser) {
        const { error: updateError } =
          await this.supabase.auth.admin.updateUserById(publicUserId, {
            email: loginEmail,
            password,
            email_confirm: true,
            user_metadata: {
              ...(authUser.user_metadata || {}),
              public_user_id: publicUserId,
              role: promotedRole,
            },
          });

        if (updateError) {
          this.logger.error(
            `completeRegistration: error updating auth user ${publicUserId}: ${updateError.message}`,
          );
          throw new InternalServerErrorException(
            `Failed to update password: ${updateError.message}`,
          );
        }

        this.logger.log(`Password updated and user confirmed`);
      } else {
        const { data: createdAuth, error: createAuthError } =
          await this.supabase.auth.admin.createUser({
            id: publicUserId,
            email: loginEmail,
            password,
            email_confirm: true,
            user_metadata: {
              public_user_id: publicUserId,
              // Persist the resulting role into auth metadata so frontend route
              // guards can treat CEO / advisor conversions correctly.
              role: promotedRole,
            },
          });

        if (createAuthError) {
          this.logger.error(
            `Error creating auth user: ${createAuthError.message}`,
          );
          throw new InternalServerErrorException(
            `Failed to create user account: ${createAuthError.message}`,
          );
        }

        if (!createdAuth?.user) {
          throw new InternalServerErrorException('Failed to create auth user');
        }

        this.logger.log(`Auth user created with ID: ${authUserId}`);
      }

      // Update the original public.users record (keep the same ID)
      // Don't update email if it's already set to avoid duplicate key errors
      const updateData: any = {
        phone: customer.users.lead_phone,
        is_active: true,
        is_approved: true,
        email_verified: true,
        signup: true, // Mark converted lead as fully registered user
        // Promote invited leads to the correct user role.
        role: promotedRole,
        updated_at: new Date().toISOString(),
      };

      // Only add email if it's not already set
      if (!customer.users.email) {
        updateData.email = customer.users.lead_email;
      }

      const { error: userUpdateError } = await this.supabase
        .from('users')
        .update(updateData)
        .eq('id', customer.users.id);

      if (userUpdateError) {
        this.logger.error(
          `Error updating public user: ${userUpdateError.message}`,
        );

        // If it's a duplicate key error, just log it and continue
        if (userUpdateError.message.includes('duplicate key')) {
          this.logger.log(`Email already exists, skipping email update`);
        } else {
          throw new InternalServerErrorException(
            'Failed to update user information',
          );
        }
      }

      this.logger.log(`Updated public user with ID: ${customer.users.id}`);

      // Mark customer as converted
      const { error: customerUpdateError } = await this.supabase
        .from('customers')
        .update({
          is_converted: true,
          invitation_status: 'accepted',
          updated_at: new Date().toISOString(),
        })
        .eq('id', customer.id);

      if (customerUpdateError) {
        this.logger.error(
          `Error updating customer: ${customerUpdateError.message}`,
        );
        // Don't throw error, user is already registered
      }

      // If this was a CEO lead, ensure CEO workspace defaults exist:
      // - At least one ceo_company for this CEO
      // - A TeamPro standard form for that company (created by DB trigger)
      // - An active monthly survey with a shareable token
      if (isCeoLead) {
        try {
          // 1) Ensure a ceo_company exists for this CEO
          const { data: existingCompany, error: companyFetchError } =
            await this.supabase
              .from('ceo_companies')
              .select('id')
              .eq('created_by', customer.users.id)
              .eq('is_deleted', false)
              .maybeSingle();

          if (companyFetchError) {
            this.logger.warn(
              `completeRegistration: failed to load ceo_companies for user ${customer.users.id}: ${companyFetchError.message}`,
            );
          }

          let companyId: string | null = existingCompany?.id ?? null;

          if (!companyId) {
            const defaultName = 'My Company';
            const { data: createdCompany, error: companyCreateError } =
              await this.supabase
                .from('ceo_companies')
                .insert({
                  name: defaultName,
                  created_by: customer.users.id,
                  status: 'active',
                })
                .select('id')
                .single();

            if (companyCreateError || !createdCompany?.id) {
              this.logger.warn(
                `completeRegistration: failed to create default ceo_company for user ${customer.users.id}: ${companyCreateError?.message}`,
              );
            } else {
              companyId = createdCompany.id as string;
            }
          }

          if (companyId) {
            // 2) Find the standard TeamPro form for this company (created by trigger)
            const { data: standardForm, error: formError } = await this.supabase
              .from('ceo_forms')
              .select('id')
              .eq('ceo_id', customer.users.id)
              .eq('company_id', companyId)
              .eq('is_standard', true)
              .maybeSingle();

            if (formError) {
              this.logger.warn(
                `completeRegistration: failed to load standard ceo_form for user ${customer.users.id} / company ${companyId}: ${formError.message}`,
              );
            }

            if (standardForm?.id) {
              // 3) Activate this form for the current month (creates or updates ceo_survey with token)
              await this.teamProService.activateFormForCurrentMonth(
                customer.users.id,
                companyId,
                standardForm.id as string,
              );
            }
          }
        } catch (workspaceError: any) {
          this.logger.warn(
            `completeRegistration: failed to auto-provision CEO workspace for user ${customer.users.id}: ${workspaceError?.message ?? workspaceError}`,
          );
        }
      }

      // If this was an advisor lead, provision advisor defaults so the account
      // behaves like a standard advisor signup (advisors row + public profile pipeline).
      if (isAdvisorLead) {
        try {
          const userId = customer.users.id;

          // 1) Ensure advisors row exists
          const { data: existingAdvisor, error: advisorFetchError } =
            await this.supabase
              .from('advisors')
              .select('id')
              .eq('user_id', userId)
              .maybeSingle();

          if (advisorFetchError) {
            this.logger.warn(
              `completeRegistration: failed to load advisors row for user ${userId}: ${advisorFetchError.message}`,
            );
          }

          if (!existingAdvisor?.id) {
            const { error: advisorCreateError } = await this.supabase
              .from('advisors')
              .insert({
                user_id: userId,
                average_rating: 0,
                website: null,
                // For invited advisor leads, tie terms acceptance to the same
                // terms checkbox used in the invitation registration screen.
                terms_and_conditions: options?.acceptTerms ?? false,
                broker: false,
                company_id: null,
                service_category_id: null,
              });

            if (advisorCreateError) {
              this.logger.warn(
                `completeRegistration: failed to create advisors row for user ${userId}: ${advisorCreateError.message}`,
              );
            }
          }

          // 2) Ensure user_address exists (optional, but many advisor screens expect it)
          const { data: existingAddress, error: addressFetchError } =
            await this.supabase
              .from('user_address')
              .select('id')
              .eq('user_id', userId)
              .maybeSingle();

          if (addressFetchError) {
            this.logger.warn(
              `completeRegistration: failed to load user_address for user ${userId}: ${addressFetchError.message}`,
            );
          }

          if (!existingAddress?.id) {
            const { error: addressCreateError } = await this.supabase
              .from('user_address')
              .insert({
                user_id: userId,
                lat: 0,
                lng: 0,
                address: '',
                city: '',
                state: '',
                postal_code: '',
                country: '',
              });

            if (addressCreateError) {
              this.logger.warn(
                `completeRegistration: failed to create user_address for user ${userId}: ${addressCreateError.message}`,
              );
            }
          }

          // 3) Ensure "Public Profile" pipeline exists with a "Standard" stage
          const {
            data: existingProfilePipeline,
            error: profilePipelineFetchError,
          } = await this.supabase
            .from('pipelines')
            .select('id')
            .eq('user_id', userId)
            .eq('type', 'profile')
            .maybeSingle();

          if (profilePipelineFetchError) {
            this.logger.warn(
              `completeRegistration: failed to load profile pipeline for user ${userId}: ${profilePipelineFetchError.message}`,
            );
          }

          let profilePipelineId: string | null =
            existingProfilePipeline?.id ?? null;

          if (!profilePipelineId) {
            const { data: createdPipeline, error: profilePipelineCreateError } =
              await this.supabase
                .from('pipelines')
                .insert({
                  user_id: userId,
                  name: 'Öffentlcihes Profil',
                  type: 'profile',
                  slug: uuidv4(),
                  source: 'profile',
                })
                .select('id')
                .single();

            if (profilePipelineCreateError) {
              this.logger.warn(
                `completeRegistration: failed to create profile pipeline for user ${userId}: ${profilePipelineCreateError.message}`,
              );
            } else {
              profilePipelineId = createdPipeline?.id ?? null;
            }
          }

          if (profilePipelineId) {
            const { data: existingProfileStage, error: stageFetchError } =
              await this.supabase
                .from('stages')
                .select('id')
                .eq('pipeline_id', profilePipelineId)
                .ilike('name', 'standard')
                .maybeSingle();

            if (stageFetchError) {
              this.logger.warn(
                `completeRegistration: failed to load profile stage for user ${userId}: ${stageFetchError.message}`,
              );
            }

            if (!existingProfileStage?.id) {
              const { error: stageCreateError } = await this.supabase
                .from('stages')
                .insert({
                  pipeline_id: profilePipelineId,
                  name: 'Standard',
                  position: 1,
                  color: '#3B82F6',
                });

              if (stageCreateError) {
                this.logger.warn(
                  `completeRegistration: failed to create profile stage for user ${userId}: ${stageCreateError.message}`,
                );
              }
            }
          }
        } catch (advisorProvisionError: any) {
          this.logger.warn(
            `completeRegistration: failed to provision advisor defaults for user ${customer.users.id}: ${advisorProvisionError?.message ?? advisorProvisionError}`,
          );
        }
      }

      // Record initial legal consents for invited users if provided
      try {
        const consentTypes: LegalDocumentType[] = [];
        if (options?.acceptTerms) {
          consentTypes.push('terms_and_conditions');
        }
        if (options?.acceptPrivacyPolicy) {
          consentTypes.push('privacy_policy');
        }

        if (consentTypes.length > 0) {
          this.logger.log(
            `Recording legal consents during completeRegistration for user ${customer.users.id}: ${consentTypes.join(
              ', ',
            )}`,
          );
          await this.legalDocumentsService.recordUserConsents({
            userId: customer.users.id,
            types: consentTypes,
            ipAddress: options?.ipAddress ?? null,
            userAgent: options?.userAgent ?? null,
          });
        }
      } catch (consentError) {
        this.logger.warn(
          `Failed to record legal consents during completeRegistration for user ${customer.users.id}: ${
            consentError?.message ?? consentError
          }`,
        );
      }

      return {
        message: 'Registration completed successfully',
        user_id: customer.users.id, // Return the public user ID
      };
    } catch (error) {
      this.logger.error(`Error completing registration: ${error.message}`);
      throw error;
    }
  }

  /**
   * Cleanup orphaned auth users that exist in auth.users but not in public.users
   * This can happen when registration fails partway through
   */
  /**
   * Admin-only repair helper.
   *
   * Fixes the "split UUID" situation where:
   * - public.users.id = <publicUserId>
   * - auth.users.id   = <different UUID> (usually created during invite conversion)
   *
   * The app expects these IDs to match because JWT `sub` is used as the user_id.
   *
   * NOTE: If an auth user must be recreated, the original password cannot be
   * recovered; a new password must be provided.
   */
  async repairAuthUserUuid(dto: RepairAuthUserUuidDto): Promise<{
    dry_run: boolean;
    public_user_id: string;
    login_email: string;
    status: 'already_ok' | 'repaired' | 'created' | 'no_action';
    details: Record<string, any>;
  }> {
    const dryRun = dto.dry_run ?? false;

    if (!dto.public_user_id && !dto.email) {
      throw new BadRequestException('Provide public_user_id or email');
    }

    const normalizedEmail = dto.email ? dto.email.toLowerCase().trim() : null;

    // 1) Load public user
    const publicUserQuery = this.supabase
      .from('users')
      .select('id, email, lead_email, role, is_active, signup')
      .limit(1);

    const { data: publicUser, error: publicUserError } = dto.public_user_id
      ? await publicUserQuery.eq('id', dto.public_user_id).maybeSingle()
      : await publicUserQuery
          .or(`email.eq.${normalizedEmail},lead_email.eq.${normalizedEmail}`)
          .maybeSingle();

    if (publicUserError) {
      this.logger.error(
        `repairAuthUserUuid: failed to load public user: ${publicUserError.message}`,
      );
      throw new InternalServerErrorException('Failed to load public user');
    }

    if (!publicUser?.id) {
      throw new NotFoundException('Public user not found');
    }

    const publicUserId = publicUser.id as string;
    const loginEmail = String(publicUser.email || publicUser.lead_email || '')
      .toLowerCase()
      .trim();

    if (!loginEmail) {
      throw new BadRequestException(
        'Public user has no email/lead_email to match against auth.users',
      );
    }

    // 2) Find auth user by ID (expected healthy state)
    const { data: authById, error: authByIdError } =
      await this.supabase.auth.admin.getUserById(publicUserId);
    const authUserById = authById?.user ?? null;

    if (authUserById) {
      // Make sure metadata stays consistent; optionally rotate password.
      if (dryRun) {
        return {
          dry_run: true,
          public_user_id: publicUserId,
          login_email: loginEmail,
          status: 'already_ok',
          details: {
            auth_user_id: authUserById.id,
            action: 'none',
            note: 'Auth user already matches public UUID',
          },
        };
      }

      const updatePayload: any = {
        email: loginEmail,
        user_metadata: {
          ...(authUserById.user_metadata || {}),
          public_user_id: publicUserId,
          role: publicUser.role,
        },
      };

      if (dto.password) {
        updatePayload.password = dto.password;
      }

      const { error: updateError } =
        await this.supabase.auth.admin.updateUserById(publicUserId, updatePayload);

      if (updateError) {
        this.logger.error(
          `repairAuthUserUuid: failed to update auth user ${publicUserId}: ${updateError.message}`,
        );
        throw new InternalServerErrorException('Failed to update auth user');
      }

      return {
        dry_run: false,
        public_user_id: publicUserId,
        login_email: loginEmail,
        status: 'already_ok',
        details: {
          auth_user_id: publicUserId,
          action: dto.password ? 'updated_password_and_metadata' : 'updated_metadata',
        },
      };
    }

    // 3) Fallback: search auth by email (mismatched/legacy state)
    if (authByIdError) {
      this.logger.debug(
        `repairAuthUserUuid: auth user not found by id ${publicUserId} (${authByIdError.message}), searching by email ${loginEmail}`,
      );
    }

    const { data: authUsers, error: listError } =
      await this.supabase.auth.admin.listUsers();

    if (listError) {
      this.logger.error(
        `repairAuthUserUuid: failed to list auth users: ${listError.message}`,
      );
      throw new InternalServerErrorException('Failed to inspect auth users');
    }

    const authUserByEmail =
      authUsers?.users?.find(
        (u: any) => (u.email || '').toLowerCase() === loginEmail,
      ) ?? null;

    // No auth user at all -> optionally create (requires password)
    if (!authUserByEmail) {
      if (!dto.password) {
        return {
          dry_run: dryRun,
          public_user_id: publicUserId,
          login_email: loginEmail,
          status: 'no_action',
          details: {
            action: 'none',
            reason: 'No auth user found for this email. Provide password to create one.',
          },
        };
      }

      if (dryRun) {
        return {
          dry_run: true,
          public_user_id: publicUserId,
          login_email: loginEmail,
          status: 'created',
          details: {
            action: 'would_create_auth_user',
            create_id: publicUserId,
            email: loginEmail,
          },
        };
      }

      const { data: created, error: createError } =
        await this.supabase.auth.admin.createUser({
          id: publicUserId,
          email: loginEmail,
          password: dto.password,
          email_confirm: true,
          user_metadata: {
            public_user_id: publicUserId,
            role: publicUser.role,
          },
        });

      if (createError || !created?.user) {
        this.logger.error(
          `repairAuthUserUuid: failed to create auth user for ${loginEmail}: ${createError?.message}`,
        );
        throw new InternalServerErrorException('Failed to create auth user');
      }

      return {
        dry_run: false,
        public_user_id: publicUserId,
        login_email: loginEmail,
        status: 'created',
        details: {
          action: 'created_auth_user',
          auth_user_id: created.user.id,
        },
      };
    }

    // Auth user exists but has wrong UUID -> recreate with correct UUID
    if (authUserByEmail.id !== publicUserId) {
      if (!dto.password) {
        throw new BadRequestException(
          'Auth/public UUID mismatch detected. Provide password to recreate auth user with correct UUID.',
        );
      }

      if (dryRun) {
        return {
          dry_run: true,
          public_user_id: publicUserId,
          login_email: loginEmail,
          status: 'repaired',
          details: {
            action: 'would_recreate_auth_user',
            delete_auth_user_id: authUserByEmail.id,
            create_auth_user_id: publicUserId,
          },
        };
      }

      this.logger.warn(
        `repairAuthUserUuid: UUID mismatch for ${loginEmail} (auth=${authUserByEmail.id}, public=${publicUserId}). Recreating auth user.`,
      );

      const { error: deleteError } = await this.supabase.auth.admin.deleteUser(
        authUserByEmail.id,
        false,
      );

      if (deleteError) {
        this.logger.error(
          `repairAuthUserUuid: failed to delete mismatched auth user ${authUserByEmail.id}: ${deleteError.message}`,
        );
        throw new InternalServerErrorException('Failed to delete mismatched auth user');
      }

      const { data: recreated, error: recreateError } =
        await this.supabase.auth.admin.createUser({
          id: publicUserId,
          email: loginEmail,
          password: dto.password,
          email_confirm: true,
          user_metadata: {
            public_user_id: publicUserId,
            role: publicUser.role,
          },
        });

      if (recreateError || !recreated?.user) {
        this.logger.error(
          `repairAuthUserUuid: failed to recreate auth user for ${loginEmail}: ${recreateError?.message}`,
        );
        throw new InternalServerErrorException('Failed to recreate auth user');
      }

      return {
        dry_run: false,
        public_user_id: publicUserId,
        login_email: loginEmail,
        status: 'repaired',
        details: {
          action: 'recreated_auth_user',
          deleted_auth_user_id: authUserByEmail.id,
          recreated_auth_user_id: recreated.user.id,
        },
      };
    }

    // Same UUID found by email (rare), just update metadata / password
    if (dryRun) {
      return {
        dry_run: true,
        public_user_id: publicUserId,
        login_email: loginEmail,
        status: 'already_ok',
        details: {
          auth_user_id: authUserByEmail.id,
          action: 'none',
        },
      };
    }

    const updatePayload: any = {
      email: loginEmail,
      user_metadata: {
        ...(authUserByEmail.user_metadata || {}),
        public_user_id: publicUserId,
        role: publicUser.role,
      },
    };

    if (dto.password) {
      updatePayload.password = dto.password;
    }

    const { error: updateError } = await this.supabase.auth.admin.updateUserById(
      publicUserId,
      updatePayload,
    );

    if (updateError) {
      this.logger.error(
        `repairAuthUserUuid: failed to update auth user ${publicUserId}: ${updateError.message}`,
      );
      throw new InternalServerErrorException('Failed to update auth user');
    }

    return {
      dry_run: false,
      public_user_id: publicUserId,
      login_email: loginEmail,
      status: 'already_ok',
      details: {
        action: dto.password ? 'updated_password_and_metadata' : 'updated_metadata',
      },
    };
  }

  async cleanupOrphanedAuthUsers(): Promise<{
    message: string;
    cleaned_count: number;
    orphaned_emails: string[];
  }> {
    try {
      this.logger.log('Starting orphaned auth users cleanup');

      // Get all auth users
      const { data: authData } = await this.supabase.auth.admin.listUsers();
      if (!authData || !authData.users) {
        return {
          message: 'No auth users found',
          cleaned_count: 0,
          orphaned_emails: [],
        };
      }

      const authUsers = authData.users;
      this.logger.log(`Found ${authUsers.length} auth users`);

      // Get all public users
      const { data: publicUsers, error: publicError } = await this.supabase
        .from('users')
        .select('id, email');

      if (publicError) {
        this.logger.error(
          `Error fetching public users: ${publicError.message}`,
        );
        throw new InternalServerErrorException('Failed to fetch public users');
      }

      const publicUserIds = new Set(publicUsers?.map((u) => u.id) || []);
      const orphanedUsers: any[] = [];

      // Find orphaned auth users
      for (const authUser of authUsers) {
        if (!publicUserIds.has(authUser.id)) {
          orphanedUsers.push(authUser);
        }
      }

      this.logger.log(`Found ${orphanedUsers.length} orphaned auth users`);

      // Delete orphaned auth users with hard delete to allow email reuse
      const orphanedEmails: string[] = [];
      for (const orphanedUser of orphanedUsers) {
        try {
          const { error: deleteError } =
            await this.supabase.auth.admin.deleteUser(
              orphanedUser.id,
              false, // shouldSoftDelete = false for hard delete
            );

          if (deleteError) {
            this.logger.error(
              `Failed to delete orphaned user ${orphanedUser.email}: ${deleteError.message}`,
            );
          } else {
            orphanedEmails.push(orphanedUser.email || 'unknown');
            this.logger.log(
              `Deleted orphaned auth user: ${orphanedUser.email}`,
            );
          }
        } catch (deleteError) {
          this.logger.error(
            `Exception deleting orphaned user ${orphanedUser.email}: ${deleteError.message}`,
          );
        }
      }

      return {
        message: `Successfully cleaned up ${orphanedEmails.length} orphaned auth users`,
        cleaned_count: orphanedEmails.length,
        orphaned_emails: orphanedEmails,
      };
    } catch (error) {
      this.logger.error(`Error in cleanupOrphanedAuthUsers: ${error.message}`);
      throw error;
    }
  }
}
