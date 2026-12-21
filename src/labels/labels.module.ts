import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Label, LabelSchema } from './schemas/label.schema';

import { LabelsService } from './labels.service';
import { LabelsController } from './labels.controller';
import { Task, TaskSchema } from '../modules/tasks/schemas/task.schema';
import { OrganizationMember, OrganizationMemberSchema } from '../modules/organizations/schema/organization-member.schema';
import { AuthModule } from '../modules/auth/auth.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Label.name,
        schema: LabelSchema,
      },
      {
        name: Task.name,
        schema: TaskSchema,
      },
      {
        name: OrganizationMember.name,
        schema: OrganizationMemberSchema,
      },
    ]),
    AuthModule
  ],
  controllers: [LabelsController],
  providers: [LabelsService],
  exports: [LabelsService],
})
export class LabelsModule {}