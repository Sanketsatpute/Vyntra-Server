
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { put, get, del } from '@vercel/blob';
import {
  TaskAttachment,
  TaskAttachmentDocument,
} from './schemas/task-attachment.schema';
import {
  OrganizationMember,
  OrganizationMemberDocument,
} from '../organizations/schema/organization-member.schema';
import { Task, TaskDocument } from '../tasks/schemas/task.schema';

@Injectable()
export class AttachmentsService {
  constructor(
    @InjectModel(TaskAttachment.name)
    private readonly attachmentModel: Model<TaskAttachmentDocument>,

    @InjectModel(Task.name)
    private readonly taskModel: Model<TaskDocument>,

    @InjectModel(OrganizationMember.name)
    private readonly memberModel: Model<OrganizationMemberDocument>,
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
  }

  async create(
    userId: string,
    organizationId: string,
    taskId: string,
    file: Express.Multer.File,
  ) {
    await this.verifyMembership(userId, organizationId);
    await this.verifyTask(organizationId, taskId);

    const safeName = file.originalname
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(-150);

    const pathname =
      `organizations/${organizationId}/tasks/${taskId}/${new Types.ObjectId()}-${safeName}`;

    const blob = await put(pathname, file.buffer, {
      access: 'private',
      addRandomSuffix: true,
      contentType: file.mimetype,
    });

    try {
      return await this.attachmentModel.create({
        organizationId: new Types.ObjectId(organizationId),
        taskId: new Types.ObjectId(taskId),
        uploadedBy: new Types.ObjectId(userId),
        originalName: file.originalname,
        storageKey: blob.pathname,
        mimeType: file.mimetype,
        size: file.size,
      });
    } catch (error) {
      await del(blob.url).catch(() => undefined);
      throw error;
    }
  }

  async findAll(
    userId: string,
    organizationId: string,
    taskId: string,
  ) {
    await this.verifyMembership(userId, organizationId);
    await this.verifyTask(organizationId, taskId);

    return this.attachmentModel
      .find({
        organizationId: new Types.ObjectId(organizationId),
        taskId: new Types.ObjectId(taskId),
      })
      .populate('uploadedBy', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
  }


async findOne(
  userId: string,
  organizationId: string,
  taskId: string,
  attachmentId: string,
) {
  await this.verifyMembership(userId, organizationId);
  await this.verifyTask(organizationId, taskId);

  const attachment = await this.attachmentModel.findOne({
    _id: new Types.ObjectId(attachmentId),
    organizationId: new Types.ObjectId(organizationId),
    taskId: new Types.ObjectId(taskId),
  });

  if (!attachment) {
    throw new NotFoundException('Attachment not found.');
  }

  const storageKey = attachment.storageKey;

  if (
    !storageKey ||
    storageKey.startsWith('/') ||
    storageKey.includes('..') ||
    storageKey.includes('\\')
  ) {
    throw new BadRequestException(
      'Invalid attachment storage key.',
    );
  }

  const result = await get(storageKey, {
    access: 'private',
  });

  if (!result || result.statusCode !== 200) {
    throw new NotFoundException('Attachment file not found.');
  }

  return {
    attachment,
    stream: result.stream,
  };
}

async remove(
  userId: string,
  organizationId: string,
  taskId: string,
  attachmentId: string,
) {
  await this.verifyMembership(userId, organizationId);
  await this.verifyTask(organizationId, taskId);

  const attachment = await this.attachmentModel.findOne({
    _id: new Types.ObjectId(attachmentId),
    organizationId: new Types.ObjectId(organizationId),
    taskId: new Types.ObjectId(taskId),
  });

  if (!attachment) {
    throw new NotFoundException('Attachment not found.');
  }

  const storageKey = attachment.storageKey;

  if (
    !storageKey ||
    storageKey.startsWith('/') ||
    storageKey.includes('..') ||
    storageKey.includes('\\')
  ) {
    throw new BadRequestException(
      'Invalid attachment storage key.',
    );
  }

  await del(storageKey);

  await this.attachmentModel.deleteOne({
    _id: attachment._id,
    organizationId: new Types.ObjectId(organizationId),
    taskId: new Types.ObjectId(taskId),
  });

  return {
    message: 'Attachment deleted successfully.',
  };
}

}
