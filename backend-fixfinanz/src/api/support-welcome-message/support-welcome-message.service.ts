import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { UpdateSupportWelcomeMessageDto } from './dto/support-welcome-message.dto';
import { ISupportWelcomeMessage } from '@api/types/support-welcome-message.types';

@Injectable()
export class SupportWelcomeMessageService {
  private readonly supabase: SupabaseClient;
  private readonly SINGLE_ROW_ID = '00000000-0000-0000-0000-000000000000';

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getWelcomeMessage(): Promise<ISupportWelcomeMessage> {
    const { data, error } = await this.supabase
      .from('support_welcome_message')
      .select('*')
      .eq('id', this.SINGLE_ROW_ID)
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Welcome message not found');
    return data;
  }

  async updateWelcomeMessage(
    dto: UpdateSupportWelcomeMessageDto,
  ): Promise<ISupportWelcomeMessage> {
    const { data, error } = await this.supabase
      .from('support_welcome_message')
      .update(dto)
      .eq('id', this.SINGLE_ROW_ID)
      .select()
      .single();

    if (error)
      throw new BadRequestException('Failed to update welcome message', error);
    return data;
  }
}
