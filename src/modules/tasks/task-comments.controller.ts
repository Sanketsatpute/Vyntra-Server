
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

import { TaskCommentsService } from './task-comments.service';
import { CreateTaskCommentDto } from './dto/create-task-comment.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../auth/decorators/current-user.decorator';

import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';

@UseGuards(JwtAuthGuard)
@Controller('organizations/:organizationId/tasks/:taskId/comments')
export class TaskCommentsController {
  constructor(
    private readonly taskCommentsService: TaskCommentsService,
  ) {}

  // Create comment
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Param('taskId', ParseObjectIdPipe)
    taskId: string,
    @Body() dto: CreateTaskCommentDto,
  ) {
    return this.taskCommentsService.create(
      user.sub,
      organizationId,
      taskId,
      dto,
    );
  }

  // Get all comments for a task
  @Get()
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Param('taskId', ParseObjectIdPipe)
    taskId: string,
  ) {
    return this.taskCommentsService.findAll(
      user.sub,
      organizationId,
      taskId,
    );
  }

  // Edit comment
  @Patch(':commentId')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Param('taskId', ParseObjectIdPipe)
    taskId: string,
    @Param('commentId', ParseObjectIdPipe)
    commentId: string,
    @Body() dto: CreateTaskCommentDto,
  ) {
    return this.taskCommentsService.update(
      user.sub,
      organizationId,
      taskId,
      commentId,
      dto,
    );
  }

  // Delete comment
  @Delete(':commentId')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Param('taskId', ParseObjectIdPipe)
    taskId: string,
    @Param('commentId', ParseObjectIdPipe)
    commentId: string,
  ) {
    return this.taskCommentsService.remove(
      user.sub,
      organizationId,
      taskId,
      commentId,
    );
  }
}
