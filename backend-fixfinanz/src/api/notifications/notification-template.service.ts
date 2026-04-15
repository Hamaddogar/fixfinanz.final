import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { INotificationTemplate } from '@api/types/notification-template.types';

@Injectable()
export class NotificationTemplateService {
  private readonly logger = new Logger(NotificationTemplateService.name);
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getTemplate(
    category: string,
    type: string,
  ): Promise<INotificationTemplate | null> {
    try {
      const { data, error } = await this.supabase
        .from('notification_templates')
        .select('*')
        .eq('category', category)
        .eq('type', type)
        .single();

      if (error) {
        this.logger.error(
          `Error fetching notification template: ${error.message}`,
        );
        return null;
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching notification template: ${error.message}`,
      );
      return null;
    }
  }
}
