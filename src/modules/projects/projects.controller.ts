import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';
import { UpdateMilestoneStatusDto } from './dto/update-milestone-status.dto';
import { MilestoneStatus } from './schemas/milestone.schema';

@UseGuards(JwtAuthGuard)
@Controller('organizations/:organizationId/projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  create(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projectsService.create(
      organizationId,
      user.sub,
      dto,
    );
  }

  @Get()
  findAll(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.findAll(organizationId, user.sub);
  }

  @Get(':projectId')
  findOne(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.findOne(
      organizationId,
      user.sub,
      projectId,
    );
  }

  @Patch(':projectId')
  update(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(
      organizationId,
      user.sub,
      projectId,
      dto,
    );
  }

  @Delete(':projectId')
  remove(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.remove(
      organizationId,
      user.sub,
      projectId,
    );
  }


    @Post(':projectId/milestones')
    createMilestone(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateMilestoneDto,
    ) {
    return this.projectsService.createMilestone(
        organizationId,
        user.sub,
        projectId,
        dto,
    );
    }

    @Get(':projectId/milestones')
    findMilestones(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
    ) {
    return this.projectsService.findMilestones(
        organizationId,
        user.sub,
        projectId,
    );
    }

    @Patch(':projectId/milestones/:milestoneId')
    updateMilestone(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('milestoneId', ParseObjectIdPipe) milestoneId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMilestoneDto,
    ) {
    return this.projectsService.updateMilestone(
        organizationId,
        user.sub,
        projectId,
        milestoneId,
        dto,
    );
    }

    @Delete(':projectId/milestones/:milestoneId')
    removeMilestone(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('milestoneId', ParseObjectIdPipe) milestoneId: string,
    @CurrentUser() user: AuthenticatedUser,
    ) {
    return this.projectsService.removeMilestone(
        organizationId,
        user.sub,
        projectId,
        milestoneId,
    );
    }

    @Patch(':projectId/milestones/:milestoneId/status')
    updateMilestoneStatus(
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('milestoneId', ParseObjectIdPipe) milestoneId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMilestoneStatusDto,
    ) {
    return this.projectsService.updateMilestoneStatus(
        organizationId,
        user.sub,
        projectId,
        milestoneId,
        dto.status as MilestoneStatus,
    );
    }

}