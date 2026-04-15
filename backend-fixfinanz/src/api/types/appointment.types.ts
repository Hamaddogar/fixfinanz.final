import { ApiProperty } from '@nestjs/swagger';

export interface IAppointment {
  id: string;
  created_by: string;
  customer_id: string;
  pipeline_id?: string;
  event_id?: string;
  date: string;
  start_time: string;
  end_time: string;
  status?: string;
  google_event_id?: string;
  sent_remainder_email: boolean;
  appointment?: any;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export class AppointmentResponse implements IAppointment {
  @ApiProperty()
  id: string;

  @ApiProperty()
  created_by: string;

  @ApiProperty()
  customer_id: string;

  @ApiProperty({ required: false })
  pipeline_id?: string;

  @ApiProperty({ required: false })
  event_id?: string;

  @ApiProperty()
  date: string;

  @ApiProperty()
  start_time: string;

  @ApiProperty()
  end_time: string;

  @ApiProperty({ required: false })
  status?: string;

  @ApiProperty({ required: false })
  google_event_id?: string;

  @ApiProperty()
  sent_remainder_email: boolean;

  @ApiProperty({ required: false })
  appointment?: any;

  @ApiProperty()
  is_deleted: boolean;

  @ApiProperty()
  created_at: string;

  @ApiProperty()
  updated_at: string;
}
