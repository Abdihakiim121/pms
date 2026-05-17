import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from './entities/payment.entity';
import { PaymentSchedule } from '../leases/entities/lease.entity';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { ReceiptPdfService } from './receipt/pdf.service';

@Module({
  imports: [TypeOrmModule.forFeature([Payment, PaymentSchedule])],
  providers: [PaymentsService, ReceiptPdfService],
  controllers: [PaymentsController],
  exports: [PaymentsService],
})
export class PaymentsModule {}
