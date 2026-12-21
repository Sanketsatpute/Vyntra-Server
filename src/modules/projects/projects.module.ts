
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

import { Project, ProjectSchema } from './schemas/project.schema';
import { Milestone, MilestoneSchema } from './schemas/milestone.schema';
import {
  OrganizationMember,
  OrganizationMemberSchema,
} from '../organizations/schema/organization-member.schema';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Project.name, schema: ProjectSchema },
      {
        name: OrganizationMember.name,
        schema: OrganizationMemberSchema,
      },
      {
        name: Milestone.name,
        schema: MilestoneSchema,
      },
    ]),
    AuthModule
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
