import { ApiProperty } from '@nestjs/swagger';
import { ProfessionalGroup } from './user.types';

export interface IInsurancePolicyTemplate {
  id: string;
  name: string;
  category_id: string;
  visible_role10: boolean;
  visible_role11: boolean;
  role11_groups: ProfessionalGroup[];
  created_by?: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;

  // Optional join
  categories?: {
    name: string;
  };
}

export class InsurancePolicyTemplateResponse
  implements IInsurancePolicyTemplate
{
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  category_id: string;

  @ApiProperty()
  visible_role10: boolean;

  @ApiProperty()
  visible_role11: boolean;

  @ApiProperty({ type: [String] })
  role11_groups: ProfessionalGroup[];

  @ApiProperty({ required: false, nullable: true })
  created_by?: string | null;

  @ApiProperty()
  is_deleted: boolean;

  @ApiProperty()
  created_at: string;

  @ApiProperty()
  updated_at: string;

  @ApiProperty({ required: false })
  categories?: { name: string };
}
