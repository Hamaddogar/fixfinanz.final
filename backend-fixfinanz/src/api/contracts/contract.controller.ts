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
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ContractService } from './contract.service';
import {
  CreateContractDto,
  UpdateContractDto,
  ShareContractDto,
} from './dto/contract.dto';
import { ContractResponse } from '@api/types/contract.types';
import { UserRole } from '@api/types/user.types';
import { RolesGuard } from '@api/auth/guards/roles.guard';
import { Roles } from '@api/auth/decorators/roles.decorator';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { AuthenticatedRequest } from '@api/auth/types/auth.types';

@ApiTags('Contracts')
@Controller('contracts')
@UseGuards(AuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class ContractController {
  private readonly logger = new Logger(ContractController.name);

  constructor(private readonly contractService: ContractService) {}

  @Get()
  @Roles(UserRole.USER, UserRole.CEO, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all contracts' })
  @ApiResponse({
    status: 200,
    description: 'Returns all contracts',
    type: [ContractResponse],
  })
  async getContracts(
    @Req() req: AuthenticatedRequest,
  ): Promise<ContractResponse[]> {
    return this.contractService.getContracts(req.user.id);
  }

  @Get(':id')
  @Roles(UserRole.USER, UserRole.CEO)
  @ApiOperation({ summary: 'Get a contract by ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns a contract',
    type: ContractResponse,
  })
  async getContract(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<ContractResponse> {
    return this.contractService.getContract(id, req.user.id);
  }

  @Post()
  @Roles(UserRole.USER, UserRole.CEO)
  @ApiOperation({ summary: 'Create a new contract' })
  @ApiResponse({
    status: 201,
    description: 'Contract created',
    type: ContractResponse,
  })
  async createContract(
    @Body() dto: CreateContractDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ContractResponse> {
    this.logger.log(
      `POST /contracts – userId=${req.user.id} role=${req.user.role} body=${JSON.stringify(dto)}`,
    );
    try {
      const result = await this.contractService.createContract(
        req.user.id,
        req.user.role,
        dto,
      );
      this.logger.log(`POST /contracts – created contractId=${result.id} userId=${req.user.id}`);
      return result;
    } catch (error) {
      this.logger.error(
        `POST /contracts – FAILED userId=${req.user.id} role=${req.user.role} body=${JSON.stringify(dto)} error=${(error as Error)?.message}`,
        (error as Error)?.stack,
      );
      throw error;
    }
  }

  @Put(':id')
  @Roles(UserRole.USER, UserRole.CEO)
  @ApiOperation({ summary: 'Update a contract' })
  @ApiResponse({
    status: 200,
    description: 'Contract updated',
    type: ContractResponse,
  })
  async updateContract(
    @Param('id') id: string,
    @Body() dto: UpdateContractDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ContractResponse> {
    return this.contractService.updateContract(id, req.user.id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.USER, UserRole.CEO)
  @ApiOperation({ summary: 'Delete a contract' })
  @ApiResponse({ status: 200, description: 'Contract deleted' })
  async deleteContract(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    return this.contractService.deleteContract(id, req.user.id);
  }

  @Post(':id/share')
  @Roles(UserRole.USER, UserRole.CEO)
  @ApiOperation({ summary: 'Share a contract with other users' })
  @ApiResponse({
    status: 200,
    description: 'Contract shared successfully',
    type: ContractResponse,
  })
  async shareContract(
    @Param('id') id: string,
    @Body() dto: ShareContractDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ContractResponse> {
    return this.contractService.shareContract(id, req.user.id, dto);
  }
}
