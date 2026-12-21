
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MilestoneDocument = HydratedDocument<Milestone>;

export enum MilestoneStatus {
  UPCOMING = 'upcoming',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  OVERDUE = 'overdue',
}

@Schema({ timestamps: true })
export class Milestone {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Project',
    required: true,
    index: true,
  })
  projectId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  createdBy: Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
    maxlength: 120,
  })
  name: string;

  @Prop({
    trim: true,
    maxlength: 1000,
    default: '',
  })
  description: string;

  @Prop({
    type: Date,
    required: true,
  })
  dueDate: Date;

  @Prop({
    enum: MilestoneStatus,
    default: MilestoneStatus.UPCOMING,
  })
  status: MilestoneStatus;
}

export const MilestoneSchema =
  SchemaFactory.createForClass(Milestone);

MilestoneSchema.index({
  organizationId: 1,
  projectId: 1,
  dueDate: 1,
});
