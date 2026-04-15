import { ApiProperty } from '@nestjs/swagger';

export enum SupportCategoryStatus {
  ACTIVE = 1,
  INACTIVE = 2,
}

export interface ISupportCategory {
  id: string;
  name: string;
  slug: string;
  status: SupportCategoryStatus;
  user_id: string;
  created_at?: string;
  updated_at?: string;
}

export class SupportCategoryResponse implements ISupportCategory {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ enum: SupportCategoryStatus })
  status: SupportCategoryStatus;

  @ApiProperty()
  user_id: string;

  @ApiProperty()
  created_at?: string;

  @ApiProperty()
  updated_at?: string;
}
