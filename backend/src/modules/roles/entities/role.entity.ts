import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RolePermission } from './role-permission.entity';

/**
 * Dynamic role definition. Built-in roles (mirroring the `Role` enum) are
 * seeded once with `isSystem = true` and cannot be deleted/renamed via the API.
 * Branch-scoped custom roles set `branchId`; global roles leave it null.
 */
@Entity('roles')
@Index(['name'], { unique: true })
@Index(['branchId'])
export class Role {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 64 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ default: false })
  isSystem: boolean;

  @Column({ type: 'int', nullable: true })
  branchId: number | null;

  @OneToMany(() => RolePermission, (rp) => rp.role, {
    cascade: ['insert', 'remove'],
    eager: false,
  })
  permissions: RolePermission[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
