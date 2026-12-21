
import {
    ArrayUnique,
    IsArray,
  IsEnum,
  IsISO8601,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import { TaskPriority, TaskStatus } from '../schemas/task.schema';

export class CreateTaskDto {
    @IsString()
    @MinLength(2)
    @MaxLength(150)
    title: string;

    @IsOptional()
    @IsString()
    @MaxLength(2000)
    description?: string;

    @IsOptional()
    @IsEnum(TaskStatus)
    status?: TaskStatus;

    @IsOptional()
    @IsEnum(TaskPriority)
    priority?: TaskPriority;

    @IsOptional()
    @IsMongoId()
    assigneeId?: string | null;

    @IsOptional()
    @IsISO8601()
    dueDate?: string;

    @IsOptional()
    @IsMongoId()
    parentTaskId?: string;
    
    @IsOptional()
    @IsArray()
    @ArrayUnique()
    @IsMongoId({ each: true })
    labelIds?: string[];
}