
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
    @Prop({
        required: true,
        trim: true,
        minlength: 3,
    })
    fullName: string;

    @Prop({
        required: true,
        lowercase: true,
        trim: true,
        unique: true,
        index: true,
    })
    email: string;

    @Prop({
        required: true,
        select: false,
    })
    passwordHash: string;

    @Prop({
        default: true,
    })
    isActive: boolean;

    @Prop({
        select: false,
        default: null,
        type: String
    })
    refreshTokenHash?: string | null;
}

export const UserSchema = SchemaFactory.createForClass(User);