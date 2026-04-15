import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import {
  CreateEmailSignatureDto,
  UpdateEmailSignatureDto,
} from './dto/email-signature.dto';
import { IEmailSignature } from '@api/types/email-signature.types';
import { HtmlSanitizer } from '../../utils/html-sanitizer.util';

@Injectable()
export class EmailSignatureService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getEmailSignatures(userId: string): Promise<IEmailSignature[]> {
    const { data, error } = await this.supabase
      .from('email_signatures')
      .select('*')
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Decode HTML entities in signatures before returning
    return data.map((signature) => ({
      ...signature,
      signature: HtmlSanitizer.decode(signature.signature),
    }));
  }

  async getEmailSignature(
    id: string,
    userId: string,
  ): Promise<IEmailSignature> {
    const { data, error } = await this.supabase
      .from('email_signatures')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Email signature not found');

    // Decode HTML entities in signature before returning
    return {
      ...data,
      signature: HtmlSanitizer.decode(data.signature),
    };
  }

  async createEmailSignature(
    dto: CreateEmailSignatureDto,
    userId: string,
  ): Promise<IEmailSignature> {
    const tag = `[sign-${dto.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}]`;
    // Sanitize the signature for safety but STORE it as already-escaped HTML.
    // We DO NOT re-encode it later when building lead emails to avoid
    // double-encoding (which caused raw <table> HTML to appear in emails).
    const sanitizedSignature = HtmlSanitizer.sanitize(dto.signature);

    const { data, error } = await this.supabase
      .from('email_signatures')
      .insert([
        {
          ...dto,
          user_id: userId,
          tag,
          signature: sanitizedSignature,
        },
      ])
      .select()
      .single();

    if (error)
      throw new BadRequestException('Failed to create email signature', error);
    return {
      ...data,
      signature: HtmlSanitizer.decode(data.signature),
    };
  }

  async updateEmailSignature(
    id: string,
    userId: string,
    dto: UpdateEmailSignatureDto,
  ): Promise<IEmailSignature> {
    const updateData: any = { ...dto };

    // If title is being updated, update the tag as well
    if (dto.title) {
      updateData.tag = `[sign-${dto.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}]`;
    }

    // If signature is being updated, sanitize it
    if (dto.signature) {
      updateData.signature = HtmlSanitizer.sanitize(dto.signature);
    }

    const { data, error } = await this.supabase
      .from('email_signatures')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Email signature not found');
    return {
      ...data,
      signature: HtmlSanitizer.decode(data.signature),
    };
  }

  async deleteEmailSignature(id: string, userId: string): Promise<void> {
    const { error } = await this.supabase
      .from('email_signatures')
      .update({ is_deleted: true })
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false);

    if (error) throw error;
  }
}
