import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { OffersService } from './offers.service';
import { CreateOfferDto } from './dto/create-offer.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';
import { IOffer } from '@api/types/offer.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { AuthGuard } from '@api/auth/guards/auth.guard';

@ApiTags('offers')
@Controller('offers')
@UseGuards(AuthGuard, RolesGuard)
export class OffersController {
  constructor(private readonly offersService: OffersService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new offer' })
  @ApiResponse({
    status: 201,
    description: 'The offer has been successfully created.',
  })
  async create(@Body() createOfferDto: CreateOfferDto): Promise<IOffer> {
    return this.offersService.create(createOfferDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all offers' })
  @ApiResponse({ status: 200, description: 'Return all offers.' })
  async findAll(): Promise<IOffer[]> {
    return this.offersService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific offer by ID' })
  @ApiResponse({ status: 200, description: 'Return the offer.' })
  @ApiResponse({ status: 404, description: 'Offer not found.' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IOffer> {
    return this.offersService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an offer' })
  @ApiResponse({
    status: 200,
    description: 'The offer has been successfully updated.',
  })
  @ApiResponse({ status: 404, description: 'Offer not found.' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateOfferDto: UpdateOfferDto,
  ): Promise<IOffer> {
    return this.offersService.update(id, updateOfferDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an offer' })
  @ApiResponse({
    status: 200,
    description: 'The offer has been successfully deleted.',
  })
  @ApiResponse({ status: 404, description: 'Offer not found.' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.offersService.remove(id);
  }

  @Post('seed')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Seed offers data' })
  @ApiResponse({
    status: 201,
    description: 'The offers have been successfully seeded.',
  })
  async seedOffers(): Promise<void> {
    return this.offersService.seedOffers();
  }
}
