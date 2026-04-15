import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  MessageEvent,
  Post,
  Query,
  Res,
  Sse,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Observable, interval, from } from 'rxjs';
import { map, takeWhile, switchMap, take } from 'rxjs/operators';
import { Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { Public } from 'src/common/decorators/public.decorator';
import { UserRole } from '@api/types/user.types';
import { RequestWithUser } from '@api/auth/types/auth.types';
import {
  GoogleOauthExchangeDto,
  GoogleOauthUrlDto,
  LinkBusinessLocationDto,
  SelectCalendarDto,
} from './dto/google-integrations.dto';
import { GoogleIntegrationsService } from './google-integrations.service';
import { GoogleBusinessService } from './google-business.service';
import { GoogleReviewsService } from './google-reviews.service';
import { GoogleCalendarIntegrationService } from './google-calendar-integration.service';
import { GoogleCalendarService } from '@api/google-calendar/google-calendar.service';
import { AdvisorService } from '@api/advisor/advisor.service';

@ApiTags('google-integrations')
@Controller('google-integrations')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
@Roles(
  UserRole.ADMIN,
  UserRole.FINANCE_ADVISOR,
  UserRole.PREMIUM_FINANCE_ADVISOR,
  UserRole.FREE_FINANCE_ADVISOR,
  UserRole.AGENCY_FINANCE_ADVISOR,
)
export class GoogleIntegrationsController {
  constructor(
    private readonly integrations: GoogleIntegrationsService,
    private readonly business: GoogleBusinessService,
    private readonly reviews: GoogleReviewsService,
    private readonly calendar: GoogleCalendarIntegrationService,
    private readonly googleCalendarService: GoogleCalendarService,
    private readonly advisorService: AdvisorService,
  ) {}

  @Post('oauth/url')
  @ApiOperation({ summary: 'Get Google OAuth consent URL for connecting account' })
  async getOauthUrl(@Req() req: RequestWithUser, @Body() dto: GoogleOauthUrlDto) {
    return this.integrations.getOauthUrl(req.user.id, dto.returnPath);
  }

  @Post('oauth/exchange')
  @ApiOperation({ summary: 'Exchange Google OAuth code for refresh token and store connection' })
  async exchangeCode(
    @Req() req: RequestWithUser,
    @Body() dto: GoogleOauthExchangeDto,
  ) {
    return this.integrations.exchangeCode(req.user.id, dto.code, dto.state);
  }

  @Get('status')
  @ApiOperation({ summary: 'Get current Google integration connection status' })
  async status(@Req() req: RequestWithUser) {
    return this.integrations.getStatus(req.user.id);
  }

  @Post('disconnect')
  @ApiOperation({ summary: 'Disconnect Google integration and remove stored tokens' })
  async disconnect(@Req() req: RequestWithUser) {
    return this.integrations.disconnect(req.user.id);
  }

  // Business profile
  @Get('business/locations')
  @ApiOperation({ summary: 'List verified business locations (OWNER/ADMIN) for connected Google user' })
  async listBusinessLocations(@Req() req: RequestWithUser) {
    return this.business.listEligibleLocations(req.user.id);
  }

  @Post('business/link')
  @ApiOperation({ summary: 'Link a specific verified office/location to FixFinanz profile' })
  async linkBusiness(@Req() req: RequestWithUser, @Body() dto: LinkBusinessLocationDto) {
    return this.business.linkLocation(req.user.id, dto.location_name, dto.place_id, dto.title);
  }

  @Post('business/unlink')
  @ApiOperation({ summary: 'Unlink currently linked office/location' })
  async unlinkBusiness(@Req() req: RequestWithUser) {
    return this.business.unlinkLocation(req.user.id);
  }

  // Reviews
  @Post('reviews/import-now')
  @HttpCode(202)
  @ApiOperation({ summary: 'Kick off a background Google review import for the linked office' })
  @ApiResponse({ status: 202, description: 'Import started in the background. Poll /reviews/import-status for progress.' })
  async importReviewsNow(@Req() req: RequestWithUser) {
    return this.reviews.startImportForUser(req.user.id);
  }

  @Get('reviews/import-status')
  @ApiOperation({ summary: 'Poll the status of a background review import' })
  async importReviewsStatus(@Req() req: RequestWithUser) {
    return this.reviews.getImportStatus(req.user.id);
  }

  @Sse('reviews/import-stream')
  @ApiOperation({ summary: 'SSE stream that sends a single event when a background review import finishes' })
  importReviewsStream(@Req() req: RequestWithUser): Observable<MessageEvent> {
    const userId = req.user.id;
    // Poll internal status every 3 s; emit one event when done/error then complete.
    return interval(3_000).pipe(
      map(() => this.reviews.getImportStatus(userId)),
      takeWhile((s) => s.status === 'running' || s.status === 'idle', true),
      map((s): MessageEvent => ({
        data: JSON.stringify(s),
        type: s.status === 'done' ? 'done' : s.status === 'error' ? 'error' : 'progress',
      })),
    );
  }

  @Get('reviews/stats')
  @ApiOperation({ summary: 'Get Google reviews stats for linked office' })
  async reviewStats(@Req() req: RequestWithUser) {
    return this.reviews.getStats(req.user.id);
  }

  // Calendar
  @Get('public/calendar/events')
  @Public()
  @ApiOperation({
    summary: 'Fetch Google Calendar availability for a public advisor',
    description: 'Returns booked time slots ONLY (no event details). Safe for public booking pages.'
  })
  @ApiQuery({ name: 'advisor_id', required: true, type: String, description: 'Advisor UUID' })
  @ApiQuery({ name: 'start_date', required: true, type: String, description: 'ISO date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'end_date', required: true, type: String, description: 'ISO date (YYYY-MM-DD)' })
  async getPublicAdvisorCalendarEvents(
    @Query('advisor_id') advisorId?: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    if (!advisorId || !startDate || !endDate) {
      throw new BadRequestException('advisor_id, start_date, and end_date are required');
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
      throw new BadRequestException('Dates must be in YYYY-MM-DD format');
    }

    try {
      const advisor = await this.advisorService.findOne(advisorId);
      if (!advisor || !advisor.is_visible) {
        return { bookedSlots: [] };
      }
      return this.googleCalendarService.getPublicCalendarAvailability(advisor.user_id, startDate, endDate);
    } catch (error) {
      return { bookedSlots: [] };
    }
  }

  @Get('calendar/list')
  @ApiOperation({ summary: 'List Google calendars for connected user' })
  async listCalendars(@Req() req: RequestWithUser) {
    return this.calendar.listCalendars(req.user.id);
  }

  @Get('calendar/events')
  @ApiOperation({
    summary: 'Fetch Google Calendar events for a user',
    description: 'Returns Google Calendar events for a specific user within a date range'
  })
  @ApiQuery({ name: 'advisor_id', required: false, type: String })
  @ApiQuery({ name: 'user_id', required: false, type: String })
  @ApiQuery({ name: 'start_date', required: true, type: String })
  @ApiQuery({ name: 'end_date', required: true, type: String })
  async getCalendarEvents(
    @Req() req: RequestWithUser,
    @Query('advisor_id') advisorId?: string,
    @Query('user_id') userId?: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    const targetUserId = advisorId || userId || req.user.id;
    
    if (!startDate || !endDate) {
      throw new BadRequestException('start_date and end_date are required');
    }

    return this.googleCalendarService.fetchEvents(targetUserId, startDate, endDate);
  }

  @Post('calendar/select')
  @ApiOperation({ summary: 'Select which Google calendar should receive FixFinanz appointments' })
  async selectCalendar(@Req() req: RequestWithUser, @Body() dto: SelectCalendarDto) {
    return this.calendar.selectCalendar(req.user.id, dto.calendar_id);
  }

  @Post('calendar/disconnect')
  @ApiOperation({ summary: 'Disconnect Google calendar (keeps OAuth connection unless also disconnected)' })
  async disconnectCalendar(@Req() req: RequestWithUser) {
    return this.calendar.disconnectCalendar(req.user.id);
  }
}
