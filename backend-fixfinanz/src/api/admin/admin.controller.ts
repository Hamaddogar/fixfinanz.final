import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { AdminGuard } from './guards/admin.guard';

@ApiTags('admin')
@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
@ApiBearerAuth('access-token')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('ratings')
  @ApiOperation({ summary: 'Get all ratings for moderation (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return all ratings for moderation',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required',
  })
  getRatingsForModeration() {
    return this.adminService.getRatingsForModeration();
  }

  @Post('ratings/:id/approve')
  @ApiOperation({ summary: 'Approve a rating (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Rating approved successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Rating not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required',
  })
  approveRating(@Param('id') id: string) {
    return this.adminService.approveRating(id);
  }

  @Post('ratings/:id/reject')
  @ApiOperation({ summary: 'Reject a rating (Admin only)' })
  @ApiBody({ type: () => require('./dto/reject-rating.dto').RejectRatingDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Rating rejected and deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Rating not found',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Admin access required',
  })
  rejectRating(@Param('id') id: string, @Body() dto?: import('./dto/reject-rating.dto').RejectRatingDto) {
    return this.adminService.rejectRating(id, dto?.reason);
  }
}

