import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { AuthUser } from '@api/auth/decorators/auth-user.decorator';
import { MetaService } from './meta.service';
import { MetaAuthDto } from './dto/meta-auth.dto';
import { CampaignQueryDto } from './dto/campaign-query.dto';
import { CampaignsResponseDto } from './dto/campaign-response.dto';

@ApiTags('Meta')
@Controller('meta')
@UseGuards(AuthGuard, RolesGuard)
@Roles(
  UserRole.ADMIN,
  UserRole.FINANCE_ADVISOR,
  UserRole.PREMIUM_FINANCE_ADVISOR,
  UserRole.FREE_FINANCE_ADVISOR,
  UserRole.AGENCY_FINANCE_ADVISOR,
)
@ApiBearerAuth('access-token')
export class MetaController {
  constructor(private readonly metaService: MetaService) {}

  @Post('campaigns')
  @ApiOperation({
    summary: 'Get Facebook ad campaigns',
    description:
      'Retrieve ad campaigns data from Facebook Marketing API. Requires a valid Facebook access token and ad account ID.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Campaigns retrieved successfully',
    type: CampaignsResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Unauthorized - Invalid or expired token',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Bad Request - Missing required parameters or invalid request',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Forbidden - User does not have required permissions',
  })
  async getCampaigns(
    @AuthUser('sub') userId: string,
    @Body() authDto: MetaAuthDto,
    @Query() queryDto: CampaignQueryDto,
  ): Promise<CampaignsResponseDto> {
    return this.metaService.getCampaigns(authDto.accessToken, queryDto);
  }

  @Post('validate-token')
  @ApiOperation({
    summary: 'Validate Facebook access token',
    description:
      'Check if the provided Facebook access token is valid and has the necessary permissions.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Token validation result',
    schema: {
      type: 'object',
      properties: {
        isValid: { type: 'boolean' },
      },
    },
  })
  async validateToken(
    @Body() authDto: MetaAuthDto,
  ): Promise<{ isValid: boolean }> {
    const isValid = await this.metaService.validateToken(authDto.accessToken);
    return { isValid };
  }
}
