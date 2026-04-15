import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdvisorSocialService } from './advisor-social.service';
import { CreateAdvisorSocialDto } from './dto/create-advisor-social.dto';
import { UpdateAdvisorSocialDto } from './dto/update-advisor-social.dto';
import { AdvisorSocialResponseDto } from './dto/advisor-social-response.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { AuthUser } from '@api/auth/decorators/auth-user.decorator';
import { IUser } from '@api/types/user.types';

@ApiTags('Advisor Social')
@Controller('advisor-social')
export class AdvisorSocialController {
  constructor(private readonly advisorSocialService: AdvisorSocialService) {}

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new advisor social profile' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The social profile has been successfully created.',
    type: AdvisorSocialResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'A social profile with this information already exists.',
  })
  create(
    @Body() createAdvisorSocialDto: CreateAdvisorSocialDto,
  ): Promise<AdvisorSocialResponseDto> {
    return this.advisorSocialService.create(createAdvisorSocialDto);
  }

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all advisor social profiles' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return all social profiles.',
    type: [AdvisorSocialResponseDto],
  })
  findAll(): Promise<AdvisorSocialResponseDto[]> {
    return this.advisorSocialService.findAll();
  }

  @Get('profile')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  // @Roles(UserRole.FINANCE_ADVISOR, UserRole.ADMIN) // Temporarily disabled for debugging
  @ApiOperation({ summary: "Get the current user's social profile" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the social profile.',
    type: AdvisorSocialResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Social profile not found.',
  })
  findMyProfile(@AuthUser() user: IUser): Promise<AdvisorSocialResponseDto> {
    console.log('User accessing social profile:', {
      id: user.id,
      role: user.role,
    });
    return this.advisorSocialService.findByUserId(user.id);
  }

  @Put('profile')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  // @Roles(UserRole.FINANCE_ADVISOR, UserRole.ADMIN) // Temporarily disabled for debugging
  @ApiOperation({ summary: "Update the current user's social profile" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The social profile has been successfully updated.',
    type: AdvisorSocialResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The social profile has been successfully created.',
    type: AdvisorSocialResponseDto,
  })
  async updateMyProfile(
    @AuthUser() user: IUser,
    @Body() updateAdvisorSocialDto: UpdateAdvisorSocialDto,
  ): Promise<AdvisorSocialResponseDto> {
    console.log('User updating social profile:', {
      id: user.id,
      role: user.role,
      data: updateAdvisorSocialDto,
    });
    return this.advisorSocialService.upsertByUserId(
      user.id,
      updateAdvisorSocialDto,
    );
  }

  // PUBLIC ROUTES (must come before generic :id route)
  @Get('public/:userId')
  @ApiOperation({
    summary:
      'Get a public social profile by user ID (no authentication required)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the public social profile.',
    type: AdvisorSocialResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Social profile not found.',
  })
  async findPublicByUserId(
    @Param('userId') userId: string,
  ): Promise<AdvisorSocialResponseDto | null> {
    try {
      return await this.advisorSocialService.findByUserId(userId);
    } catch (error) {
      // If not found, return empty social profile instead of throwing error
      if (error instanceof NotFoundException) {
        return {
          id: '',
          user_id: userId,
          facebook_url: '',
          instagram_url: '',
          linkedin_url: '',
          twitter_url: '',
          tiktok_url: '',
          created_at: '',
          updated_at: '',
        };
      }
      throw error;
    }
  }

  // AUTHENTICATED ROUTES
  @Get(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get a social profile by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the social profile.',
    type: AdvisorSocialResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Social profile not found.',
  })
  findOne(@Param('id') id: string): Promise<AdvisorSocialResponseDto> {
    return this.advisorSocialService.findOne(id);
  }

  @Get('user/:userId')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get a social profile by user ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the social profile.',
    type: AdvisorSocialResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Social profile not found.',
  })
  findByUserId(
    @Param('userId') userId: string,
  ): Promise<AdvisorSocialResponseDto> {
    return this.advisorSocialService.findByUserId(userId);
  }

  @Put(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a social profile' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The social profile has been successfully updated.',
    type: AdvisorSocialResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Social profile not found.',
  })
  update(
    @Param('id') id: string,
    @Body() updateAdvisorSocialDto: UpdateAdvisorSocialDto,
  ): Promise<AdvisorSocialResponseDto> {
    return this.advisorSocialService.update(id, updateAdvisorSocialDto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a social profile' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The social profile has been successfully deleted.',
  })
  remove(@Param('id') id: string): Promise<void> {
    return this.advisorSocialService.remove(id);
  }

  @Delete('user/:userId')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a social profile by user ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The social profile has been successfully deleted.',
  })
  removeByUserId(@Param('userId') userId: string): Promise<void> {
    return this.advisorSocialService.removeByUserId(userId);
  }
}
