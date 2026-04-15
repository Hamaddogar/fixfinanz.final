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
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { ModuleRef } from '@nestjs/core';
import { AppointmentService } from './appointment.service';
import { GoogleCalendarService } from '@api/google-calendar/google-calendar.service';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
} from './dto/appointment.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RequestWithUser } from '@api/auth/types/auth.types';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('Appointments')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
@ApiBearerAuth('access-token')
@Controller('appointments')
export class AppointmentController {
  constructor(
    private readonly appointmentService: AppointmentService,
    private readonly moduleRef: ModuleRef,
  ) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.FREE_FINANCE_ADVISOR,
    UserRole.PREMIUM_FINANCE_ADVISOR,
    UserRole.AGENCY_FINANCE_ADVISOR,
    UserRole.USER,
    UserRole.CEO,
  )
  @ApiOperation({ summary: 'Get all appointments for the authenticated user' })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'Start date for filtering appointments (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: 'End date for filtering appointments (YYYY-MM-DD)',
  })
  @ApiResponse({ status: 200, description: 'Returns all appointments' })
  async getAppointments(
    @Req() req: RequestWithUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.appointmentService.getAppointments(
      req.user.id,
      startDate,
      endDate,
    );
  }

  @Get('future')
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE_ADVISOR,
    UserRole.USER,
    UserRole.CEO,
  )
  @ApiOperation({ summary: 'Get future appointments for the authenticated user' })
  @ApiResponse({ status: 200, description: 'Returns future appointments' })
  async getFutureAppointments(@Req() req: RequestWithUser) {
    return this.appointmentService.getFutureAppointments(req.user.id);
  }

  // ✅ Add completed appointments endpoint
  @Get('completed')
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE_ADVISOR,
    UserRole.USER,
    UserRole.CEO,
  )
  @ApiOperation({ summary: 'Get completed appointments for the authenticated user' })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'Start date for filtering completed appointments (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: 'End date for filtering completed appointments (YYYY-MM-DD)',
  })
  @ApiResponse({ status: 200, description: 'Returns completed appointments' })
  async getCompletedAppointments(
    @Req() req: RequestWithUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.appointmentService.getCompletedAppointments(
      req.user.id,
      startDate,
      endDate,
    );
  }

  @Get('debug-appointments')
  @ApiOperation({ 
    summary: 'Debug: Get all appointments for a specific date',
    description: 'Returns both FixFinanz appointments and Google Calendar events for debugging'
  })
  @ApiQuery({ name: 'date', required: true, description: 'Date in YYYY-MM-DD format' })
  async debugAppointmentsForDate(
    @Req() req: RequestWithUser,
    @Query('date') date: string,
  ) {
    if (!date) {
      throw new Error('Missing required parameter: date');
    }
    
    // Dynamically get GoogleCalendarService to avoid circular dependency
    const googleCalendarService = this.moduleRef.get(GoogleCalendarService, { strict: false });
    return googleCalendarService.getAppointmentsForDate(req.user.id, date);
  }

  @Get('advisor/:advisorId')
  @ApiOperation({ summary: 'Get appointments by advisor ID' })
  @ApiResponse({ status: 200, description: 'Returns appointments for the advisor' })
  async getAppointmentsByAdvisorId(@Param('advisorId') advisorId: string) {
    console.log('=== GET ADVISOR APPOINTMENTS ===');
    console.log('Advisor ID:', advisorId);
    console.log('Request received at:', new Date().toISOString());
    const result = await this.appointmentService.getAppointmentsByAdvisorId(
      advisorId,
    );
    console.log('Number of appointments found:', result?.length || 0);
    return result;
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific appointment by ID' })
  @ApiResponse({ status: 200, description: 'Returns the appointment' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async getAppointment(@Param('id') id: string) {
    return this.appointmentService.getAppointment(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new appointment' })
  @ApiResponse({ status: 201, description: 'Appointment created successfully' })
  async createAppointment(
    @Body() createAppointmentDto: CreateAppointmentDto,
    @Req() req: RequestWithUser,
  ) {
    return this.appointmentService.createAppointment(
      createAppointmentDto,
      req.user.id,
    );
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an existing appointment' })
  @ApiResponse({ status: 200, description: 'Appointment updated successfully' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async updateAppointment(
    @Param('id') id: string,
    @Body() updateAppointmentDto: UpdateAppointmentDto,
  ) {
    return this.appointmentService.updateAppointment(id, updateAppointmentDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an appointment' })
  @ApiResponse({ status: 200, description: 'Appointment deleted successfully' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async deleteAppointment(@Param('id') id: string) {
    return this.appointmentService.deleteAppointment(id);
  }
}
