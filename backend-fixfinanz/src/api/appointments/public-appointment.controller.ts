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
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { PublicAppointmentService } from './public-appointment.service';
import { CreatePublicAppointmentDto } from './dto/public-appointment.dto';

@ApiTags('Appointments')
@Controller('public-appointments')
export class PublicAppointmentController {
  constructor(private readonly publicAppointmentService: PublicAppointmentService) { }

  @Get('advisor/:advisorId')
  @ApiOperation({ summary: 'Get appointments by advisor ID' })
  @ApiResponse({ status: 200, description: 'Returns appointments for the advisor' })
  async getAppointmentsByAdvisorId(@Param('advisorId') advisorId: string) {
    console.log('=== GET ADVISOR APPOINTMENTS ===');
    console.log('Advisor ID:', advisorId);
    console.log('Request received at:', new Date().toISOString());

    const result = await this.publicAppointmentService.getAppointmentsByAdvisorId(advisorId);
    console.log('Found appointments:', result?.length || 0);

    return result;
  }

  @Post('create-public-appointment')
  @ApiOperation({ summary: 'Create a public appointment (guest users)' })
  @ApiResponse({ 
    status: 201, 
    description: 'Public appointment created successfully',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        customer_id: '123e4567-e89b-12d3-a456-426614174000',
        advisor_id: '123e4567-e89b-12d3-a456-426614174000',
        date: '2024-01-15',
        start_time: '14:00',
        end_time: '14:30',
        title: 'Consultation with John Doe',
        status: 'scheduled',
        is_new_user: true,
        message: 'Appointment booked successfully! Check your email for login credentials.'
      }
    }
  })
  @ApiResponse({ 
    status: 400, 
    description: 'Bad request - invalid data provided' 
  })
  @ApiResponse({ 
    status: 404, 
    description: 'Advisor not found' 
  })
  async createPublicAppointment(
    @Body() createPublicAppointmentDto: CreatePublicAppointmentDto,
  ) {
    return this.publicAppointmentService.createPublicAppointment(
      createPublicAppointmentDto,
    );
  }
}