
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  TaskActivity,
  TaskActivityDocument,
  TaskActivityAction,
} from './schemas/task-activity.schema';
import { NotificationsGateway } from '../../notifications/notifications.gateway';
import { Task, TaskDocument } from './schemas/task.schema';

interface CreateTaskActivityPayload {
  organizationId: string;
  taskId: string;
  performedBy: string;
  action: TaskActivityAction;
  field?: string | null;
  oldValue?: unknown;
  newValue?: unknown;
}

@Injectable()
export class TaskActivityService {
  constructor(
    @InjectModel(TaskActivity.name)
    private readonly activityModel: Model<TaskActivityDocument>,
    private readonly notificationsGateway: NotificationsGateway,
    @InjectModel(Task.name)
    private readonly taskModel: Model<TaskDocument>,
  ) {}

    async log(payload: CreateTaskActivityPayload) {
        const activity = new this.activityModel({
            organizationId: new Types.ObjectId(payload.organizationId),
            taskId: new Types.ObjectId(payload.taskId),
            performedBy: new Types.ObjectId(payload.performedBy),
            action: payload.action,
            field: payload.field ?? null,
            oldValue: payload.oldValue ?? null,
            newValue: payload.newValue ?? null,
        });

        const savedActivity = await activity.save();

        // Broadcast activity to all members connected to this organization.
        this.notificationsGateway.sendOrganizationActivity(
            payload.organizationId,
            savedActivity,
        );

        return savedActivity;
    }

  async getTaskActivities(
    organizationId: string,
    taskId: string,
  ) {
    return this.activityModel
      .find({
        organizationId: new Types.ObjectId(organizationId),
        taskId: new Types.ObjectId(taskId),
      })
      .populate('performedBy', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
  }

    async getProjectTaskActivities(
        organizationId: string,
        projectId: string,
    ) {
        const tasks = await this.taskModel
            .find({
            organizationId: new Types.ObjectId(organizationId),
            projectId: new Types.ObjectId(projectId),
            })
            .select('_id')
            .lean();

        const taskIds = tasks.map((task) => task._id);

        if (!taskIds.length) {
            return [];
        } 

        return this.activityModel
            .find({
            organizationId: new Types.ObjectId(organizationId),
            taskId: { $in: taskIds },
            })
            .populate('performedBy', 'fullName email')
            .populate({
            path: 'taskId',
            select: 'title status taskNumber',
            })
            .sort({ createdAt: -1 })
            .lean();
    }

    async getOrganizationTaskActivities(organizationId: string, limit = 20) {
        return this.activityModel
            .find({
            organizationId: new Types.ObjectId(organizationId),
            })
            .populate('performedBy', 'fullName email')
            .populate({
            path: 'taskId',
            select: 'title status projectId',
            populate: {
                path: 'projectId',
                select: 'name',
            },
            })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();
    }
}
