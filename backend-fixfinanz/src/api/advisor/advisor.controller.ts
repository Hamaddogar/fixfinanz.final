import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpStatus,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';
import { AdvisorService } from './advisor.service';
import { CreateAdvisorDto } from './dto/create-advisor.dto';
import { UpdateAdvisorDto } from './dto/update-advisor.dto';
import { AdvisorResponseDto } from './dto/advisor-response.dto';
import { AcceptAdvisorContractDto } from './dto/accept-advisor-contract.dto';
import { Request } from 'express';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { AuthUser } from '@api/auth/decorators/auth-user.decorator';
import { IUser } from '@api/types/user.types';

@ApiTags('Advisors')
@Controller('advisors')
export class AdvisorController {
  constructor(private readonly advisorService: AdvisorService) {}

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new advisor' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The advisor has been successfully created.',
    type: AdvisorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'An advisor with this information already exists.',
  })
  create(
    @Body() createAdvisorDto: CreateAdvisorDto,
  ): Promise<AdvisorResponseDto> {
    return this.advisorService.create(createAdvisorDto);
  }

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get all advisors' })
  @ApiQuery({ name: 'isVisible', required: false, type: Boolean })
  @ApiQuery({ name: 'companyId', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return all advisors.',
  })
  findAll(
    @Query('isVisible') isVisible?: string | boolean,
    @Query('companyId') companyId?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.advisorService.findAll(
      isVisible !== undefined
        ? isVisible === true || isVisible === 'true'
        : undefined,
      companyId,
      limit ? parseInt(limit.toString(), 10) : 10,
      offset ? parseInt(offset.toString(), 10) : 0,
    );
  }

  // PUBLIC ROUTES (No authentication required)
  @Get('public/count')
  @ApiOperation({ summary: 'Get count of approved financial advisors (Public)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return total count of approved financial advisors.',
  })
  getPublicAdvisorsCount() {
    return this.advisorService.getPublicAdvisorsCount();
  }

  @Get('public')
  @ApiOperation({ summary: 'Get approved financial advisors (Public)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'companyId', required: false, type: String })
  @ApiQuery({ name: 'serviceCategoryId', required: false, type: String })
  @ApiQuery({ name: 'minRating', required: false, type: Number })
  @ApiQuery({ name: 'location', required: false, type: String })
  @ApiQuery({ name: 'name', required: false, type: String })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return paginated list of approved financial advisors.',
  })
  findPublicAdvisors(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('companyId') companyId?: string,
    @Query('serviceCategoryId') serviceCategoryId?: string,
    @Query('minRating') minRating?: number,
    @Query('location') location?: string,
    @Query('name') name?: string,
  ) {
    return this.advisorService.findPublicAdvisors({
      page: page ? parseInt(page.toString(), 10) : 1,
      limit: limit ? parseInt(limit.toString(), 10) : 10,
      companyId,
      serviceCategoryId,
      minRating: minRating ? parseFloat(minRating.toString()) : undefined,
      location,
      name,
    });
  }

  @Get('public/:id')
  @ApiOperation({
    summary: 'Get approved financial advisor profile by user ID (Public)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the approved financial advisor profile.',
    type: AdvisorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Approved financial advisor not found.',
  })
  findPublicAdvisorProfile(
    @Param('id') id: string,
  ): Promise<AdvisorResponseDto> {
    return this.advisorService.findPublicAdvisorProfile(id);
  }

  // AUTHENTICATED ROUTES
  @Get('profile')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: "Get the current user's advisor profile" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the advisor profile.',
    type: AdvisorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Advisor profile not found.',
  })
  findMyProfile(@AuthUser() user: IUser): Promise<AdvisorResponseDto> {
    return this.advisorService.findByUserId(user.id);
  }

  @Put('profile')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: "Update the current user's advisor profile" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The advisor profile has been successfully updated.',
    type: AdvisorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Advisor profile not found.',
  })
  updateMyProfile(
    @AuthUser() user: IUser,
    @Body() updateAdvisorDto: UpdateAdvisorDto,
  ): Promise<AdvisorResponseDto> {
    return this.advisorService.updateByUserId(user.id, updateAdvisorDto);
  }

  @Get(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get an advisor by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the advisor.',
    type: AdvisorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Advisor not found.',
  })
  findOne(@Param('id') id: string): Promise<AdvisorResponseDto> {
    return this.advisorService.findOne(id);
  }

  @Get(':id/stats')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE_ADVISOR,
    UserRole.PREMIUM_FINANCE_ADVISOR,
    UserRole.FREE_FINANCE_ADVISOR,
    UserRole.AGENCY_FINANCE_ADVISOR,
    UserRole.MANAGER,
    UserRole.CO_ADMIN,
  )
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Get advisor stats (ratings + assigned customers)',
    description:
      'Used by the advisor dashboard. Accepts either advisors.id OR the advisor user_id.',
  })
  async getAdvisorStats(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.advisorService.getAdvisorStatsByAdvisorOrUserId(
      id,
      page ? Number(page) : 1,
      limit ? Number(limit) : 10,
    );
  }

  @Get('user/:userId')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get an advisor by user ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the advisor.',
    type: AdvisorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Advisor not found.',
  })
  findByUserId(@Param('userId') userId: string): Promise<AdvisorResponseDto> {
    return this.advisorService.findByUserId(userId);
  }

  @Put(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an advisor' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The advisor has been successfully updated.',
    type: AdvisorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Advisor not found.',
  })
  update(
    @Param('id') id: string,
    @Body() updateAdvisorDto: UpdateAdvisorDto,
  ): Promise<AdvisorResponseDto> {
    return this.advisorService.update(id, updateAdvisorDto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an advisor' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The advisor has been successfully deleted.',
  })
  remove(@Param('id') id: string): Promise<void> {
    return this.advisorService.remove(id);
  }

  @Post('contract/accept')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(
    UserRole.FINANCE_ADVISOR,
    UserRole.PREMIUM_FINANCE_ADVISOR,
    UserRole.FREE_FINANCE_ADVISOR,
    UserRole.AGENCY_FINANCE_ADVISOR,
    UserRole.ADMIN,
  )
  @ApiOperation({ summary: 'Accept advisor contract' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Contract accepted successfully.',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        contract_accepted_at: { type: 'string' },
        message: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Advisor not found.',
  })
  acceptContract(
    @AuthUser() user: IUser,
    @Body() dto: AcceptAdvisorContractDto,
    @Req() req: Request,
  ): Promise<{
    success: boolean;
    contract_accepted_at: string;
    message: string;
  }> {
    // Try to respect X-Forwarded-For if behind proxy, fallback to req.ip
    const forwardedFor = req.headers['x-forwarded-for'];
    const ipAddress = Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : forwardedFor?.split(',')[0]?.trim() || req.ip;

    return this.advisorService.acceptContract(user.id, dto, ipAddress);
  }

  @Get('contract/status')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @Roles(
    UserRole.FINANCE_ADVISOR,
    UserRole.PREMIUM_FINANCE_ADVISOR,
    UserRole.FREE_FINANCE_ADVISOR,
    UserRole.AGENCY_FINANCE_ADVISOR,
    UserRole.ADMIN,
  )
  @ApiOperation({ summary: 'Check if advisor has accepted contract' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return contract acceptance status.',
    schema: {
      type: 'object',
      properties: {
        accepted: { type: 'boolean' },
        contract_accepted_at: { type: 'string', nullable: true },
      },
    },
  })
  checkContractStatus(@AuthUser() user: IUser): Promise<{
    accepted: boolean;
    contract_accepted_at: string | null;
  }> {
    return this.advisorService.hasAcceptedContract(user.id);
  }
}
