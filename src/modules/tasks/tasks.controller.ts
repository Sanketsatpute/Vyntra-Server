
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller(
  'organizations/:organizationId/projects/:projectId/tasks',
)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Body() dto: CreateTaskDto,
  ) {
    return this.tasksService.create(
      user.sub,
      organizationId,
      projectId,
      dto,
    );
  }

  @Get()
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
  ) {
    return this.tasksService.findAll(
      user.sub,
      organizationId,
      projectId,
    );
  }


  @Get('activity')
    getProjectTaskActivities(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    ) {
    return this.tasksService.getProjectTaskActivities(
        user.sub,
        organizationId,
        projectId,
    );
    }

    
  @Get(':taskId')
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('taskId', ParseObjectIdPipe) taskId: string,
  ) {
    return this.tasksService.findOne(
      user.sub,
      organizationId,
      projectId,
      taskId,
    );
  }

  @Patch(':taskId')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('taskId', ParseObjectIdPipe) taskId: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(
      user.sub,
      organizationId,
      projectId,
      taskId,
      dto,
    );
  }

  @Delete(':taskId')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('taskId', ParseObjectIdPipe) taskId: string,
  ) {
    return this.tasksService.remove(
      user.sub,
      organizationId,
      projectId,
      taskId,
    );
  }

   

    

    @Get(':taskId/subtasks')
    findSubtasks(
        @CurrentUser() user: AuthenticatedUser,
        @Param('organizationId', ParseObjectIdPipe) organizationId: string,
        @Param('projectId', ParseObjectIdPipe) projectId: string,
        @Param('taskId', ParseObjectIdPipe) taskId: string,
    ) {
        return this.tasksService.findSubtasks(
            user.sub,
            organizationId,
            projectId,
            taskId,
        );
    }
}
