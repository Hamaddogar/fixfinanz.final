import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { MessagesService } from './Messages.service';
import {
  SendMessageDto,
  SendMessageFromProfileDto,
  MarkMessagesAsReadDto,
} from './dto/Message.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { OptionalAuthGuard } from '@api/auth/guards/optional-auth.guard';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';

@ApiTags('Messages')
@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Send a message (authenticated users)',
    description: 'Send a message from authenticated user to another user',
  })
  @ApiResponse({
    status: 201,
    description: 'Message sent successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Receiver not found',
  })
  async sendMessage(
    @Body() dto: SendMessageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.sendMessage(req.user.id, dto);
  }

  @Post('from-profile')
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({
    summary: 'Send message from advisor profile page',
    description: `Send a message to an advisor from their profile page.
      
      **For Guest Users (not logged in):**
      - Must provide: first_name, last_name, email, content
      - Optional: phone
      - System will register the user and add them to advisor's pipeline
      
      **For Authenticated Users:**
      - Only need to provide: advisor_id, content
      - System will use logged-in user's information
      
      **Automatic Pipeline Management:**
      - Creates "Profile Leads" pipeline if doesn't exist
      - Creates "Standard" stage if doesn't exist
      - Adds customer to pipeline for advisor to manage`,
  })
  @ApiResponse({
    status: 201,
    description: 'Message sent successfully, user registered if needed',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        conversation_id: '123e4567-e89b-12d3-a456-426614174000',
        sender_id: '123e4567-e89b-12d3-a456-426614174000',
        receiver_id: '123e4567-e89b-12d3-a456-426614174000',
        content: 'I am interested in your services',
        message_type: 'text',
        is_read: false,
        created_at: '2025-10-26T10:00:00Z',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - missing required fields for guest users',
  })
  @ApiResponse({
    status: 404,
    description: 'Advisor not found',
  })
  async sendMessageFromProfile(
    @Body() dto: SendMessageFromProfileDto,
    @Req() req: any,
  ) {
    const userId = req.user?.id; // Will be undefined for guest users
    return this.messagesService.sendMessageFromProfile(dto, userId);
  }

  @Get('conversations')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Get all conversations for logged-in user',
    description: 'Retrieve all conversations with unread message counts',
  })
  @ApiResponse({
    status: 200,
    description: 'Conversations retrieved successfully',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          participant_ids: { type: 'array', items: { type: 'string' } },
          last_message: { type: 'object' },
          unread_count: { type: 'number' },
          created_at: { type: 'string' },
          updated_at: { type: 'string' },
        },
      },
    },
  })
  async getConversations(@Req() req: AuthenticatedRequest) {
    return this.messagesService.getConversations(req.user.id);
  }

  @Get('conversations/:conversationId/messages')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Get all messages in a conversation',
    description: 'Retrieve all messages in a specific conversation',
  })
  @ApiParam({
    name: 'conversationId',
    description: 'Conversation ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Messages retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Conversation not found',
  })
  async getConversationMessages(
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.getConversationMessages(
      conversationId,
      req.user.id,
    );
  }

  @Put('conversations/:conversationId/mark-read')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Mark messages as read in a conversation',
    description: 'Mark all unread messages in a conversation as read',
  })
  @ApiParam({
    name: 'conversationId',
    description: 'Conversation ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Messages marked as read successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Conversation not found',
  })
  async markMessagesAsRead(
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.markMessagesAsRead(conversationId, req.user.id);
  }

  @Post('transfer-requests/:messageId/accept')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Accept a transfer request',
    description:
      'Accept a customer/CEO transfer request that was initiated from the advisor profile page.',
  })
  @ApiParam({ name: 'messageId', description: 'Transfer request message ID' })
  @ApiResponse({ status: 200, description: 'Transfer request accepted' })
  async acceptTransferRequest(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.handleTransferRequestDecision(
      messageId,
      req.user.id,
      'accept',
    );
  }

  @Post('transfer-requests/:messageId/reject')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Reject a transfer request',
    description:
      'Reject a customer/CEO transfer request that was initiated from the advisor profile page.',
  })
  @ApiParam({ name: 'messageId', description: 'Transfer request message ID' })
  @ApiResponse({ status: 200, description: 'Transfer request rejected' })
  async rejectTransferRequest(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.handleTransferRequestDecision(
      messageId,
      req.user.id,
      'reject',
    );
  }
}
