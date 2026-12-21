
import {
    BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  TaskAttachment,
  TaskAttachmentDocument,
} from './schemas/task-attachment.schema';

import { OrganizationMember, OrganizationMemberDocument } from '../organizations/schema/organization-member.schema';
import { Task, TaskDocument } from '../tasks/schemas/task.schema';
import { basename, join } from 'path';
import { existsSync } from 'fs';
import { unlink } from 'node:fs/promises';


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
    try {
        await this.verifyMembership(userId, organizationId);
        await this.verifyTask(organizationId, taskId);

        return await this.attachmentModel.create({
        organizationId: new Types.ObjectId(organizationId),
        taskId: new Types.ObjectId(taskId),
        uploadedBy: new Types.ObjectId(userId),
        originalName: file.originalname,
        storageKey: file.filename,
        mimeType: file.mimetype,
        size: file.size,
        });
    } catch (error) {
        await this.cleanupUploadedFile(file).catch(() => undefined);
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
            basename(storageKey) !== storageKey
        ) {
            throw new BadRequestException('Invalid attachment storage key.');
        }

        const filePath = join(process.cwd(), 'uploads', storageKey);

        if (!existsSync(filePath)) {
            throw new NotFoundException('Attachment file not found.');
        }

        return { attachment, filePath };
    }

    async remove(
        userId: string,
        organizationId: string,
        taskId: string,
        attachmentId: string,
    ) {
        const { attachment, filePath } = await this.findOne(
            userId,
            organizationId,
            taskId,
            attachmentId,
        );

        await unlink(filePath);

        await this.attachmentModel.deleteOne({
            _id: attachment._id,
            organizationId: new Types.ObjectId(organizationId),
            taskId: new Types.ObjectId(taskId),
        });

        return {
            message: 'Attachment deleted successfully.',
        };
    }

    private async cleanupUploadedFile(file?: Express.Multer.File) {
        if (!file?.path) return;

        try {
            await unlink(file.path);
        } catch (error: any) {
            // Ignore if the file has already been removed.
            if (error.code !== 'ENOENT') {
            throw error;
            }
        }
    }
}
