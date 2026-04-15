import { IsBoolean, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateTemplateStatusDto {
  @ApiProperty({
    description: 'Whether the template should be enabled or disabled',
    example: true,
  })
  @IsBoolean()
  @IsNotEmpty()
  is_enabled: boolean;
}
