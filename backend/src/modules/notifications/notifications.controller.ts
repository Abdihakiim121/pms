import {
  Controller,
  Get,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { NotificationsService } from './notifications.service';
import { Permission, Role } from '../../common/enums';

@Controller('notifications')
@UseGuards(RolesGuard, PermissionsGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
  )
  @RequirePermission(Permission.NOTIFICATIONS_READ)
  @Get('logs')
  logs(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.notifications.logsForUser(user, branchId);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
  )
  @RequirePermission(Permission.NOTIFICATIONS_WRITE)
  @Post('send-reminders')
  sendBulk(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.notifications.manualBulkReminders(user, branchId);
  }
}
