
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TaskDocument = HydratedDocument<Task>;

export enum TaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  IN_REVIEW = 'in_review',
  DONE = 'done',
}

export enum TaskPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

@Schema({ timestamps: true })
export class Task {
  @Prop({ required: true, trim: true, minlength: 2, maxlength: 150 })
  title: string;

  @Prop({ type: String, trim: true })
  taskNumber?: string;

  @Prop({ default: '', maxlength: 2000 })
  description: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Project',
    required: true,
    index: true,
  })
  projectId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Task',
    default: null,
    index: true,
  })
  parentTaskId: Types.ObjectId | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  createdBy: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    default: null,
  })
  assigneeId: Types.ObjectId | null;

  @Prop({
    type: [
        {
        type: Types.ObjectId,
        ref: 'Label',
        },
    ],
    default: [],
  })
  labelIds: Types.ObjectId[];

  @Prop({
    type: String,
    enum: Object.values(TaskStatus),
    default: TaskStatus.TODO,
  })
  status: TaskStatus;

  @Prop({
    type: String,
    enum: Object.values(TaskPriority),
    default: TaskPriority.MEDIUM,
  })
  priority: TaskPriority;

  @Prop({ type: Date, default: null })
  dueDate: Date | null;

  @Prop({ type: Date, default: null })
  completedAt: Date | null;
}

export const TaskSchema = SchemaFactory.createForClass(Task);

TaskSchema.index({ organizationId: 1, projectId: 1, createdAt: -1 });
TaskSchema.index({ organizationId: 1, status: 1 });
TaskSchema.index({ organizationId: 1, assigneeId: 1 });
TaskSchema.index(
  { organizationId: 1, taskNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      taskNumber: { $type: 'string' },
    },
  },
);
TaskSchema.index({
  organizationId: 1,
  parentTaskId: 1,
});

TaskSchema.index({
  organizationId: 1,
  labelIds: 1,
});