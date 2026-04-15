import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsUUID, Min } from 'class-validator';

export class CreateUserDayTargetDto {
  @ApiProperty()
  @IsUUID()
  user_id: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  call: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  telephone: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  video: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  sale_volumn: number;
}

export class UpdateUserDayTargetDto {
  @ApiProperty({ required: false })
  @IsNumber()
  @Min(0)
  @IsOptional()
  call?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @Min(0)
  @IsOptional()
  telephone?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @Min(0)
  @IsOptional()
  video?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @Min(0)
  @IsOptional()
  sale_volumn?: number;
}
