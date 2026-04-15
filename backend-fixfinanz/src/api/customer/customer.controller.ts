import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  HttpStatus,
  Query,
  Param,
  Post,
  Delete,
  Req,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';
import { CustomerService } from './customer.service';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { UpdateCustomerComprehensiveDto } from './dto/update-customer-comprehensive.dto';
import { CustomerResponseDto } from './dto/customer-response.dto';
import { CustomerComprehensiveResponseDto } from './dto/customer-comprehensive-response.dto';
import {
  TransferCustomersToAgencyStageDto,
  TransferCustomersResponseDto,
} from './dto/transfer-customers-to-agency-stage.dto';
import {
  UpdateAdditionalDataDto,
  GetCustomersWithAdditionalDataDto,
} from './dto/update-additional-data.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';
import { isAdminRole, isFinancialAdvisorRole } from '@api/types/role-helpers';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { CustomerStatusUpdateDto } from './dto/customer-status-update.dto';
import { SetReminderDto } from './dto/set-reminder.dto';

@ApiTags('Customers')
@Controller('customers')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class CustomerController {
  private readonly logger = new Logger(CustomerController.name);

  constructor(private readonly customerService: CustomerService) {}

  @Get('profile/:userId')
  @ApiOperation({ summary: "Get the current user's customer profile" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The customer profile has been successfully retrieved.',
    type: CustomerResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Customer profile not found.',
  })
  async getCustomerProfile(
    @Param('userId') userId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<CustomerResponseDto> {
    const requesterId = req.user?.id;
    const requesterRole = req.user?.role;

    this.logger.log(
      `GET /customers/profile/${userId} – requesterId=${requesterId} requesterRole=${requesterRole}`,
    );

    const canAccessAnyUser =
      isAdminRole(requesterRole) || isFinancialAdvisorRole(requesterRole);

    if (!canAccessAnyUser && requesterId !== userId) {
      this.logger.warn(
        `GET /customers/profile/${userId} – FORBIDDEN requesterId=${requesterId} is not the owner`,
      );
      throw new ForbiddenException('You can only access your own profile');
    }

    try {
      const result = await this.customerService.getCustomer(userId);
      this.logger.log(
        `GET /customers/profile/${userId} – success customerId=${result?.id}`,
      );
      return result;
    } catch (error) {
      this.logger.error(
        `GET /customers/profile/${userId} – FAILED requesterId=${requesterId} error=${(error as Error)?.message}`,
        (error as Error)?.stack,
      );
      throw error;
    }
  }

  @Put('profile/:user_id')
  @ApiOperation({ summary: 'Update a customer profile by user ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The customer profile has been successfully updated.',
    type: CustomerResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Customer profile not found.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'A customer with this information already exists.',
  })
  async updateCustomerProfile(
    @Param('user_id') userId: string,
    @Body() updateCustomerDto: UpdateCustomerDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CustomerResponseDto> {
    const requesterId = req.user?.id;
    const requesterRole = req.user?.role;

    this.logger.log(
      `PUT /customers/profile/${userId} – requesterId=${requesterId} requesterRole=${requesterRole} body=${JSON.stringify(updateCustomerDto)}`,
    );

    const canAccessAnyUser =
      isAdminRole(requesterRole) || isFinancialAdvisorRole(requesterRole);

    if (!canAccessAnyUser && requesterId !== userId) {
      this.logger.warn(
        `PUT /customers/profile/${userId} – FORBIDDEN requesterId=${requesterId} is not the owner`,
      );
      throw new ForbiddenException('You can only update your own profile');
    }

    try {
      const result = await this.customerService.updateCustomer(
        userId,
        updateCustomerDto,
      );
      this.logger.log(
        `PUT /customers/profile/${userId} – success customerId=${result?.id}`,
      );
      return result;
    } catch (error) {
      this.logger.error(
        `PUT /customers/profile/${userId} – FAILED requesterId=${requesterId} body=${JSON.stringify(updateCustomerDto)} error=${(error as Error)?.message}`,
        (error as Error)?.stack,
      );
      throw error;
    }
  }

  @Get('count')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({ summary: 'Get customer count for a consultant' })
  @ApiQuery({ name: 'consultantId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return customer count',
    schema: {
      example: {
        count: 25,
        consultantId: '123e4567-e89b-12d3-a456-426614174000',
      },
    },
  })
  async getCustomerCount(
    @Query('consultantId') consultantId?: string,
    @Query('status') status?: string,
  ): Promise<{ count: number; consultantId?: string }> {
    return this.customerService.getCustomerCount(consultantId, status);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({ summary: 'Get all customers' })
  @ApiQuery({ name: 'consultantId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return a list of customers',
  })
  async getAllCustomers(
    @Query('consultantId') consultantId?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.customerService.getAllCustomers(
      consultantId,
      status,
      limit ? parseInt(limit.toString(), 10) : 10,
      offset ? parseInt(offset.toString(), 10) : 0,
    );
  }

  // Place this endpoint BEFORE ':id' to avoid route shadowing
  @Get('with-additional-data')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({
    summary: 'Get customers with additional data filtering',
    description: `Retrieve customers with their additional_data, with optional filtering by consultant, stage, and fields.`,
  })
  @ApiQuery({ name: 'consultant_id', required: true, type: String })
  @ApiQuery({ name: 'stage_id', required: false, type: String })
  @ApiQuery({ name: 'additional_data_fields', required: false, type: [String] })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Customers with additional data',
  })
  async getCustomersWithAdditionalDataEarly(
    @Query() query: GetCustomersWithAdditionalDataDto,
  ) {
    return this.customerService.getCustomersWithAdditionalData(
      query.consultant_id,
      query.stage_id,
      Array.isArray(query.additional_data_fields)
        ? query.additional_data_fields
        : query.additional_data_fields
          ? [query.additional_data_fields as unknown as string]
          : undefined,
    );
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({ summary: 'Get a customer by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the customer',
    type: CustomerResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Customer not found.',
  })
  async getCustomerById(@Param('id') id: string): Promise<CustomerResponseDto> {
    return this.customerService.getCustomerById(id);
  }

  @Put(':id/assign/:consultantId')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign a consultant to a customer' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The consultant has been successfully assigned.',
    type: CustomerResponseDto,
  })
  async assignConsultant(
    @Param('id') customerId: string,
    @Param('consultantId') consultantId: string,
  ): Promise<CustomerResponseDto> {
    return this.customerService.assignConsultant(customerId, consultantId);
  }

  @Put('me/consultant/:consultantId')
  @Roles(UserRole.USER, UserRole.CEO)
  @ApiOperation({ summary: 'Change your assigned financial advisor' })
  async setMyConsultant(
    @Param('consultantId') consultantId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<CustomerResponseDto> {
    // Self-service endpoint: always affects the authenticated user.
    return this.customerService.setConsultantForUser(req.user.id, consultantId);
  }

  @Put(':id/invitation-status/:status')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({ summary: "Update a customer's invitation status" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The invitation status has been successfully updated.',
    type: CustomerResponseDto,
  })
  async updateInvitationStatus(
    @Param('id') customerId: string,
    @Param('status') status: string,
  ): Promise<CustomerResponseDto> {
    return this.customerService.updateInvitationStatus(customerId, status);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({ summary: 'Create a new customer' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The customer has been successfully created.',
    type: CustomerResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'A customer with this information already exists.',
  })
  async createCustomer(
    @Body() createCustomerDto: CreateCustomerDto,
  ): Promise<CustomerResponseDto> {
    return this.customerService.createCustomer(createCustomerDto);
  }

  @Post('reminder')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({ summary: 'Set a reminder for a customer' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The reminder has been successfully set.',
    type: CustomerResponseDto,
  })
  async setReminder(
    @Body() setReminderDto: SetReminderDto,
  ): Promise<CustomerResponseDto> {
    return this.customerService.setReminder(setReminderDto);
  }

  @Post('transfer-to-agency-stage')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({
    summary: 'Transfer multiple customers to an agency pipeline stage',
    description: `This endpoint transfers multiple customers from their current pipeline stage to a specified stage within an agency pipeline.
  
  **Process:**
  1. Validates that the target pipeline exists and is of type 'agency'
  2. Validates that the target stage exists and belongs to the agency pipeline
  3. Validates that all customer IDs exist
  4. Removes existing stage assignments for each customer
  5. Assigns customers to the new agency stage
  6. Marks customers as 'transferred' in the customers table
  
  **Features:**
  - Batch processing of multiple customers
  - Comprehensive validation of pipeline, stage, and customer existence
  - Partial success handling (some customers may transfer while others fail)
  - Detailed response with success/failure counts and lists
  - Proper error handling and logging
  
  **Use Cases:**
  - Moving leads from internal pipeline to agency partner
  - Bulk assignment of customers to agency representatives
  - Pipeline workflow automation
  
  **Business Rules:**
  - Only agency-type pipelines can be targets
  - Customers can only be assigned to one stage at a time
  - Transfer operation marks customers as 'transferred'`,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Customers transferred successfully (may include partial failures)',
    type: TransferCustomersResponseDto,
    schema: {
      example: {
        transferred_count: 3,
        transferred_customers: [
          '123e4567-e89b-12d3-a456-426614174000',
          '456e7890-e89b-12d3-a456-426614174001',
          '789e0123-e89b-12d3-a456-426614174002',
        ],
        failed_transfers: [],
        message:
          'Successfully transferred 3 customers to agency stage "Initial Contact" in pipeline "Partner Agency Pipeline"',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid request data or validation errors',
    schema: {
      example: {
        statusCode: 400,
        message: [
          'customer_ids must be an array',
          'agency_pipeline_id must be a UUID',
          'target_stage_id should not be empty',
        ],
        error: 'Bad Request',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Agency pipeline, target stage, or customers not found',
    schema: {
      example: {
        statusCode: 404,
        message: 'Agency pipeline not found or is not of type "agency"',
        error: 'Not Found',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Database or internal server error during transfer',
    schema: {
      example: {
        statusCode: 500,
        message: 'An unexpected error occurred during customer transfer',
        error: 'Internal Server Error',
      },
    },
  })
  async transferCustomersToAgencyStage(
    @Body() transferDto: TransferCustomersToAgencyStageDto,
  ): Promise<TransferCustomersResponseDto> {
    return this.customerService.transferCustomersToAgencyStage(transferDto);
  }

  @Put('comprehensive/:user_id')
  @ApiOperation({
    summary:
      'Comprehensive customer profile update across users and customers tables',
    description: `This endpoint allows updating customer information that spans both the users table (basic info like name, email, phone) and customers table (extended customer details like company info). 
    
    **Supported Fields:**
    - **User Table**: first_name, last_name, lead_email, lead_phone, website
    - **Customer Table**: company_name
    - **Stage Relationship**: stage_id (updates customer_stage table)
    
    **Auto-Generated Fields:**
    - **deal_name**: Automatically generated as "first_name last_name - Deal" when first_name or last_name is updated
      - Example: If first_name="John" and last_name="Doe", deal_name becomes "John Doe - Deal"
      - Handles partial updates (if only first_name or last_name is provided)
    
    **Features:**
    - Validates email and phone uniqueness
    - Validates stage existence and accessibility
    - Updates multiple tables in a coordinated manner
    - Auto-generates deal_name from names
    - Provides comprehensive error reporting in German
    - Returns complete customer data including stage information
    
    **Error Handling:**
    - 404: Customer or stage not found
    - 409: Email/phone already in use by another customer
    - 500: Database or validation errors`,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Customer profile updated successfully across all relevant tables',
    type: CustomerComprehensiveResponseDto,
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        user_id: '123e4567-e89b-12d3-a456-426614174000',
        first_name: 'khurramsss',
        last_name: 'khurram',
        lead_email: 'taliballauddin@gmail.com',
        lead_phone: '+492093402394',
        website: 'https://www.fixfinanz.de',
        company_name: '94238904',
        deal_name: 'khurramsss khurram - Deal', // Auto-generated
        consultant_id: '123e4567-e89b-12d3-a456-426614174000',
        stage_id: '123e4567-e89b-12d3-a456-426614174000',
        stage_name: 'Standart',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Customer not found or stage not found',
    schema: {
      example: {
        statusCode: 404,
        message: 'Kunde nicht gefunden. Bitte überprüfen Sie die Benutzer-ID.',
        error: 'Not Found',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Email or phone number already in use',
    schema: {
      example: {
        statusCode: 409,
        message:
          'Diese E-Mail-Adresse wird bereits von einem anderen Kunden verwendet.',
        error: 'Conflict',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Database or internal server error',
    schema: {
      example: {
        statusCode: 500,
        message: 'Fehler beim Aktualisieren der Kundendaten.',
        error: 'Internal Server Error',
      },
    },
  })
  async updateCustomerComprehensive(
    @Param('user_id') userId: string,
    @Body() updateDto: UpdateCustomerComprehensiveDto,
  ): Promise<CustomerComprehensiveResponseDto> {
    return this.customerService.updateCustomerComprehensive(userId, updateDto);
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update customer status' })
  @ApiResponse({
    status: 200,
    description: 'Customer status updated successfully.',
  })
  async updateStatus(
    @Param('id') id: string,
    @Body() updateStatusDto: CustomerStatusUpdateDto,
  ): Promise<{ message: string }> {
    await this.customerService.updateStatus(id, updateStatusDto.status);
    return { message: 'Customer status updated successfully' };
  }

  @Delete(':id/pipeline')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({
    summary: 'Remove customer from advisor pipeline (unlink stage assignment)',
  })
  @ApiResponse({ status: 200, description: 'Removed from pipeline' })
  async removeFromPipeline(
    @Param('id') id: string,
  ): Promise<{ message: string }> {
    await this.customerService.removeFromPipeline(id);
    return { message: 'Removed from pipeline' };
  }

  @Put(':id/additional-data')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({
    summary: 'Update customer additional data',
    description: `Updates the additional_data JSON field for a customer. This field can store dynamic form data, survey responses, or any custom information related to the customer.
  
  **Features:**
  - Stores JSON data in the additional_data column
  - Supports any JSON structure
  - Commonly used for form responses and dynamic fields
  - Validates JSON format before storage
  
  **Use Cases:**
  - Store lead form responses from Facebook/Instagram ads
  - Save survey or questionnaire answers
  - Store custom fields specific to business needs
  - Track lead source-specific information`,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Customer additional data updated successfully',
    type: CustomerResponseDto,
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        user_id: '123e4567-e89b-12d3-a456-426614174000',
        additional_data: {
          'wie_viele_mitarbeiter_beschäftigt_dein_unternehmen?': 'über_25',
          created_time: '2025-04-03T13:45:45+0000',
          branche: 'technology',
          umsatz: '1-5_millionen',
        },
        company_name: 'Test Company',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Customer not found',
    schema: {
      example: {
        statusCode: 404,
        message:
          'Customer not found with ID: 123e4567-e89b-12d3-a456-426614174000',
        error: 'Not Found',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid JSON data format',
    schema: {
      example: {
        statusCode: 400,
        message: 'Invalid additional data format',
        error: 'Bad Request',
      },
    },
  })
  async updateCustomerAdditionalData(
    @Param('id') customerId: string,
    @Body() updateDto: UpdateAdditionalDataDto,
  ): Promise<CustomerResponseDto> {
    return this.customerService.updateCustomerAdditionalData(
      customerId,
      updateDto.additional_data,
    );
  }

  @Get('with-additional-data')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({
    summary: 'Get customers with additional data filtering',
    description: `Retrieve customers with their additional_data, with optional filtering by consultant, stage, and specific additional data fields.
  
  **Query Parameters:**
  - **consultant_id**: Required - Filter customers by assigned consultant
  - **stage_id**: Optional - Filter customers by pipeline stage
  - **additional_data_fields**: Optional - Array of field names to filter customers who have these specific fields
  
  **Features:**
  - Returns customers with their additional_data JSON
  - Supports filtering by specific additional data fields
  - Useful for reporting and analytics
  - Can filter by stage and consultant combination
  
  **Use Cases:**
  - Generate reports based on form responses
  - Find customers with specific survey answers
  - Analyze lead quality based on additional data
  - Export customers with particular characteristics`,
  })
  @ApiQuery({
    name: 'consultant_id',
    required: true,
    type: String,
    description: 'Consultant ID to filter customers',
  })
  @ApiQuery({
    name: 'stage_id',
    required: false,
    type: String,
    description: 'Stage ID to filter customers by stage',
  })
  @ApiQuery({
    name: 'additional_data_fields',
    required: false,
    type: [String],
    description: 'Array of additional data field names to filter by',
    example: ['wie_viele_mitarbeiter_beschäftigt_dein_unternehmen?', 'branche'],
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns customers with additional data',
    schema: {
      example: [
        {
          id: '123e4567-e89b-12d3-a456-426614174000',
          user_id: '456e7890-e89b-12d3-a456-426614174001',
          consultant_id: '789e0123-e89b-12d3-a456-426614174002',
          company_name: 'Test Company',
          additional_data: {
            'wie_viele_mitarbeiter_beschäftigt_dein_unternehmen?': 'über_25',
            created_time: '2025-04-03T13:45:45+0000',
            branche: 'technology',
          },
          users: {
            id: '456e7890-e89b-12d3-a456-426614174001',
            first_name: 'John',
            last_name: 'Doe',
            lead_email: 'john.doe@example.com',
            lead_phone: '+1234567890',
          },
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
        },
      ],
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Missing required consultant_id parameter',
    schema: {
      example: {
        statusCode: 400,
        message: 'consultant_id is required',
        error: 'Bad Request',
      },
    },
  })
  async getCustomersWithAdditionalData(
    @Query() queryDto: GetCustomersWithAdditionalDataDto,
  ): Promise<any[]> {
    return this.customerService.getCustomersWithAdditionalData(
      queryDto.consultant_id,
      queryDto.stage_id,
      queryDto.additional_data_fields,
    );
  }

  @Post(':id/invite')
  @ApiOperation({ summary: 'Send invitation email to lead for registration' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Invitation sent successfully',
    schema: {
      example: {
        message: 'Invitation sent successfully',
        token: 'abc123...',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Customer not found',
  })
  async sendInvitation(@Param('id') customerId: string) {
    return this.customerService.sendInvitationToLead(customerId);
  }

  @Get(':id/status')
  @ApiOperation({ summary: 'Get customer conversion status' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Customer status retrieved',
    schema: {
      example: {
        is_converted: true,
        invitation_sent_at: '2025-10-26T13:00:00Z',
        is_registered: true,
      },
    },
  })
  async getCustomerStatus(@Param('id') customerId: string) {
    return this.customerService.getCustomerStatus(customerId);
  }
}
