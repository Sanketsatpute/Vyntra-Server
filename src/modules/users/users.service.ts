import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';

import { User, UserDocument } from './schema/user.schema';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
  ) {}

    async findByEmail(email: string){
        return this.userModel.findOne({
            email: email.toLowerCase().trim(),
        });
    }

    async createUser(
        data: {
            fullName: string;
            email: string;
            passwordHash: string;
        },
        session: ClientSession,
    ): Promise<UserDocument> {
        const user = new this.userModel(data);

        return user.save({ session });
    }

    async findByEmailWithPassword(email: string){
        return this.userModel
            .findOne({ email: email.toLowerCase().trim() })
            .select('+passwordHash');
    }

    async findByIdWithRefreshToken(userId: string){
        return this.userModel
            .findById(userId)
            .select('+refreshTokenHash');
        }

        async updateRefreshTokenHash(userId: string, refreshTokenHash: string){
            return this.userModel.findByIdAndUpdate(
                userId,
                { refreshTokenHash },
                { new: true },
            );
        }

        async clearRefreshTokenHash(userId: string) {
            return this.userModel.findByIdAndUpdate(
                userId,
                { $unset: { refreshTokenHash: 1 } },
            );
    }


    async findById(userId: string, session?: ClientSession) {
        const query = this.userModel.findById(userId);

        if (session) {
            query.session(session);
        }

        return query.select('_id fullName email isActive').exec();
    }

}
