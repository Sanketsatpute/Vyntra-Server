
import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';

import { CalendarService } from './calendar.service';
import { CalendarQueryDto } from './dto/calendar-query.dto';
import { JwtAuthGuard } from '../modules/auth/guards/jwt-auth.guard';
import { type AuthenticatedUser, CurrentUser } from '../modules/auth/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';


@UseGuards(JwtAuthGuard)
@Controller('organizations/:organizationId/calendar')
export class CalendarController {
  constructor(
    private readonly calendarService: CalendarService,
  ) {}

  @Get()
  findEvents(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Query() query: CalendarQueryDto,
  ) {
    if (query.startDate > query.endDate) {
      throw new BadRequestException(
        'Start date must be before or equal to end date.',
      );
    }

    return this.calendarService.findEvents(
      user.sub,
      organizationId,
      query.startDate,
      query.endDate,
    );
  }
}
