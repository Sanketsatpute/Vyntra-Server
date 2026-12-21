import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  Notification,
  NotificationSchema,
} from './schemas/notification.schema';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { OrganizationMember, OrganizationMemberSchema } from '../modules/organizations/schema/organization-member.schema';
import { AuthModule } from '../modules/auth/auth.module';
import { ConfigModule } from '@nestjs/config';
import { Task, TaskSchema } from '../modules/tasks/schemas/task.schema';
import { Milestone, MilestoneSchema } from '../modules/projects/schemas/milestone.schema';
import { DeadlineReminderService } from './deadline-reminder.service';
@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Notification.name,
        schema: NotificationSchema,
      },
      {
        name: OrganizationMember.name,
        schema: OrganizationMemberSchema,
      },
      {
        name: Task.name,
        schema: TaskSchema,
      },
      {
        name: Milestone.name,
        schema: MilestoneSchema,
      },
    ]),
    AuthModule,
    ConfigModule
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsGateway, DeadlineReminderService],
  exports: [NotificationsService, NotificationsGateway],
})
export class NotificationsModule {}