import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Property } from '../../properties/entities/property.entity';
import { Unit } from './unit.entity';

/**
 * Admin-defined labels for units on a property (e.g. A1, B2, C3).
 * Each physical unit row references exactly one slot; slots without a unit are "available" for assignment.
 */
@Entity('property_unit_slots')
@Unique('UQ_property_unit_slots_property_label', ['propertyId', 'label'])
export class PropertyUnitSlot {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  propertyId: number;

  @Column({ length: 50 })
  label: string;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @Column({ default: true })
  isActive: boolean;

  @ManyToOne(() => Property, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'propertyId' })
  property: Property;

  @OneToMany(() => Unit, (u) => u.propertyUnitSlot)
  units: Unit[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
