
import {
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';


import {
  OrganizationMember,
} from '../modules/organizations/schema/organization-member.schema';
import { Task, TaskDocument } from '../modules/tasks/schemas/task.schema';
import { Milestone, MilestoneDocument } from '../modules/projects/schemas/milestone.schema';

@Injectable()
export class CalendarService {
  constructor(
    @InjectModel(Task.name)
    private readonly taskModel: Model<TaskDocument>,

    @InjectModel(Milestone.name)
    private readonly milestoneModel: Model<MilestoneDocument>,

    @InjectModel(OrganizationMember.name)
    private readonly memberModel: Model<OrganizationMember>,
  ) {}

  private async verifyMembership(
    userId: string,
    organizationId: string,
  ): Promise<void> {
    const membership = await this.memberModel.exists({
      userId: new Types.ObjectId(userId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!membership) {
      throw new ForbiddenException(
        'You are not a member of this organization.',
      );
    }
  }

  private getDateRange(
    startDate: string,
    endDate: string,
  ) {
    const start = new Date(`${startDate.slice(0, 10)}T00:00:00.000Z`);
    const end = new Date(`${endDate.slice(0, 10)}T23:59:59.999Z`);

    return { start, end };
  }

  async findEvents(
    userId: string,
    organizationId: string,
    startDate: string,
    endDate: string,
  ) {
    await this.verifyMembership(userId, organizationId);

    const { start, end } = this.getDateRange(
      startDate,
      endDate,
    );

    const organizationObjectId =
      new Types.ObjectId(organizationId);

    const [tasks, milestones] = await Promise.all([
      this.taskModel
        .find({
          organizationId: organizationObjectId,
          parentTaskId: null,
          dueDate: {
            $gte: start,
            $lte: end,
          },
        })
        .populate('projectId', 'name')
        .populate('assigneeId', 'fullName email')
        .lean(),

      this.milestoneModel
        .find({
          organizationId: organizationObjectId,
          dueDate: {
            $gte: start,
            $lte: end,
          },
        })
        .populate('projectId', 'name')
        .lean(),
    ]);

    const taskEvents = tasks.map((task: any) => ({
      id: task._id.toString(),
      type: 'task' as const,
      title: task.title,
      date: task.dueDate,
      status: task.status,
      priority: task.priority,
      project: task.projectId
        ? {
            id: task.projectId._id.toString(),
            name: task.projectId.name,
          }
        : null,
      assignee: task.assigneeId
        ? {
            id: task.assigneeId._id.toString(),
            fullName: task.assigneeId.fullName,
            email: task.assigneeId.email,
          }
        : null,
    }));

    const milestoneEvents = milestones.map(
      (milestone: any) => ({
        id: milestone._id.toString(),
        type: 'milestone' as const,
        title: milestone.name,
        date: milestone.dueDate,
        status: milestone.status,
        project: milestone.projectId
          ? {
              id: milestone.projectId._id.toString(),
              name: milestone.projectId.name,
            }
          : null,
      }),
    );

    const events = [
      ...taskEvents,
      ...milestoneEvents,
    ].sort(
      (a, b) =>
        new Date(a.date).getTime() -
        new Date(b.date).getTime(),
    );

    return {
      startDate,
      endDate,
      total: events.length,
      events,
    };
  }
}
