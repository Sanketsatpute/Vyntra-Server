
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type OrganizationInvitationDocument =
  HydratedDocument<OrganizationInvitation>;

export enum InvitationRole {
  ADMIN = 'admin',
  MEMBER = 'member',
}

export enum InvitationStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  REVOKED = 'revoked',
}

@Schema({ timestamps: true })
export class OrganizationInvitation {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    required: true,
    lowercase: true,
    trim: true,
  })
  email: string;

  @Prop({
    required: true,
    enum: InvitationRole,
    default: InvitationRole.MEMBER,
  })
  role: InvitationRole;

  @Prop({
    required: true,
    select: false,
    unique: true,
  })
  tokenHash: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  invitedBy: Types.ObjectId;

  @Prop({
    required: true,
    default: Date.now,
  })
  expiresAt: Date;

  @Prop({
    enum: InvitationStatus,
    default: InvitationStatus.PENDING,
  })
  status: InvitationStatus;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    default: null,
  })
  acceptedBy: Types.ObjectId | null;

  @Prop({
    default: null,
    type: Date
  })
  acceptedAt?: Date | null;
}

export const OrganizationInvitationSchema =
  SchemaFactory.createForClass(OrganizationInvitation);

// Only one pending invitation per email and organization.
OrganizationInvitationSchema.index(
  { organizationId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: InvitationStatus.PENDING,
    },
  },
);

OrganizationInvitationSchema.index({ expiresAt: 1 });
