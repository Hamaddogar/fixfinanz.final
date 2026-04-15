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
import { UserPhoneService } from './user-phone.service';
import { UserPhoneDto } from './dto/user-phone.dto';
import { UserPhone } from './types/user-phone.types';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('user-phone')
@Controller('user-phone')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class UserPhoneController {
  constructor(private readonly userPhoneService: UserPhoneService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new user phone record' })
  @ApiResponse({
    status: 201,
    description: 'Phone has been successfully created.',
    type: UserPhoneDto,
  })
  create(@Body() createUserPhoneDto: UserPhoneDto): Promise<UserPhone> {
    return this.userPhoneService.create(createUserPhoneDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all user phone records' })
  findAll(): Promise<UserPhone[]> {
    return this.userPhoneService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user phone record by ID' })
  findOne(@Param('id') id: string): Promise<UserPhone> {
    return this.userPhoneService.findOne(id);
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get phone records by user ID' })
  findByUserId(@Param('userId') userId: string): Promise<UserPhone[]> {
    return this.userPhoneService.findByUserId(userId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a user phone record' })
  update(
    @Param('id') id: string,
    @Body() updateUserPhoneDto: UserPhoneDto,
  ): Promise<UserPhone> {
    return this.userPhoneService.update(id, updateUserPhoneDto);
  }

  @Put(':id/verify')
  @ApiOperation({ summary: 'Verify a phone number' })
  verifyPhone(@Param('id') id: string): Promise<UserPhone> {
    return this.userPhoneService.verifyPhone(id);
  }

  @Delete(':id/soft')
  @ApiOperation({ summary: 'Soft delete a user phone record' })
  softDelete(@Param('id') id: string): Promise<void> {
    return this.userPhoneService.softDelete(id);
  }

  @Delete(':id/hard')
  @ApiOperation({ summary: 'Hard delete a user phone record' })
  hardDelete(@Param('id') id: string): Promise<void> {
    return this.userPhoneService.hardDelete(id);
  }
}
