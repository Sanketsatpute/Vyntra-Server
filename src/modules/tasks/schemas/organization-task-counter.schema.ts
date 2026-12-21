
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type OrganizationTaskCounterDocument =
  HydratedDocument<OrganizationTaskCounter>;

@Schema()
export class OrganizationTaskCounter {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: Number,
    default: 0,
  })
  sequence: number;
}

export const OrganizationTaskCounterSchema =
  SchemaFactory.createForClass(OrganizationTaskCounter);

OrganizationTaskCounterSchema.index(
  { organizationId: 1 },
  { unique: true },
);
