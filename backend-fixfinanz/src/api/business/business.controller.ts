import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { BusinessService } from './business.service';
import {
  CreateCompanyDto,
  UpdateCompanyDto,
  InviteEmployeeDto,
  SetCeoConsultantDto,
} from './dto/business.dto';
import { ICompany, CompanyResponse } from '@api/types/business.types';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';

@ApiTags('Business')
@Controller('business')
export class BusinessController {
  constructor(private readonly businessService: BusinessService) {}

  // Public Companies endpoints (no authentication required)
  @Get('companies')
  @ApiOperation({ summary: 'Get all companies (public)' })
  @ApiResponse({
    status: 200,
    description: 'Companies retrieved successfully',
    type: [CompanyResponse],
  })
  async getCompanies(): Promise<ICompany[]> {
    return this.businessService.getCompanies();
  }

  @Get('companies/:id')
  @ApiOperation({ summary: 'Get a specific company (public)' })
  @ApiResponse({
    status: 200,
    description: 'Company retrieved successfully',
    type: CompanyResponse,
  })
  async getCompany(@Param('id') id: string): Promise<ICompany> {
    return this.businessService.getCompany(id);
  }

  // Protected endpoints (authentication required)
  @Post('companies')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR, UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new company' })
  @ApiResponse({
    status: 201,
    description: 'Company created successfully',
    type: CompanyResponse,
  })
  async createCompany(
    @Body() dto: CreateCompanyDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ICompany> {
    return this.businessService.createCompany(req.user.id, req.user.role as UserRole, dto);
  }

  @Put('companies/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR, UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a company' })
  @ApiResponse({
    status: 200,
    description: 'Company updated successfully',
    type: CompanyResponse,
  })
  async updateCompany(
    @Param('id') id: string,
    @Body() dto: UpdateCompanyDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ICompany> {
    return this.businessService.updateCompany(id, req.user.id, req.user.role as UserRole, dto);
  }

  @Delete('companies/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR, UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete a company' })
  @ApiResponse({
    status: 200,
    description: 'Company deleted successfully',
  })
  async deleteCompany(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    return this.businessService.deleteCompany(id, req.user.id, req.user.role as UserRole);
  }

  // CEO business area
  @Get('my-companies')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get companies owned by the authenticated CEO' })
  async getMyCompanies(@Req() req: AuthenticatedRequest): Promise<ICompany[]> {
    return this.businessService.getMyCompanies(req.user.id);
  }

  @Put('ceo/consultant')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Set the CEO financial advisor and propagate to all employees',
  })
  async setCeoConsultant(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SetCeoConsultantDto,
  ): Promise<{ message: string }> {
    await this.businessService.setCeoConsultant(req.user.id, dto.consultant_id);
    return { message: 'CEO consultant assigned successfully' };
  }

  @Post('companies/:id/invite-employee')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Invite an employee user to a company (CEO only)' })
  async inviteEmployee(
    @Req() req: AuthenticatedRequest,
    @Param('id') companyId: string,
    @Body() dto: InviteEmployeeDto,
  ): Promise<{ message: string; user_id?: string; customer_id?: string } & Record<string, any>> {
    return this.businessService.inviteEmployeeToCompany(req.user.id, companyId, dto);
  }

  @Get('companies/:id/employees')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List employees for a company (CEO only)' })
  async getCompanyEmployees(
    @Req() req: AuthenticatedRequest,
    @Param('id') companyId: string,
  ) {
    return this.businessService.getCompanyEmployees(req.user.id, companyId);
  }

  @Put('companies/:id/employees/:userId')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update an invited (lead) employee contact info (CEO only)' })
  async updateEmployee(
    @Req() req: AuthenticatedRequest,
    @Param('id') companyId: string,
    @Param('userId') userId: string,
    @Body() dto: InviteEmployeeDto,
  ): Promise<{ message: string }> {
    await this.businessService.updateInvitedEmployee(req.user.id, companyId, userId, dto);
    return { message: 'Employee updated' };
  }

  @Delete('companies/:id/employees/:userId')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Remove an employee from a company (CEO only)' })
  async removeEmployee(
    @Req() req: AuthenticatedRequest,
    @Param('id') companyId: string,
    @Param('userId') userId: string,
  ): Promise<{ message: string }> {
    await this.businessService.removeEmployeeFromCompany(req.user.id, companyId, userId);
    return { message: 'Employee removed from company' };
  }
}
