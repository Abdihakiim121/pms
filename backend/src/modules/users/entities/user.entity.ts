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
import { Exclude as ClassExclude } from 'class-transformer';
import { Branch } from '../../branches/entities/branch.entity';
import { Role as RoleEntity } from '../../roles/entities/role.entity';

@Entity('users')
@Index(['branchId'])
@Index(['roleId'])
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 255 })
  fullName: string;

  @Column({ unique: true, length: 255 })
  email: string;

  @Column({ length: 255 })
  @ClassExclude()
  password: string;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'int', nullable: true })
  branchId: number | null;

  @ManyToOne(() => Branch, (b) => b.users, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'branchId' })
  branch: Branch | null;

  /** FK to the dynamic `roles` table. Required; all users must have a role. */
  @Column({ type: 'int', nullable: false })
  roleId: number;

  @ManyToOne(() => RoleEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'roleId' })
  appRole: RoleEntity;

  @Column({ type: 'varchar', length: 255, nullable: true })
  @ClassExclude()
  hashedRefreshToken: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
