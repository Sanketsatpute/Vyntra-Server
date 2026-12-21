
import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';

import { TasksService } from './tasks.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { type AuthenticatedUser, CurrentUser } from '../auth/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';

@UseGuards(JwtAuthGuard)
@Controller('organizations/:organizationId/tasks')
export class OrganizationTasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
  ) {
    return this.tasksService.findAllForOrganization(
      user.sub,
      organizationId,
    );
  }


  @Get(':taskId/activities')
  getTaskActivities(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('taskId', ParseObjectIdPipe) taskId: string,
  ) {
    return this.tasksService.getTaskActivities(
      user.sub,
      organizationId,
      taskId,
    );
  }

  @Get('activities')
  getOrganizationTaskActivities(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
  ) {
    return this.tasksService.getOrganizationTaskActivities(
      user.sub,
      organizationId,
      20,
    );
  }

}
