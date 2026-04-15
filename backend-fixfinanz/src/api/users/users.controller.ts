import {
  Controller,
  Get,
  Put,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  Post,
  UseInterceptors,
  UploadedFile,
  Res,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UserFilterDto } from './dto/user-filter.dto';
import { IUser, UserRole } from '@api/types/user.types';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserResponseDto } from './dto/user-response.dto';
import { CreateUserWithConsultantDto } from './dto/create-user-with-consultant.dto';
import { AuthUser } from '@api/auth/decorators/auth-user.decorator';
import { CreateUserDto } from './dto/create-user.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImportUsersDto } from './dto/import-users.dto';
import { PaginatedUserInfoResponseDto } from './dto/user-info-response.dto';
import { UserInfoFilterDto } from './dto/user-info-filter.dto';
import {
  FinancialAdvisorUserFilterDto,
  PaginatedFinancialAdvisorUserResponseDto,
} from './dto/financial-advisor-user.dto';
import { PipelinesWithCustomerCountResponseDto } from './dto/pipeline-customer-count.dto';
import { GeneratePdfContractDto } from './dto/pdf-contract.dto';
import { CheckEmailDto } from './dto/check-email.dto';
import { Response } from 'express';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all users with filters' })
  @ApiResponse({
    status: 200,
    description: 'Returns all users matching the filters',
    type: [UserResponseDto],
  })
  async findAll(@Query() filters: UserFilterDto): Promise<UserResponseDto[]> {
    return this.usersService.findAll(filters);
  }

  @Get('info')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE_ADVISOR,
    UserRole.PREMIUM_FINANCE_ADVISOR,
    UserRole.FREE_FINANCE_ADVISOR,
    UserRole.AGENCY_FINANCE_ADVISOR,
    UserRole.MANAGER,
    UserRole.CO_ADMIN,
  )
  @ApiOperation({
    summary: 'Get users information with advanced filtering and pagination',
    description:
      'Retrieve user information with filters for registration date, login activity, email verification, and contract status. Includes pagination support.',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns paginated user information with applied filters',
    type: PaginatedUserInfoResponseDto,
  })
  async getUsersInfo(
    @Query() filters: UserInfoFilterDto,
  ): Promise<PaginatedUserInfoResponseDto> {
    return this.usersService.getUsersInfo(filters);
  }

  @Get('financial-advisor')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get users basic information for financial advisors',
    description:
      'Retrieve basic user information specifically for financial advisors with pagination support.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Returns paginated basic user information for financial advisors',
    type: PaginatedFinancialAdvisorUserResponseDto,
  })
  async getFinancialAdvisorUsers(
    @Query() filters: FinancialAdvisorUserFilterDto,
  ): Promise<PaginatedFinancialAdvisorUserResponseDto> {
    return this.usersService.getFinancialAdvisorUsers(filters);
  }

  @Get('pipelines-with-customer-count')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Get all pipelines with customer counts for the logged-in user',
    description:
      'Retrieve all pipelines owned by the logged-in user along with the count of customers in each pipeline.',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns pipelines with customer counts',
    type: PipelinesWithCustomerCountResponseDto,
  })
  async getPipelinesWithCustomerCount(
    @AuthUser() user: IUser,
  ): Promise<PipelinesWithCustomerCountResponseDto> {
    return this.usersService.getPipelinesWithCustomerCount(user.id, user.role);
  }

  @Get('/get-customers')
  @ApiOperation({ summary: 'Get all customers with optional role filter' })
  @ApiResponse({
    status: 200,
    description: 'Returns all customers matching the filters',
    type: [UserResponseDto],
  })
  async findAllCustomers(
    @Query() filters: UserFilterDto, // Use UserFilterDto to support role filtering
  ): Promise<UserResponseDto[]> {
    return this.usersService.findAllCustomers(filters);
  }

  @Get('by-consultant/:consultantId')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE_ADVISOR,
    UserRole.PREMIUM_FINANCE_ADVISOR,
    UserRole.FREE_FINANCE_ADVISOR,
    UserRole.AGENCY_FINANCE_ADVISOR,
    UserRole.MANAGER,
    UserRole.CO_ADMIN,
  )
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get users by consultant_id' })
  @ApiResponse({
    status: 200,
    description: 'Returns users associated with the specified consultant',
    type: [UserResponseDto],
  })
  async findByConsultant(
    @Param('consultantId') consultantId: string,
    @Query('stage_id') stageId?: string,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('pipeline_id') pipelineId?: string,
    @Query('source') source?: string,
    @Query('customer_type') customerType?: string,
  ): Promise<any> {
    // If stage_id is provided, use the dedicated method for better performance
    if (stageId) {
      return this.usersService.findUsersByStageAndConsultant(
        stageId,
        consultantId,
      );
    }

    // Otherwise, return contacts by consultant with optional search/pagination
    const pageNum = page && page > 0 ? page : 1;
    const perPage = limit && limit > 0 ? limit : 20;
    const offset = (pageNum - 1) * perPage;
    return this.usersService.findContactsByConsultant(
      consultantId,
      search,
      perPage,
      offset,
      { pipelineId, stageId, source, customerType },
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific user by ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns the user',
    type: UserResponseDto,
  })
  async findOne(@Param('id') id: string): Promise<UserResponseDto> {
    return this.usersService.findOne(id);
  }

  @Get(':id/last-login')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: "Get user's last login information" })
  @ApiResponse({
    status: 200,
    description: "Returns the user's last login timestamp",
    schema: {
      type: 'object',
      properties: {
        last_login: {
          type: 'string',
          format: 'date-time',
          nullable: true,
          description: "The user's last login timestamp",
        },
      },
    },
  })
  async getUserLastLogin(
    @Param('id') id: string,
  ): Promise<{ last_login: Date | null }> {
    return this.usersService.getUserLastLogin(id);
  }

  @Put(':id')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a user' })
  @ApiResponse({
    status: 200,
    description: 'Returns the updated user',
    type: UserResponseDto,
  })
  async update(
    @Param('id') id: string,
    @Body() updateData: Partial<UserResponseDto>,
  ): Promise<UserResponseDto> {
    return this.usersService.update(id, updateData);
  }

  @Delete(':id')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a user' })
  @ApiResponse({
    status: 200,
    description: 'User deleted successfully',
  })
  async delete(@Param('id') id: string): Promise<{ message: string }> {
    await this.usersService.delete(id);
    return { message: 'User deleted successfully' };
  }

  @Post()
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({ summary: 'Create a new user' })
  @ApiResponse({
    status: 201,
    description: 'User created successfully',
    type: UserResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'User already exists',
  })
  async createUser(
    @Body() dto: CreateUserDto,
    @AuthUser() user: IUser,
  ): Promise<IUser> {
    return this.usersService.createUser(dto, user.id);
  }

  // NEW: Email check endpoint
  @Post('check-email')
  @ApiOperation({
    summary: 'Check if email already exists',
    description:
      'Check if an email address is already registered in the system. This endpoint is public and does not require authentication.',
  })
  @ApiResponse({
    status: 200,
    description: 'Email check completed successfully',
    schema: {
      type: 'object',
      properties: {
        exists: {
          type: 'boolean',
          description: 'Whether the email already exists in the system',
        },
        message: {
          type: 'string',
          description: 'Human-readable message about the email status',
        },
      },
      example: {
        exists: true,
        message: 'Email is already registered',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid email format',
    schema: {
      example: {
        statusCode: 400,
        message: 'Invalid email format',
        error: 'Bad Request',
      },
    },
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
    schema: {
      example: {
        statusCode: 500,
        message: 'Failed to check email availability',
        error: 'Internal Server Error',
      },
    },
  })
  async checkEmailExists(
    @Body() dto: CheckEmailDto,
  ): Promise<{ exists: boolean; message: string }> {
    return this.usersService.checkEmailExists(dto.email);
  }

  @Post('with-consultant')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({
    summary: 'Create a new user with specified consultant',
    description: `Create a new user and assign them to a specific consultant in a pipeline stage.
        
        **Features:**
        - Creates user with basic information (name, email, phone)
        - Assigns user to specified consultant
        - Places user in specified pipeline and stage
        - Supports platform tracking (fb, ig, meta, manual)
        - Stores additional lead data (e.g., Meta lead form responses)
        
        **Use Cases:**
        - Import leads from Meta/Facebook advertising
        - Manual lead entry by consultants
        - Bulk lead processing from external sources
        
        **Additional Data Storage:**
        The additional_data field can store structured data from lead sources, such as:
        - Meta lead form field_data responses
        - Campaign/Ad tracking information
        - Custom lead qualification data`,
  })
  @ApiResponse({
    status: 201,
    description: 'User created successfully',
    type: UserResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  @ApiResponse({
    status: 409,
    description: 'User already exists',
  })
  async createUserWithConsultant(
    @Body() dto: CreateUserWithConsultantDto,
  ): Promise<IUser> {
    return this.usersService.createUser(
      {
        first_name: dto.first_name,
        last_name: dto.last_name,
        email: dto.email,
        phone: dto.phone,
        company_id: dto.company_id,
        pipeline_id: dto.pipeline_id,
        platform: dto.platform,
        stage_id: dto.stage_id,
        additional_data: dto.additional_data, // Pass additional data to service
        // Optional lead_type for CEO vs normal leads (e.g. imported Meta leads)
        lead_type: dto.lead_type,
      },
      dto.consultant_id,
    );
  }

  @Post('import')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({ summary: 'Import users from Excel file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        pipeline_id: { type: 'string' },
        stage_id: { type: 'string' },
      },
      required: ['file', 'pipeline_id', 'stage_id'],
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async importUsers(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImportUsersDto,
    @AuthUser() user: IUser,
  ): Promise<{
    total: number;
    success: number;
    failed: number;
    errors: any[];
  }> {
    return this.usersService.importUsersFromExcel(
      file,
      dto.pipeline_id,
      dto.stage_id,
      user.id,
    );
  }

  @Post('pdf-contract')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
  @ApiOperation({
    summary: 'Generate and download PDF contract for a customer',
    description: `Generate a PDF contract document for a customer using the stored template and customer data.
        
        **Features:**
        - Generates PDF from handlebars template with customer data
        - Accepts customer ID or user ID
        - Optionally includes advisor information
        - Downloads as PDF file attachment
        
        **Authorization:**
        - Only Admin and Finance Advisor roles can generate contracts
        
        **Parameters:**
        - **customerId**: Customer ID or User ID to generate contract for
        - **advisorId**: Optional advisor ID to include in contract (uses customer's assigned consultant if not provided)`,
  })
  @ApiResponse({
    status: 200,
    description: 'PDF contract generated and downloaded successfully',
    schema: {
      type: 'string',
      format: 'binary',
      description: 'PDF file containing the contract',
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Customer or user not found',
    schema: {
      example: {
        statusCode: 404,
        message:
          'Customer/User not found with ID: 123e4567-e89b-12d3-a456-426614174000',
        error: 'Not Found',
      },
    },
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error during PDF generation',
    schema: {
      example: {
        statusCode: 500,
        message: 'Failed to generate contract PDF: Template file not found',
        error: 'Internal Server Error',
      },
    },
  })
  async generatePdfContract(
    @Body() dto: GeneratePdfContractDto,
    @AuthUser() user: IUser,
    @Res() res: Response,
  ): Promise<void> {
    const pdfBuffer = await this.usersService.generateUserContract(dto);

    // Set headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="contract-${dto.customerId}.pdf"`,
    );
    res.setHeader('Content-Length', pdfBuffer.length.toString());

    // Send the PDF buffer
    res.end(pdfBuffer);
  }

  @Put(':id/approval')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update user approval status' })
  @ApiResponse({
    status: 200,
    description: 'User approval status updated successfully',
  })
  async updateUserApproval(
    @Param('id') userId: string,
    @Body() updateData: { is_approved: boolean },
  ): Promise<{ success: boolean; user: any }> {
    return this.usersService.userUpdateApproval(userId, updateData.is_approved);
  }

  // Add this method to your users.service.ts
}
