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
import { Lease } from '../../leases/entities/lease.entity';
import { TenantDocument } from './tenant-document.entity';

@Entity('tenants')
@Index(['branchId'])
export class Tenant {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 255 })
  fullName: string;

  @Column({ length: 50 })
  phone: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  nationalId: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  emergencyContact: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  emergencyPhone: string | null;

  @Column({ type: 'int' })
  branchId: number;

  @ManyToOne(() => Branch, (b) => b.tenants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branchId' })
  branch: Branch;

  @OneToMany(() => Lease, (l) => l.tenant)
  leases: Lease[];

  @OneToMany(() => TenantDocument, (d) => d.tenant)
  tenantDocuments: TenantDocument[];

  @DeleteDateColumn()
  deletedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
