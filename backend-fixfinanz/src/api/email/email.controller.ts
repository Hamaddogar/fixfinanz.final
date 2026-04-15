import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EmailService } from './email.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { IsEmail, IsNotEmpty } from 'class-validator';

class TestEmailDto {
  @ApiProperty({
    description: 'Email address to send test email to',
    example: 'test@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}

@ApiTags('Email')
@Controller('email')
export class EmailController {
  constructor(private readonly emailService: EmailService) {}

  @Post('test')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Send a test email' })
  @ApiResponse({
    status: 200,
    description: 'Test email sent successfully',
  })
  async sendTestEmail(@Body() dto: TestEmailDto): Promise<{ message: string }> {
    await this.emailService.sendTestEmail(dto.email);
    return { message: 'Test email sent successfully' };
  }

  @Post('verify')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Verify email configuration' })
  @ApiResponse({
    status: 200,
    description: 'Email configuration verified',
  })
  async verifyEmailConfig(): Promise<{ success: boolean; message: string }> {
    const isVerified = await this.emailService.verifyEmailConnection();
    return {
      success: isVerified,
      message: isVerified
        ? 'Email configuration verified successfully'
        : 'Email configuration verification failed',
    };
  }
}
