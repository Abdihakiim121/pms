import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import type { PaymentSchedule } from '../../leases/entities/lease.entity';
import { User } from '../../users/entities/user.entity';
import { PaymentMethod } from '../../../common/enums/payment-method.enum';

@Entity('payments')
@Index(['scheduleId'])
export class Payment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: string;

  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reference: string | null;

  @Column({ type: 'varchar', length: 30, unique: true })
  receiptNumber: string;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'int' })
  scheduleId: number;

  @Column({ type: 'int', nullable: true })
  recordedById: number | null;

  @ManyToOne(
    () => require('../../leases/entities/lease.entity').PaymentSchedule,
    (s: PaymentSchedule) => s.payments,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn({ name: 'scheduleId' })
  schedule: PaymentSchedule;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'recordedById' })
  recordedBy: User | null;

  @Column({ type: 'timestamp' })
  paidAt: Date;
}
