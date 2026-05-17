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
import { Role } from '../../../common/enums';

@Entity('users')
@Index(['role'])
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

  @Column({ type: 'enum', enum: Role })
  role: Role;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'int', nullable: true })
  branchId: number | null;

  @ManyToOne(() => Branch, (b) => b.users, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'branchId' })
  branch: Branch | null;

  /**
   * FK to the dynamic `roles` table. Nullable for legacy users until they are
   * backfilled at boot. Token issuance resolves permissions via this when set,
   * and falls back to the static ROLE_PERMISSIONS map otherwise.
   */
  @Column({ type: 'int', nullable: true })
  roleId: number | null;

  @ManyToOne(() => RoleEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'roleId' })
  appRole: RoleEntity | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  @ClassExclude()
  hashedRefreshToken: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
