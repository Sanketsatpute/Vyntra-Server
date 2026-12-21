import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import * as dns from 'node:dns';
import { Label, LabelSchema } from '../src/labels/schemas/label.schema';
import { TaskAttachment, TaskAttachmentSchema } from '../src/modules/attachments/schemas/task-attachment.schema';
import { OrganizationInvitation, OrganizationInvitationSchema } from '../src/modules/organization-invitations/schemas/organization-invitation.schema';
import { Organization, OrganizationSchema } from '../src/modules/organizations/schema/organizaions.schema';
import { OrganizationMember, OrganizationMemberSchema } from '../src/modules/organizations/schema/organization-member.schema';
import { Milestone, MilestoneSchema } from '../src/modules/projects/schemas/milestone.schema';
import { Project, ProjectSchema } from '../src/modules/projects/schemas/project.schema';
import { OrganizationTaskCounter, OrganizationTaskCounterSchema } from '../src/modules/tasks/schemas/organization-task-counter.schema';
import { TaskActivity, TaskActivitySchema } from '../src/modules/tasks/schemas/task-activity.schema';
import { TaskComment, TaskCommentSchema } from '../src/modules/tasks/schemas/task-comment.schema';
import { Task, TaskSchema } from '../src/modules/tasks/schemas/task.schema';
import { User, UserSchema } from '../src/modules/users/schema/user.schema';
import { Notification, NotificationSchema } from '../src/notifications/schemas/notification.schema';


// Use public resolvers for Node's SRV/TXT lookups when the local router DNS
// resolver refuses queries from Node.js. This does not bypass Atlas IP access rules.
dns.setServers(['8.8.8.8', '1.1.1.1']);

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        serverSelectionTimeoutMS: 15000,
      }),
    }),
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Organization.name, schema: OrganizationSchema },
      { name: OrganizationMember.name, schema: OrganizationMemberSchema },
      { name: Project.name, schema: ProjectSchema },
      { name: Milestone.name, schema: MilestoneSchema },
      { name: Task.name, schema: TaskSchema },
      { name: OrganizationTaskCounter.name, schema: OrganizationTaskCounterSchema },
      { name: TaskActivity.name, schema: TaskActivitySchema },
      { name: TaskComment.name, schema: TaskCommentSchema },
      { name: OrganizationInvitation.name, schema: OrganizationInvitationSchema },
      { name: TaskAttachment.name, schema: TaskAttachmentSchema },
      { name: Notification.name, schema: NotificationSchema },
      { name: Label.name, schema: LabelSchema },
    ]),
  ],
})
export class SeedDemoModule {}
