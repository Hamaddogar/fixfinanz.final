import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class MetaAuthDto {
  @ApiProperty({
    description: 'Facebook access token',
    example: 'EAABziPGwZBiEBAHT...',
  })
  @IsNotEmpty()
  @IsString()
  accessToken: string;
}
