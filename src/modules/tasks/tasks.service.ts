
    import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
    } from '@nestjs/common';
    import { InjectModel } from '@nestjs/mongoose';
    import { Model, Types } from 'mongoose';
    import {
    OrganizationTaskCounter,
    OrganizationTaskCounterDocument,
    } from './schemas/organization-task-counter.schema';
    import { TaskActivityService } from './task-activity.service';
    import { TaskActivityAction } from './schemas/task-activity.schema';
    import {
    Task,
    TaskDocument,
    TaskStatus,
    } from './schemas/task.schema';
    import { Label, LabelDocument } from '../../labels/schemas/label.schema';
    import { CreateTaskDto } from './dto/create-task.dto';
    import { UpdateTaskDto } from './dto/update-task.dto';

    import {
    OrganizationMember,
    OrganizationMemberDocument,
    } from '../organizations/schema/organization-member.schema';

    import {
    Project,
    ProjectDocument,
    } from '../projects/schemas/project.schema';
    import { NotificationsService } from '../../notifications/notifications.service';
    import { NotificationType } from '../../notifications/schemas/notification.schema';

    @Injectable()
    export class TasksService {
    constructor(
        @InjectModel(Task.name)
        private readonly taskModel: Model<TaskDocument>,

        @InjectModel(Project.name)
        private readonly projectModel: Model<ProjectDocument>,

        @InjectModel(OrganizationMember.name)
        private readonly memberModel: Model<OrganizationMemberDocument>,
        
        @InjectModel(OrganizationTaskCounter.name)
        private readonly taskCounterModel: Model<OrganizationTaskCounterDocument>,

        private readonly taskActivityService: TaskActivityService,
        private readonly notificationsService: NotificationsService,
        @InjectModel(Label.name)
        private readonly labelModel: Model<LabelDocument>,

    ) {}

    private async verifyMembership(userId: string, organizationId: string) {
        const membership = await this.memberModel.findOne({
        userId: new Types.ObjectId(userId),
        organizationId: new Types.ObjectId(organizationId),
        });

        if (!membership) {
        throw new ForbiddenException(
            'You are not a member of this organization.',
        );
        }

        return membership;
    }

    private async verifyProject(organizationId: string, projectId: string) {
        const project = await this.projectModel.findOne({
        _id: new Types.ObjectId(projectId),
        organizationId: new Types.ObjectId(organizationId),
        });

        if (!project) {
        throw new NotFoundException(
            'Project not found in this organization.',
        );
        }

        return project;
    }

    private async verifyAssignee(
        organizationId: string,
        assigneeId: string,
    ) {
        const membership = await this.memberModel.findOne({
        organizationId: new Types.ObjectId(organizationId),
        userId: new Types.ObjectId(assigneeId),
        });

        if (!membership) {
        throw new BadRequestException(
            'The selected assignee is not a member of this organization.',
        );
        }
    }

    private async verifyLabels(
        organizationId: string,
        labelIds?: string[],
        ): Promise<Types.ObjectId[]> {
        if (!labelIds || labelIds.length === 0) {
            return [];
        }

        const uniqueLabelIds = [...new Set(labelIds)];

        if (uniqueLabelIds.length !== labelIds.length) {
            throw new BadRequestException(
            'Duplicate label IDs are not allowed.',
            );
        }

        const invalidIds = uniqueLabelIds.filter(
            (id) => !Types.ObjectId.isValid(id),
        );

        if (invalidIds.length > 0) {
            throw new BadRequestException(
            'One or more label IDs are invalid.',
            );
        }

        const labels = await this.labelModel.find({
            _id: {
            $in: uniqueLabelIds.map((id) => new Types.ObjectId(id)),
            },
            organizationId: new Types.ObjectId(organizationId),
        });

        if (labels.length !== uniqueLabelIds.length) {
            throw new BadRequestException(
            'One or more labels do not belong to this organization.',
            );
        }

        return uniqueLabelIds.map((id) => new Types.ObjectId(id));
        }

    private async verifyParentTask(
        organizationId: string,
        projectId: string,
        parentTaskId: string,
    ) {
        const parentTask = await this.taskModel.findOne({
            _id: new Types.ObjectId(parentTaskId),
            organizationId: new Types.ObjectId(organizationId),
            projectId: new Types.ObjectId(projectId),
        });

        if (!parentTask) {
            throw new NotFoundException(
            'Parent task not found in this organization and project.',
            );
        }

        if (parentTask.parentTaskId) {
            throw new BadRequestException(
            'Nested subtasks are not allowed.',
            );
        }

        return parentTask;
    }

        private validateSubtaskRules(
            isSubtask: boolean,
            assigneeId?: string | null,
            status?: TaskStatus,
        ) {
            if (!isSubtask) return;

            if (assigneeId) {
                throw new BadRequestException(
                'Subtasks cannot be assigned to users.',
                );
            }

            if (status && ![TaskStatus.TODO, TaskStatus.DONE].includes(status)) {
                throw new BadRequestException(
                'Subtasks can only have todo or done status.',
                );
            }
        }

    async create(
        userId: string,
        organizationId: string,
        projectId: string,
        dto: CreateTaskDto,
    ) {
        await this.verifyMembership(userId, organizationId);
        await this.verifyProject(organizationId, projectId);
        const labelIds = await this.verifyLabels(
            organizationId,
            dto.labelIds,
        );
        if (dto.assigneeId) {
        await this.verifyAssignee(organizationId, dto.assigneeId);
        }

        if (dto.parentTaskId) {
            await this.verifyParentTask(
                organizationId,
                projectId,
                dto.parentTaskId,
            );
        }

        this.validateSubtaskRules( Boolean(dto.parentTaskId), dto.assigneeId, dto.status,);

        const taskNumber = await this.generateTaskNumber(organizationId);
        const task = new this.taskModel({
        ...dto,
        taskNumber,
        organizationId: new Types.ObjectId(organizationId),
        projectId: new Types.ObjectId(projectId),
        createdBy: new Types.ObjectId(userId),
        parentTaskId: dto.parentTaskId
            ? new Types.ObjectId(dto.parentTaskId)
            : null,
        assigneeId: dto.assigneeId
            ? new Types.ObjectId(dto.assigneeId)
            : null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        labelIds,
        });

        const savedTask = await task.save();

        await this.taskActivityService.log({
        organizationId,
        taskId: savedTask._id.toString(),
        performedBy: userId,
        action: TaskActivityAction.CREATED,
        });

        return savedTask;
    }

    async findAll(
        userId: string,
        organizationId: string,
        projectId: string,
    ) {
        await this.verifyMembership(userId, organizationId);
        await this.verifyProject(organizationId, projectId);

        return this.taskModel
            .find({
                organizationId: new Types.ObjectId(organizationId),
                projectId: new Types.ObjectId(projectId),
                parentTaskId: null,
            })
            .populate('labelIds', 'name color')
            .sort({ createdAt: -1 })
            .lean();
    }

    async findSubtasks(
        userId: string,
        organizationId: string,
        projectId: string,
        parentTaskId: string,
        ) {
        // Verify membership and ensure the parent exists
        // in the requested organization and project.
        await this.findOne(
            userId,
            organizationId,
            projectId,
            parentTaskId,
        );

        return this.taskModel
            .find({
            organizationId: new Types.ObjectId(organizationId),
            projectId: new Types.ObjectId(projectId),
            parentTaskId: new Types.ObjectId(parentTaskId),
            })
            .populate('assigneeId', 'fullName email')
            .populate('labelIds', 'name color')
            .sort({ createdAt: 1 })
            .lean();
        }

    async findOne(
        userId: string,
        organizationId: string,
        projectId: string,
        taskId: string,
    ) {
        await this.verifyMembership(userId, organizationId);

        const task = await this.taskModel.findOne({
        _id: new Types.ObjectId(taskId),
        organizationId: new Types.ObjectId(organizationId),
        projectId: new Types.ObjectId(projectId),
        }).populate('labelIds', 'name color');

        if (!task) {
        throw new NotFoundException('Task not found.');
        }

        return task;
    }

    async update(
        userId: string,
        organizationId: string,
        projectId: string,
        taskId: string,
        dto: UpdateTaskDto,
    ) {
        const task = await this.findOne(
        userId,
        organizationId,
        projectId,
        taskId,
        );

        this.validateSubtaskRules( Boolean(task.parentTaskId), dto.assigneeId, dto.status,);

        const fieldChanges: {
        field: string;
        oldValue: unknown;
        newValue: unknown;
        }[] = [];

        if (dto.title !== undefined && dto.title !== task.title) {
        fieldChanges.push({
            field: 'title',
            oldValue: task.title,
            newValue: dto.title,
        });
        }

        if (
        dto.description !== undefined &&
        dto.description !== task.description
        ) {
        fieldChanges.push({
            field: 'description',
            oldValue: task.description,
            newValue: dto.description,
        });
        }

        if (dto.priority !== undefined && dto.priority !== task.priority) {
        fieldChanges.push({
            field: 'priority',
            oldValue: task.priority,
            newValue: dto.priority,
        });
        }

        if (dto.dueDate !== undefined) {
        const oldDueDate = task.dueDate?.toISOString() ?? null;
        const newDueDate = dto.dueDate
            ? new Date(dto.dueDate).toISOString()
            : null;

        if (oldDueDate !== newDueDate) {
            fieldChanges.push({
            field: 'dueDate',
            oldValue: oldDueDate,
            newValue: newDueDate,
            });
        }
        }


       // Capture status change and completion timestamp
        let statusChange:
        | { oldValue: string; newValue: string }
        | null = null;

        if (dto.status !== undefined && dto.status !== task.status) {
        statusChange = {
            oldValue: task.status,
            newValue: dto.status,
        };

        task.status = dto.status;

        if (dto.status === TaskStatus.DONE) {
            task.completedAt = new Date();
        } else {
            task.completedAt = null;
        }
        }

        // Capture assignee change
        let assigneeChange:
        | { oldValue: string | null; newValue: string | null }
        | null = null;

        if (dto.assigneeId !== undefined) {
        const oldAssigneeId = task.assigneeId?.toString() ?? null;
        const newAssigneeId = dto.assigneeId ?? null;

        if (oldAssigneeId !== newAssigneeId) {
            if (newAssigneeId) {
            await this.verifyAssignee(organizationId, newAssigneeId);
            task.assigneeId = new Types.ObjectId(newAssigneeId);
            } else {
            task.assigneeId = null;
            }

            assigneeChange = {
            oldValue: oldAssigneeId,
            newValue: newAssigneeId,
            };
        }
        }

        // Capture label changes
        if (dto.labelIds !== undefined) {
        const oldLabelIds = (task.labelIds ?? []).map((label) => {
        const populatedLabel = label as unknown as {
            _id?: Types.ObjectId;
        };

        return populatedLabel._id
            ? populatedLabel._id.toString()
            : (label as Types.ObjectId).toString();
        });

        const newLabelIds = await this.verifyLabels(
            organizationId,
            dto.labelIds,
        );

        const newLabelIdStrings = newLabelIds.map(
            (id) => id.toString(),
        );

        const oldSorted = [...oldLabelIds].sort();
        const newSorted = [...newLabelIdStrings].sort();

        if (JSON.stringify(oldSorted) !== JSON.stringify(newSorted)) {
            task.labelIds = newLabelIds;

            fieldChanges.push({
            field: 'labelIds',
            oldValue: oldLabelIds,
            newValue: newLabelIdStrings,
            });
        }
        }

        // Update remaining task fields
        if (dto.dueDate !== undefined) {
        task.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;
        }

        if (dto.title !== undefined) {
        task.title = dto.title;
        }

        if (dto.description !== undefined) {
        task.description = dto.description;
        }

        if (dto.priority !== undefined) {
        task.priority = dto.priority;
        }

        // Save task before recording activities
        const updatedTask = await task.save();

        if ( statusChange?.newValue === TaskStatus.DONE && !task.parentTaskId){
            await this.completeSubtasksForParent(
                userId,
                organizationId,
                projectId,
                task._id.toString(),
            );
        }

        for (const change of fieldChanges) {
        await this.taskActivityService.log({
            organizationId,
            taskId: task._id.toString(),
            performedBy: userId,
            action: TaskActivityAction.UPDATED,
            field: change.field,
            oldValue: change.oldValue,
            newValue: change.newValue,
        });
        }


        // Log status change
        if (statusChange) {
        await this.taskActivityService.log({
            organizationId,
            taskId: task._id.toString(),
            performedBy: userId,
            action: TaskActivityAction.STATUS_CHANGED,
            field: 'status',
            oldValue: statusChange.oldValue,
            newValue: statusChange.newValue,
        });
        }

        // Notify the current assignee about status changes
        const currentAssigneeId = updatedTask.assigneeId?.toString();

        if (statusChange && currentAssigneeId) {
            await this.notificationsService.create({
                organizationId,
                recipientId: currentAssigneeId,
                actorId: userId,
                taskId: updatedTask._id.toString(),
                type: NotificationType.TASK_STATUS_CHANGED,
                message: `The status of "${updatedTask.title}" changed from ${statusChange.oldValue.replace('_', ' ')} to ${statusChange.newValue.replace('_', ' ')}.`,
            });
        }

        // Notify the current assignee about task detail updates
        const hasDetailChanges = fieldChanges.length > 0;

        if (
            hasDetailChanges &&
            !assigneeChange &&
            updatedTask.assigneeId
        ) {
            await this.notificationsService.create({
                organizationId,
                recipientId: updatedTask.assigneeId.toString(),
                actorId: userId,
                taskId: updatedTask._id.toString(),
                type: NotificationType.TASK_UPDATED,
                message: `The details of "${updatedTask.title}" have been updated.`,
            });
        }

        // Log assignment / reassignment / unassignment
        if (assigneeChange) {
        await this.taskActivityService.log({
            organizationId,
            taskId: task._id.toString(),
            performedBy: userId,
            action: assigneeChange.newValue
            ? TaskActivityAction.ASSIGNED
            : TaskActivityAction.UNASSIGNED,
            field: 'assigneeId',
            oldValue: assigneeChange.oldValue,
            newValue: assigneeChange.newValue,
        });
        }

        // Create notification for the newly assigned user
        if (assigneeChange?.newValue) {
        const isReassignment = Boolean(assigneeChange.oldValue);

        await this.notificationsService.create({
            organizationId,
            recipientId: assigneeChange.newValue,
            actorId: userId,
            taskId: task._id.toString(),
            type: isReassignment
            ? NotificationType.TASK_REASSIGNED
            : NotificationType.TASK_ASSIGNED,
            message: isReassignment
            ? `You have been reassigned to "${updatedTask.title}".`
            : `You have been assigned to "${updatedTask.title}".`,
        });
        }

        return updatedTask;
    }

        async remove(
        userId: string,
        organizationId: string,
        projectId: string,
        taskId: string,
        ) {
        const task = await this.findOne(
            userId,
            organizationId,
            projectId,
            taskId,
        );

        // Record deletion activity before removing the task
        await this.taskActivityService.log({
            organizationId,
            taskId: task._id.toString(),
            performedBy: userId,
            action: TaskActivityAction.DELETED,
            field: null,
            oldValue: {
            title: task.title,
            status: task.status,
            priority: task.priority,
            },
            newValue: null,
        });

        await task.deleteOne();

        return { message: 'Task deleted successfully.' };
        }

        async findAllForOrganization(
            userId: string,
            organizationId: string,
        ) {
            await this.verifyMembership(userId, organizationId);

            return this.taskModel
            .find({
                organizationId: new Types.ObjectId(organizationId),
                parentTaskId: null,
            })
            .populate('projectId', 'name status')
            .populate('assigneeId', 'fullName email')
            .populate('labelIds', 'name color')
            .sort({ createdAt: -1 })
            .lean();
        }

        async getTaskActivities(userId: string, organizationId: string, taskId: string) {
            await this.verifyMembership(userId, organizationId);

            const task = await this.taskModel.findOne({
                _id: new Types.ObjectId(taskId),
                organizationId: new Types.ObjectId(organizationId),
            });

            if (!task) {
                throw new NotFoundException('Task not found.');
            }

            const activities =
                await this.taskActivityService.getTaskActivities(
                organizationId,
                taskId,
                );

            // Collect assignee IDs from assignment history
            const assigneeIds = [
                ...new Set(
                activities
                    .filter((activity) => activity.field === 'assigneeId')
                    .flatMap((activity) => [
                    activity.oldValue,
                    activity.newValue,
                    ])
                    .filter(
                    (value): value is string =>
                        typeof value === 'string' &&
                        Types.ObjectId.isValid(value),
                    ),
                ),
            ];

            // Fetch corresponding organization members
            const members = assigneeIds.length
                ? await this.memberModel
                    .find({
                    organizationId: new Types.ObjectId(organizationId),
                    userId: {
                        $in: assigneeIds.map((id) => new Types.ObjectId(id)),
                    },
                    })
                    .populate('userId', 'fullName email')
                    .lean()
                : [];

        const userMap = new Map<
            string,
            {
                id: string;
                fullName: string;
                email: string;
            }
            >();

            members.forEach((member) => {
            const user = member.userId as unknown as {
                _id: Types.ObjectId;
                fullName: string;
                email: string;
            };

            if (user?._id) {
                userMap.set(user._id.toString(), {
                id: user._id.toString(),
                fullName: user.fullName,
                email: user.email,
                });
            }
            });

            // Enrich assignment activities with user details
            return activities.map((activity) => ({
                ...activity,
                oldValue:
                activity.field === 'assigneeId' &&
                typeof activity.oldValue === 'string'
                    ? userMap.get(activity.oldValue) ?? activity.oldValue
                    : activity.oldValue,
                newValue:
                activity.field === 'assigneeId' &&
                typeof activity.newValue === 'string'
                    ? userMap.get(activity.newValue) ?? activity.newValue
                    : activity.newValue,
            }));
        }

        async getProjectTaskActivities(
        userId: string,
        organizationId: string,
        projectId: string,
        ) {
        await this.verifyMembership(userId, organizationId);
        await this.verifyProject(organizationId, projectId);

        return this.taskActivityService.getProjectTaskActivities(
            organizationId,
            projectId,
        );
        }

        async getOrganizationTaskActivities(
            userId: string,
            organizationId: string,
            limit = 20,
        ) {
            await this.verifyMembership(userId, organizationId);

            return this.taskActivityService.getOrganizationTaskActivities(
                organizationId,
                limit,
            );
        }

        private async generateTaskNumber(
            organizationId: string,
        ): Promise<string> {
            const orgObjectId = new Types.ObjectId(organizationId);

            try {
                const counter = await this.taskCounterModel.findOneAndUpdate(
                { organizationId: orgObjectId },
                { $inc: { sequence: 1 } },
                {
                    new: true,
                    upsert: true,
                    setDefaultsOnInsert: true,
                },
                );

                if (!counter) {
                throw new Error('Unable to generate task number.');
                }

                return `TASK-${String(counter.sequence).padStart(3, '0')}`;
            } catch (error: unknown) {
                // Handle simultaneous first-time counter creation.
                if (
                typeof error === 'object' &&
                error !== null &&
                'code' in error &&
                error.code === 11000
                ) {
                const counter = await this.taskCounterModel.findOneAndUpdate(
                    { organizationId: orgObjectId },
                    { $inc: { sequence: 1 } },
                    { new: true },
                );

                if (!counter) {
                    throw new Error('Unable to generate task number.');
                }

                return `TASK-${String(counter.sequence).padStart(3, '0')}`;
                }

                throw error;
            }
        }

        private async completeSubtasksForParent(
        userId: string,
        organizationId: string,
        projectId: string,
        parentTaskId: string,
        ): Promise<void> {
        
        const subtasks = await this.taskModel.find({
            organizationId: new Types.ObjectId(organizationId),
            projectId: new Types.ObjectId(projectId),
            parentTaskId: new Types.ObjectId(parentTaskId),
            status: { $ne: TaskStatus.DONE },
            });

        for (const subtask of subtasks) {
            const oldStatus = subtask.status;

            subtask.status = TaskStatus.DONE;
            subtask.completedAt = new Date();

            await subtask.save();

            await this.taskActivityService.log({
            organizationId,
            taskId: subtask._id.toString(),
            performedBy: userId,
            action: TaskActivityAction.STATUS_CHANGED,
            field: 'status',
            oldValue: oldStatus,
            newValue: TaskStatus.DONE,
            });
        }
        }
    }
