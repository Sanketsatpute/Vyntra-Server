
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { Label, LabelDocument } from './schemas/label.schema';

import { CreateLabelDto } from './dto/create-label.dto';
import { UpdateLabelDto } from './dto/update-label.dto';
import { OrganizationMember, OrganizationRole } from '../modules/organizations/schema/organization-member.schema';
import { Task, TaskDocument } from '../modules/tasks/schemas/task.schema';

@Injectable()
export class LabelsService {
  constructor(
    @InjectModel(Label.name)
    private readonly labelModel: Model<LabelDocument>,

    @InjectModel(OrganizationMember.name)
    private readonly memberModel: Model<OrganizationMember>,
    
    @InjectModel(Task.name)
    private readonly taskModel: Model<TaskDocument>,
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
        'You do not belong to this organization.',
      );
    }

    return membership;
  }

  async create(
    organizationId: string,
    userId: string,
    dto: CreateLabelDto,
  ) {
    await this.verifyMembership(userId, organizationId);

    const normalizedName = dto.name.trim().toLowerCase();

    const existingLabel = await this.labelModel.findOne({
      organizationId: new Types.ObjectId(organizationId),
      normalizedName,
    });

    if (existingLabel) {
      throw new ConflictException(
        'A label with this name already exists.',
      );
    }

    try {
      return await this.labelModel.create({
        organizationId: new Types.ObjectId(organizationId),
        createdBy: new Types.ObjectId(userId),
        name: dto.name.trim(),
        normalizedName,
        color: dto.color,
      });
    } catch (error:any) {
      if (error?.code === 11000) {
        throw new ConflictException(
          'A label with this name already exists.',
        );
      }

      throw error;
    }
  }

  async findAll(
    organizationId: string,
    userId: string,
  ) {
    await this.verifyMembership(userId, organizationId);

    return this.labelModel
      .find({
        organizationId: new Types.ObjectId(organizationId),
      })
      .sort({ name: 1 })
      .lean();
  }

  async update(
    organizationId: string,
    userId: string,
    labelId: string,
    dto: UpdateLabelDto,
  ) {
    await this.verifyMembership(userId, organizationId);

    const label = await this.labelModel.findOne({
      _id: new Types.ObjectId(labelId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!label) {
      throw new NotFoundException('Label not found.');
    }

    if (dto.name !== undefined) {
      const normalizedName = dto.name.trim().toLowerCase();

      const existingLabel = await this.labelModel.findOne({
        organizationId: new Types.ObjectId(organizationId),
        normalizedName,
        _id: { $ne: label._id },
      });

      if (existingLabel) {
        throw new ConflictException(
          'A label with this name already exists.',
        );
      }

      label.name = dto.name.trim();
      label.normalizedName = normalizedName;
    }

    if (dto.color !== undefined) {
      label.color = dto.color;
    }

    try {
      return await label.save();
    } catch (error:any) {
      if (error?.code === 11000) {
        throw new ConflictException(
          'A label with this name already exists.',
        );
      }

      throw error;
    }
  }

  async remove(
    organizationId: string,
    userId: string,
    labelId: string,
  ) {
    const membership = await this.verifyMembership(
      userId,
      organizationId,
    );

    if (
      ![
        OrganizationRole.OWNER,
        OrganizationRole.ADMIN,
      ].includes(membership.role)
    ) {
      throw new ForbiddenException(
        'Only organization owners and admins can delete labels.',
      );
    }

    const label = await this.labelModel.findOne({
        _id: new Types.ObjectId(labelId),
        organizationId: new Types.ObjectId(organizationId),
        });

        if (!label) {
        throw new NotFoundException('Label not found.');
        }

        // Remove this label from all tasks in the organization.
        await this.taskModel.updateMany(
        {
            organizationId: new Types.ObjectId(organizationId),
            labelIds: label._id,
        },
        {
            $pull: {
            labelIds: label._id,
            },
        },
        );

        // Delete the label after cleaning up task references.
        await label.deleteOne();

    return { message: 'Label deleted successfully.' };
  }
}
