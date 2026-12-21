import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  Notification,
  NotificationDocument,
  NotificationType,
} from './schemas/notification.schema';
import { NotificationsGateway } from './notifications.gateway';

interface CreateNotificationPayload {
  organizationId: string;
  recipientId: string;
  actorId?: string | null;
  taskId?: string | null;
  milestoneId?: string | null;
  type: NotificationType;
  message: string;
  commentId?: string | null;
  reminderKey?: string | null;
}

@Injectable()
export class NotificationsService {
    constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,

    private readonly notificationsGateway: NotificationsGateway,
    ) {}

    async create(payload: CreateNotificationPayload) {
        // Don't notify users about their own actions.
        if (
            payload.actorId &&
            payload.recipientId === payload.actorId
        ) {
            return null;
        }
        const notification = await this.notificationModel.create({
            organizationId: new Types.ObjectId(payload.organizationId),
            recipientId: new Types.ObjectId(payload.recipientId),

            actorId: payload.actorId
                ? new Types.ObjectId(payload.actorId)
                : null,

            taskId: payload.taskId
                ? new Types.ObjectId(payload.taskId)
                : null,

            milestoneId: payload.milestoneId
                ? new Types.ObjectId(payload.milestoneId)
                : null,

            type: payload.type,
            message: payload.message,
            reminderKey: payload.reminderKey ?? null,

            commentId: payload.commentId
                ? new Types.ObjectId(payload.commentId)
                : null,
            });

        // Send real-time notification to the recipient.
        this.notificationsGateway.sendToUser(
            payload.recipientId,
            notification,
        );

        return notification;
    }

  async getNotifications(
    userId: string,
    organizationId: string,
    limit = 30,
  ) {
    return this.notificationModel
      .find({
        recipientId: new Types.ObjectId(userId),
        organizationId: new Types.ObjectId(organizationId),
      })
      .populate('actorId', 'fullName email')
    .populate('taskId', 'title status')
    .populate({
    path: 'milestoneId',
    select: 'name status projectId'
    })
  }

  async getUnreadCount(userId: string, organizationId: string) {
    return this.notificationModel.countDocuments({
      recipientId: new Types.ObjectId(userId),
      organizationId: new Types.ObjectId(organizationId),
      isRead: false,
    });
  }

  async markAsRead(
    userId: string,
    organizationId: string,
    notificationId: string,
  ) {
    return this.notificationModel.findOneAndUpdate(
      {
        _id: new Types.ObjectId(notificationId),
        recipientId: new Types.ObjectId(userId),
        organizationId: new Types.ObjectId(organizationId),
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      },
      { new: true },
    );
  }

  async markAllAsRead(userId: string, organizationId: string) {
    return this.notificationModel.updateMany(
      {
        recipientId: new Types.ObjectId(userId),
        organizationId: new Types.ObjectId(organizationId),
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      },
    );
  }
}