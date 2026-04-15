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
import { EmailSignatureService } from './email-signature.service';
import {
  CreateEmailSignatureDto,
  UpdateEmailSignatureDto,
} from './dto/email-signature.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RequestWithUser } from '@api/auth/types/auth.types';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';

@ApiTags('Email Signatures')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.FINANCE_ADVISOR)
@ApiBearerAuth('access-token')
@Controller('email-signatures')
export class EmailSignatureController {
  constructor(private readonly emailSignatureService: EmailSignatureService) {}

  @Get()
  @ApiOperation({
    summary: 'Get all email signatures for the authenticated user',
  })
  @ApiResponse({ status: 200, description: 'Returns all email signatures' })
  async getEmailSignatures(@Req() req: RequestWithUser) {
    return this.emailSignatureService.getEmailSignatures(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific email signature by ID' })
  @ApiResponse({ status: 200, description: 'Returns the email signature' })
  @ApiResponse({ status: 404, description: 'Email signature not found' })
  async getEmailSignature(
    @Param('id') id: string,
    @Req() req: RequestWithUser,
  ) {
    return this.emailSignatureService.getEmailSignature(id, req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new email signature' })
  @ApiResponse({
    status: 201,
    description: 'Email signature created successfully',
  })
  async createEmailSignature(
    @Body() createEmailSignatureDto: CreateEmailSignatureDto,
    @Req() req: RequestWithUser,
  ) {
    return this.emailSignatureService.createEmailSignature(
      createEmailSignatureDto,
      req.user.id,
    );
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an existing email signature' })
  @ApiResponse({
    status: 200,
    description: 'Email signature updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Email signature not found' })
  async updateEmailSignature(
    @Param('id') id: string,
    @Body() updateEmailSignatureDto: UpdateEmailSignatureDto,
    @Req() req: RequestWithUser,
  ) {
    return this.emailSignatureService.updateEmailSignature(
      id,
      req.user.id,
      updateEmailSignatureDto,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an email signature' })
  @ApiResponse({
    status: 200,
    description: 'Email signature deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Email signature not found' })
  async deleteEmailSignature(
    @Param('id') id: string,
    @Req() req: RequestWithUser,
  ) {
    return this.emailSignatureService.deleteEmailSignature(id, req.user.id);
  }
}
