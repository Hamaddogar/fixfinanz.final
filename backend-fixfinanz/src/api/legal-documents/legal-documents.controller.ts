import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Param,
  Res,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { LegalDocumentsService } from './legal-documents.service';
import { extractClientIp } from 'src/utils/request-ip.util';
import {
  ILegalDocument,
  LegalDocumentResponse,
  LegalDocumentType,
  IUserConsent,
  UserConsentResponse,
} from '@api/types/legal-document.types';
import { CreateLegalDocumentDto } from './dto/create-legal-document.dto';
import { RecordUserConsentsDto } from './dto/record-user-consents.dto';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { UserRole, IUser } from '@api/types/user.types';
import { AuthUser } from '@api/auth/decorators/auth-user.decorator';

@ApiTags('Legal Documents')
@Controller('legal-documents')
export class LegalDocumentsController {
  constructor(private readonly legalDocumentsService: LegalDocumentsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all versions of a legal document type' })
  @ApiResponse({
    status: 200,
    description: 'List of legal document versions for the given type',
    type: [LegalDocumentResponse],
  })
  async getAllByType(
    @Query('type') type: LegalDocumentType,
  ): Promise<ILegalDocument[]> {
    return this.legalDocumentsService.getAllByType(type);
  }

  @Get('latest')
  @ApiOperation({ summary: 'Get latest active version of a legal document type' })
  @ApiResponse({
    status: 200,
    description: 'Latest active version of the given type',
    type: LegalDocumentResponse,
  })
  async getLatestByType(
    @Query('type') type: LegalDocumentType,
  ): Promise<ILegalDocument> {
    return this.legalDocumentsService.getLatestByType(type);
  }

  @Get('consents/me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get legal consents for the current user' })
  @ApiResponse({
    status: 200,
    description: 'List of legal consents for the authenticated user',
    type: [UserConsentResponse],
  })
  async getMyConsents(@AuthUser() user: IUser): Promise<IUserConsent[]> {
    return this.legalDocumentsService.getUserConsents(user.id);
  }

  @Get('consents/user/:userId')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Get legal consents for a specific user (admin only)',
  })
  @ApiResponse({
    status: 200,
    description: 'List of legal consents for the given user',
    type: [UserConsentResponse],
  })
  async getUserConsentsForUser(
    @Param('userId') userId: string,
  ): Promise<IUserConsent[]> {
    return this.legalDocumentsService.getUserConsents(userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get legal document by ID' })
  @ApiResponse({
    status: 200,
    description: 'Legal document details',
    type: LegalDocumentResponse,
  })
  async getById(@Param('id') id: string): Promise<ILegalDocument> {
    return this.legalDocumentsService.getById(id);
  }

  @Get(':id/pdf')
  @ApiOperation({ summary: 'Download legal document version as PDF' })
  @ApiResponse({ status: 200, description: 'Returns the PDF for the document' })
  async downloadPdf(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const pdfBuffer = await this.legalDocumentsService.generatePdfById(id);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=legal_document_${id}.pdf`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }

  @Get('consents/:consentId/pdf')
  @ApiOperation({
    summary: 'Download a legal document version with user consent metadata as PDF',
  })
  @ApiResponse({ status: 200, description: 'Returns the consent PDF for the user' })
  async downloadConsentPdf(
    @Param('consentId') consentId: string,
    @Res() res: Response,
  ): Promise<void> {
    const pdfBuffer = await this.legalDocumentsService.generateConsentPdf(consentId);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=user_consent_${consentId}.pdf`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }

  @Post('consents/me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Record legal consents for the current user' })
  @ApiResponse({ status: 201, description: 'Consents recorded successfully' })
  async recordMyConsents(
    @AuthUser() user: IUser,
    @Body() dto: RecordUserConsentsDto,
    @Req() req: Request,
  ): Promise<{ success: boolean }> {
    const ipAddress = extractClientIp(req);
    const userAgent = (req.headers['user-agent'] as string | undefined) || null;

    const types = (dto.types || []) as any;

    await this.legalDocumentsService.recordUserConsents({
      userId: user.id,
      types,
      ipAddress,
      userAgent,
    });

    return { success: true };
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new version of a legal document (Admin only)' })
  @ApiResponse({
    status: 201,
    description: 'Legal document version created successfully',
    type: LegalDocumentResponse,
  })
  async createNewVersion(
    @Body() dto: CreateLegalDocumentDto,
  ): Promise<ILegalDocument> {
    const { type, content } = dto;
    return this.legalDocumentsService.createNewVersion(type, content);
  }
}
