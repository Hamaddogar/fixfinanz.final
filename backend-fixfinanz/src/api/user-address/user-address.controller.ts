import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UserAddressService } from './user-address.service';
import { UserAddressDto } from './dto/user-address.dto';
import { UserAddress } from './types/user-address.types';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('User Address')
@Controller('user-address')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class UserAddressController {
  constructor(private readonly userAddressService: UserAddressService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new user address' })
  @ApiResponse({
    status: 201,
    description: 'Address has been successfully created.',
    type: UserAddressDto,
  })
  create(@Body() createUserAddressDto: UserAddressDto): Promise<UserAddress> {
    return this.userAddressService.create(createUserAddressDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all user addresses' })
  findAll(): Promise<UserAddress[]> {
    return this.userAddressService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user address by ID' })
  findOne(@Param('id') id: string): Promise<UserAddress> {
    return this.userAddressService.findOne(id);
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get addresses by user ID' })
  findByUserId(@Param('userId') userId: string): Promise<UserAddress[]> {
    return this.userAddressService.findByUserId(userId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a user address' })
  update(
    @Param('id') id: string,
    @Body() updateUserAddressDto: UserAddressDto,
  ): Promise<UserAddress> {
    return this.userAddressService.update(id, updateUserAddressDto);
  }

  @Delete(':id/soft')
  @ApiOperation({ summary: 'Soft delete a user address' })
  softDelete(@Param('id') id: string): Promise<void> {
    return this.userAddressService.softDelete(id);
  }

  @Delete(':id/hard')
  @ApiOperation({ summary: 'Hard delete a user address' })
  hardDelete(@Param('id') id: string): Promise<void> {
    return this.userAddressService.hardDelete(id);
  }
}
