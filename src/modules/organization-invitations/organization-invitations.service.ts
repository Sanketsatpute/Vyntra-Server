
import {
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel, InjectConnection } from '@nestjs/mongoose';
import {
  Connection,
  Model,
  Types,
} from 'mongoose';
import { createHash, randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';
import {
  OrganizationInvitation,
  InvitationStatus,
  InvitationRole,
} from './schemas/organization-invitation.schema';

import { OrganizationsService } from '../organizations/organizations.service';
import { UsersService } from '../users/users.service';
import { OrganizationRole } from '../organizations/schema/organization-member.schema';

@Injectable()
export class OrganizationInvitationsService {
  constructor(
    @InjectModel(OrganizationInvitation.name)
    private readonly invitationModel: Model<OrganizationInvitation>,

    private readonly organizationsService: OrganizationsService,
    private readonly usersService: UsersService,

    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }


  async createInvitation(
    userId: string,
    organizationId: string,
    email: string,
    role: InvitationRole,
  ) {
    await this.organizationsService.verifyCanInvite(
      userId,
      organizationId,
    );

    const normalizedEmail = email.trim().toLowerCase();
    const organizationObjectId = new Types.ObjectId(organizationId);

    // Revoke expired pending invitations.
    await this.invitationModel.updateMany(
      {
        organizationId: organizationObjectId,
        email: normalizedEmail,
        status: InvitationStatus.PENDING,
        expiresAt: { $lte: new Date() },
      },
      {
        $set: { status: InvitationStatus.REVOKED },
      },
    );

    // Check whether the email belongs to an existing user.
    const existingUser = await this.usersService.findByEmail(
      normalizedEmail,
    );

    if (existingUser) {
      const existingMembership =
        await this.organizationsService.findMembership(
          existingUser._id.toString(),
          organizationId,
        );

      if (existingMembership) {
        throw new ConflictException(
          'This user is already a member of the organization.',
        );
      }
    }

    // Prevent duplicate pending invitations.
    const existingInvitation = await this.invitationModel.findOne({
      organizationId: organizationObjectId,
      email: normalizedEmail,
      status: InvitationStatus.PENDING,
      expiresAt: { $gt: new Date() },
    });

    if (existingInvitation) {
      throw new ConflictException(
        'A pending invitation already exists for this email.',
      );
    }

    // Generate secure invitation token.
    const token = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);

    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    );

    try {
      const invitation = await this.invitationModel.create({
        organizationId: organizationObjectId,
        email: normalizedEmail,
        role,
        tokenHash,
        invitedBy: new Types.ObjectId(userId),
        expiresAt,
        status: InvitationStatus.PENDING,
      });

      const frontendUrl =
        process.env.FRONTEND_URL || 'http://localhost:5173';

      return {
        message: 'Invitation created successfully.',
        invitationId: invitation._id,
        email: normalizedEmail,
        role,
        expiresAt,
        invitationUrl:
          `${frontendUrl}/accept-invitation?token=${token}`,
      };
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException(
          'A pending invitation already exists for this email.',
        );
      }

      throw error;
    }
  }

  async getInvitationDetails(token: string) {
    const tokenHash = this.hashToken(token);

    const invitation = await this.invitationModel
      .findOne({ tokenHash })
      .populate('organizationId', 'name slug')
      .lean();

    if (!invitation) {
      throw new NotFoundException('Invalid invitation link.');
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new GoneException('This invitation is no longer available.');
    }

    if (invitation.expiresAt <= new Date()) {
      throw new GoneException('This invitation has expired.');
    }

    const organization = invitation.organizationId as unknown as {
      _id: Types.ObjectId;
      name: string;
      slug: string;
    };

    return {
      email: invitation.email,
      role: invitation.role,
      organization: {
        id: organization._id,
        name: organization.name,
        slug: organization.slug,
      },
      expiresAt: invitation.expiresAt,
    };
  }


  async acceptInvitation(token: string, userId: string) {
    const tokenHash = this.hashToken(token);
    const session = await this.connection.startSession();

    let acceptedInvitation: {
      organizationId: string;
      role: InvitationRole;
    } | null | any= null;

    try {
      await session.withTransaction(async () => {
        // Find pending invitation.
        const invitation = await this.invitationModel
          .findOne({
            tokenHash,
            status: InvitationStatus.PENDING,
          })
          .session(session);

        if (!invitation) {
          throw new NotFoundException(
            'Invalid or already used invitation.',
          );
        }

        // Check expiry.
        if (invitation.expiresAt <= new Date()) {
          throw new GoneException(
            'This invitation has expired.',
          );
        }

        // Fetch authenticated user.
        const user = await this.usersService.findById(
          userId,
          session,
        );

        if (!user) {
          throw new NotFoundException('User not found.');
        }

        if (!user.isActive) {
          throw new ForbiddenException(
            'Your account is inactive.',
          );
        }

        // Verify invited email against authenticated user.
        if (
          user.email.toLowerCase() !== invitation.email.toLowerCase()
        ) {
          throw new ForbiddenException(
            'This invitation was sent to a different email address.',
          );
        }

        // Prevent duplicate membership.
        const existingMembership =
          await this.organizationsService.findMembership(
            userId,
            invitation.organizationId.toString(),
            session,
          );

        if (existingMembership) {
          throw new ConflictException(
            'You are already a member of this organization.',
          );
        }

        // Map invitation role to organization role.
        const organizationRole =
          invitation.role === InvitationRole.ADMIN
            ? OrganizationRole.ADMIN
            : OrganizationRole.MEMBER;

        // Create organization membership.
        await this.organizationsService.addMember(
          new Types.ObjectId(userId),
          invitation.organizationId,
          organizationRole,
          session,
        );

        // Mark invitation as accepted.
        const updatedInvitation =
          await this.invitationModel.findOneAndUpdate(
            {
              _id: invitation._id,
              status: InvitationStatus.PENDING,
              expiresAt: { $gt: new Date() },
            },
            {
              $set: {
                status: InvitationStatus.ACCEPTED,
                acceptedBy: new Types.ObjectId(userId),
                acceptedAt: new Date(),
              },
            },
            {
              new: true,
              session,
            },
          );

        if (!updatedInvitation) {
          throw new ConflictException(
            'This invitation has already been accepted or expired.',
          );
        }

        acceptedInvitation = {
          organizationId: invitation.organizationId.toString(),
          role: invitation.role,
        };
      });

      if (!acceptedInvitation) {
        throw new ConflictException(
          'Unable to accept this invitation.',
        );
      }

      return {
        message: 'Invitation accepted successfully.',
        organizationId: acceptedInvitation.organizationId,
        role: acceptedInvitation.role,
      };
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException(
          'You are already a member of this organization.',
        );
      }

      throw error;
    } finally {
      await session.endSession();
    }
  }

  async findAllInvitations(
    userId: string,
    organizationId: string,
  ) {
    // Only organization owners and admins can view invitations.
    await this.organizationsService.verifyCanInvite(
      userId,
      organizationId,
    );

    const invitations = await this.invitationModel
      .find({
        organizationId: new Types.ObjectId(organizationId),
      })
      .select(
        '-tokenHash -__v',
      )
      .populate('invitedBy', 'fullName email')
      .populate('acceptedBy', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();

    const now = new Date();

    return invitations.map((invitation:any) => {
      let displayStatus = invitation.status;

      // Calculate expiry status without changing the stored status.
      if (
        invitation.status === InvitationStatus.PENDING &&
        invitation.expiresAt <= now
      ) {
        displayStatus = 'expired' as InvitationStatus;
      }

      return {
        _id: invitation._id,
        email: invitation.email,
        role: invitation.role,
        status: displayStatus,
        expiresAt: invitation.expiresAt,
        invitedBy: invitation.invitedBy,
        acceptedBy: invitation.acceptedBy,
        acceptedAt: invitation.acceptedAt,
        createdAt: invitation.createdAt,
      };
    });
  }

  async revokeInvitation(
    userId: string,
    organizationId: string,
    invitationId: string,
  ) {
    await this.organizationsService.verifyCanInvite(
      userId,
      organizationId,
    );

    const invitation = await this.invitationModel.findOne({
      _id: new Types.ObjectId(invitationId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new ConflictException(
        'Only pending invitations can be revoked.',
      );
    }

    if (invitation.expiresAt <= new Date()) {
      throw new GoneException(
        'This invitation has already expired.',
      );
    }

    const revokedInvitation =
      await this.invitationModel.findOneAndUpdate(
        {
          _id: invitation._id,
          organizationId: new Types.ObjectId(organizationId),
          status: InvitationStatus.PENDING,
          expiresAt: { $gt: new Date() },
        },
        {
          $set: {
            status: InvitationStatus.REVOKED,
          },
        },
        {
          new: true,
        },
      );

    if (!revokedInvitation) {
      throw new ConflictException(
        'Invitation could not be revoked. It may have already changed.',
      );
    }

    return {
      message: 'Invitation revoked successfully.',
      invitationId: revokedInvitation._id,
      status: revokedInvitation.status,
    };
  }


  async resendInvitation(
    userId: string,
    organizationId: string,
    invitationId: string,
  ) {
    await this.organizationsService.verifyCanInvite(
      userId,
      organizationId,
    );

    const organizationObjectId = new Types.ObjectId(organizationId);

    const invitation = await this.invitationModel.findOne({
      _id: new Types.ObjectId(invitationId),
      organizationId: organizationObjectId,
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new ConflictException(
        'Only pending invitations can be resent.',
      );
    }

    if (invitation.expiresAt > new Date()) {
      throw new ConflictException(
        'This invitation has not expired yet.',
      );
    }

    // Generate a completely new token.
    const token = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);

    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    );

    // Atomically rotate the token and extend expiry.
    const updatedInvitation =
      await this.invitationModel.findOneAndUpdate(
        {
          _id: invitation._id,
          organizationId: organizationObjectId,
          status: InvitationStatus.PENDING,
          expiresAt: { $lte: new Date() },
        },
        {
          $set: {
            tokenHash,
            expiresAt,
          },
        },
        {
          new: true,
        },
      );

    if (!updatedInvitation) {
      throw new ConflictException(
        'Invitation could not be resent. Its status may have changed.',
      );
    }

    const frontendUrl =
      process.env.FRONTEND_URL || 'http://localhost:5173';

    return {
      message: 'Invitation resent successfully.',
      invitationId: updatedInvitation._id,
      email: updatedInvitation.email,
      role: updatedInvitation.role,
      expiresAt: updatedInvitation.expiresAt,
      invitationUrl:
        `${frontendUrl}/accept-invitation?token=${token}`,
    };
  }


  async registerAndAcceptInvitation(
    token: string,
    data: { fullName: string; password: string },
  ) {
    const session = await this.connection.startSession();

    let result: {
      userId: string;
      organizationId: string;
      email: string;
      role: InvitationRole;
    } | undefined;

    try {
      await session.withTransaction(async () => {
        const tokenHash = this.hashToken(token);

        const invitation = await this.invitationModel
          .findOne({
            tokenHash,
            status: InvitationStatus.PENDING,
            expiresAt: { $gt: new Date() },
          })
          .select('+tokenHash')
          .session(session);

        if (!invitation) {
          throw new NotFoundException(
            'Invitation is invalid, expired, or already used.',
          );
        }

        const email = invitation.email.toLowerCase().trim();

        const existingUser = await this.usersService.findByEmail(email);

        if (existingUser) {
          throw new ConflictException(
            'An account with this email already exists. Please log in to accept the invitation.',
          );
        }

        const passwordHash = await bcrypt.hash(data.password, 12);

        const user = await this.usersService.createUser(
          {
            fullName: data.fullName.trim(),
            email,
            passwordHash,
          },
          session,
        );

        const organizationId = invitation.organizationId;

        const organizationRole =
          invitation.role === InvitationRole.ADMIN
            ? OrganizationRole.ADMIN
            : OrganizationRole.MEMBER;

        await this.organizationsService.addMember(
          user._id,
          organizationId,
          organizationRole,
          session,
        );

        const updatedInvitation =
          await this.invitationModel.findOneAndUpdate(
            {
              _id: invitation._id,
              status: InvitationStatus.PENDING,
              expiresAt: { $gt: new Date() },
            },
            {
              $set: {
                status: InvitationStatus.ACCEPTED,
                acceptedBy: user._id,
                acceptedAt: new Date(),
              },
            },
            {
              new: true,
              session,
            },
          );

        if (!updatedInvitation) {
          throw new ConflictException(
            'This invitation has already been accepted or is no longer valid.',
          );
        }

        result = {
          userId: user._id.toString(),
          organizationId: organizationId.toString(),
          email,
          role: invitation.role,
        };
      });

      if (!result) {
        throw new InternalServerErrorException(
          'Invitation registration could not be completed.',
        );
      }

      return result;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException(
          'An account or membership with this email already exists.',
        );
      }

      throw error;
    } finally {
      await session.endSession();
    }
  }
}
