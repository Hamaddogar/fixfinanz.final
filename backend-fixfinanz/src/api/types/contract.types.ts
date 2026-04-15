import { ApiProperty } from '@nestjs/swagger';

export interface IContract {
  id: string;
  company_id: string;
  start_of_contract: string;
  expire_date: string;
  number: string;
  amount: number;
  payment_frequency: string;
  category_id: string;
  policy_template_id?: string;
  sent_email: boolean;
  share: string[];
  created_by: string;
  additional_data?: any;
  length_of_term: number;
  invitation_token?: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export class ContractResponse implements IContract {
  @ApiProperty()
  id: string;

  @ApiProperty()
  company_id: string;

  @ApiProperty()
  start_of_contract: string;

  @ApiProperty()
  expire_date: string;

  @ApiProperty()
  number: string;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  payment_frequency: string;

  @ApiProperty()
  category_id: string;

  @ApiProperty({ required: false })
  policy_template_id?: string;

  @ApiProperty()
  sent_email: boolean;

  @ApiProperty({ type: [String] })
  share: string[];

  @ApiProperty()
  created_by: string;

  @ApiProperty()
  length_of_term: number;

  @ApiProperty({ required: false })
  invitation_token?: string;

  @ApiProperty()
  is_deleted: boolean;

  @ApiProperty()
  created_at: string;

  @ApiProperty()
  updated_at: string;
}
