import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import * as crypto from 'crypto';

import {
  CreateCeoFormDto,
  CreateSurveyDto,
  SubmitSurveyDto,
  UpdateCeoFormDto,
  UpdateSurveyStatusDto,
} from './dto/teampro.dto';

@Injectable()
export class TeamProService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey = this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  // -------- helpers --------

  private firstDayOfMonth(date: Date): string {
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
    return d.toISOString().slice(0, 10); // YYYY-MM-DD
  }

  private async assertCompanyOwnedByCeo(ceoId: string, companyId: string): Promise<void> {
    const { data, error } = await this.supabase
      .from('ceo_companies')
      .select('id, created_by, is_deleted')
      .eq('id', companyId)
      .maybeSingle();

    if (error || !data || data.is_deleted) {
      throw new NotFoundException('Company not found');
    }

    if (data.created_by !== ceoId) {
      throw new ForbiddenException('You can only manage your own company surveys');
    }
  }

  private async assertFormOwnedByCeo(ceoId: string, formId: string) {
    const { data, error } = await this.supabase
      .from('ceo_forms')
      .select('id, ceo_id, company_id, is_standard')
      .eq('id', formId)
      .maybeSingle();

    if (error || !data) {
      throw new NotFoundException('Form not found');
    }

    if (data.ceo_id !== ceoId) {
      throw new ForbiddenException('You can only manage your own forms');
    }

    return data as { id: string; ceo_id: string; company_id: string; is_standard: boolean };
  }

  private generateToken(bytes = 32): string {
    return crypto.randomBytes(bytes).toString('hex');
  }

  // -------- forms --------

  async createForm(ceoId: string, dto: CreateCeoFormDto) {
    await this.assertCompanyOwnedByCeo(ceoId, dto.company_id);

    const { data, error } = await this.supabase
      .from('ceo_forms')
      .insert({
        ceo_id: ceoId,
        company_id: dto.company_id,
        name: dto.name,
        description: dto.description || null,
        steps: dto.steps,
        settings: dto.settings || null,
      })
      .select('*')
      .single();

    if (error) {
      throw new InternalServerErrorException(error.message);
    }

    return data;
  }

  async listForms(ceoId: string, companyId?: string) {
    let q = this.supabase
      .from('ceo_forms')
      .select('*')
      .eq('ceo_id', ceoId)
      .order('created_at', { ascending: false });

    if (companyId) {
      q = q.eq('company_id', companyId);
    }

    const { data, error } = await q;
    if (error) throw new InternalServerErrorException(error.message);
    return data || [];
  }

  async getForm(ceoId: string, id: string) {
    await this.assertFormOwnedByCeo(ceoId, id);

    const { data, error } = await this.supabase
      .from('ceo_forms')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) throw new NotFoundException('Form not found');
    return data;
  }

  async updateForm(ceoId: string, id: string, dto: UpdateCeoFormDto) {
    await this.assertFormOwnedByCeo(ceoId, id);

    const payload: any = {
      updated_at: new Date().toISOString(),
    };

    if (dto.name !== undefined) payload.name = dto.name;
    if (dto.description !== undefined) payload.description = dto.description;
    if (dto.steps !== undefined) payload.steps = dto.steps;
    if (dto.settings !== undefined) payload.settings = dto.settings;

    const { data, error } = await this.supabase
      .from('ceo_forms')
      .update(payload)
      .eq('id', id)
      .eq('ceo_id', ceoId)
      .select('*')
      .single();

    if (error || !data) throw new InternalServerErrorException(error?.message || 'Failed to update form');
    return data;
  }

  async deleteForm(ceoId: string, id: string) {
    const form = await this.assertFormOwnedByCeo(ceoId, id);

    if (form.is_standard) {
      throw new BadRequestException('The standard form cannot be deleted');
    }

    // Prevent cryptic FK errors: do a friendly pre-check.
    const { data: usedBySurvey, error: usedBySurveyError } = await this.supabase
      .from('ceo_surveys')
      .select('id')
      .eq('form_id', id)
      .limit(1);

    if (usedBySurveyError) {
      throw new InternalServerErrorException('Failed to validate form usage');
    }

    if ((usedBySurvey || []).length > 0) {
      throw new BadRequestException(
        'You cannot delete this form because it is used by an active survey. Activate another form (or delete the survey) first.',
      );
    }

    const { error } = await this.supabase
      .from('ceo_forms')
      .delete()
      .eq('id', id)
      .eq('ceo_id', ceoId);

    if (error) {
      throw new BadRequestException(error.message);
    }

    return { message: 'Form deleted' };
  }

  // -------- surveys --------

  async createSurvey(ceoId: string, dto: CreateSurveyDto) {
    await this.assertCompanyOwnedByCeo(ceoId, dto.company_id);
    const form = await this.assertFormOwnedByCeo(ceoId, dto.form_id);

    if (form.company_id !== dto.company_id) {
      throw new BadRequestException('Form does not belong to this company');
    }

    const month = dto.month ? dto.month.slice(0, 10) : this.firstDayOfMonth(new Date());

    // insert with retry on token collision
    for (let i = 0; i < 5; i++) {
      const token = this.generateToken();

      const { data, error } = await this.supabase
        .from('ceo_surveys')
        .insert({
          form_id: dto.form_id,
          company_id: dto.company_id,
          created_by: ceoId,
          month,
          token,
          status: 'active',
        })
        .select('*')
        .single();

      if (!error && data) {
        return data;
      }

      // unique(company_id, month)
      if (error?.message?.toLowerCase().includes('duplicate') || error?.code === '23505') {
        // Could be token conflict or month constraint; check if survey already exists
        const { data: existing } = await this.supabase
          .from('ceo_surveys')
          .select('id')
          .eq('company_id', dto.company_id)
          .eq('month', month)
          .maybeSingle();

        if (existing) {
          throw new BadRequestException('Survey already exists for this company for this month');
        }

        // otherwise retry token collision
        continue;
      }

      throw new InternalServerErrorException(error?.message || 'Failed to create survey');
    }

    throw new InternalServerErrorException('Failed to create survey (token collision)');
  }

  async listSurveys(ceoId: string, companyId?: string) {
    let q = this.supabase
      .from('ceo_surveys')
      .select(
        `
        *,
        ceo_forms (id, name),
        ceo_companies (id, name)
      `,
      )
      .eq('created_by', ceoId)
      .order('month', { ascending: false });

    if (companyId) {
      q = q.eq('company_id', companyId);
    }

    const { data, error } = await q;
    if (error) throw new InternalServerErrorException(error.message);
    return data || [];
  }

  async getSurvey(ceoId: string, id: string) {
    const { data, error } = await this.supabase
      .from('ceo_surveys')
      .select(
        `
        *,
        ceo_forms (id, name),
        ceo_companies (id, name)
      `,
      )
      .eq('id', id)
      .eq('created_by', ceoId)
      .maybeSingle();

    if (error || !data) throw new NotFoundException('Survey not found');
    return data;
  }

  async updateSurveyStatus(ceoId: string, id: string, dto: UpdateSurveyStatusDto) {
    // verify ownership
    await this.getSurvey(ceoId, id);

    const { data, error } = await this.supabase
      .from('ceo_surveys')
      .update({ status: dto.status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('created_by', ceoId)
      .select('*')
      .single();

    if (error || !data) throw new InternalServerErrorException(error?.message || 'Failed to update survey');
    return data;
  }

  async deleteSurvey(ceoId: string, id: string) {
    // verify ownership
    await this.getSurvey(ceoId, id);

    const { error } = await this.supabase
      .from('ceo_surveys')
      .delete()
      .eq('id', id)
      .eq('created_by', ceoId);

    if (error) throw new InternalServerErrorException(error.message);
    return { message: 'Survey deleted' };
  }

  async getSurveyResults(ceoId: string, id: string) {
    const survey = await this.getSurvey(ceoId, id);

    const { data, error } = await this.supabase
      .from('survey_results')
      .select(
        `
        id,
        survey_id,
        employee_id,
        responses,
        rating,
        submitted_at,
        users (id, first_name, last_name, email, lead_email)
      `,
      )
      .eq('survey_id', survey.id)
      .order('submitted_at', { ascending: false });

    if (error) throw new InternalServerErrorException(error.message);

    return {
      survey,
      results: data || [],
    };
  }

  // -------- public survey view by token (no auth) --------

  async getPublicSurveyByToken(token: string) {
    const { data: survey, error } = await this.supabase
      .from('ceo_surveys')
      .select(
        `
        id,
        token,
        month,
        status,
        submissions_count,
        average_rating,
        company_id,
        ceo_companies (id, name),
        ceo_forms (id, name, description, steps, settings)
      `,
      )
      .eq('token', token)
      .maybeSingle();

    if (error || !survey) throw new NotFoundException('Survey not found');

    if (survey.status !== 'active') {
      throw new BadRequestException('Survey is closed');
    }

    return survey;
  }

  // -------- activate (keep same token/link, swap form_id) --------

  async activateFormForCurrentMonth(ceoId: string, companyId: string, formId: string) {
    await this.assertCompanyOwnedByCeo(ceoId, companyId);
    const form = await this.assertFormOwnedByCeo(ceoId, formId);

    if (form.company_id !== companyId) {
      throw new BadRequestException('Form does not belong to this company');
    }

    const month = this.firstDayOfMonth(new Date());

    // Find current month survey for this company
    const { data: existingSurvey, error: findError } = await this.supabase
      .from('ceo_surveys')
      .select('*')
      .eq('company_id', companyId)
      .eq('created_by', ceoId)
      .eq('month', month)
      .maybeSingle();

    if (findError) {
      throw new InternalServerErrorException('Failed to load current month survey');
    }

    if (!existingSurvey) {
      // No survey yet for month -> create one (keeps the same month uniqueness)
      const created = await this.createSurvey(ceoId, { company_id: companyId, form_id: formId, month });
      return { message: 'Active form set (survey created)', survey: created };
    }

    // If already active, no-op
    if (existingSurvey.form_id === formId) {
      return { message: 'Form already active', survey: existingSurvey };
    }

    // IMPORTANT: switching forms mid-month invalidates old answers, so reset results + aggregates
    await this.supabase.from('survey_results').delete().eq('survey_id', existingSurvey.id);

    const { data: updated, error: updateError } = await this.supabase
      .from('ceo_surveys')
      .update({
        form_id: formId,
        submissions_count: 0,
        average_rating: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingSurvey.id)
      .eq('created_by', ceoId)
      .select('*')
      .single();

    if (updateError || !updated) {
      throw new InternalServerErrorException(updateError?.message || 'Failed to activate form');
    }

    return { message: 'Active form updated', survey: updated };
  }

  // -------- submission (public/anonymous) --------

  async submitSurveyByToken(token: string, dto: SubmitSurveyDto) {
    const survey = await this.getPublicSurveyByToken(token);

    const respondentKey = (dto.respondent_key || '').trim();
    if (!respondentKey) {
      throw new BadRequestException('respondent_key is required');
    }

    // Strong dedupe (pre-check) to prevent accidental double submits
    const { data: existing, error: existingError } = await this.supabase
      .from('survey_results')
      .select('id')
      .eq('survey_id', survey.id)
      .eq('respondent_key', respondentKey)
      .limit(1);

    if (existingError) {
      throw new InternalServerErrorException('Failed to validate submission');
    }

    if ((existing || []).length > 0) {
      throw new BadRequestException('You already submitted this survey');
    }

    // Insert result (anonymous)
    const { error: insertError } = await this.supabase
      .from('survey_results')
      .insert({
        survey_id: survey.id,
        employee_id: null,
        respondent_key: respondentKey,
        responses: dto.responses,
        rating: dto.rating,
      });

    if (insertError) {
      if (insertError.code === '23505' || insertError.message?.toLowerCase().includes('duplicate')) {
        throw new BadRequestException('You already submitted this survey');
      }
      throw new InternalServerErrorException(insertError.message);
    }

    // Recompute aggregates
    const { data: ratings, error: ratingsError } = await this.supabase
      .from('survey_results')
      .select('rating')
      .eq('survey_id', survey.id);

    if (ratingsError) {
      throw new InternalServerErrorException('Failed to recalculate survey stats');
    }

    const list = ratings || [];
    const count = list.length;
    const avg =
      count === 0
        ? 0
        : list.reduce((acc: number, r: any) => acc + Number(r.rating || 0), 0) / count;

    const { error: updateError } = await this.supabase
      .from('ceo_surveys')
      .update({
        submissions_count: count,
        average_rating: Number(avg.toFixed(2)),
        updated_at: new Date().toISOString(),
      })
      .eq('id', survey.id);

    if (updateError) {
      throw new InternalServerErrorException('Failed to update survey stats');
    }

    return {
      message: 'Survey submitted successfully',
      submissions_count: count,
      average_rating: Number(avg.toFixed(2)),
    };
  }
}
