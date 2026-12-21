
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TaskCommentDocument = HydratedDocument<TaskComment>;

@Schema({ timestamps: true })
export class TaskComment {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Task',
    required: true,
  })
  taskId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  authorId: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    trim: true,
  })
  content: string;

  @Prop({
        type: [{ type: Types.ObjectId, ref: 'User' }],
        default: [],
    })
    mentionedUserIds: Types.ObjectId[];
}

export const TaskCommentSchema =
  SchemaFactory.createForClass(TaskComment);

TaskCommentSchema.index({
  organizationId: 1,
  taskId: 1,
  createdAt: 1,
});