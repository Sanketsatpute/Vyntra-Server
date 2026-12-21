
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type LabelDocument = HydratedDocument<Label>;

@Schema({ timestamps: true })
export class Label {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  createdBy: Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
    maxlength: 40,
  })
  name: string;

  @Prop({
    required: true,
    trim: true,
    lowercase: true,
  })
  normalizedName: string;

  @Prop({
    required: true,
    match: /^#[0-9A-Fa-f]{6}$/,
    default: '#64748b',
  })
  color: string;
}

export const LabelSchema = SchemaFactory.createForClass(Label);

LabelSchema.index(
  { organizationId: 1, normalizedName: 1 },
  { unique: true },
);
