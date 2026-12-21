
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import {
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';

import { Model, Types } from 'mongoose';
import { parse } from 'cookie';
import { Server, Socket } from 'socket.io';
import { OrganizationMember, OrganizationMemberDocument } from '../modules/organizations/schema/organization-member.schema';


interface SocketUser {
  sub: string;
  email: string;
}

interface AuthenticatedSocket extends Socket {
  data: {
    user?: SocketUser;
  };
}

@WebSocketGateway({
  namespace: '/notifications',
  cors: {
    origin: 'http://localhost:5173',
    credentials: true,
  },
})
@Injectable()
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,

    @InjectModel(OrganizationMember.name)
    private readonly memberModel: Model<OrganizationMemberDocument>,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const cookieHeader = client.handshake.headers.cookie;

      if (!cookieHeader) {
        throw new UnauthorizedException('Authentication cookie missing.');
      }

      const cookies = parse(cookieHeader);
      const accessToken = cookies.access_token;

      if (!accessToken) {
        throw new UnauthorizedException('Access token missing.');
      }

      const payload = await this.jwtService.verifyAsync<SocketUser>(
        accessToken,
        {
          secret: this.configService.getOrThrow<string>(
            'JWT_ACCESS_SECRET',
          ),
        },
      );

      if (!payload.sub || !Types.ObjectId.isValid(payload.sub)) {
        throw new UnauthorizedException('Invalid user identity.');
      }

      client.data.user = {
        sub: payload.sub,
        email: payload.email,
      };

      // Every authenticated socket automatically joins its private room.
      await client.join(`user:${payload.sub}`);

      console.log(`Authenticated notification socket: ${payload.sub}`);
    } catch (error) {
      console.error('Notification socket authentication failed:', error);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    console.log(
      `Notification socket disconnected: ${client.data.user?.sub ?? client.id}`,
    );
  }

  async joinOrganizationRoom(
    client: AuthenticatedSocket,
    organizationId: string,
  ) {
    const userId = client.data.user?.sub;

    if (!userId || !Types.ObjectId.isValid(organizationId)) {
      throw new UnauthorizedException();
    }

    const membership = await this.memberModel.exists({
      userId: new Types.ObjectId(userId),
      organizationId: new Types.ObjectId(organizationId),
    });

    if (!membership) {
      throw new UnauthorizedException('Not a member of this organization.');
    }

    await client.join(`organization:${organizationId}`);
  }

  sendToUser(userId: string, notification: unknown) {
    this.server
      .to(`user:${userId}`)
      .emit('notification:new', notification);
  }

  sendOrganizationActivity(
    organizationId: string,
    activity: unknown,
  ) {
    this.server
      .to(`organization:${organizationId}`)
      .emit('activity:new', activity);
  }

  @SubscribeMessage('organization:join')
    async handleOrganizationJoin(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() organizationId: string,
    ) {
    try {
        await this.joinOrganizationRoom(client, organizationId);

        return {
        success: true,
        organizationId,
        };
    } catch {
        return {
        success: false,
        message: 'You are not authorized to join this organization.',
        };
    }
    }

    sendOrganizationComment(
    organizationId: string,
    event: {
        action: 'created' | 'updated' | 'deleted';
        taskId: string;
        commentId: string;
    },
    ) {
    this.server
        .to(`organization:${organizationId}`)
        .emit('comment:updated', event);
    }
}
