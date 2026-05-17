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
  DeleteDateColumn,
} from 'typeorm';
import { Branch } from '../../branches/entities/branch.entity';
import { Unit } from '../../units/entities/unit.entity';
import {
  PropertyType,
  PropertyStatus,
} from '../../../common/enums/property.enum';

@Entity('properties')
@Index(['branchId'])
@Index(['status'])
export class Property {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 500 })
  address: string;

  @Column({ length: 255 })
  ownerName: string;

  @Column({ length: 50 })
  ownerPhone: string;

  @Column({ type: 'enum', enum: PropertyType })
  type: PropertyType;

  @Column({ type: 'enum', enum: PropertyStatus })
  status: PropertyStatus;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'json', nullable: true })
  images: string[];

  @Column({ type: 'int' })
  branchId: number;

  @ManyToOne(() => Branch, (b) => b.properties, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branchId' })
  branch: Branch;

  @OneToMany(() => Unit, (u) => u.property)
  units: Unit[];

  @DeleteDateColumn()
  deletedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
