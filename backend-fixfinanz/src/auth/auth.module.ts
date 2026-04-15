import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtModule } from '@nestjs/jwt';
import { MailModule } from 'src/mail/mail.module';
import { PrismaService } from 'src/prisma/prisma.service';
import { SupabaseService } from 'src/services/supabase/supabase.service';
import { AtStrategy } from './strategies/AtStrategy';
import { OAuth2Client } from 'google-auth-library';

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_AT_SECRET,
      signOptions: { expiresIn: '2d' }, // 2 days to match auth.service.ts
    }),
    MailModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PrismaService,
    SupabaseService,
    AtStrategy,
    {
      provide: OAuth2Client,
      useFactory: () => new OAuth2Client(process.env.GOOGLE_CLIENT_ID?.trim()),
    },
  ],
})
export class AuthModule {}
