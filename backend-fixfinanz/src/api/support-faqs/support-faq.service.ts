import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import {
  CreateSupportFaqDto,
  UpdateSupportFaqDto,
} from './dto/support-faq.dto';
import { ISupportFaq } from '@api/types/support-faq.types';

@Injectable()
export class SupportFaqService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getSupportFaqs(): Promise<ISupportFaq[]> {
    const { data, error } = await this.supabase
      .from('support_faqs')
      .select('*')
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getSupportFaq(id: string): Promise<ISupportFaq> {
    const { data, error } = await this.supabase
      .from('support_faqs')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', false)
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Support FAQ not found');
    return data;
  }

  async createSupportFaq(
    dto: CreateSupportFaqDto,
    userId: string,
  ): Promise<ISupportFaq> {
    const { data, error } = await this.supabase
      .from('support_faqs')
      .insert([
        {
          ...dto,
          user_id: userId,
        },
      ])
      .select()
      .single();

    if (error)
      throw new BadRequestException('Failed to create support FAQ', error);
    return data;
  }

  async updateSupportFaq(
    id: string,
    dto: UpdateSupportFaqDto,
  ): Promise<ISupportFaq> {
    const { data, error } = await this.supabase
      .from('support_faqs')
      .update(dto)
      .eq('id', id)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Support FAQ not found');
    return data;
  }

  async deleteSupportFaq(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('support_faqs')
      .update({ is_deleted: true })
      .eq('id', id)
      .eq('is_deleted', false);

    if (error) throw error;
  }
}
