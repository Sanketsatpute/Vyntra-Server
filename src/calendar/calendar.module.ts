
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CalendarController } from './calendar.controller';
import { CalendarService } from './calendar.service';


import {
  OrganizationMember,
  OrganizationMemberSchema,
} from '../modules/organizations/schema/organization-member.schema';
import { Task, TaskSchema } from '../modules/tasks/schemas/task.schema';
import { Milestone, MilestoneSchema } from '../modules/projects/schemas/milestone.schema';
import { AuthModule } from '../modules/auth/auth.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Task.name,
        schema: TaskSchema,
      },
      {
        name: Milestone.name,
        schema: MilestoneSchema,
      },
      {
        name: OrganizationMember.name,
        schema: OrganizationMemberSchema,
      },
    ]),
    AuthModule
  ],
  controllers: [CalendarController],
  providers: [CalendarService],
})
export class CalendarModule {}
