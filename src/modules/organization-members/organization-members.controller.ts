import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';

import { OrganizationsService } from '../organizations/organizations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';

@Controller('organizations/:organizationId/members')
@UseGuards(JwtAuthGuard)
export class OrganizationMembersController {
  constructor(
    private readonly organizationsService: OrganizationsService,
  ) {}

  @Get()
  async findMembers(
    @CurrentUser() user: { sub: string },
    @Param('organizationId', ParseObjectIdPipe) organizationId: string,
  ) {
    return this.organizationsService.findMembersByOrganization(
      user.sub,
      organizationId,
    );
  }
}