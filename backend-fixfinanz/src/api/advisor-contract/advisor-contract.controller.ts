import {
  Body,
  Controller,
  Get,
  Put,
  Req,
  UseGuards,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { UserRole } from '@api/types/user.types';
import { AdvisorContractService } from './advisor-contract.service';
import { UpdateAdvisorContractDto } from './dto/advisor-contract.dto';
import { AdvisorContractResponse } from './dto/advisor-contract.response';
import { IAdvisorContract } from '@api/types/advisor-contract.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { RequestWithUser } from '@api/types/auth.types';
import { Response } from 'express';

@ApiTags('Advisor Contract')
@Controller('advisor-contract')
@UseGuards(AuthGuard, RolesGuard)
@Roles(
  UserRole.ADMIN,
  UserRole.FINANCE_ADVISOR,
  UserRole.PREMIUM_FINANCE_ADVISOR,
  UserRole.FREE_FINANCE_ADVISOR,
  UserRole.AGENCY_FINANCE_ADVISOR,
)
@ApiBearerAuth('access-token')
export class AdvisorContractController {
  constructor(
    private readonly advisorContractService: AdvisorContractService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get AdvisorContract' })
  @ApiResponse({
    status: 200,
    description: 'AdvisorContract details',
    type: AdvisorContractResponse,
  })
  async getAdvisorContract(): Promise<IAdvisorContract> {
    return this.advisorContractService.getAdvisorContract();
  }

  @Put()
  @ApiOperation({ summary: 'Update AdvisorContract' })
  @ApiResponse({
    status: 200,
    description: 'AdvisorContract updated successfully',
    type: AdvisorContractResponse,
  })
  async updateAdvisorContract(
    @Body() dto: UpdateAdvisorContractDto,
  ): Promise<IAdvisorContract> {
    return this.advisorContractService.updateAdvisorContract(dto);
  }

  @Get('download-pdf')
  @ApiOperation({ summary: 'Download advisor contract as PDF' })
  @ApiResponse({
    status: 200,
    description: 'Returns the contract PDF',
  })
  async downloadPDFContract(
    @Req() req: RequestWithUser,
    @Res() res: Response,
  ): Promise<void> {
    const pdfBuffer = await this.advisorContractService.downloadPDFContract(
      req.user.id,
    );

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename=advisor_contract.pdf',
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
