import { Module } from '@nestjs/common';
import { MessagesController } from './Messages.controller';
import { MessagesService } from './Messages.service';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule],
  controllers: [MessagesController],
  providers: [MessagesService],
  exports: [MessagesService],
})
export class MessagesModule {}