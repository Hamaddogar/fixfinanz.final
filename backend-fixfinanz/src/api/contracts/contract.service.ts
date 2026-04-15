import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import {
  CreateContractDto,
  UpdateContractDto,
  ShareContractDto,
} from './dto/contract.dto';
import { IContract } from '@api/types/contract.types';
import { ProfessionalGroup, UserRole } from '@api/types/user.types';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ContractService {
  private readonly logger = new Logger(ContractService.name);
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
    // In some environments there can be multiple customer rows per user_id.
    // Using maybeSingle() would throw in that case and bubble up as a 500.
    // Instead, fetch the latest row and gracefully return null if not found.
    const { data, error } = await this.supabase
      .from('customers')
      .select('professional_group, updated_at, created_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) {
      // Don't hard-fail contract creation due to profile lookup issues.
      // Downstream logic will decide whether the group is required.
      return null;
    }

    const row = (data as any[])?.[0];
    return row?.professional_group || null;
  }

  private async resolveAndValidateTemplate(
    userId: string,
    role: UserRole,
    templateId: string,
  ): Promise<{ id: string; category_id: string }> {
    const { data: template, error } = await this.supabase
      .from('insurance_policy_templates')
      .select('id, category_id, visible_role10, visible_role11, role11_groups, is_deleted')
      .eq('id', templateId)
      .eq('is_deleted', false)
      .single();

    if (error || !template) throw new NotFoundException('Template not found');

    if (role === UserRole.CEO) {
      if (!(template as any).visible_role10) {
        throw new ForbiddenException('Template not visible for CEOs');
      }
      return { id: (template as any).id, category_id: (template as any).category_id };
    }

    if (role === UserRole.USER) {
      if (!(template as any).visible_role11) {
        throw new ForbiddenException('Template not visible for private users');
      }

      const allowedGroups: ProfessionalGroup[] =
        ((template as any).role11_groups as ProfessionalGroup[]) || [];

      // If a template explicitly defines allowed groups, enforce them.
      // If it doesn't, treat it as visible for all private users.
      if (allowedGroups.length > 0) {
        const group = await this.getCustomerProfessionalGroup(userId);
        if (!group) {
          throw new ForbiddenException('Professional group is required');
        }

        if (!allowedGroups.includes(group)) {
          throw new ForbiddenException(
            'Template not visible for this professional group',
          );
        }
      }

      return { id: (template as any).id, category_id: (template as any).category_id };
    }

    throw new ForbiddenException('Not allowed to use templates for this role');
  }

  async getContracts(userId: string): Promise<IContract[]> {
    const { data, error } = await this.supabase
      .from('contracts')
      .select('*')
      .or(`created_by.eq.${userId},share.cs.{${userId}}`)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getContract(id: string, userId: string): Promise<IContract> {
    const { data, error } = await this.supabase
      .from('contracts')
      .select('*')
      .eq('id', id)
      .or(`created_by.eq.${userId},share.cs.{${userId}}`)
      .eq('is_deleted', false)
      .single();

    if (error) throw new NotFoundException('Contract not found');
    return data;
  }

  async createContract(
    userId: string,
    role: UserRole,
    dto: CreateContractDto,
  ): Promise<IContract> {
    // Normalize common payload mismatches (the frontend sends strings for some numeric fields).
    const normalizedAmount = Number((dto as any).amount);
    if (!Number.isFinite(normalizedAmount)) {
      throw new BadRequestException('Invalid amount');
    }

    const normalizedLength = Number((dto as any).length_of_term);
    if (!Number.isFinite(normalizedLength) || normalizedLength <= 0) {
      throw new BadRequestException('Invalid contract length_of_term');
    }

    let categoryId = dto.category_id;
    let policyTemplateId = dto.policy_template_id;

    // Customer contract creation must be based on an admin-defined template.
    if (!policyTemplateId) {
      this.logger.warn(`createContract – missing policy_template_id userId=${userId}`);
      throw new BadRequestException('policy_template_id is required');
    }

    let resolved: { id: string; category_id: string };
    try {
      resolved = await this.resolveAndValidateTemplate(userId, role, policyTemplateId);
    } catch (error) {
      this.logger.error(
        `createContract – resolveAndValidateTemplate failed userId=${userId} role=${role} templateId=${policyTemplateId} error=${(error as Error)?.message}`,
        (error as Error)?.stack,
      );
      throw error;
    }

    categoryId = resolved.category_id;
    policyTemplateId = resolved.id;

    this.logger.log(
      `createContract – template resolved templateId=${policyTemplateId} categoryId=${categoryId} userId=${userId}`,
    );

    if (!categoryId) {
      this.logger.error(
        `createContract – category resolution failed templateId=${policyTemplateId} userId=${userId}`,
      );
      throw new BadRequestException('Failed to resolve category from template');
    }

    const payload = {
      ...dto,
      category_id: categoryId,
      policy_template_id: policyTemplateId || null,
      created_by: userId,
      share: [],
      sent_email: false,
      invitation_token: uuidv4(),
      is_deleted: false,
    };

    this.logger.log(
      `createContract – inserting into Supabase userId=${userId} payload=${JSON.stringify(payload)}`,
    );

    const { data, error } = await this.supabase
      .from('contracts')
      .insert([
        {
          ...dto,
          // Ensure DB receives correct types even if client sent strings.
          amount: normalizedAmount,
          length_of_term: normalizedLength,
          category_id: categoryId,
          policy_template_id: policyTemplateId || null,
          created_by: userId,
          share: [],
          sent_email: false,
          invitation_token: uuidv4(),
          is_deleted: false,
        },
      ])
      .select()
      .single();

    if (error) {
      const msg = (error as any)?.message || 'Failed to create contract';
      // Most Supabase/Postgres insert errors here are caused by bad client input
      // (invalid uuid, numeric parse, FK, null constraint, etc.).
      throw new BadRequestException(msg);
    }

    return data;
  }

  async updateContract(
    id: string,
    userId: string,
    dto: UpdateContractDto,
  ): Promise<IContract> {
    // First verify the contract exists and belongs to the user
    await this.getContract(id, userId);

    const { data, error } = await this.supabase
      .from('contracts')
      .update(dto)
      .eq('id', id)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteContract(id: string, userId: string): Promise<void> {
    // First verify the contract exists and belongs to the user
    await this.getContract(id, userId);

    const { error } = await this.supabase
      .from('contracts')
      .update({ is_deleted: true })
      .eq('id', id)
      .eq('is_deleted', false);

    if (error) throw error;
  }

  async shareContract(
    id: string,
    userId: string,
    dto: ShareContractDto,
  ): Promise<IContract> {
    // First verify the contract exists and belongs to the user
    await this.getContract(id, userId);

    const { data, error } = await this.supabase
      .from('contracts')
      .update({ share: dto.advisor })
      .eq('id', id)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
}
