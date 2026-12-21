import { Module, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from './modules/users/users.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { AuthModule } from './modules/auth/auth.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { OrganizationMembersModule } from './modules/organization-members/organization-members.module';
import { OrganizationInvitationsModule } from './modules/organization-invitations/organization-invitations.module';
import { NotificationsModule } from './notifications/notifications.module';
import * as dns from 'node:dns';
import { AttachmentsModule } from './modules/attachments/attachments.module';
import { LabelsModule } from './labels/labels.module';
import { CalendarModule } from './calendar/calendar.module';
import { ScheduleModule } from '@nestjs/schedule';
import { AnalyticsModule } from './modules/analytics/analytics.module';
dns.setServers(['8.8.8.8', '1.1.1.1']);

const logger = new Logger('MongoDB');

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    ScheduleModule.forRoot(),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
        onConnectionCreate: (connection) => {
          connection.on('connected', () => {
            logger.log('MongoDB connected successfully!');
          });
          connection.on('error', (error) => {
            logger.error(`MongoDB connection error: ${error.message}`);
          });
          return connection;
        },
      }),
    }),

    UsersModule,
    OrganizationsModule,
    AuthModule,
    ProjectsModule,
    TasksModule,
    OrganizationMembersModule,
    OrganizationInvitationsModule,
    NotificationsModule,
    AttachmentsModule,
    LabelsModule,
    CalendarModule,
    AnalyticsModule,
  ],
})
export class AppModule {}
