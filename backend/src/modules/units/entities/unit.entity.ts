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
  Unique,
} from 'typeorm';
import { Property } from '../../properties/entities/property.entity';
import { Lease } from '../../leases/entities/lease.entity';
import { MaintenanceRequest } from '../../maintenance/entities/maintenance-request.entity';
import { UnitStatus } from '../../../common/enums';
import { PropertyUnitSlot } from './property-unit-slot.entity';

@Entity('units')
@Unique('UQ_units_propertyUnitSlotId', ['propertyUnitSlotId'])
@Index(['propertyId'])
@Index(['status'])
export class Unit {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  propertyUnitSlotId: number;

  @ManyToOne(() => PropertyUnitSlot, (s) => s.units, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'propertyUnitSlotId' })
  propertyUnitSlot: PropertyUnitSlot;

  @Column({ type: 'int', nullable: true })
  floor: number | null;

  @Column({ type: 'int', nullable: true })
  bedrooms: number | null;

  @Column({ type: 'int', nullable: true })
  bathrooms: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  rentAmount: string;

  @Column({ type: 'enum', enum: UnitStatus })
  status: UnitStatus;

  @Column({ type: 'int', nullable: true })
  currentLeaseId: number | null;

  @Column({ type: 'int' })
  propertyId: number;

  @ManyToOne(() => Property, (p) => p.units, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'propertyId' })
  property: Property;

  @ManyToOne(() => Lease, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'currentLeaseId' })
  currentLease: Lease | null;

  @OneToMany(() => Lease, (l) => l.unit)
  leases: Lease[];

  @OneToMany(() => MaintenanceRequest, (m) => m.unit)
  maintenanceRequests: MaintenanceRequest[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
