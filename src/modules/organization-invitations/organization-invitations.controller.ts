import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';

import { OrganizationInvitationsService } from './organization-invitations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthService } from '../auth/auth.service';
import { RegisterAndAcceptInvitationDto } from './dto/register-and-accept-invitation.dto';

@Controller('invitations')
export class OrganizationInvitationsController {
  constructor(
    private readonly invitationsService: OrganizationInvitationsService,
    private readonly authService: AuthService,
  ) {}

  // Public endpoint: inspect invitation details.
  @Get(':token')
  getInvitationDetails(
    @Param('token') token: string,
  ) {
    return this.invitationsService.getInvitationDetails(token);
  }

  // Only authenticated users can accept invitations.
  @Post(':token/accept')
  @UseGuards(JwtAuthGuard)
  acceptInvitation(
    @Param('token') token: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.invitationsService.acceptInvitation(
      token,
      user.sub,
    );
  }


  @Post(':token/register-and-accept')
  async registerAndAccept(
    @Param('token') token: string,
    @Body() dto: RegisterAndAcceptInvitationDto,
    @Res({ passthrough: true }) response: Response | any,
  ) {
    const registration =
      await this.invitationsService.registerAndAcceptInvitation(
        token,
        dto,
      );

    const session = await this.authService.createSessionForUser(
      registration.userId,
    );

    const secure = process.env.NODE_ENV === 'production';

    response.cookie('access_token', session.accessToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
      path: '/',
    });

    response.cookie('refresh_token', session.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/auth',
    });

    return {
      message: 'Account created and invitation accepted successfully.',
      user: session.user,
      organizationId: registration.organizationId,
      role: registration.role,
    };
  }

}