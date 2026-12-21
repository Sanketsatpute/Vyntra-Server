
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  TaskComment,
  TaskCommentDocument,
} from './schemas/task-comment.schema';
import {
  Task,
  TaskDocument,
} from './schemas/task.schema';

import {
  OrganizationMember,
  OrganizationMemberDocument,
} from '../organizations/schema/organization-member.schema';

import { CreateTaskCommentDto } from './dto/create-task-comment.dto';
import { NotificationsGateway } from '../../notifications/notifications.gateway';
import { NotificationsService } from '../../notifications/notifications.service';
import { NotificationType } from '../../notifications/schemas/notification.schema';

@Injectable()
export class TaskCommentsService {
  constructor(
    @InjectModel(TaskComment.name)
    private readonly commentModel: Model<TaskCommentDocument>,

    @InjectModel(Task.name)
    private readonly taskModel: Model<TaskDocument>,

    @InjectModel(OrganizationMember.name)
    private readonly memberModel: Model<OrganizationMemberDocument>,
    private readonly notificationsGateway: NotificationsGateway,
    private readonly notificationsService: NotificationsService
  ) {}

  private async verifyMembership(
    userId: string,
    organizationId: string,
  ) {
    const membership = await this.memberModel.findOne({
      userId: new Types.ObjectId(userId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!membership) {
      throw new ForbiddenException(
        'You are not a member of this organization.',
      );
    }
  }

  private async verifyTask(
    organizationId: string,
    taskId: string,
  ) {
    const task = await this.taskModel.findOne({
      _id: new Types.ObjectId(taskId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!task) {
      throw new NotFoundException('Task not found.');
    }

    return task;
  }

  async create(
    userId: string,
    organizationId: string,
    taskId: string,
    dto: CreateTaskCommentDto,
  ) {
    await this.verifyMembership(userId, organizationId);
    await this.verifyTask(organizationId, taskId);

    const mentionedUserIds = [
        ...new Set(dto.mentionedUserIds ?? []),
    ];

    await this.verifyMentionedUsers(
        organizationId,
        mentionedUserIds,
    );

    const comment = await this.commentModel.create({
      organizationId: new Types.ObjectId(organizationId),
      taskId: new Types.ObjectId(taskId),
      authorId: new Types.ObjectId(userId),
      content: dto.content,
      mentionedUserIds: mentionedUserIds.map(
            (id) => new Types.ObjectId(id),
        ),
    });

    await this.notifyMentionedUsers(
        organizationId,
        taskId,
        comment._id.toString(),
        userId,
        mentionedUserIds,
    );

    const createdComment = await this.commentModel
    .findById(comment._id)
    .populate('authorId', 'fullName email')
    .lean();

    this.notificationsGateway.sendOrganizationComment(
    organizationId,
    {
        action: 'created',
        taskId,
        commentId: comment._id.toString(),
    },
    );

    return createdComment;
  }

  async findAll(
    userId: string,
    organizationId: string,
    taskId: string,
  ) {
    await this.verifyMembership(userId, organizationId);
    await this.verifyTask(organizationId, taskId);

    return this.commentModel
      .find({
        organizationId: new Types.ObjectId(organizationId),
        taskId: new Types.ObjectId(taskId),
      })
      .populate('authorId', 'fullName email')
      .sort({ createdAt: 1 })
      .lean();
  }

  async update(
    userId: string,
    organizationId: string,
    taskId: string,
    commentId: string,
    dto: CreateTaskCommentDto,
  ) {
    await this.verifyMembership(userId, organizationId);
    await this.verifyTask(organizationId, taskId);

    const existingComment = await this.commentModel.findOne({
        _id: new Types.ObjectId(commentId),
        organizationId: new Types.ObjectId(organizationId),
        taskId: new Types.ObjectId(taskId),
        authorId: new Types.ObjectId(userId),
    });

    if (!existingComment) {
        throw new NotFoundException(
            'Comment not found or you are not authorized to edit it.',
        );
    }


    const mentionedUserIds = [
        ...new Set(dto.mentionedUserIds ?? []),
    ];

    await this.verifyMentionedUsers(
        organizationId,
        mentionedUserIds,
    );
    const comment = await this.commentModel.findOneAndUpdate(
      {
        _id: new Types.ObjectId(commentId),
        organizationId: new Types.ObjectId(organizationId),
        taskId: new Types.ObjectId(taskId),
        authorId: new Types.ObjectId(userId),
      },
      {
        $set: {
            content: dto.content,
            mentionedUserIds: mentionedUserIds.map(
            (id) => new Types.ObjectId(id),
            ),
        },
      },
      { new: true, runValidators: true },
    );

    if (!comment) {
      throw new NotFoundException(
        'Comment not found or you are not authorized to edit it.',
      );
    }


    const previousMentionIds = existingComment.mentionedUserIds.map(
        (id) => id.toString(),
    );

    const newlyMentionedUsers = mentionedUserIds.filter(
        (id) => !previousMentionIds.includes(id),
    );

    await this.notifyMentionedUsers(
        organizationId,
        taskId,
        comment._id.toString(),
        userId,
        newlyMentionedUsers,
    );

    const updatedComment = await this.commentModel
    .findById(comment._id)
    .populate('authorId', 'fullName email')
    .lean();

    this.notificationsGateway.sendOrganizationComment(
    organizationId,
    {
        action: 'updated',
        taskId,
        commentId: comment._id.toString(),
    },
    );

    return updatedComment;
  }

  async remove(
    userId: string,
    organizationId: string,
    taskId: string,
    commentId: string,
  ) {
    await this.verifyMembership(userId, organizationId);
    await this.verifyTask(organizationId, taskId);

    const comment = await this.commentModel.findOneAndDelete({
      _id: new Types.ObjectId(commentId),
      organizationId: new Types.ObjectId(organizationId),
      taskId: new Types.ObjectId(taskId),
      authorId: new Types.ObjectId(userId),
    });

    if (!comment) {
      throw new NotFoundException(
        'Comment not found or you are not authorized to delete it.',
      );
    }

    this.notificationsGateway.sendOrganizationComment(
        organizationId,
        {
            action: 'deleted',
            taskId,
            commentId: comment._id.toString(),
        },
    );

    return { message: 'Comment deleted successfully.' };
  }

    private async verifyMentionedUsers(
        organizationId: string,
        mentionedUserIds: string[],
    ) {
        if (!mentionedUserIds.length) return;

        const uniqueIds = [...new Set(mentionedUserIds)];

        const validMembers = await this.memberModel
            .find({
            organizationId: new Types.ObjectId(organizationId),
            userId: {
                $in: uniqueIds.map((id) => new Types.ObjectId(id)),
            },
            })
            .select('userId')
            .lean();

        if (validMembers.length !== uniqueIds.length) {
            throw new ForbiddenException(
            'One or more mentioned users are not members of this organization.',
            );
        }
    }

    private async notifyMentionedUsers(
    organizationId: string,
    taskId: string,
    commentId: string,
    actorId: string,
    mentionedUserIds: string[],
    ) {
    await Promise.all(
        mentionedUserIds.map((recipientId) =>
        this.notificationsService.create({
            organizationId,
            recipientId,
            actorId,
            taskId,
            commentId,
            type: NotificationType.USER_MENTIONED,
            message: 'mentioned you in a task comment.',
        }),
        ),
    );
    }
}
