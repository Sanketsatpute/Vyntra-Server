import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AttachmentsController } from './attachments.controller';
import { AttachmentsService } from './attachments.service';
import {
  TaskAttachment,
  TaskAttachmentSchema,
} from './schemas/task-attachment.schema';
import { TasksModule } from '../tasks/tasks.module';
import { OrganizationMember, OrganizationMemberSchema } from '../organizations/schema/organization-member.schema';
import { Task, TaskSchema } from '../tasks/schemas/task.schema';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TaskAttachment.name, schema: TaskAttachmentSchema },
      { name: Task.name, schema: TaskSchema },
      { name: OrganizationMember.name, schema: OrganizationMemberSchema },
    ]),
    AuthModule
  ],
  controllers: [AttachmentsController],
  providers: [AttachmentsService],
  exports: [AttachmentsService],
})
export class AttachmentsModule {}