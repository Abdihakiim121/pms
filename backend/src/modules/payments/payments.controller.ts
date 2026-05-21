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
} from '@nestjs/common';
import type { Response } from 'express';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';
import { PaymentsService } from './payments.service';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @RequirePermission(Permission.PAYMENTS_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListPaymentsQueryDto,
  ) {
    return this.paymentsService.listSchedules(user, query);
  }

  @RequirePermission(Permission.PAYMENTS_READ)
  @Get('overdue')
  overdue(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.paymentsService.getOverdueByBranch(user, branchId);
  }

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

  @RequirePermission(Permission.PAYMENTS_WRITE)
  @Post()
  record(@CurrentUser() user: JwtUserPayload, @Body() dto: RecordPaymentDto) {
    return this.paymentsService.recordPayment(user, dto);
  }
}
