import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { HubSpotService } from './hubspot.service';
import { ContactDto, AppointmentDto, DateRangeDto } from './dto/hubspot.dto';

@ApiTags('HubSpot')
@Controller('hubspot')
export class HubSpotController {
  constructor(private readonly hubspotService: HubSpotService) {}

  @Get('contacts')
  @ApiOperation({ summary: 'Get contacts from HubSpot' })
  @ApiResponse({ status: 200, description: 'Returns contacts from HubSpot' })
  async getContacts() {
    return this.hubspotService.getContacts();
  }

  @Post('contacts/date-range')
  @ApiOperation({ summary: 'Get contacts by date range' })
  @ApiResponse({
    status: 200,
    description: 'Returns contacts from HubSpot filtered by date range',
  })
  async getContactsByDateRange(@Body() dateRange: DateRangeDto) {
    return this.hubspotService.getContactsByDateRange(
      dateRange.startDate,
      dateRange.endDate,
    );
  }

  @Get('users')
  @ApiOperation({ summary: 'Get users/owners from HubSpot' })
  @ApiResponse({
    status: 200,
    description: 'Returns users/owners from HubSpot',
  })
  async getUsers() {
    return this.hubspotService.getUsers();
  }

  @Get('engagements')
  @ApiOperation({ summary: 'Get engagements from HubSpot' })
  @ApiResponse({ status: 200, description: 'Returns engagements from HubSpot' })
  async getAllEngagements(
    @Query('limit') limit = 100,
    @Query('timestamp') timestamp?: string,
    @Query('offset') offset?: string,
  ) {
    return this.hubspotService.getAllEngagements(
      limit,
      timestamp ? parseInt(timestamp) : undefined,
      null,
      offset ? parseInt(offset) : undefined,
    );
  }

  @Post('engagements/date-range')
  @ApiOperation({ summary: 'Get engagements by date range' })
  @ApiResponse({
    status: 200,
    description: 'Returns engagements from HubSpot filtered by date range',
  })
  async getEngagementsArray(
    @Query('limit') limit = 100,
    @Body() dateRange: DateRangeDto,
  ) {
    return this.hubspotService.getEngagementsArray(
      limit,
      dateRange.startDate,
      dateRange.endDate,
    );
  }

  @Get('contacts/all')
  @ApiOperation({ summary: 'Get all contacts from HubSpot' })
  @ApiResponse({
    status: 200,
    description: 'Returns all contacts from HubSpot',
  })
  async getAllContacts(@Query('after') after?: string) {
    return this.hubspotService.getAllContacts(after || undefined);
  }

  @Get('contacts/:id')
  @ApiOperation({ summary: 'Get contact by ID' })
  @ApiResponse({ status: 200, description: 'Returns contact by ID' })
  async getContactById(@Param('id') id: string) {
    return this.hubspotService.getContactById(id);
  }

  @Get('contacts/:id/with-owner')
  @ApiOperation({ summary: 'Get contact with owner details' })
  @ApiResponse({
    status: 200,
    description: 'Returns contact with owner details',
  })
  async getContactWithOwner(@Param('id') id: string) {
    return this.hubspotService.getContactWithOwner(id);
  }

  @Get('contacts/email/:email')
  @ApiOperation({ summary: 'Find contact by email' })
  @ApiResponse({ status: 200, description: 'Returns contact by email' })
  async findContactByEmail(@Param('email') email: string) {
    return this.hubspotService.findContactByEmail(email);
  }

  @Post('contacts')
  @ApiOperation({ summary: 'Create a new contact' })
  @ApiResponse({ status: 201, description: 'Contact created successfully' })
  async createContact(@Body() contactData: ContactDto) {
    return this.hubspotService.createContact(contactData);
  }

  @Get('appointments')
  @ApiOperation({ summary: 'Get appointments from HubSpot' })
  @ApiResponse({
    status: 200,
    description: 'Returns appointments from HubSpot',
  })
  async getAppointments() {
    return this.hubspotService.getAppointments();
  }

  @Post('appointments')
  @ApiOperation({ summary: 'Create a new appointment' })
  @ApiResponse({ status: 201, description: 'Appointment created successfully' })
  async createAppointment(
    @Body() appointmentData: AppointmentDto,
    @Query('type') type = 'MEETING',
  ) {
    return this.hubspotService.createAppointment(appointmentData, type);
  }
}
