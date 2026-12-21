import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';
import {
  OrganizationMember,
  OrganizationRole,
} from './schema/organization-member.schema';
import { Organization, OrganizationDocument } from './schema/organizaions.schema';

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectModel(Organization.name) private readonly organizationModel: Model<Organization>,
    @InjectModel(OrganizationMember.name) private readonly memberModel: Model<OrganizationMember>,
  ) {}

  async createOrganization(
    name: string,
    ownerId: Types.ObjectId,
    session: ClientSession,
  ): Promise<OrganizationDocument> {
    const baseSlug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const slug = `${baseSlug}-${randomBytes(3).toString('hex')}`;

    const organization = new this.organizationModel({
      name,
      slug,
      ownerId,
    });

    return organization.save({ session });
  }

  async addMember(
    userId: Types.ObjectId,
    organizationId: Types.ObjectId,
    role: OrganizationRole,
    session: ClientSession,
  ) {
    const member = new this.memberModel({
      userId,
      organizationId,
      role,
    });

    return member.save({ session });
  }

    async findOrganizationsForUser(userId: string) {
        return this.memberModel
            .find({
            userId: new Types.ObjectId(userId),
            })
            .populate('organizationId', 'name slug')
            .lean();
    }

    async findMembersByOrganization(userId: string, organizationId: string) {
        const membership = await this.memberModel.findOne({
            userId: new Types.ObjectId(userId),
            organizationId: new Types.ObjectId(organizationId),
        });

        if (!membership) {
            throw new ForbiddenException(
            'You do not have access to this organization.',
            );
        }

        return this.memberModel
            .find({ organizationId: new Types.ObjectId(organizationId) })
            .populate('userId', 'fullName email')
            .select('userId organizationId role createdAt')
            .sort({ createdAt: 1 })
            .lean();
    }

    async verifyCanInvite(userId: string, organizationId: string) {
        const membership = await this.memberModel.findOne({
            userId: new Types.ObjectId(userId),
            organizationId: new Types.ObjectId(organizationId),
        });

        if (
            !membership ||
            ![OrganizationRole.OWNER, OrganizationRole.ADMIN].includes(
            membership.role,
            )
        ) {
            throw new ForbiddenException(
            'Only organization owners and admins can invite members.',
            );
        }

        return membership;
    }

    async findMembership(
    userId: string,
    organizationId: string,
    session?: ClientSession,
    ) {
    const query = this.memberModel.findOne({
        userId: new Types.ObjectId(userId),
        organizationId: new Types.ObjectId(organizationId),
    });

    if (session) {
        query.session(session);
    }

    return query.exec();
    }
}