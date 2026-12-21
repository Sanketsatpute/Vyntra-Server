import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TaskAttachmentDocument =
  HydratedDocument<TaskAttachment>;

@Schema({ timestamps: true })
export class TaskAttachment {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Task',
    required: true,
    index: true,
  })
  taskId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  uploadedBy: Types.ObjectId;

  @Prop({ required: true, trim: true })
  originalName: string;

  @Prop({ required: true })
  storageKey: string;

  @Prop({ required: true })
  mimeType: string;

  @Prop({ required: true, min: 0 })
  size: number;
}

export const TaskAttachmentSchema =
  SchemaFactory.createForClass(TaskAttachment);

TaskAttachmentSchema.index({
  organizationId: 1,
  taskId: 1,
  createdAt: -1,
});