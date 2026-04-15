import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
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
import { MeetingsService } from './meetings.service';
import {
  CreateMeetingDto,
  UpdateMeetingDto,
  MeetingResponse,
} from './dto/meeting.dto';
import { IMeeting } from '@api/types/meeting.types';
import { UserRole } from '@api/types/user.types';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';

@ApiTags('Meetings')
@Controller('meetings')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
@ApiBearerAuth('access-token')
export class MeetingsController {
  constructor(private readonly meetingsService: MeetingsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new meeting (Admin and Finance Advisor only)',
  })
  @ApiResponse({
    status: 201,
    description: 'Meeting created successfully',
    type: MeetingResponse,
  })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden - Only admins and finance advisors can create meetings',
  })
  async createMeeting(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateMeetingDto,
  ): Promise<IMeeting> {
    return this.meetingsService.createMeeting(req.user.id, req.user.role, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all meetings (Admin sees all, Finance Advisor sees own)',
  })
  @ApiResponse({
    status: 200,
    description: 'Meetings retrieved successfully',
    type: [MeetingResponse],
  })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden - Only admins and finance advisors can view meetings',
  })
  async getMeetings(@Req() req: AuthenticatedRequest): Promise<IMeeting[]> {
    return this.meetingsService.getMeetings(req.user.id, req.user.role);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a specific meeting (Admin and Finance Advisor only)',
  })
  @ApiResponse({
    status: 200,
    description: 'Meeting retrieved successfully',
    type: MeetingResponse,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions or not your meeting',
  })
  async getMeeting(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<IMeeting> {
    return this.meetingsService.getMeeting(req.user.id, req.user.role, id);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Update a meeting (Admin and Finance Advisor only)',
  })
  @ApiResponse({
    status: 200,
    description: 'Meeting updated successfully',
    type: MeetingResponse,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions or not your meeting',
  })
  async updateMeeting(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateMeetingDto,
  ): Promise<IMeeting> {
    return this.meetingsService.updateMeeting(
      req.user.id,
      req.user.role,
      id,
      dto,
    );
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a meeting (Admin and Finance Advisor only)',
  })
  @ApiResponse({
    status: 200,
    description: 'Meeting deleted successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions or not your meeting',
  })
  async deleteMeeting(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<{ message: string }> {
    await this.meetingsService.deleteMeeting(req.user.id, req.user.role, id);
    return { message: 'Meeting deleted successfully' };
  }
}
