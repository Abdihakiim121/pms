import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Unit } from '../../units/entities/unit.entity';
import { Tenant } from '../../tenants/entities/tenant.entity';
import { User } from '../../users/entities/user.entity';
import { MaintenanceStatus } from '../../../common/enums';

@Entity('maintenance_requests')
@Index(['unitId'])
@Index(['status'])
export class MaintenanceRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 255 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'enum', enum: MaintenanceStatus })
  status: MaintenanceStatus;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  cost: string | null;

  @Column({ type: 'timestamp', nullable: true })
  resolvedAt: Date | null;

  @Column({ type: 'int' })
  unitId: number;

  @Column({ type: 'int', nullable: true })
  tenantId: number | null;

  @Column({ type: 'int', nullable: true })
  assignedToId: number | null;

  @ManyToOne(() => Unit, (u) => u.maintenanceRequests, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'unitId' })
  unit: Unit;

  @ManyToOne(() => Tenant, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'tenantId' })
  tenant: Tenant | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignedToId' })
  assignedTo: User | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
