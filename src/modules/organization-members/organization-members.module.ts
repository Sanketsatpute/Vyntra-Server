import { Module } from '@nestjs/common';

import { OrganizationMembersController } from './organization-members.controller';
import { OrganizationsModule } from '../organizations/organizations.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [OrganizationsModule, AuthModule],
  controllers: [OrganizationMembersController]
})
export class OrganizationMembersModule {}