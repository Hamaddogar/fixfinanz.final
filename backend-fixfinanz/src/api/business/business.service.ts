import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { ICompany } from '@api/types/business.types';
import {
  CreateCompanyDto,
  UpdateCompanyDto,
  InviteEmployeeDto,
} from './dto/business.dto';
import { CustomerService } from '../customer/customer.service';
import { UserRole } from '@api/types/user.types';
import { isFinancialAdvisorRole } from '@api/types/role-helpers';

@Injectable()
export class BusinessService {
  private readonly supabase: SupabaseClient;

  constructor(
    private configService: ConfigService,
    private customerService: CustomerService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  // Companies
  async getCompanies(): Promise<ICompany[]> {
    const { data, error } = await this.supabase
      .from('companies')
      .select('*')
      .eq('is_deleted', false)
      .order('name', { ascending: true });

    if (error) throw error;
    return data;
  }

  async getCompany(id: string): Promise<ICompany> {
    const { data, error } = await this.supabase
      .from('companies')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', false)
      .single();

    if (error) throw new NotFoundException('Company not found');
    return data;
  }

  async createCompany(
    userId: string,
    requesterRole: UserRole,
    dto: CreateCompanyDto,
  ): Promise<ICompany> {
    const payload: any = {
      ...dto,
      created_by: userId,
      is_deleted: false,
      status: dto.status || 'active',
    };

    // CEOs manage their own companies in ceo_companies; other roles use companies.
    const table = requesterRole === UserRole.CEO ? 'ceo_companies' : 'companies';

    const { data, error } = await this.supabase
      .from(table)
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateCompany(
    id: string,
    userId: string,
    requesterRole: UserRole,
    dto: UpdateCompanyDto,
  ): Promise<ICompany> {
    // CEOs manage their own companies in ceo_companies; other roles use companies.
    if (requesterRole === UserRole.CEO) {
      await this.assertCompanyOwnedByCeo(userId, id);

      const { data, error } = await this.supabase
        .from('ceo_companies')
        .update(dto)
        .eq('id', id)
        .eq('created_by', userId)
        .eq('is_deleted', false)
        .select()
        .single();

      if (error) throw error;
      return data;
    }

    // Default: public companies table
    await this.getCompany(id);

    const { data, error } = await this.supabase
      .from('companies')
      .update(dto)
      .eq('id', id)
      .eq('created_by', userId)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteCompany(id: string, userId: string, requesterRole: UserRole): Promise<void> {
    if (requesterRole === UserRole.CEO) {
      await this.assertCompanyOwnedByCeo(userId, id);

      const { error } = await this.supabase
        .from('ceo_companies')
        .update({ is_deleted: true })
        .eq('id', id)
        .eq('created_by', userId)
        .eq('is_deleted', false);

      if (error) throw error;
      return;
    }

    // First verify the company exists and belongs to the user
    await this.getCompany(id);

    const { error } = await this.supabase
      .from('companies')
      .update({ is_deleted: true })
      .eq('id', id)
      .eq('created_by', userId)
      .eq('is_deleted', false);

    if (error) throw error;
  }

  // CEO business area
  async getMyCompanies(userId: string): Promise<ICompany[]> {
    const { data, error } = await this.supabase
      .from('ceo_companies')
      .select('*')
      .eq('created_by', userId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async setCeoConsultant(ceoId: string, consultantId: string): Promise<void> {
    // Validate consultant is a financial advisor
    const { data: advisor, error: advisorError } = await this.supabase
      .from('users')
      .select('id, role')
      .eq('id', consultantId)
      .maybeSingle();

    if (advisorError || !advisor) {
      throw new BadRequestException('Financial advisor not found');
    }

    if (!isFinancialAdvisorRole(advisor.role)) {
      throw new BadRequestException('Selected user is not a financial advisor');
    }

    // Ensure CEO has a customer row
    try {
      const { data: ceoCustomer } = await this.supabase
        .from('customers')
        .select('id')
        .eq('user_id', ceoId)
        .maybeSingle();

      if (!ceoCustomer) {
        await this.supabase.from('customers').insert({ user_id: ceoId });
      }
    } catch (e) {
      throw new InternalServerErrorException('Failed to ensure CEO customer profile');
    }

    // Update CEO personal advisor
    const { error: updateCeoError } = await this.supabase
      .from('customers')
      .update({ consultant_id: consultantId, updated_at: new Date().toISOString() })
      .eq('user_id', ceoId);

    if (updateCeoError) {
      throw new InternalServerErrorException('Failed to set CEO consultant');
    }

    // Propagate to all employees in all companies owned by this CEO
    const { data: companies, error: companiesError } = await this.supabase
      .from('ceo_companies')
      .select('id')
      .eq('created_by', ceoId)
      .eq('is_deleted', false);

    if (companiesError) {
      throw new InternalServerErrorException('Failed to load CEO companies');
    }

    const companyIds = (companies || []).map((c: any) => c.id);
    if (companyIds.length === 0) return;

    const { error: propagateError } = await this.supabase
      .from('customers')
      .update({ consultant_id: consultantId, updated_at: new Date().toISOString() })
      .in('ceo_company_id', companyIds);

    if (propagateError) {
      throw new InternalServerErrorException('Failed to propagate consultant to employees');
    }
  }

  private async assertCompanyOwnedByCeo(ceoId: string, companyId: string): Promise<void> {
    const { data: company, error } = await this.supabase
      .from('ceo_companies')
      .select('id, created_by, is_deleted')
      .eq('id', companyId)
      .maybeSingle();

    if (error || !company || company.is_deleted) {
      throw new NotFoundException('Company not found');
    }

    if (company.created_by !== ceoId) {
      throw new ForbiddenException('You can only manage your own companies');
    }
  }

  async inviteEmployeeToCompany(
    ceoId: string,
    companyId: string,
    dto: InviteEmployeeDto,
  ): Promise<{ message: string; user_id?: string; customer_id?: string } & Record<string, any>> {
    await this.assertCompanyOwnedByCeo(ceoId, companyId);

    // CEO must have a consultant assigned
    const { data: ceoCustomer, error: ceoCustomerError } = await this.supabase
      .from('customers')
      .select('consultant_id')
      .eq('user_id', ceoId)
      .maybeSingle();

    if (ceoCustomerError) {
      throw new InternalServerErrorException('Failed to load CEO customer profile');
    }

    const consultantId = ceoCustomer?.consultant_id as string | null;
    if (!consultantId) {
      throw new BadRequestException('Please assign your financial advisor first');
    }

    // Resolve if this employee already exists
    const email = dto.email.trim().toLowerCase();
    const { data: existingUser, error: existingUserError } = await this.supabase
      .from('users')
      .select('id, role, signup, email, lead_email')
      .or(`email.eq.${email},lead_email.eq.${email}`)
      .maybeSingle();

    if (existingUserError && existingUserError.code !== 'PGRST116') {
      throw new InternalServerErrorException('Failed to validate existing user');
    }

    // Prevent inviting advisors/admins/managers as employees
    if (existingUser && existingUser.role !== UserRole.USER) {
      throw new BadRequestException('This email belongs to a non-employee account');
    }

    const ensureCustomerAndLink = async (userId: string): Promise<string> => {
      const { data: customer, error: customerError } = await this.supabase
        .from('customers')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      if (customerError && customerError.code !== 'PGRST116') {
        throw new InternalServerErrorException('Failed to validate customer record');
      }

      if (!customer) {
        const { data: createdCustomer, error: createError } = await this.supabase
          .from('customers')
          .insert({ user_id: userId })
          .select('id')
          .single();

        if (createError || !createdCustomer) {
          const code = (createError as any)?.code;

          // Handle race conditions / duplicate creation idempotently
          if (code === '23505') {
            const { data: existing, error: existingError } = await this.supabase
              .from('customers')
              .select('id')
              .eq('user_id', userId)
              .maybeSingle();

            if (existingError || !existing) {
              throw new InternalServerErrorException('Failed to create customer record');
            }

            return existing.id;
          }

          throw new InternalServerErrorException('Failed to create customer record');
        }

        return createdCustomer.id;
      }

      return customer.id;
    };

    const linkAssignedCompanyOnUser = async (userId: string) => {
      await this.supabase
        .from('users')
        .update({ assigned_company: companyId, updated_at: new Date().toISOString() })
        .eq('id', userId);
    };

    if (existingUser) {
      const customerId = await ensureCustomerAndLink(existingUser.id);

      // Link to company + propagate consultant
      const { error: linkError } = await this.supabase
        .from('customers')
        .update({
          ceo_company_id: companyId,
          company_id: null,
          consultant_id: consultantId,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', existingUser.id);

      if (linkError) {
        throw new InternalServerErrorException('Failed to link employee to company');
      }

      await linkAssignedCompanyOnUser(existingUser.id);

      // If already registered, mark accepted and don't send invite.
      if (existingUser.signup === true) {
        await this.supabase
          .from('customers')
          .update({ invitation_status: 'accepted', updated_at: new Date().toISOString() })
          .eq('user_id', existingUser.id);

        return {
          message: 'Employee linked to company (existing user)',
          user_id: existingUser.id,
          customer_id: customerId,
        };
      }

      // Lead user: (re)send invitation; CustomerService.createInvitationForCustomer
      // will set invitation_status='sent' only on successful email send.
      const invitation = await this.customerService.sendInvitationToLead(customerId);

      return {
        message: invitation.message,
        token: invitation.token,
        user_id: existingUser.id,
        customer_id: customerId,
      };
    }

    // Create a lead user + customer, then send invitation
    const { data: leadUser, error: leadUserError } = await this.supabase
      .from('users')
      .insert({
        first_name: dto.first_name,
        last_name: dto.last_name,
        lead_email: email,
        lead_phone: dto.phone || '',
        role: UserRole.USER,
        assigned_company: companyId,
        is_active: false,
        is_approved: false,
        email_verified: false,
        signup: false,
      })
      .select('id')
      .single();

    if (leadUserError || !leadUser) {
      throw new InternalServerErrorException('Failed to create employee lead user');
    }

    // Idempotently ensure a customer row exists and then link it to this CEO company
    const customerId = await ensureCustomerAndLink(leadUser.id);

    const { error: updateLeadCustomerError } = await this.supabase
      .from('customers')
      .update({
        consultant_id: consultantId,
        ceo_company_id: companyId,
        company_id: null,
        // Leave invitation_status as null/pending; it will be set to 'sent' by
        // CustomerService.createInvitationForCustomer only after a successful
        // email send inside sendInvitationToLead.
        updated_at: new Date().toISOString(),
      })
      .eq('id', customerId);

    if (updateLeadCustomerError) {
      throw new InternalServerErrorException('Failed to link employee to company');
    }

    const invitation = await this.customerService.sendInvitationToLead(customerId);

    return {
      message: invitation.message,
      token: invitation.token,
      user_id: leadUser.id,
      customer_id: customerId,
    };
  }

  async getCompanyEmployees(ceoId: string, companyId: string) {
    await this.assertCompanyOwnedByCeo(ceoId, companyId);

    const { data, error } = await this.supabase
      .from('customers')
      .select(
        `
        id,
        user_id,
        consultant_id,
        invitation_status,
        invitation_sent_at,
        invitation_expires_at,
        created_at,
        updated_at,
        users!inner(
          id,
          first_name,
          last_name,
          email,
          lead_email,
          phone,
          lead_phone,
          avatar_url,
          signup,
          is_active,
          assigned_company
        )
      `,
      )
      .eq('ceo_company_id', companyId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new InternalServerErrorException('Failed to load company employees');
    }

    return data || [];
  }

  async updateInvitedEmployee(
    ceoId: string,
    companyId: string,
    userId: string,
    dto: InviteEmployeeDto,
  ): Promise<void> {
    await this.assertCompanyOwnedByCeo(ceoId, companyId);

    // Only allow updating lead users (signup=false) to respect employee ownership.
    const { data: u, error: uErr } = await this.supabase
      .from('users')
      .select('id, signup, assigned_company')
      .eq('id', userId)
      .maybeSingle();

    if (uErr || !u) {
      throw new NotFoundException('Employee user not found');
    }

    if (u.assigned_company !== companyId) {
      throw new ForbiddenException('Employee is not assigned to this company');
    }

    if (u.signup === true) {
      throw new BadRequestException('Registered employees can edit their own profile');
    }

    const email = dto.email.trim().toLowerCase();

    const { error } = await this.supabase
      .from('users')
      .update({
        first_name: dto.first_name,
        last_name: dto.last_name,
        lead_email: email,
        lead_phone: dto.phone || '',
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId)
      .eq('signup', false);

    if (error) {
      throw new InternalServerErrorException('Failed to update invited employee');
    }
  }

  async removeEmployeeFromCompany(
    ceoId: string,
    companyId: string,
    userId: string,
  ): Promise<void> {
    await this.assertCompanyOwnedByCeo(ceoId, companyId);

    // Remove link + remove advisor auto-assignment
    const { error } = await this.supabase
      .from('customers')
      .update({
        ceo_company_id: null,
        company_id: null,
        consultant_id: null,
        invitation_status: 'pending',
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('ceo_company_id', companyId);

    if (error) {
      throw new InternalServerErrorException('Failed to remove employee from company');
    }

    await this.supabase
      .from('users')
      .update({ assigned_company: null, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .eq('assigned_company', companyId);
  }
}
