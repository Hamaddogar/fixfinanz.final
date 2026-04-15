import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SetMetadata } from '@nestjs/common';

import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';

import {
  ActivateSurveyFormDto,
  CreateCeoFormDto,
  CreateSurveyDto,
  SubmitSurveyDto,
  UpdateCeoFormDto,
  UpdateSurveyStatusDto,
} from './dto/teampro.dto';
import { TeamProService } from './teampro.service';

const Public = () => SetMetadata('isPublic', true);

@ApiTags('TeamPro')
@Controller('teampro')
export class TeamProController {
  constructor(private readonly teamProService: TeamProService) {}

  // ----------------- CEO FORMS -----------------

  @Post('forms')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a CEO survey form' })
  createForm(@Req() req: AuthenticatedRequest, @Body() dto: CreateCeoFormDto) {
    return this.teamProService.createForm(req.user.id, dto);
  }

  @Get('forms')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List CEO survey forms' })
  @ApiQuery({ name: 'companyId', required: false })
  listForms(@Req() req: AuthenticatedRequest, @Query('companyId') companyId?: string) {
    return this.teamProService.listForms(req.user.id, companyId);
  }

  @Get('forms/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get a CEO form by id' })
  @ApiParam({ name: 'id' })
  getForm(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.teamProService.getForm(req.user.id, id);
  }

  @Put('forms/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a CEO form' })
  updateForm(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateCeoFormDto,
  ) {
    return this.teamProService.updateForm(req.user.id, id, dto);
  }

  @Delete('forms/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete a CEO form' })
  deleteForm(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.teamProService.deleteForm(req.user.id, id);
  }

  // ----------------- CEO SURVEYS -----------------

  @Post('surveys')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a monthly survey from a form' })
  createSurvey(@Req() req: AuthenticatedRequest, @Body() dto: CreateSurveyDto) {
    return this.teamProService.createSurvey(req.user.id, dto);
  }

  @Get('surveys')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List CEO surveys' })
  @ApiQuery({ name: 'companyId', required: false })
  listSurveys(@Req() req: AuthenticatedRequest, @Query('companyId') companyId?: string) {
    return this.teamProService.listSurveys(req.user.id, companyId);
  }

  @Post('surveys/activate-form')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Activate a form for the current month (keeps the same public token/link)' })
  activateFormForCurrentMonth(@Req() req: AuthenticatedRequest, @Body() dto: ActivateSurveyFormDto) {
    return this.teamProService.activateFormForCurrentMonth(req.user.id, dto.company_id, dto.form_id);
  }

  @Get('surveys/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get survey by id' })
  getSurvey(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.teamProService.getSurvey(req.user.id, id);
  }

  @Patch('surveys/:id/status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update survey status (active/closed)' })
  updateSurveyStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateSurveyStatusDto,
  ) {
    return this.teamProService.updateSurveyStatus(req.user.id, id, dto);
  }

  @Get('surveys/:id/results')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get survey results (CEO only)' })
  getSurveyResults(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.teamProService.getSurveyResults(req.user.id, id);
  }

  @Delete('surveys/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.CEO)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete a survey (and results)' })
  deleteSurvey(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.teamProService.deleteSurvey(req.user.id, id);
  }

  // ----------------- PUBLIC BY TOKEN -----------------

  @Get('surveys/public/:token')
  @Public()
  @ApiOperation({ summary: 'Get survey by token (public)' })
  getPublicSurvey(@Param('token') token: string) {
    return this.teamProService.getPublicSurveyByToken(token);
  }

  @Post('surveys/public/:token/submit')
  @Public()
  @ApiOperation({ summary: 'Submit survey by token (public/anonymous, deduped by respondent_key)' })
  submitPublicSurvey(@Param('token') token: string, @Body() dto: SubmitSurveyDto) {
    return this.teamProService.submitSurveyByToken(token, dto);
  }
}
