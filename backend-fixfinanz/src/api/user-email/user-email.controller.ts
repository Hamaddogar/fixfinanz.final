import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UserEmailService } from './user-email.service';
import { UserEmailDto } from './dto/user-email.dto';
import { UserEmail } from './types/user-email.types';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('User Email')
@Controller('user-email')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class UserEmailController {
  constructor(private readonly userEmailService: UserEmailService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new user email record' })
  @ApiResponse({
    status: 201,
    description: 'Email has been successfully created.',
    type: UserEmailDto,
  })
  create(@Body() createUserEmailDto: UserEmailDto): Promise<UserEmail> {
    return this.userEmailService.create(createUserEmailDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all user email records' })
  findAll(): Promise<UserEmail[]> {
    return this.userEmailService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user email record by ID' })
  findOne(@Param('id') id: string): Promise<UserEmail> {
    return this.userEmailService.findOne(id);
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get email records by user ID' })
  findByUserId(@Param('userId') userId: string): Promise<UserEmail[]> {
    return this.userEmailService.findByUserId(userId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a user email record' })
  update(
    @Param('id') id: string,
    @Body() updateUserEmailDto: UserEmailDto,
  ): Promise<UserEmail> {
    return this.userEmailService.update(id, updateUserEmailDto);
  }

  @Put(':id/verify')
  @ApiOperation({ summary: 'Verify an email address' })
  verifyEmail(@Param('id') id: string): Promise<UserEmail> {
    return this.userEmailService.verifyEmail(id);
  }

  @Delete(':id/soft')
  @ApiOperation({ summary: 'Soft delete a user email record' })
  softDelete(@Param('id') id: string): Promise<void> {
    return this.userEmailService.softDelete(id);
  }

  @Delete(':id/hard')
  @ApiOperation({ summary: 'Hard delete a user email record' })
  hardDelete(@Param('id') id: string): Promise<void> {
    return this.userEmailService.hardDelete(id);
  }
}
