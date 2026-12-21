import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

interface AccessTokenPayload {
  sub: string;
  email: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
    constructor(private readonly jwtService: JwtService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<Request>();

        const token = request.cookies?.access_token;

        if(!token){
            throw new UnauthorizedException('Authentication required.');
        }

        try{
            const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token);

            (request as Request & { user: AccessTokenPayload }).user = payload;

            return true;
        }catch{
            throw new UnauthorizedException('Invalid or expired access token.');
        }
    }
}