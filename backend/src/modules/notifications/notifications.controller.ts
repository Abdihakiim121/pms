import {
  Controller,
  Get,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @RequirePermission(Permission.NOTIFICATIONS_READ)
  @Get('logs')
  logs(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.notifications.logsForUser(user, branchId);
  }

  @RequirePermission(Permission.NOTIFICATIONS_WRITE)
  @Post('send-reminders')
  sendBulk(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.notifications.manualBulkReminders(user, branchId);
  }
}
