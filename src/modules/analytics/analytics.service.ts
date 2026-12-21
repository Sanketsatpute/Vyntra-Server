
import {
    BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  Task,
  TaskDocument,
  TaskStatus,
  TaskPriority,
} from '../tasks/schemas/task.schema';

import {
  Project,
  ProjectDocument,
  ProjectStatus,
} from '../projects/schemas/project.schema';

import {
  OrganizationMember,
  OrganizationMemberDocument,
} from '../organizations/schema/organization-member.schema';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Task.name)
    private readonly taskModel: Model<TaskDocument>,

    @InjectModel(Project.name)
    private readonly projectModel: Model<ProjectDocument>,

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

  private get organizationObjectId() {
    return this.organizationId;
  }

  private organizationId: string;

  private getOrganizationFilter(organizationId: string) {
    return {
      organizationId: new Types.ObjectId(organizationId),
    };
  }

  private getTodayStart() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }

  async getOverview(
    userId: string,
    organizationId: string,
    query: AnalyticsQueryDto,
  ) {
    await this.verifyMembership(userId, organizationId);
    const dateFilter = this.getDateFilter(query);

    const organizationFilter =
      this.getOrganizationFilter(organizationId);

    const today = this.getTodayStart();

    const [
      projectStats,
      taskStats,
    ] = await Promise.all([
      this.projectModel.aggregate([
        { $match: {...organizationFilter, ...(dateFilter ? { createdAt: dateFilter } : {}),} },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),

      this.taskModel.aggregate([
        {
          $match: {
            ...organizationFilter,
            parentTaskId: null,
            ...(dateFilter ? { createdAt: dateFilter } : {}),
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: {
              $sum: {
                $cond: [
                  { $eq: ['$status', TaskStatus.DONE] },
                  1,
                  0,
                ],
              },
            },
            overdue: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ['$status', TaskStatus.DONE] },
                      { $ne: ['$dueDate', null] },
                      { $lt: ['$dueDate', today] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const taskSummary = taskStats[0] ?? {
      total: 0,
      completed: 0,
      overdue: 0,
    };

    const projects: any = {
      planning: 0,
      active: 0,
      completed: 0,
      archived: 0,
      total: 0,
    };

    projectStats.forEach((item:any) => {
      projects[item._id] = item.count;
      projects.total += item.count;
    });

    const pending =
      taskSummary.total - taskSummary.completed;

    return {
      projects,
      tasks: {
        total: taskSummary.total,
        completed: taskSummary.completed,
        pending,
        overdue: taskSummary.overdue,
        completionRate: taskSummary.total
          ? Number(
              (
                (taskSummary.completed /
                  taskSummary.total) *
                100
              ).toFixed(1),
            )
          : 0,
      },
    };
  }

  async getProjectAnalytics(
    userId: string,
    organizationId: string,
    query: AnalyticsQueryDto,
  ) {
    await this.verifyMembership(userId, organizationId);
    const dateFilter = this.getDateFilter(query);

    console.log('ANALYTICS ORGANIZATION ID:', organizationId);
    const projects = await this.projectModel.aggregate([
      {
        $match: {...this.getOrganizationFilter(organizationId),
            ...(dateFilter ? { createdAt: dateFilter } : {}),
        }
      },
      {
        $lookup: {
          from: this.taskModel.collection.name,
          let: { projectId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$projectId', '$$projectId'] },
                    {
                      $eq: [
                        '$organizationId',
                        new Types.ObjectId(organizationId),
                      ],
                    }
                  ],
                },
                parentTaskId: null,
                ...(dateFilter ? { createdAt: dateFilter } : {}),
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                completed: {
                  $sum: {
                    $cond: [
                      { $eq: ['$status', TaskStatus.DONE] },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          as: 'taskStats',
        },
      },
      {
        $addFields: {
          taskStats: {
            $ifNull: [
              { $arrayElemAt: ['$taskStats', 0] },
              { total: 0, completed: 0 },
            ],
          },
        },
      },
      {
        $project: {
          name: 1,
          status: 1,
          priority: 1,
          startDate: 1,
          dueDate: 1,
          createdAt: 1,
          totalTasks: '$taskStats.total',
          completedTasks: '$taskStats.completed',
          completionRate: {
            $cond: [
              { $gt: ['$taskStats.total', 0] },
              {
                $round: [
                  {
                    $multiply: [
                      {
                        $divide: [
                          '$taskStats.completed',
                          '$taskStats.total',
                        ],
                      },
                      100,
                    ],
                  },
                  1,
                ],
              },
              0,
            ],
          },
        },
      },
      { $sort: { createdAt: -1 } },
    ]);

    console.log(
  'PROJECT ANALYTICS RESULT:',
  JSON.stringify(projects, null, 2),
);
    return projects;
  }

  async getTaskAnalytics(
    userId: string,
    organizationId: string,
    query: AnalyticsQueryDto,
  ) {
    await this.verifyMembership(userId, organizationId);
    const dateFilter = this.getDateFilter(query);

    const filter = {
      ...this.getOrganizationFilter(organizationId),
      parentTaskId: null,
      ...(dateFilter ? { createdAt: dateFilter } : {}),
    };

    const [statusStats, priorityStats, overdueStats] =
      await Promise.all([
        this.taskModel.aggregate([
          { $match: filter },
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
            },
          },
        ]),

        this.taskModel.aggregate([
          { $match: filter },
          {
            $group: {
              _id: '$priority',
              count: { $sum: 1 },
            },
          },
        ]),

        this.taskModel.aggregate([
          {
            $match: {
              ...filter,
              dueDate: { $ne: null },
              status: { $ne: TaskStatus.DONE },
              $expr: {
                $lt: ['$dueDate', this.getTodayStart()],
              },
            },
          },
          {
            $count: 'count',
          },
        ]),
      ]);

    const mapStats = (
      stats: { _id: string; count: number }[],
      keys: string[],
    ) => {
      const result: Record<string, number> = {};

      keys.forEach((key) => {
        result[key] = 0;
      });

      stats.forEach((item) => {
        result[item._id] = item.count;
      });

      return result;
    };

    return {
      byStatus: mapStats(statusStats, Object.values(TaskStatus)),
      byPriority: mapStats(
        priorityStats,
        Object.values(TaskPriority),
      ),
      overdue: overdueStats[0]?.count ?? 0,
    };
  }

  async getTeamAnalytics(
    userId: string,
    organizationId: string,
    query: AnalyticsQueryDto,
  ) {
    await this.verifyMembership(userId, organizationId);
    const dateFilter = this.getDateFilter(query);

    const organizationObjectId =
      new Types.ObjectId(organizationId);

    const members = await this.memberModel
      .find({ organizationId: organizationObjectId })
      .populate('userId', 'fullName email')
      .lean();

    const taskStats = await this.taskModel.aggregate([
      {
        $match: {
          organizationId: organizationObjectId,
          parentTaskId: null,
          assigneeId: { $ne: null },
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
      },
      {
        $group: {
          _id: '$assigneeId',
          assigned: { $sum: 1 },
          completed: {
            $sum: {
              $cond: [
                { $eq: ['$status', TaskStatus.DONE] },
                1,
                0,
              ],
            },
          },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', TaskStatus.DONE] },
                    { $ne: ['$dueDate', null] },
                    {
                      $lt: [
                        '$dueDate',
                        this.getTodayStart(),
                      ],
                    },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const statsMap = new Map(
      taskStats.map((stat) => [
        stat._id.toString(),
        stat,
      ]),
    );

    return members.map((member: any) => {
      const user = member.userId;

      const stats = user
        ? statsMap.get(user._id.toString())
        : undefined;

      const assigned = stats?.assigned ?? 0;
      const completed = stats?.completed ?? 0;

      return {
        memberId: user?._id ?? null,
        fullName: user?.fullName ?? 'Unknown member',
        email: user?.email ?? '',
        role: member.role,
        assigned,
        completed,
        pending: assigned - completed,
        overdue: stats?.overdue ?? 0,
        completionRate: assigned
          ? Number(
              ((completed / assigned) * 100).toFixed(1),
            )
          : 0,
      };
    });
  }

  private getDateFilter(query: AnalyticsQueryDto) {
    const { startDate, endDate } = query;

    if (!startDate && !endDate) {
        return undefined;
    }

    const filter: {
        $gte?: Date;
        $lte?: Date;
    } = {};

    if (startDate) {
        const start = new Date(startDate);

        start.setUTCHours(0, 0, 0, 0);
        filter.$gte = start;
    }

    if (endDate) {
        const end = new Date(endDate);

        end.setUTCHours(23, 59, 59, 999);
        filter.$lte = end;
    }

    if (
        filter.$gte &&
        filter.$lte &&
        filter.$gte > filter.$lte
    ) {
        throw new BadRequestException(
        'Start date cannot be after end date.',
        );
    }

    return filter;
    }

async getCompletionTrend(
  userId: string,
  organizationId: string,
  query: AnalyticsQueryDto,
) {
  await this.verifyMembership(userId, organizationId);

  const dateFilter = this.getDateFilter(query);

  const match: Record<string, any> = {
    ...this.getOrganizationFilter(organizationId),
    parentTaskId: null,
    status: TaskStatus.DONE,
    completedAt: { $ne: null },
  };

  if (dateFilter) {
    match.completedAt = {
      ...match.completedAt,
      ...dateFilter,
    };
  }

  // Fetch completion counts grouped by Indian calendar date.
  const results = await this.taskModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: '$completedAt',
            timezone: 'Asia/Kolkata',
          },
        },
        completed: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        date: '$_id',
        completed: 1,
      },
    },
    { $sort: { date: 1 } },
  ]);

  // Determine the reporting period.
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const startDate = query.startDate ?? results[0]?.date;
  const endDate = query.endDate ?? today;

  // No completion history and no explicit start date.
  if (!startDate) {
    return [];
  }

  const completionMap = new Map<string, number>(
    results.map((item) => [item.date, item.completed]),
  );

  // Fill missing dates with zero completions.
  const trend: {
    date: string;
    completed: number;
  }[] = [];

  const current = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  while (current <= end) {
    const date = current.toISOString().slice(0, 10);

    trend.push({
      date,
      completed: completionMap.get(date) ?? 0,
    });

    current.setUTCDate(current.getUTCDate() + 1);
  }

  return trend;
}
}
