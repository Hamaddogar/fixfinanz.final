import {
  Controller,
  Get,
  Put,
  UseGuards,
  Body,
  Req,
  Post,
  Param,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { CalendarSettingsService } from './calendar-settings.service';
import {
  UpdateCalendarSettingsDto,
  CalendarSettingsResponse,
} from './dto/calendar-settings.dto';
import {
  ICalendarSettings,
  ICalendarSettingsResponse,
} from '@api/types/calendar-settings.types';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';

@ApiTags('Calendar Settings')
@Controller('calendar-settings')
export class CalendarSettingsController {
  constructor(
    private readonly calendarSettingsService: CalendarSettingsService,
  ) {}

  @Post('initialize')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Initialize user calendar settings' })
  @ApiResponse({
    status: 201,
    description: 'Calendar settings initialized successfully',
    type: CalendarSettingsResponse,
  })
  @ApiResponse({
    status: 409,
    description: 'Calendar settings already exist for this user',
  })
  async initializeSettings(
    @Req() req: AuthenticatedRequest,
  ): Promise<ICalendarSettings> {
    return this.calendarSettingsService.initializeSettings(req.user.id);
  }

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get user calendar settings' })
  @ApiResponse({
    status: 200,
    description: 'Calendar settings retrieved successfully',
    type: CalendarSettingsResponse,
  })
  @ApiResponse({
    status: 404,
    description: 'Calendar settings not found',
  })
  async getSettings(
    @Req() req: AuthenticatedRequest,
  ): Promise<ICalendarSettings> {
    return this.calendarSettingsService.getSettings(req.user.id);
  }

  @Get(':userId')
  @ApiOperation({ summary: 'Get user calendar settings' })
  @ApiResponse({
    status: 200,
    description: 'Calendar settings retrieved successfully',
    type: CalendarSettingsResponse,
  })
  @ApiResponse({
    status: 404,
    description: 'Calendar settings not found',
  })
  async getSettingsByUserId(
    @Param('userId') userId: string,
  ): Promise<ICalendarSettingsResponse> {
    return this.calendarSettingsService.getUserSettings(userId);
  }

  @Put()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update user calendar settings' })
  @ApiResponse({
    status: 200,
    description: 'Calendar settings updated successfully',
    type: CalendarSettingsResponse,
  })
  @ApiResponse({
    status: 404,
    description: 'Calendar settings not found',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        consultation_color: { type: 'string' },
        online_event_color: { type: 'string' },
        profile_booking_color: { type: 'string' },
        appointment_duration: { type: 'number' },
        reminder_email_minutes: { type: 'number' },
        google_calendar_id: { type: 'string' },
        weekly_schedule: { type: 'array' },
      },
    },
  })
  async updateSettings(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateCalendarSettingsDto,
  ): Promise<ICalendarSettings> {
    return this.calendarSettingsService.updateSettings(req.user.id, dto);
  }
}
