import { ApiProperty } from '@nestjs/swagger';

export interface IUserDayTarget {
  id: string;
  user_id: string;
  call: number;
  telephone: number;
  video: number;
  sale_volumn: number;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export class UserDayTargetResponse implements IUserDayTarget {
  @ApiProperty()
  id: string;

  @ApiProperty()
  user_id: string;

  @ApiProperty()
  call: number;

  @ApiProperty()
  telephone: number;

  @ApiProperty()
  video: number;

  @ApiProperty()
  sale_volumn: number;

  @ApiProperty()
  is_deleted: boolean;

  @ApiProperty()
  created_at: string;

  @ApiProperty()
  updated_at: string;
}
