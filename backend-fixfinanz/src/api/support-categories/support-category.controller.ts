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
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { SupportCategoryService } from './support-category.service';
import {
  CreateSupportCategoryDto,
  UpdateSupportCategoryDto,
} from './dto/support-category.dto';
import {
  ISupportCategory,
  SupportCategoryResponse,
} from '@api/types/support-category.types';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';

@ApiTags('Support Categories')
@Controller('support-categories')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth('access-token')
export class SupportCategoryController {
  constructor(
    private readonly supportCategoryService: SupportCategoryService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get all support categories' })
  @ApiResponse({
    status: 200,
    description: 'Categories retrieved successfully',
    type: [SupportCategoryResponse],
  })
  async getCategories(
    @Req() req: AuthenticatedRequest,
  ): Promise<ISupportCategory[]> {
    return this.supportCategoryService.getCategories(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific support category' })
  @ApiResponse({
    status: 200,
    description: 'Category retrieved successfully',
    type: SupportCategoryResponse,
  })
  async getCategory(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<ISupportCategory> {
    return this.supportCategoryService.getCategory(id, req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new support category' })
  @ApiResponse({
    status: 201,
    description: 'Category created successfully',
    type: SupportCategoryResponse,
  })
  async createCategory(
    @Body() dto: CreateSupportCategoryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ISupportCategory> {
    return this.supportCategoryService.createCategory(req.user.id, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a support category' })
  @ApiResponse({
    status: 200,
    description: 'Category updated successfully',
    type: SupportCategoryResponse,
  })
  async updateCategory(
    @Param('id') id: string,
    @Body() dto: UpdateSupportCategoryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ISupportCategory> {
    return this.supportCategoryService.updateCategory(id, req.user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a support category' })
  @ApiResponse({
    status: 200,
    description: 'Category deleted successfully',
  })
  async deleteCategory(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    return this.supportCategoryService.deleteCategory(id, req.user.id);
  }
}
