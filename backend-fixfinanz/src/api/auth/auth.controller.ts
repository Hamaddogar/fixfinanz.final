import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
  Req,
  UseInterceptors,
  UploadedFile,
  Query,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { extractClientIp } from 'src/utils/request-ip.util';
import { UsersService } from '@api/users/users.service';
import { AuthGuard } from './guards/auth.guard';
import { AuthUser } from './decorators/auth-user.decorator';
import {
  RegisterDto,
  LoginDto,
  AuthResponse,
  CompleteRegistrationDto,
  UserResponse,
  UpdateProfileDto,
  GoogleAuthUrlDto,
  ProfilePictureResponse,
  UpdateSocialLinksDto,
  UpdateBasicInfoDto,
  UpdateBusinessInfoDto,
  UpdatePasswordDto,
  DeactivateAccountDto,
  ActivateAccountDto,
  ToggleAdvisorContractDto,
  VerifyEmailDto,
  UserInviteDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  RepairAuthUserUuidDto,
} from './dto/auth.dto';
import { IUser, IUserProfile, UserRole } from '@api/types/user.types';
import { FileInterceptor } from '@nestjs/platform-express';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { AuthenticatedRequest } from './types/auth.types';
import { InvitationVerifyEmailDto } from './dto/verify-email.dto';

type File = any;

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Post('impersonate')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
      },
    },
  })
  async impersonate(@Req() req, @Body('userId') userId: string) {
    const requesterRole = req.user.role;
    if (requesterRole !== UserRole.ADMIN) {
      throw new UnauthorizedException('Only admins can impersonate users');
    }

    // Generate a session/token for the target user
    const impersonationData = await this.authService.impersonateUser(userId);
    return impersonationData;
  }

  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({
    status: 201,
    description: 'User registered successfully',
    type: AuthResponse,
  })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    const ipAddress = extractClientIp(req);
    const userAgent = req.headers['user-agent'] || null;

    return this.authService.register(dto, { ipAddress, userAgent });
  }

  @Post('login')
  @ApiOperation({ summary: 'Login user' })
  @ApiResponse({
    status: 200,
    description: 'User logged in successfully',
    type: AuthResponse,
  })
  async login(@Body() dto: LoginDto): Promise<AuthResponse> {
    return this.authService.login(dto);
  }

  @Post('google/url')
  @ApiOperation({ summary: 'Get Google OAuth URL' })
  @ApiResponse({
    status: 200,
    description: 'Google OAuth URL generated successfully',
    schema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          example: 'https://accounts.google.com/o/oauth2/v2/auth?...',
        },
      },
    },
  })
  async getGoogleAuthUrl(
    @Body() dto: GoogleAuthUrlDto,
  ): Promise<{ url: string }> {
    return this.authService.getGoogleAuthUrl(dto);
  }

  @Get('google/callback')
  @ApiOperation({ summary: 'Handle Google OAuth callback' })
  @ApiResponse({
    status: 200,
    description: 'Google authentication successful',
    type: AuthResponse,
  })
  async handleGoogleCallback(
    @Query('access_token') access_token: string,
    @Query('role') role: UserRole,
  ): Promise<AuthResponse> {
    return this.authService.handleGoogleCallback({ access_token, role });
  }

  @Get('profile')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get user profile' })
  @ApiResponse({
    status: 200,
    description: 'User profile retrieved successfully',
    type: UserResponse,
  })
  async getProfile(@AuthUser() user: IUser): Promise<IUser> {
    return this.authService.getProfile(user.id);
  }

  @Put('profile')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update user profile' })
  @ApiResponse({
    status: 200,
    description: 'User profile updated successfully',
    type: UserResponse,
  })
  async updateProfile(
    @AuthUser() user: IUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<IUser> {
    return this.authService.updateProfile(user.id, dto);
  }

  @Post('profile/picture')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Upload profile picture' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Profile picture uploaded successfully',
    type: ProfilePictureResponse,
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadProfilePicture(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: File,
  ): Promise<ProfilePictureResponse> {
    return this.authService.uploadProfilePicture(req.user.id, file);
  }

  @Put('profile/social')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update social media links' })
  @ApiResponse({
    status: 200,
    description: 'Social media links updated successfully',
    type: UserResponse,
  })
  async updateSocialLinks(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateSocialLinksDto,
  ): Promise<IUserProfile> {
    return this.authService.updateSocialLinks(req.user.id, dto);
  }

  @Put('profile/basic')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update basic profile information' })
  @ApiResponse({
    status: 200,
    description: 'Basic information updated successfully',
    type: UserResponse,
  })
  async updateBasicInfo(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateBasicInfoDto,
  ): Promise<IUserProfile> {
    return this.authService.updateBasicInfo(req.user.id, dto);
  }

  @Put('profile/business')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update business information' })
  @ApiResponse({
    status: 200,
    description: 'Business information updated successfully',
    type: UserResponse,
  })
  async updateBusinessInfo(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateBusinessInfoDto,
  ): Promise<any> {
    return this.authService.updateBusinessInfo(req.user.id, dto);
  }

  @Get('check-username')
  @ApiOperation({ summary: 'Check if a username is available' })
  @ApiResponse({
    status: 200,
    description: 'Username availability result',
    schema: {
      type: 'object',
      properties: {
        available: { type: 'boolean' },
        message: { type: 'string' },
      },
    },
  })
  async checkUsername(@Query('username') username: string) {
    if (!username || typeof username !== 'string' || !username.trim()) {
      return {
        available: false,
        message: 'Username is required',
      };
    }
    const available = await this.authService.isUsernameAvailable(username.trim());
    return available
      ? { available: true, message: 'Username is available' }
      : { available: false, message: 'Username is already taken' };
  }

  @Put('password')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update user password' })
  @ApiResponse({
    status: 200,
    description: 'Password updated successfully',
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid current password or new password does not meet requirements',
  })
  async updatePassword(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdatePasswordDto,
  ): Promise<{ message: string }> {
    await this.authService.updatePassword(req.user.id, dto);
    return { message: 'Password updated successfully' };
  }

  @Post('deactivate')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Deactivate user account' })
  @ApiResponse({
    status: 200,
    description: 'Account deactivated successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions',
  })
  async deactivateAccount(
    @Req() req: AuthenticatedRequest,
    @Body() dto: DeactivateAccountDto,
  ): Promise<{ message: string }> {
    await this.authService.deactivateAccount(req.user, dto);
    return { message: 'Account deactivated successfully' };
  }

  @Post('activate')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Activate user account' })
  async activateAccount(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ActivateAccountDto,
  ): Promise<{ message: string }> {
    await this.authService.activateAccount(req.user, dto);
    return { message: 'Account activated successfully' };
  }

  @Delete('user/:userId')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete user completely (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'User deleted successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only admins can delete users',
  })
  async deleteUserComplete(
    @Req() req: AuthenticatedRequest,
    @Param('userId') userId: string,
  ): Promise<{ message: string }> {
    await this.usersService.delete(userId);
    return { message: 'User deleted successfully' };
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Logout user' })
  @ApiResponse({
    status: 200,
    description: 'User logged out successfully',
  })
  async logout(@Req() req: AuthenticatedRequest): Promise<{ message: string }> {
    return this.authService.logout(req.user.id);
  }

  @Post('verify-email')
  @ApiOperation({ summary: 'Verify user email address' })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully',
    type: Object,
  })
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<{ message: string }> {
    return this.authService.verifyEmail(dto);
  }

  @Post('user-invite')
  @ApiOperation({ summary: 'Verify user email address' })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully',
    type: Object,
  })
  async userInvite(@Body() dto: UserInviteDto): Promise<IUser> {
    return this.authService.userInvited(dto.userId);
  }

  @Post('accepted-invite')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email and set password' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Email verified and password set successfully',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid verification token',
  })
  async verifyEmailAndSetPassword(
    @Body() verifyEmailDto: InvitationVerifyEmailDto,
  ): Promise<void> {
    await this.authService.verifyEmailAndSetPassword(verifyEmailDto);
  }

  @Post('resend-verification')
  @ApiOperation({ summary: 'Resend verification email' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        email: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Verification email sent successfully',
    type: Object,
  })
  async resendVerification(
    @Body('email') email: string,
  ): Promise<{ message: string }> {
    return this.authService.resendVerificationEmail(email);
  }

  @Post('advisor/contract')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.FINANCE_ADVISOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Toggle advisor contract acceptance' })
  @ApiResponse({
    status: 200,
    description: 'Contract acceptance updated successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - User is not an advisor',
  })
  async toggleAdvisorContract(
    @AuthUser() user: IUser,
    @Body() dto: ToggleAdvisorContractDto,
  ): Promise<void> {
    return this.authService.toggleAdvisorContract(user.id, dto);
  }

  @Post('forgot-password')
  @ApiOperation({ summary: 'Request password reset' })
  @ApiBody({
    description: 'Email address for password reset',
    type: ForgotPasswordDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Password reset email sent successfully',
    schema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          example: 'Password reset email sent successfully',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid email or user not found',
  })
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiBody({
    description: 'Password reset data',
    type: ResetPasswordDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Password reset successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Password reset successfully' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid token or passwords do not match',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or expired token',
  })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
  ): Promise<{ message: string }> {
    return this.authService.resetPassword(dto);
  }

  @Get('validate-reset-token')
  @ApiOperation({ summary: 'Validate password reset token' })
  @ApiResponse({
    status: 200,
    description: 'Token is valid',
    schema: {
      type: 'object',
      properties: {
        valid: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Token is valid' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired token',
  })
  async validateResetToken(
    @Query('token') token: string,
  ): Promise<{ valid: boolean; message: string }> {
    return this.authService.validateResetToken(token);
  }

  @Post('complete-registration')
  @ApiOperation({ summary: 'Complete registration for invited lead' })
  @ApiBody({ type: CompleteRegistrationDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Registration completed successfully',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid token or expired',
  })
  async completeRegistration(
    @Body() dto: CompleteRegistrationDto,
    @Req() req: Request,
  ) {
    const ipAddress = extractClientIp(req);
    const userAgent = req.headers['user-agent'] || null;

    return this.authService.completeRegistration(dto.token, dto.password, {
      acceptTerms: dto.accept_terms ?? false,
      acceptPrivacyPolicy: dto.accept_privacy_policy ?? false,
      ipAddress,
      userAgent,
    });
  }

  @Post('admin/repair-auth-uuid')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Repair auth.users UUID to match existing public.users.id (admin only)',
  })
  @ApiResponse({ status: 200, description: 'Repair executed (or dry-run)' })
  async repairAuthUuid(@Body() dto: RepairAuthUserUuidDto) {
    return this.authService.repairAuthUserUuid(dto);
  }

  @Get('test')
  testEndpoint(): { message: string } {
    return { message: 'Auth routes are working' };
  }
}
