
import { IsDateString } from 'class-validator';

export class CalendarQueryDto {
  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;
}
