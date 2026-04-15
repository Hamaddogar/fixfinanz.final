import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EmailSignatureController } from './email-signature.controller';
import { EmailSignatureService } from './email-signature.service';

@Module({
  imports: [ConfigModule],
  controllers: [EmailSignatureController],
  providers: [EmailSignatureService],
  exports: [EmailSignatureService],
})
export class EmailSignatureModule {}
