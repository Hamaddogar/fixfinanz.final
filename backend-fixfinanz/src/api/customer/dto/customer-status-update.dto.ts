import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsIn } from 'class-validator';

export class CustomerStatusUpdateDto {
  @ApiProperty({
    description: 'Customer status',
    example: 'Terminiert',
    enum: ['Terminiert', 'Nicht erreicht', 'Follow up', 'Ungeeignet'],
  })
  @IsString()
  @IsNotEmpty()
  @IsIn(['Terminiert', 'Nicht erreicht', 'Follow up', 'Ungeeignet'])
  status: string;
}
