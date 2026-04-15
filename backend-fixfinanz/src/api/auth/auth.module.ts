import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SupabaseModule } from '@api/supabase/supabase.module';
import { EmailModule } from '../email/email.module';
import { CustomerModule } from '../customer/customer.module';
import { UsersModule } from '../users/users.module';
import { LegalDocumentsModule } from '@api/legal-documents/legal-documents.module';
import { TeamProModule } from '@api/teampro/teampro.module';
import { EventTypesModule } from '@api/event-types/event-types.module';

@Module({
  imports: [
    SupabaseModule,
    EmailModule,
    CustomerModule,
    UsersModule,
    LegalDocumentsModule,
    TeamProModule,
    EventTypesModule,
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
