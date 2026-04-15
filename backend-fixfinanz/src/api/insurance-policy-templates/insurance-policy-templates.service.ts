import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreateInsurancePolicyTemplateDto } from './dto/create-insurance-policy-template.dto';
import { UpdateInsurancePolicyTemplateDto } from './dto/update-insurance-policy-template.dto';
import { ProfessionalGroup, UserRole } from '@api/types/user.types';
import { isAdminRole } from '@api/types/role-helpers';
import { IInsurancePolicyTemplate } from '@api/types/insurance-policy-template.types';

@Injectable()
export class InsurancePolicyTemplatesService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  private async getCustomerProfessionalGroup(
    userId: string,
  ): Promise<ProfessionalGroup | null> {
    const { data, error } = await this.supabase
      .from('customers')
      .select('professional_group')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    return (data as any)?.professional_group || null;
  }

  async listVisibleTemplatesForUser(
    userId: string,
    role: UserRole,
  ): Promise<IInsurancePolicyTemplate[]> {
    const base = this.supabase
      .from('insurance_policy_templates')
      .select('*, categories(name)')
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (isAdminRole(role)) {
      const { data, error } = await base;
      if (error) throw error;
      return (data || []) as any;
    }

    if (role === UserRole.CEO) {
      const { data, error } = await base.eq('visible_role10', true);
      if (error) throw error;
      return (data || []) as any;
    }

    if (role === UserRole.USER) {
      const group = await this.getCustomerProfessionalGroup(userId);
      if (!group) {
        // User hasn't completed onboarding yet.
        return [];
      }

      const { data, error } = await base
        .eq('visible_role11', true)
        .contains('role11_groups', [group]);

      if (error) throw error;
      return (data || []) as any;
    }

    // Other roles should not use templates in customer contract flow.
    throw new ForbiddenException('Not allowed to view templates for this role');
  }

  async createTemplate(
    creatorUserId: string,
    creatorRole: UserRole,
    dto: CreateInsurancePolicyTemplateDto,
  ): Promise<IInsurancePolicyTemplate> {
    if (!isAdminRole(creatorRole) && creatorRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admins can create templates');
    }

    const hasAnyRole = !!dto.visible_role10 || !!dto.visible_role11;
    if (!hasAnyRole) {
      throw new BadRequestException(
        'At least one role must be enabled (role10 or role11)',
      );
    }

    const role11Groups = Array.isArray(dto.role11_groups)
      ? Array.from(new Set(dto.role11_groups))
      : [];

    if (dto.visible_role11 && role11Groups.length === 0) {
      throw new BadRequestException(
        'role11_groups must be provided when role11 visibility is enabled',
      );
    }

    if (!dto.visible_role11 && role11Groups.length > 0) {
      throw new BadRequestException(
        'role11_groups must be empty when role11 visibility is disabled',
      );
    }

    const insertPayload = {
      name: dto.name,
      category_id: dto.category_id,
      visible_role10: dto.visible_role10,
      visible_role11: dto.visible_role11,
      role11_groups: role11Groups,
      created_by: creatorUserId,
      is_deleted: false,
    };

    const { data, error } = await this.supabase
      .from('insurance_policy_templates')
      .insert([insertPayload])
      .select('*, categories(name)')
      .single();

    if (error) throw error;

    if (!data) throw new NotFoundException('Failed to create template');

    return data as any;
  }

  async updateTemplate(
    templateId: string,
    updaterUserId: string,
    updaterRole: UserRole,
    dto: UpdateInsurancePolicyTemplateDto,
  ): Promise<IInsurancePolicyTemplate> {
    if (!isAdminRole(updaterRole) && updaterRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admins can update templates');
    }

    // Load current template
    const current = await this.getTemplateById(templateId);

    const nextVisibleRole10 = dto.visible_role10 ?? current.visible_role10;
    const nextVisibleRole11 = dto.visible_role11 ?? current.visible_role11;

    const hasAnyRole = !!nextVisibleRole10 || !!nextVisibleRole11;
    if (!hasAnyRole) {
      throw new BadRequestException(
        'At least one role must be enabled (role10 or role11)',
      );
    }

    const nextRole11Groups =
      dto.role11_groups !== undefined
        ? Array.from(new Set(dto.role11_groups || []))
        : (current.role11_groups as ProfessionalGroup[]) || [];

    if (nextVisibleRole11 && nextRole11Groups.length === 0) {
      throw new BadRequestException(
        'role11_groups must be provided when role11 visibility is enabled',
      );
    }

    if (!nextVisibleRole11 && nextRole11Groups.length > 0) {
      throw new BadRequestException(
        'role11_groups must be empty when role11 visibility is disabled',
      );
    }

    const updatePayload: any = {};

    if (dto.name !== undefined) updatePayload.name = dto.name;
    if (dto.category_id !== undefined) updatePayload.category_id = dto.category_id;
    if (dto.visible_role10 !== undefined)
      updatePayload.visible_role10 = dto.visible_role10;
    if (dto.visible_role11 !== undefined)
      updatePayload.visible_role11 = dto.visible_role11;
    if (dto.role11_groups !== undefined)
      updatePayload.role11_groups = nextRole11Groups;

    const { data, error } = await this.supabase
      .from('insurance_policy_templates')
      .update(updatePayload)
      .eq('id', templateId)
      .eq('is_deleted', false)
      .select('*, categories(name)')
      .single();

    if (error) throw error;
    return data as any;
  }

  async deleteTemplate(
    templateId: string,
    deleterUserId: string,
    deleterRole: UserRole,
  ): Promise<void> {
    if (!isAdminRole(deleterRole) && deleterRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admins can delete templates');
    }

    // Ensure exists
    await this.getTemplateById(templateId);

    const { error } = await this.supabase
      .from('insurance_policy_templates')
      .update({ is_deleted: true })
      .eq('id', templateId)
      .eq('is_deleted', false);

    if (error) throw error;
  }

  async getTemplateById(id: string): Promise<IInsurancePolicyTemplate> {
    const { data, error } = await this.supabase
      .from('insurance_policy_templates')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', false)
      .single();

    if (error) throw new NotFoundException('Template not found');
    return data as any;
  }
}
