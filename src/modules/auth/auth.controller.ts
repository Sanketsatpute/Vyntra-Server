import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthenticatedUser,
} from './decorators/current-user.decorator';
import { UsersService } from '../users/users.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UsersService
  ) {}

    private setAuthCookies(
    response: Response,
    tokens: {
        accessToken: string;
        refreshToken: string;
    },
    ) {
    const isProduction =
        process.env.VERCEL_ENV === 'production' ||
        process.env.NODE_ENV === 'production';

    const cookieOptions = {
        httpOnly: true,
        secure: isProduction,
        sameSite: (isProduction ? 'none' : 'lax') as 'none' | 'lax',
    };

    response.cookie('access_token', tokens.accessToken, {
        ...cookieOptions,
        maxAge: 15 * 60 * 1000,
        path: '/',
    });

    response.cookie('refresh_token', tokens.refreshToken, {
        ...cookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/auth',
    });
    }
    private clearAuthCookies(response: Response) {
    const isProduction =
        process.env.VERCEL_ENV === 'production' ||
        process.env.NODE_ENV === 'production';

    const cookieOptions = {
        httpOnly: true,
        secure: isProduction,
        sameSite: (isProduction ? 'none' : 'lax') as 'none' | 'lax',
    };

    response.clearCookie('access_token', {
        ...cookieOptions,
        path: '/',
    });

    response.clearCookie('refresh_token', {
        ...cookieOptions,
        path: '/auth',
    });
    }

    @Post('register')
    register(@Body() dto: RegisterDto) {
        return this.authService.register(dto);
    }

    @Post('login')
    async login(
        @Body() dto: LoginDto,
        @Res({ passthrough: true }) response: Response,
    ) {
        const result = await this.authService.login(dto);

        this.setAuthCookies(response, result);

        return {
            message: 'Login successful.',
            user: result.user,
        };
    }

    @Post('refresh')
    async refresh(
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response,
    ) {
        const refreshToken = request.cookies?.refresh_token;

        const result = await this.authService.refresh(refreshToken);

        this.setAuthCookies(response, result);

        return {
            message: 'Session refreshed.',
            user: result.user,
        };
    }

    @Post('logout')
    async logout(
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response,
    ) {
        await this.authService.logout(request.cookies?.refresh_token);

        this.clearAuthCookies(response);

        return { message: 'Logged out successfully.' };
    }

    @UseGuards(JwtAuthGuard)
    @Get('me')
    async getProfile(@CurrentUser() user: AuthenticatedUser) {
    const profile:any = await this.userService.findById(user.sub);

    return {
        message: 'Authenticated successfully.',
        user: {
        id: profile._id,
        fullName: profile.fullName,
        email: profile.email,
        },
    };
    }

    @UseGuards(JwtAuthGuard)
    @Get('organizations')
    getUserOrganizations(@CurrentUser() user: AuthenticatedUser) {
        return this.authService.getUserOrganizations(user.sub);
    }
}