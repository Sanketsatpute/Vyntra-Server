
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Project, ProjectDocument } from './schemas/project.schema';
import { OrganizationMember, OrganizationRole, } from '../organizations/schema/organization-member.schema';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import {
  Milestone,
  MilestoneDocument,
  MilestoneStatus,
} from './schemas/milestone.schema';

import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectModel(Project.name)
    private readonly projectModel: Model<Project>,

    @InjectModel(OrganizationMember.name)
    private readonly memberModel: Model<OrganizationMember>,

    @InjectModel(Milestone.name)
    private readonly milestoneModel: Model<MilestoneDocument>,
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
    dto: CreateProjectDto,
  ): Promise<ProjectDocument> {
    await this.verifyMembership(userId, organizationId);

    if (
      dto.startDate &&
      dto.dueDate &&
      new Date(dto.dueDate) < new Date(dto.startDate)
    ) 
    {
        throw new BadRequestException(
            'Due date cannot be earlier than start date.',
        );
    }

    return this.projectModel.create({
      ...dto,
      organizationId: new Types.ObjectId(organizationId),
      createdBy: new Types.ObjectId(userId),
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
    });
  }

  async findAll(organizationId: string, userId: string) {
    await this.verifyMembership(userId, organizationId);

    return this.projectModel
      .find({ organizationId: new Types.ObjectId(organizationId) })
      .sort({ createdAt: -1 })
      .lean();
  }

  async findOne(
    organizationId: string,
    userId: string,
    projectId: string,
  ) {
    await this.verifyMembership(userId, organizationId);

    const project = await this.projectModel.findOne({
      _id: new Types.ObjectId(projectId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!project) {
      throw new NotFoundException('Project not found.');
    }

    return project;
  }

  async update(
    organizationId: string,
    userId: string,
    projectId: string,
    dto: UpdateProjectDto,
  ) {
    await this.verifyMembership(userId, organizationId);

    const existing = await this.findOne(
      organizationId,
      userId,
      projectId,
    );

    const nextStartDate =
      dto.startDate !== undefined
        ? new Date(dto.startDate)
        : existing.startDate;

    const nextDueDate =
      dto.dueDate !== undefined
        ? new Date(dto.dueDate)
        : existing.dueDate;

    if (
      nextStartDate &&
      nextDueDate &&
      nextDueDate < nextStartDate
    ) {
      throw new BadRequestException(
        'Due date cannot be earlier than start date.',
      );
    }

    Object.assign(existing, {
      ...dto,
      ...(dto.startDate !== undefined && {
        startDate: dto.startDate ? new Date(dto.startDate) : null,
      }),
      ...(dto.dueDate !== undefined && {
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      }),
    });

    return existing.save();
  }

  async remove(
    organizationId: string,
    userId: string,
    projectId: string,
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
        'Only organization owners and admins can delete projects.',
      );
    }

    const project = await this.projectModel.findOneAndDelete({
      _id: new Types.ObjectId(projectId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!project) {
      throw new NotFoundException('Project not found.');
    }

    return { message: 'Project deleted successfully.' };
  }

  private getMilestoneStatus(dueDate: Date): MilestoneStatus {
  return dueDate < new Date()
        ? MilestoneStatus.OVERDUE
        : MilestoneStatus.UPCOMING;
    }

    async createMilestone(
    organizationId: string,
    userId: string,
    projectId: string,
    dto: CreateMilestoneDto,
    ) {
    await this.verifyMembership(userId, organizationId);
    await this.findOne(organizationId, userId, projectId);

    const dueDate = new Date(dto.dueDate);

    return this.milestoneModel.create({
        organizationId: new Types.ObjectId(organizationId),
        projectId: new Types.ObjectId(projectId),
        createdBy: new Types.ObjectId(userId),
        name: dto.name,
        description: dto.description ?? '',
        dueDate,
        status: this.getMilestoneStatus(dueDate),
    });
    }

    async findMilestones(
    organizationId: string,
    userId: string,
    projectId: string,
    ) {
    await this.verifyMembership(userId, organizationId);
    await this.findOne(organizationId, userId, projectId);

    return this.milestoneModel
        .find({
        organizationId: new Types.ObjectId(organizationId),
        projectId: new Types.ObjectId(projectId),
        })
        .sort({ dueDate: 1 })
        .lean();
    }

    async updateMilestone(
    organizationId: string,
    userId: string,
    projectId: string,
    milestoneId: string,
    dto: UpdateMilestoneDto,
    ) {
    await this.verifyMembership(userId, organizationId);
    await this.findOne(organizationId, userId, projectId);

    const milestone = await this.milestoneModel.findOne({
        _id: new Types.ObjectId(milestoneId),
        organizationId: new Types.ObjectId(organizationId),
        projectId: new Types.ObjectId(projectId),
    });

    if (!milestone) {
        throw new NotFoundException('Milestone not found.');
    }

    if (dto.name !== undefined) {
        milestone.name = dto.name;
    }

    if (dto.description !== undefined) {
        milestone.description = dto.description;
    }

    if (dto.dueDate !== undefined) {
        milestone.dueDate = new Date(dto.dueDate);
    }

    if (
        milestone.status !== MilestoneStatus.COMPLETED &&
        milestone.status !== MilestoneStatus.IN_PROGRESS
    ) {
        milestone.status = this.getMilestoneStatus(milestone.dueDate);
    }

    return milestone.save();
    }

    async removeMilestone(
    organizationId: string,
    userId: string,
    projectId: string,
    milestoneId: string,
    ) {
    await this.verifyMembership(userId, organizationId);
    await this.findOne(organizationId, userId, projectId);

    const milestone = await this.milestoneModel.findOneAndDelete({
        _id: new Types.ObjectId(milestoneId),
        organizationId: new Types.ObjectId(organizationId),
        projectId: new Types.ObjectId(projectId),
    });

    if (!milestone) {
        throw new NotFoundException('Milestone not found.');
    }

    return { message: 'Milestone deleted successfully.' };
    }

    async updateMilestoneStatus(
    organizationId: string,
    userId: string,
    projectId: string,
    milestoneId: string,
    status: MilestoneStatus,
    ) {
    await this.verifyMembership(userId, organizationId);
    await this.findOne(organizationId, userId, projectId);

    const milestone = await this.milestoneModel.findOne({
        _id: new Types.ObjectId(milestoneId),
        organizationId: new Types.ObjectId(organizationId),
        projectId: new Types.ObjectId(projectId),
    });

    if (!milestone) {
        throw new NotFoundException('Milestone not found.');
    }

    milestone.status =
        status === MilestoneStatus.UPCOMING
        ? this.getMilestoneStatus(milestone.dueDate)
        : status;

    return milestone.save();
    }
}
