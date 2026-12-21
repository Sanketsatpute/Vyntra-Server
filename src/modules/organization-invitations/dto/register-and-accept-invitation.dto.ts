
import { IsString, MinLength, MaxLength } from 'class-validator';

export class RegisterAndAcceptInvitationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
