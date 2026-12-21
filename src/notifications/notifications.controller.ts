import {
  Controller,
  Get,
  Patch,
  Param,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';


import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../modules/auth/guards/jwt-auth.guard';
import { OrganizationMember, OrganizationMemberDocument } from '../modules/organizations/schema/organization-member.schema';
import { CurrentUser, type AuthenticatedUser } from '../modules/auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('organizations/:organizationId/notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,

    @InjectModel(OrganizationMember.name)
    private readonly memberModel: Model<OrganizationMemberDocument>,
  ) {}

  private async verifyMembership(
    userId: string,
    organizationId: string,
  ) {
    const membership = await this.memberModel.findOne({
      userId: new Types.ObjectId(userId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!membership) {
      throw new ForbiddenException(
        'You are not a member of this organization.',
      );
    }
  }

  @Get()
  async getNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
  ) {
    await this.verifyMembership(user.sub, organizationId);

    return this.notificationsService.getNotifications(
      user.sub,
      organizationId,
    );
  }

  @Get('unread-count')
  async getUnreadCount(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
  ) {
    await this.verifyMembership(user.sub, organizationId);

    return {
      count: await this.notificationsService.getUnreadCount(
        user.sub,
        organizationId,
      ),
    };
  }

  @Patch('read-all')
  async markAllAsRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
  ) {
    await this.verifyMembership(user.sub, organizationId);

    return this.notificationsService.markAllAsRead(
      user.sub,
      organizationId,
    );
  }

  @Patch(':notificationId/read')
  async markAsRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('notificationId', ParseObjectIdPipe) notificationId: string,
  ) {
    await this.verifyMembership(user.sub, organizationId);

    return this.notificationsService.markAsRead(
      user.sub,
      organizationId,
      notificationId,
    );
  }
}