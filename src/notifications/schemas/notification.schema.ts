
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type NotificationDocument = HydratedDocument<Notification>;

export enum NotificationType {
  TASK_ASSIGNED = 'task_assigned',
  TASK_REASSIGNED = 'task_reassigned',
  TASK_UPDATED = 'task_updated',
  TASK_STATUS_CHANGED = 'task_status_changed',
  USER_MENTIONED = 'user_mentioned',

  TASK_DEADLINE_REMINDER = 'task_deadline_reminder',
  TASK_OVERDUE = 'task_overdue',
  MILESTONE_DEADLINE_REMINDER = 'milestone_deadline_reminder',
  MILESTONE_OVERDUE = 'milestone_overdue',
}

@Schema({ timestamps: true })
export class Notification {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  recipientId: Types.ObjectId;

  // Null for system-generated notifications.
  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    default: null,
  })
  actorId: Types.ObjectId | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'Task',
    default: null,
  })
  taskId: Types.ObjectId | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'Milestone',
    default: null,
  })
  milestoneId: Types.ObjectId | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'TaskComment',
    default: null,
  })
  commentId: Types.ObjectId | null;

  @Prop({
    type: String,
    enum: Object.values(NotificationType),
    required: true,
  })
  type: NotificationType;

  @Prop({ type: String, required: true })
  message: string;

  // Used to prevent duplicate scheduled reminders.
  @Prop({
    type: String,
    default: null,
  })
  reminderKey: string | null;

  @Prop({ type: Boolean, default: false, index: true })
  isRead: boolean;

  @Prop({ type: Date, default: null })
  readAt: Date | null;
}

export const NotificationSchema =
  SchemaFactory.createForClass(Notification);

NotificationSchema.index({
  organizationId: 1,
  recipientId: 1,
  createdAt: -1,
});

// A reminder can only be created once for a given recipient and key.
NotificationSchema.index(
  {
    organizationId: 1,
    recipientId: 1,
    reminderKey: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      reminderKey: { $type: 'string' },
    },
  },
);
