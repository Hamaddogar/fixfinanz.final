import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
  Param,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';
import { UserRole } from '@api/types/user.types';
import { InsurancePolicyTemplatesService } from './insurance-policy-templates.service';
import { CreateInsurancePolicyTemplateDto } from './dto/create-insurance-policy-template.dto';
import { UpdateInsurancePolicyTemplateDto } from './dto/update-insurance-policy-template.dto';
import { InsurancePolicyTemplateResponse } from '@api/types/insurance-policy-template.types';

@ApiTags('Insurance Policy Templates')
@Controller('insurance-policy-templates')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class InsurancePolicyTemplatesController {
  constructor(
    private readonly templatesService: InsurancePolicyTemplatesService,
  ) {}

  @Get()
  @Roles(UserRole.USER, UserRole.CEO, UserRole.ADMIN, UserRole.CO_ADMIN)
  @ApiOperation({ summary: 'List insurance policy templates visible to the user' })
  @ApiResponse({
    status: 200,
    description: 'Templates list',
    type: [InsurancePolicyTemplateResponse],
  })
  async list(@Req() req: AuthenticatedRequest) {
    return this.templatesService.listVisibleTemplatesForUser(
      req.user.id,
      req.user.role,
    );
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.CO_ADMIN)
  @ApiOperation({ summary: 'Create a new insurance policy template (admin only)' })
  @ApiResponse({
    status: 201,
    description: 'Template created',
    type: InsurancePolicyTemplateResponse,
  })
  async create(
    @Body() dto: CreateInsurancePolicyTemplateDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.templatesService.createTemplate(req.user.id, req.user.role, dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.CO_ADMIN)
  @ApiOperation({ summary: 'Update an insurance policy template (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Template updated',
    type: InsurancePolicyTemplateResponse,
  })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateInsurancePolicyTemplateDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.templatesService.updateTemplate(id, req.user.id, req.user.role, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.CO_ADMIN)
  @ApiOperation({ summary: 'Delete an insurance policy template (soft delete)' })
  @ApiResponse({
    status: 200,
    description: 'Template deleted',
  })
  async remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    await this.templatesService.deleteTemplate(id, req.user.id, req.user.role);
    return { message: 'deleted' };
  }
}
