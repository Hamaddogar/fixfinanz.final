import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateNotificationSettingDto {
  @ApiProperty({
    description: 'Whether the notification is enabled',
    example: true,
  })
  @IsBoolean()
  is_enabled: boolean;
}
