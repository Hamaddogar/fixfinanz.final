import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';
import { EventTypesService } from './event-types.service';
import {
  CreateEventTypeDto,
  UpdateEventTypeDto,
  EventTypeResponse,
} from './dto/event-type.dto';
import { IEventType } from '@api/types/event-type.types';

/** Public controller (no auth) for booking-page lookups */
@ApiTags('Event Types')
@Controller('public/event-types')
export class PublicEventTypesController {
  constructor(private readonly eventTypesService: EventTypesService) {}

  @Get(':advisorUserId/:slug')
  @ApiOperation({ summary: 'Get an event type by advisor user_id + slug (public, no auth)' })
  async getPublicBySlug(
    @Param('advisorUserId') advisorUserId: string,
    @Param('slug') slug: string,
  ): Promise<IEventType> {
    const data = await this.eventTypesService.getPublicEventTypeBySlug(advisorUserId, slug);
    if (!data) throw new NotFoundException('Event type not found');
    return data;
  }
}

@ApiTags('Event Types')
@Controller('event-types')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
@ApiBearerAuth('access-token')
export class EventTypesController {
  constructor(private readonly eventTypesService: EventTypesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new event type (Admin and Finance Advisor only)' })
  @ApiResponse({ status: 201, description: 'Event type created successfully', type: EventTypeResponse })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateEventTypeDto,
  ): Promise<IEventType> {
    return this.eventTypesService.createEventType(req.user.id, req.user.role, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get event types owned by the authenticated user (Admin and Finance Advisor)' })
  @ApiResponse({ status: 200, description: 'Event types retrieved successfully', type: [EventTypeResponse] })
  async getAll(@Req() req: AuthenticatedRequest): Promise<IEventType[]> {
    return this.eventTypesService.getEventTypes(req.user.id, req.user.role);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific event type (Admin and Finance Advisor only)' })
  @ApiResponse({ status: 200, description: 'Event type retrieved successfully', type: EventTypeResponse })
  async getOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<IEventType> {
    return this.eventTypesService.getEventType(req.user.id, req.user.role, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an event type (Admin and Finance Advisor only)' })
  @ApiResponse({ status: 200, description: 'Event type updated successfully', type: EventTypeResponse })
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateEventTypeDto,
  ): Promise<IEventType> {
    return this.eventTypesService.updateEventType(req.user.id, req.user.role, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an event type (Admin and Finance Advisor only)' })
  @ApiResponse({ status: 200, description: 'Event type deleted successfully' })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<{ message: string }> {
    await this.eventTypesService.deleteEventType(req.user.id, req.user.role, id);
    return { message: 'Ereignistyp gelöscht' };
  }
}
