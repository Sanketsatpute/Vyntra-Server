
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  IsArray,
  IsMongoId,
  ArrayUnique,
  IsOptional,
} from 'class-validator';

export class CreateTaskCommentDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Comment cannot be empty.' })
  @MaxLength(5000, {
    message: 'Comment cannot exceed 5000 characters.',
  })
  content: string;

    @IsOptional()
    @IsArray()
    @ArrayUnique()
    @IsMongoId({ each: true })
    mentionedUserIds?: string[];
}
