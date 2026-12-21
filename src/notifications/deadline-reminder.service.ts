
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { NotificationsService } from './notifications.service';
import { NotificationType } from './schemas/notification.schema';
import { Task, TaskDocument, TaskStatus } from '../modules/tasks/schemas/task.schema';
import { Milestone, MilestoneDocument, MilestoneStatus } from '../modules/projects/schemas/milestone.schema';

@Injectable()
export class DeadlineReminderService {
  private readonly logger = new Logger(DeadlineReminderService.name);

  constructor(
    @InjectModel(Task.name)
    private readonly taskModel: Model<TaskDocument>,

    @InjectModel(Milestone.name)
    private readonly milestoneModel: Model<MilestoneDocument>,

    private readonly notificationsService: NotificationsService,
  ) {}

  // Runs daily at 8:00 AM Indian Standard Time.
  @Cron('0 0 8 * * *', {
    timeZone: 'Asia/Kolkata',
  })
  async processDeadlineReminders(): Promise<void> {

    try {
        await this.processUpcomingReminders();
        await this.processOverdueReminders();

    } catch (error) {
        this.logger.error(
        '❌ DEADLINE CRON FAILED', error instanceof Error ? error.stack : String(error),
        );
    }
    }

  private getDayRange(daysFromToday: number) {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() + daysFromToday);

    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    return { start, end };
  }

  private async processUpcomingReminders(): Promise<void> {
    const reminderDays = [7, 3, 1];

    for (const days of reminderDays) {
      const { start, end } = this.getDayRange(days);

      const tasks = await this.taskModel.find({
        dueDate: { $gte: start, $lt: end },
        status: { $ne: TaskStatus.DONE },
        assigneeId: { $ne: null },
      });

      for (const task of tasks) {
        if (!task.assigneeId) continue;

        await this.sendReminder({
          organizationId: task.organizationId.toString(),
          recipientId: task.assigneeId.toString(),
          taskId: task._id.toString(),
          type: NotificationType.TASK_DEADLINE_REMINDER,
          message: `Task "${task.title}" is due in ${days} day${days > 1 ? 's' : ''}.`,
          reminderKey: `task:${task._id}:due:${days}d`,
        });
      }

      const milestones = await this.milestoneModel.find({
        dueDate: { $gte: start, $lt: end },
        status: { $ne: MilestoneStatus.COMPLETED },
      });

      for (const milestone of milestones) {
        await this.sendReminder({
          organizationId: milestone.organizationId.toString(),
          recipientId: milestone.createdBy.toString(),
          milestoneId: milestone._id.toString(),
          type: NotificationType.MILESTONE_DEADLINE_REMINDER,
          message: `Milestone "${milestone.name}" is due in ${days} day${days > 1 ? 's' : ''}.`,
          reminderKey: `milestone:${milestone._id}:due:${days}d`,
        });
      }
    }
  }

  private async processOverdueReminders(): Promise<void> {
    const { start } = this.getDayRange(0);

    const tasks = await this.taskModel.find({
      dueDate: { $lt: start },
      status: { $ne: TaskStatus.DONE },
      assigneeId: { $ne: null },
    });

    for (const task of tasks) {
      if (!task.assigneeId) continue;

      await this.sendReminder({
        organizationId: task.organizationId.toString(),
        recipientId: task.assigneeId.toString(),
        taskId: task._id.toString(),
        type: NotificationType.TASK_OVERDUE,
        message: `Task "${task.title}" is overdue.`,
        reminderKey: `task:${task._id}:overdue`,
      });
    }

    const milestones = await this.milestoneModel.find({
      dueDate: { $lt: start },
      status: { $ne: MilestoneStatus.COMPLETED },
    });

    for (const milestone of milestones) {
      await this.sendReminder({
        organizationId: milestone.organizationId.toString(),
        recipientId: milestone.createdBy.toString(),
        milestoneId: milestone._id.toString(),
        type: NotificationType.MILESTONE_OVERDUE,
        message: `Milestone "${milestone.name}" is overdue.`,
        reminderKey: `milestone:${milestone._id}:overdue`,
      });

      // Keep the milestone's status consistent with its overdue date.
      if (milestone.status !== MilestoneStatus.OVERDUE) {
        milestone.status = MilestoneStatus.OVERDUE;
        await milestone.save();
      }
    }
  }

  private async sendReminder(payload: {
    organizationId: string;
    recipientId: string;
    taskId?: string;
    milestoneId?: string;
    type: NotificationType;
    message: string;
    reminderKey: string;
  }): Promise<void> {
    try {
      await this.notificationsService.create({
        ...payload,
        actorId: null,
      });
    } catch (error) {
      // A duplicate reminderKey means this reminder was already created.
      if ((error as { code?: number })?.code === 11000) {
        return;
      }

      this.logger.error(
        `Failed to create reminder ${payload.reminderKey}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
