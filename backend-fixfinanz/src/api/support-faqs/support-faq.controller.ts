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
import { SupportFaqService } from './support-faq.service';
import {
  CreateSupportFaqDto,
  UpdateSupportFaqDto,
} from './dto/support-faq.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RequestWithUser } from '@api/auth/types/auth.types';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('Support FAQs')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
@Controller('support-faqs')
export class SupportFaqController {
  constructor(private readonly supportFaqService: SupportFaqService) {}

  @Get()
  @ApiOperation({ summary: 'Get all support FAQs' })
  @ApiResponse({ status: 200, description: 'Returns all support FAQs' })
  async getSupportFaqs() {
    return this.supportFaqService.getSupportFaqs();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific support FAQ by ID' })
  @ApiResponse({ status: 200, description: 'Returns the support FAQ' })
  @ApiResponse({ status: 404, description: 'Support FAQ not found' })
  async getSupportFaq(@Param('id') id: string) {
    return this.supportFaqService.getSupportFaq(id);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new support FAQ (Admin only)' })
  @ApiResponse({ status: 201, description: 'Support FAQ created successfully' })
  async createSupportFaq(
    @Body() createSupportFaqDto: CreateSupportFaqDto,
    @Req() req: RequestWithUser,
  ) {
    return this.supportFaqService.createSupportFaq(
      createSupportFaqDto,
      req.user.id,
    );
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an existing support FAQ (Admin only)' })
  @ApiResponse({ status: 200, description: 'Support FAQ updated successfully' })
  @ApiResponse({ status: 404, description: 'Support FAQ not found' })
  async updateSupportFaq(
    @Param('id') id: string,
    @Body() updateSupportFaqDto: UpdateSupportFaqDto,
  ) {
    return this.supportFaqService.updateSupportFaq(id, updateSupportFaqDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a support FAQ (Admin only)' })
  @ApiResponse({ status: 200, description: 'Support FAQ deleted successfully' })
  @ApiResponse({ status: 404, description: 'Support FAQ not found' })
  async deleteSupportFaq(@Param('id') id: string) {
    return this.supportFaqService.deleteSupportFaq(id);
  }
}
