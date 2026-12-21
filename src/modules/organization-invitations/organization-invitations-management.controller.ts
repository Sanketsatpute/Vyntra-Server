
import {
    Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { OrganizationInvitationsService } from './organization-invitations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { CreateInvitationDto } from './dto/create-invitation.dto';

@Controller('organizations/:organizationId/invitations')
@UseGuards(JwtAuthGuard)
export class OrganizationInvitationsManagementController {
  constructor(
    private readonly invitationsService: OrganizationInvitationsService,
  ) {}

  @Get()
  findAll(
    @CurrentUser() user: { sub: string },
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
  ) {
    return this.invitationsService.findAllInvitations(
      user.sub,
      organizationId,
    );
  }

    @Patch(':invitationId/revoke')
    revoke(
        @CurrentUser() user: { sub: string },
        @Param('organizationId', ParseObjectIdPipe) organizationId: string,
        @Param('invitationId', ParseObjectIdPipe) invitationId: string,
    ) {
        return this.invitationsService.revokeInvitation(
            user.sub,
            organizationId,
            invitationId,
        );
    }

    @Post(':invitationId/resend')
    resend(
        @CurrentUser() user: { sub: string },
        @Param('organizationId', ParseObjectIdPipe) organizationId: string,
        @Param('invitationId', ParseObjectIdPipe) invitationId: string,
    ) {
        return this.invitationsService.resendInvitation(
            user.sub,
            organizationId,
            invitationId,
        );
    }

    @Post()
    async createInvitation(
        @Param('organizationId') organizationId: string,
        @CurrentUser() user: any,
        @Body() dto: CreateInvitationDto,
    ) {
        return this.invitationsService.createInvitation(
        user.sub,
        organizationId,
        dto.email,
        dto.role
        );
    }
}