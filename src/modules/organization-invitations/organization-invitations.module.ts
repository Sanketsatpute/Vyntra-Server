import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  OrganizationInvitation,
  OrganizationInvitationSchema,
} from './schemas/organization-invitation.schema';

import { OrganizationInvitationsService } from './organization-invitations.service';
import { OrganizationInvitationsController } from './organization-invitations.controller';

import { OrganizationsModule } from '../organizations/organizations.module';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { OrganizationInvitationsManagementController } from './organization-invitations-management.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: OrganizationInvitation.name,
        schema: OrganizationInvitationSchema,
      },
    ]),
    OrganizationsModule,
    AuthModule,
    UsersModule
  ],
    controllers: [
        OrganizationInvitationsController,
        OrganizationInvitationsManagementController,
    ],
  providers: [OrganizationInvitationsService],
  exports: [OrganizationInvitationsService],
})
export class OrganizationInvitationsModule {}