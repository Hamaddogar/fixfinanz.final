import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { PdfService } from '../../common/services/pdf.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { CustomerModule } from '../customer/customer.module';

@Module({
  imports: [ConfigModule, NotificationsModule, CustomerModule],
  controllers: [UsersController],
  providers: [UsersService, PdfService],
  exports: [UsersService],
})
export class UsersModule {}
