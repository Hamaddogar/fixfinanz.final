import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ProfessionalGroup } from '@api/types/user.types';

export class CreateInsurancePolicyTemplateDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsUUID()
  category_id: string;

  @ApiProperty()
  @IsBoolean()
  visible_role10: boolean;

  @ApiProperty()
  @IsBoolean()
  visible_role11: boolean;

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  role11_groups?: ProfessionalGroup[];
}
