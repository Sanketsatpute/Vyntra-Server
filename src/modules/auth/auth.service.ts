import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { OrganizationsService } from '../organizations/organizations.service';
import { OrganizationRole } from '../organizations/schema/organization-member.schema';
import { RegisterDto } from './dto/register.dto';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { LoginDto } from './dto/login.dto';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly organizationsService: OrganizationsService,
    @InjectConnection()
    private readonly connection: Connection,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

    async register(dto: RegisterDto) {
        const email = dto.email.toLowerCase().trim();

        const existingUser = await this.usersService.findByEmail(email);

        if (existingUser) {
            throw new ConflictException('An account with this email already exists.');
        }

        const passwordHash = await bcrypt.hash(dto.password, 12);

        const session = await this.connection.startSession();

        let result: {
            userId: string;
            organizationId: string;
            organizationName: string;
        } | undefined;

        try {
            await session.withTransaction( async () => {
                const user = await this.usersService.createUser(
                    {
                        fullName: dto.fullName.trim(),
                        email,
                        passwordHash,
                    },
                    session,
                );

                const organization = await this.organizationsService.createOrganization(dto.organizationName.trim(), user._id, session);

                await this.organizationsService.addMember(user._id, organization._id, OrganizationRole.OWNER, session);

                result = {
                    userId: user._id.toString(),
                    organizationId: organization._id.toString(),
                    organizationName: organization.name,
                };
            });

            if(!result){
                throw new InternalServerErrorException('Registration could not be completed.');
            }

            return {
                message: 'Account registered successfully.',
                data: result,
            };
        } 
        catch(error){
            if(error instanceof ConflictException || error instanceof InternalServerErrorException){
                throw error;
            }

            if(typeof error === 'object' && error !== null && 'code' in error && error.code === 11000){
                throw new ConflictException('An account or organization with conflicting unique data already exists.');
            }

            throw error;
        }
        finally{
            await session.endSession();
        }
    }

    async login(dto: LoginDto){
        const user = await this.usersService.findByEmailWithPassword(dto.email);

        if(!user || !user.isActive){
            throw new UnauthorizedException('Invalid email or password.');
        }

        const passwordMatches = await bcrypt.compare(
            dto.password,
            user.passwordHash,
        );

        if(!passwordMatches){
            throw new UnauthorizedException('Invalid email or password.');
        }

        // const accessToken = await this.jwtService.signAsync({
        //     sub: user._id.toString(),
        //     email: user.email,
        // });

        const tokens = await this.generateTokens(user);

        await this.usersService.updateRefreshTokenHash(
            user._id.toString(),
            this.hashToken(tokens.refreshToken),
        );

        return {
            ...tokens,
            user: {
                id: user._id.toString(),
                fullName: user.fullName,
                email: user.email,
            },
        };
    }

    hashToken(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }

    async generateTokens(user: { _id: { toString(): string }; email: string}) {
        const payload = {
            sub: user._id.toString(),
            email: user.email,
        };

        const accessToken = await this.jwtService.signAsync(payload);

        const refreshToken = await this.jwtService.signAsync(payload, {
            secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
            expiresIn: '7d',
        });

        return { accessToken, refreshToken };
    }

    async refresh(refreshToken: string) {
        if (!refreshToken) {
            throw new UnauthorizedException('Refresh token missing.');
        }

        try {
            const payload = await this.jwtService.verifyAsync<{sub: string; email: string;}>(refreshToken, {
                secret: this.configService.getOrThrow<string>(
                    'JWT_REFRESH_SECRET',
                ),
            });

            const user = await this.usersService.findByIdWithRefreshToken(
                payload.sub,
            );

            if (!user || !user.isActive || !user.refreshTokenHash) {
                throw new UnauthorizedException('Invalid refresh session.');
            }

            const incomingHash = this.hashToken(refreshToken);

            if (incomingHash !== user.refreshTokenHash) {
                throw new UnauthorizedException('Refresh token has been revoked.');
            }

            const tokens = await this.generateTokens(user);

            await this.usersService.updateRefreshTokenHash(
                user._id.toString(),
                this.hashToken(tokens.refreshToken),
            );

            return {
                ...tokens,
                user: {
                    id: user._id.toString(),
                    fullName: user.fullName,
                    email: user.email,
                },
            };
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                throw error;
            }

            throw new UnauthorizedException('Invalid or expired refresh token.');
        }
    }

    async logout(refreshToken: string) {
        if (!refreshToken) return;

        try {
            const payload = await this.jwtService.verifyAsync<{sub: string;}>(refreshToken, {
                secret: this.configService.getOrThrow<string>(
                    'JWT_REFRESH_SECRET',
                ),
            });

            const user = await this.usersService.findByIdWithRefreshToken(
                payload.sub,
            );

            if (
                user &&
                user.refreshTokenHash === this.hashToken(refreshToken)
            ){
                await this.usersService.clearRefreshTokenHash(
                    payload.sub,
                );
            }
        } catch {
            // An invalid or expired refresh token cannot maintain a session.
        }
    }

    async getUserOrganizations(userId: string) {
        return this.organizationsService.findOrganizationsForUser(userId);
    }

    async createSessionForUser(userId: string) {
        const user = await this.usersService.findById(userId);

        if (!user || !user.isActive) {
            throw new UnauthorizedException('Unable to create user session.');
        }

        const tokens = await this.generateTokens(user);

        await this.usersService.updateRefreshTokenHash(
            user._id.toString(),
            this.hashToken(tokens.refreshToken),
        );

        return {
            ...tokens,
            user: {
            id: user._id.toString(),
            fullName: user.fullName,
            email: user.email,
            },
        };
    }
}