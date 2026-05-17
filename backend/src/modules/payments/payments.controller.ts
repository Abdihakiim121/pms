import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission, Role } from '../../common/enums';
import { PaymentsService } from './payments.service';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';

@Controller('payments')
@UseGuards(RolesGuard, PermissionsGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.PAYMENTS_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListPaymentsQueryDto,
  ) {
    return this.paymentsService.listSchedules(user, query);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.PAYMENTS_READ)
  @Get('overdue')
  overdue(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.paymentsService.getOverdueByBranch(user, branchId);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.PAYMENTS_READ)
  @Get(':id/receipt')
  @Header('Content-Type', 'application/pdf')
  async receipt(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer = await this.paymentsService.receiptPdf(user, id);
    const filename = `receipt-${id}.pdf`;

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    return new StreamableFile(buffer);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.STAFF,
    Role.PROPERTY_MANAGER,
  )
  @RequirePermission(Permission.PAYMENTS_WRITE)
  @Post()
  record(@CurrentUser() user: JwtUserPayload, @Body() dto: RecordPaymentDto) {
    return this.paymentsService.recordPayment(user, dto);
  }
}
