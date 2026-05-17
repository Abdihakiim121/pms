import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Unit } from '../../units/entities/unit.entity';
import { Tenant } from '../../tenants/entities/tenant.entity';
import type { Payment } from '../../payments/entities/payment.entity';
import { LeaseStatus, PaymentScheduleStatus } from '../../../common/enums';

@Entity('leases')
@Index(['unitId'])
@Index(['tenantId'])
@Index(['status'])
export class Lease {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'date' })
  startDate: string;

  @Column({ type: 'date' })
  endDate: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  monthlyRent: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  deposit: string;

  @Column({ type: 'enum', enum: LeaseStatus })
  status: LeaseStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  contractFilePath: string | null;

  @Column({ type: 'int' })
  unitId: number;

  @Column({ type: 'int' })
  tenantId: number;

  @ManyToOne(() => Unit, (u) => u.leases, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'unitId' })
  unit: Unit;

  @ManyToOne(() => Tenant, (t) => t.leases, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant: Tenant;

  @OneToMany(() => PaymentSchedule, (ps) => ps.lease)
  paymentSchedules: PaymentSchedule[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

@Entity('payment_schedules')
@Index(['leaseId'])
@Index(['dueDate'])
@Index(['status'])
export class PaymentSchedule {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'date' })
  dueDate: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amountDue: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  amountPaid: string;

  @Column({ type: 'enum', enum: PaymentScheduleStatus })
  status: PaymentScheduleStatus;

  @Column({ type: 'int' })
  leaseId: number;

  @ManyToOne(() => Lease, (l) => l.paymentSchedules, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'leaseId' })
  lease: Lease;

  @OneToMany(
    () => require('../../payments/entities/payment.entity').Payment,
    (p: Payment) => p.schedule,
  )
  payments: Payment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
