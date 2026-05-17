import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentSchedule } from '../leases/entities/lease.entity';
import { SchedulerService } from './scheduler.service';

@Module({
  imports: [TypeOrmModule.forFeature([PaymentSchedule])],
  providers: [SchedulerService],
})
export class SchedulerModule {}
