import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class ImportUsersDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'Excel file containing user data',
  })
  file: Express.Multer.File;

  @ApiProperty({
    description: 'ID of the pipeline',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  pipeline_id: string;

  @ApiProperty({
    description: 'ID of the stage',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  stage_id: string;
}
