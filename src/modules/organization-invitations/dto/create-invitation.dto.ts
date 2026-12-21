import { IsEmail, IsEnum } from 'class-validator';
import { InvitationRole } from '../schemas/organization-invitation.schema';

export class CreateInvitationDto {
  @IsEmail()
  email: string;

  @IsEnum(InvitationRole)
  role: InvitationRole;
}