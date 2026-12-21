
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Schema as MongooseSchema } from 'mongoose';
export type TaskActivityDocument =
  HydratedDocument<TaskActivity>;

export enum TaskActivityAction {
  CREATED = 'created',
  UPDATED = 'updated',
  STATUS_CHANGED = 'status_changed',
  ASSIGNED = 'assigned',
  UNASSIGNED = 'unassigned',
  DELETED = 'deleted',
}

@Schema({ timestamps: true })
export class TaskActivity {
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
  performedBy: Types.ObjectId;

  @Prop({
    type: String,
    enum: Object.values(TaskActivityAction),
    required: true,
  })
  action: TaskActivityAction;

  @Prop({ type: String, default: null })
  field?: string | null;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  oldValue?: unknown;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  newValue?: unknown;
}

export const TaskActivitySchema =
  SchemaFactory.createForClass(TaskActivity);

TaskActivitySchema.index({
  organizationId: 1,
  taskId: 1,
  createdAt: -1,
});
