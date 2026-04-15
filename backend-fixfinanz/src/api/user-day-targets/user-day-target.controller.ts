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
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { UserDayTargetService } from './user-day-target.service';
import {
  CreateUserDayTargetDto,
  UpdateUserDayTargetDto,
} from './dto/user-day-target.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RequestWithUser } from '@api/auth/types/auth.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('User Day Targets')
@UseGuards(AuthGuard, RolesGuard)
@Controller('user-day-targets')
@ApiBearerAuth('access-token')
export class UserDayTargetController {
  constructor(private readonly userDayTargetService: UserDayTargetService) {}

  @Get()
  @ApiOperation({ summary: 'Get all day targets for the authenticated user' })
  @ApiResponse({ status: 200, description: 'Returns all day targets' })
  async getUserDayTargets(@Req() req: RequestWithUser) {
    return this.userDayTargetService.getUserDayTargets(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific day target by ID' })
  @ApiResponse({ status: 200, description: 'Returns the day target' })
  @ApiResponse({ status: 404, description: 'Day target not found' })
  async getUserDayTarget(@Param('id') id: string) {
    return this.userDayTargetService.getUserDayTarget(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new day target' })
  @ApiResponse({ status: 201, description: 'Day target created successfully' })
  async createUserDayTarget(
    @Body() createUserDayTargetDto: CreateUserDayTargetDto,
    @Req() req: RequestWithUser,
  ) {
    return this.userDayTargetService.createUserDayTarget({
      ...createUserDayTargetDto,
      user_id: req.user.id,
    });
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an existing day target' })
  @ApiResponse({ status: 200, description: 'Day target updated successfully' })
  @ApiResponse({ status: 404, description: 'Day target not found' })
  async updateUserDayTarget(
    @Param('id') id: string,
    @Body() updateUserDayTargetDto: UpdateUserDayTargetDto,
  ) {
    return this.userDayTargetService.updateUserDayTarget(
      id,
      updateUserDayTargetDto,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a day target' })
  @ApiResponse({ status: 200, description: 'Day target deleted successfully' })
  @ApiResponse({ status: 404, description: 'Day target not found' })
  async deleteUserDayTarget(@Param('id') id: string) {
    return this.userDayTargetService.deleteUserDayTarget(id);
  }
}
