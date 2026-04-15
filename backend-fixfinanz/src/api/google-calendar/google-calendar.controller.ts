import {
  Controller,
  Get,
  Query,
  UseGuards,
  BadRequestException,
  Param,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RequestWithUser } from '@api/auth/types/auth.types';
import { GoogleCalendarService } from './google-calendar.service';

@ApiTags('google-calendar')
@Controller('api/google-calendar')
export class GoogleCalendarController {
  constructor(private readonly calendarService: GoogleCalendarService) {}

  @Get('events')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ 
    summary: 'Fetch Google Calendar events for a user within a date range',
    description: 'Returns all events from the user\'s connected Google Calendar between startDate and endDate'
  })
  @ApiQuery({ name: 'userId', required: true, type: String, description: 'User UUID' })
  @ApiQuery({ name: 'startDate', required: true, type: String, description: 'ISO date string (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, type: String, description: 'ISO date string (YYYY-MM-DD)' })
  async getEvents(
    @Query('userId') userId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    if (!userId || !startDate || !endDate) {
      throw new BadRequestException('Missing required parameters: userId, startDate, endDate');
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
      throw new BadRequestException('Dates must be in YYYY-MM-DD format');
    }

    return this.calendarService.fetchEvents(userId, startDate, endDate);
  }

  @Get('appointments')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ 
    summary: 'Get merged appointments for a specific date',
    description: 'Returns both FixFinanz appointments and Google Calendar events merged for a specific date.'
  })
  @ApiQuery({ name: 'date', required: true, type: String, description: 'ISO date string (YYYY-MM-DD)' })
  async getAppointmentsForDate(
    @Req() req: RequestWithUser,
    @Query('date') date: string,
  ) {
    if (!date) {
      throw new BadRequestException('Missing required parameter: date');
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
      throw new BadRequestException('Date must be in YYYY-MM-DD format');
    }

    return this.calendarService.getAppointmentsForDate(req.user.id, date);
  }

  @Get('advisor/:advisorId/appointments')
  @ApiOperation({ 
    summary: 'Get merged appointments for an advisor on a specific date',
    description: 'Returns both FixFinanz appointments and Google Calendar events merged for a specific advisor on a specific date.'
  })
  @ApiQuery({ name: 'date', required: true, type: String, description: 'ISO date string (YYYY-MM-DD)' })
  async getAdvisorAppointmentsForDate(
    @Param('advisorId') advisorId: string,
    @Query('date') date: string,
  ) {
    if (!advisorId || !date) {
      throw new BadRequestException('Missing required parameters: advisorId, date');
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
      throw new BadRequestException('Date must be in YYYY-MM-DD format');
    }

    return this.calendarService.getAppointmentsForDate(advisorId, date);
  }

  @Get('advisor/:advisorId/events')
  @ApiOperation({ 
    summary: 'Fetch Google Calendar events for an advisor (public endpoint)',
    description: 'Public endpoint for fetching advisor availability from Google Calendar. Used for appointment booking pages.'
  })
  @ApiQuery({ name: 'startDate', required: true, type: String, description: 'ISO date string (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, type: String, description: 'ISO date string (YYYY-MM-DD)' })
  async getAdvisorEvents(
    @Param('advisorId') advisorId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    if (!advisorId || !startDate || !endDate) {
      throw new BadRequestException('Missing required parameters: advisorId, startDate, endDate');
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
      throw new BadRequestException('Dates must be in YYYY-MM-DD format');
    }

    return this.calendarService.fetchEvents(advisorId, startDate, endDate);
  }

  @Get('debug/appointments')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ 
    summary: 'Debug endpoint: Get all appointments for a specific date',
    description: 'Returns both FixFinanz appointments and Google Calendar events for a specific date. Useful for debugging scheduling conflicts.'
  })
  @ApiQuery({ name: 'userId', required: true, type: String, description: 'User UUID' })
  @ApiQuery({ name: 'date', required: true, type: String, description: 'ISO date string (YYYY-MM-DD)' })
  async debugAppointmentsForDate(
    @Query('userId') userId: string,
    @Query('date') date: string,
  ) {
    if (!userId || !date) {
      throw new BadRequestException('Missing required parameters: userId, date');
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
      throw new BadRequestException('Date must be in YYYY-MM-DD format');
    }

    return this.calendarService.getAppointmentsForDate(userId, date);
  }

  @Get('advisor/:advisorId/debug/appointments')
  @ApiOperation({ 
    summary: 'Debug endpoint: Get all appointments for an advisor on a specific date (public)',
    description: 'Public endpoint for debugging. Returns both FixFinanz and Google Calendar appointments for an advisor on a specific date.'
  })
  @ApiQuery({ name: 'date', required: true, type: String, description: 'ISO date string (YYYY-MM-DD)' })
  async debugAdvisorAppointmentsForDate(
    @Param('advisorId') advisorId: string,
    @Query('date') date: string,
  ) {
    if (!advisorId || !date) {
      throw new BadRequestException('Missing required parameters: advisorId, date');
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
      throw new BadRequestException('Date must be in YYYY-MM-DD format');
    }

    return this.calendarService.getAppointmentsForDate(advisorId, date);
  }
}
