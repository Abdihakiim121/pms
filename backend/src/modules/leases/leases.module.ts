import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lease, PaymentSchedule } from './entities/lease.entity';
import { LeasesService } from './leases.service';
import { LeasesController } from './leases.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Lease, PaymentSchedule])],
  providers: [LeasesService],
  controllers: [LeasesController],
  exports: [LeasesService],
})
export class LeasesModule {}
