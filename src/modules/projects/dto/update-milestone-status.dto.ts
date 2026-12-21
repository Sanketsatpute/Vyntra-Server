import { IsIn } from 'class-validator';

export class UpdateMilestoneStatusDto {
  @IsIn(['in_progress', 'completed', 'upcoming'])
  status: 'in_progress' | 'completed' | 'upcoming';
}