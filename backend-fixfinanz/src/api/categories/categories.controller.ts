import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
  UploadedFile,
  UseInterceptors,
  Patch,
  UnauthorizedException,
  BadRequestException,
  Body,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { AuthUser } from '@api/auth/decorators/auth-user.decorator';
import { IUser, UserRole } from '@api/types/user.types';
import { CategoriesService } from './categories.service';
import { CategoryResponse } from './dto/category.response';
import { ICategory } from '@api/types/category.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { FileInterceptor } from '@nestjs/platform-express';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  // Categories endpoints
  @Get()
  @ApiOperation({ summary: 'Get all categories' })
  @ApiResponse({
    status: 200,
    description: 'List of categories',
    type: [CategoryResponse],
  })
  async getAllCategories(): Promise<ICategory[]> {
    return this.categoriesService.getAllCategories();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get category by ID' })
  @ApiResponse({
    status: 200,
    description: 'Category details',
    type: CategoryResponse,
  })
  async getCategoryById(@Param('id') id: string): Promise<ICategory> {
    return this.categoriesService.getCategoryById(id);
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Create a new category' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        file: { type: 'string', format: 'binary' },
      },
      required: ['name', 'file'],
    },
  })
  async createCategory(
    @AuthUser() user: IUser,
    @Body('name') name: string,
    @Body('description') description: string,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ICategory> {
    if (!user || !user.id) {
      throw new UnauthorizedException('User not authenticated');
    }
    if (!name) {
      throw new BadRequestException('Category name is required');
    }
    return this.categoriesService.createCategory(
      user.id,
      name,
      description,
      file,
    );
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update a category' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  async updateCategory(
    @Param('id') id: string,
    @AuthUser() user: IUser,
    @Body('name') name: string,
    @Body('description') description: string,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<ICategory> {
    if (!user || !user.id) {
      throw new UnauthorizedException('User not authenticated');
    }
    return this.categoriesService.updateCategory(
      id,
      user.id,
      name,
      description,
      file,
    );
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete a category' })
  async deleteCategory(
    @Param('id') id: string,
    @AuthUser() user: IUser,
  ): Promise<void> {
    if (!user || !user.id) {
      throw new UnauthorizedException('User not authenticated');
    }
    return this.categoriesService.deleteCategory(id, user.id);
  }
}
