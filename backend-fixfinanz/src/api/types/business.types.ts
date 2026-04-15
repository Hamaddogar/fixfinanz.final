import { ApiProperty } from '@nestjs/swagger';

export enum CompanyStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export interface ICompany {
  id: string;
  name: string;
  created_by: string;
  status: CompanyStatus;
  address?: string | null;
  number_of_employees?: number | null;
  created_at?: string;
  updated_at?: string;
}

export class CompanyResponse implements ICompany {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  created_by: string;

  @ApiProperty({ enum: CompanyStatus })
  status: CompanyStatus;

  @ApiProperty({ required: false, nullable: true })
  address?: string | null;

  @ApiProperty({ required: false, nullable: true })
  number_of_employees?: number | null;

  @ApiProperty()
  created_at?: string;

  @ApiProperty()
  updated_at?: string;
}
