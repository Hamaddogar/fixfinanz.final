import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  ParseUUIDPipe,
  Request,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CreateOfferSubmissionDto } from './dto/create-offer-submission.dto';
import { UpdateOfferSubmissionDto } from './dto/update-offer-submission.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { OfferSubmissionsService } from './offer-submissions.service';

@ApiTags('offer-submissions')
@Controller('offer-submissions')
@UseGuards(AuthGuard, RolesGuard)
export class OfferSubmissionsController {
  constructor(private readonly service: OfferSubmissionsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new offer submission' })
  @ApiResponse({ status: 201, description: 'Submission created successfully.' })
  async create(@Body() dto: CreateOfferSubmissionDto, @Request() req: any) {
    return this.service.create(dto, req.user.id);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get all offer submissions with pagination (admin only)',
  })
  @ApiResponse({ status: 200, description: 'Return paginated submissions.' })
  async findAll(
    @Query('page', new ParseIntPipe({ optional: true })) page: number = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit: number = 50,
  ) {
    return this.service.findAll(page, limit);
  }

  @Get('insurance-policy-templates')
  @ApiOperation({ summary: 'Get all insurance policy templates' })
  @ApiResponse({ status: 200, description: 'Return all templates.' })
  async getInsurancePolicyTemplates() {
    return this.service.getInsurancePolicyTemplates();
  }

  @Get('my')
  @ApiOperation({ summary: 'Get my own submissions (advisor)' })
  async findMy(
    @Request() req: any,
    @Query('page', new ParseIntPipe({ optional: true })) page: number = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit: number = 50,
  ) {
    return this.service.findByAdvisor(req.user.id, page, limit);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get a specific submission by ID' })
  @ApiResponse({ status: 200, description: 'Return the submission.' })
  @ApiResponse({ status: 404, description: 'Submission not found.' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a submission (admin only)' })
  @ApiResponse({ status: 200, description: 'Submission updated successfully.' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOfferSubmissionDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a submission (admin only)' })
  @ApiResponse({ status: 200, description: 'Submission deleted successfully.' })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
