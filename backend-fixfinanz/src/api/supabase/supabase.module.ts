import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createSupabaseClient } from '@api/config/supabase.config';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: 'SUPABASE_CLIENT',
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        createSupabaseClient(configService),
    },
  ],
  exports: ['SUPABASE_CLIENT'],
})
export class SupabaseModule {}
