import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { DemoTypesService } from './demo-types.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../types/user.types';

interface CreateDemoTypeDto {
  name: string;
  firstname_lastname: boolean;
  email: boolean;
  mobile_phone: boolean;
  office_phone: boolean;
  company_name: boolean;
  answer_options: { question: string; answers: string[] }[];
  customer_type: string;
}

@Controller('demo-types')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class DemoTypesController {
  constructor(private readonly demoTypesService: DemoTypesService) {}

  @Get()
  async getAllTypes() {
    return this.demoTypesService.getAllDemoTypes();
  }

  @Post()
  async createType(@Body() createDto: CreateDemoTypeDto) {
    return this.demoTypesService.createDemoType(createDto);
  }

  @Put(':id')
  async updateType(@Param('id') id: string, @Body() updateDto: CreateDemoTypeDto) {
    return this.demoTypesService.updateDemoType(id, updateDto);
  }

  @Delete(':id')
  async deleteType(@Param('id') id: string) {
    return this.demoTypesService.deleteDemoType(id);
  }
}
