import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsEmail,
  IsNotEmpty,
  IsUUID,
} from 'class-validator';

export class CreateCompanyDto {
  @ApiProperty({ description: 'Name of the company' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Company address', required: false })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiProperty({ description: 'Number of employees', required: false })
  @IsNumber()
  @IsOptional()
  number_of_employees?: number;

  @ApiProperty({ description: 'Status of the company', required: false })
  @IsString()
  @IsOptional()
  status?: string;
}

export class UpdateCompanyDto extends CreateCompanyDto {}

export class CreateStageDto {
  @ApiProperty({ description: 'Pipeline ID this stage belongs to' })
  @IsNumber()
  pipeline_id: number;

  @ApiProperty({ description: 'Name of the stage' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Color for the stage', required: false })
  @IsString()
  @IsOptional()
  color?: string;

  @ApiProperty({
    description: 'Position of the stage in the pipeline',
    required: false,
  })
  @IsNumber()
  @IsOptional()
  position?: number;
}

export class UpdateStageDto extends CreateStageDto {}

export class SetCeoConsultantDto {
  @ApiProperty({
    description: 'Financial advisor (consultant) user ID to assign to the CEO',
  })
  @IsUUID()
  @IsNotEmpty()
  consultant_id: string;
}

export class InviteEmployeeDto {
  @ApiProperty({ description: 'First name of the employee' })
  @IsString()
  @IsNotEmpty()
  first_name: string;

  @ApiProperty({ description: 'Last name of the employee' })
  @IsString()
  @IsNotEmpty()
  last_name: string;

  @ApiProperty({ description: 'Employee email' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ description: 'Employee phone number', required: false })
  @IsString()
  @IsOptional()
  phone?: string;
}
