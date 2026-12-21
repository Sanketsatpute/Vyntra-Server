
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

import { LabelsService } from './labels.service';
import { CreateLabelDto } from './dto/create-label.dto';
import { UpdateLabelDto } from './dto/update-label.dto';
import { JwtAuthGuard } from '../modules/auth/guards/jwt-auth.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CurrentUser, type AuthenticatedUser } from '../modules/auth/decorators/current-user.decorator';



@UseGuards(JwtAuthGuard)
@Controller('organizations/:organizationId/labels')
export class LabelsController {
  constructor(
    private readonly labelsService: LabelsService,
  ) {}

  @Post()
  create(
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,

    @CurrentUser() user: AuthenticatedUser,

    @Body() dto: CreateLabelDto,
  ) {
    return this.labelsService.create(
      organizationId,
      user.sub,
      dto,
    );
  }

  @Get()
  findAll(
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,

    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.labelsService.findAll(
      organizationId,
      user.sub,
    );
  }

  @Patch(':labelId')
  update(
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,

    @Param('labelId', ParseObjectIdPipe)
    labelId: string,

    @CurrentUser() user: AuthenticatedUser,

    @Body() dto: UpdateLabelDto,
  ) {
    return this.labelsService.update(
      organizationId,
      user.sub,
      labelId,
      dto,
    );
  }

  @Delete(':labelId')
  remove(
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,

    @Param('labelId', ParseObjectIdPipe)
    labelId: string,

    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.labelsService.remove(
      organizationId,
      user.sub,
      labelId,
    );
  }
}
