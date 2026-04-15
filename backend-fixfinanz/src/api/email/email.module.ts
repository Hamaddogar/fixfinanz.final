import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { EmailController } from './email.controller';
import { EmailInitService } from './email-init.service';

@Module({
  controllers: [EmailController],
  providers: [EmailService, EmailInitService],
  exports: [EmailService],
})
export class EmailModule {}
