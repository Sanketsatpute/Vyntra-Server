
import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';

import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

import {
  CurrentUser,
  type AuthenticatedUser,
} from '../auth/decorators/current-user.decorator';

import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';

import { AnalyticsQueryDto } from './dto/analytics-query.dto';

@UseGuards(JwtAuthGuard)
@Controller('organizations/:organizationId/analytics')
export class AnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
  ) {}

  @Get('overview')
  getOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.analyticsService.getOverview(
      user.sub,
      organizationId,
      query,
    );
  }

  @Get('projects')
  getProjectAnalytics(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.analyticsService.getProjectAnalytics(
      user.sub,
      organizationId,
      query,
    );
  }

  @Get('tasks')
  getTaskAnalytics(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.analyticsService.getTaskAnalytics(
      user.sub,
      organizationId,
      query,
    );
  }

  @Get('team')
  getTeamAnalytics(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.analyticsService.getTeamAnalytics(
      user.sub,
      organizationId,
      query,
    );
  }

 @Get('completion-trend')
getCompletionTrend(
  @CurrentUser() user: AuthenticatedUser,
  @Param('organizationId', ParseObjectIdPipe)
  organizationId: string,
  @Query() query: AnalyticsQueryDto,
) {
  return this.analyticsService.getCompletionTrend(
    user.sub,
    organizationId,
    query,
  );
}
}
