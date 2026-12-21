
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { Task, TaskSchema } from './schemas/task.schema';
import {
  Project,
  ProjectSchema,
} from '../projects/schemas/project.schema';
import {
  TaskActivity,
  TaskActivitySchema,
} from './schemas/task-activity.schema';
import {
  OrganizationMember,
  OrganizationMemberSchema,
} from '../organizations/schema/organization-member.schema';
import { TaskActivityService } from './task-activity.service';
import { AuthModule } from '../auth/auth.module';
import { OrganizationTasksController } from './organization-tasks.controller';
import { NotificationsModule } from '../../notifications/notifications.module';
import { OrganizationTaskCounter, OrganizationTaskCounterSchema } from './schemas/organization-task-counter.schema';
import {
  TaskComment,
  TaskCommentSchema,
} from './schemas/task-comment.schema';
import { TaskCommentsService } from './task-comments.service';
import { TaskCommentsController } from './task-comments.controller';
import { Label, LabelSchema } from '../../labels/schemas/label.schema';
@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: Task.name, schema: TaskSchema },
      { name: Project.name, schema: ProjectSchema },
      {
        name: OrganizationMember.name,
        schema: OrganizationMemberSchema,
      },
      {
        name: TaskActivity.name,
        schema: TaskActivitySchema,
      },
      {
        name: OrganizationTaskCounter.name,
        schema: OrganizationTaskCounterSchema,
      },
      {
        name: TaskComment.name,
        schema: TaskCommentSchema,
      },
      {
        name: Label.name,
        schema: LabelSchema,
      },
    ]),
  ],
  controllers: [TasksController, OrganizationTasksController, TaskCommentsController],
  providers: [TasksService, TaskActivityService, TaskCommentsService],
  exports: [TasksService],
})
export class TasksModule {}
