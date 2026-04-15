import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { SupportWelcomeMessageService } from './support-welcome-message.service';
import { UpdateSupportWelcomeMessageDto } from './dto/support-welcome-message.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('Support Welcome Message')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
@Controller('support-welcome-message')
export class SupportWelcomeMessageController {
  constructor(
    private readonly supportWelcomeMessageService: SupportWelcomeMessageService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get the support welcome message' })
  @ApiResponse({ status: 200, description: 'Returns the welcome message' })
  @ApiResponse({ status: 404, description: 'Welcome message not found' })
  async getWelcomeMessage() {
    return this.supportWelcomeMessageService.getWelcomeMessage();
  }

  @Put()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update the support welcome message (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Welcome message updated successfully',
  })
  async updateWelcomeMessage(
    @Body() updateDto: UpdateSupportWelcomeMessageDto,
  ) {
    return this.supportWelcomeMessageService.updateWelcomeMessage(updateDto);
  }
}
