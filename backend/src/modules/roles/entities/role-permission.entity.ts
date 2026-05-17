import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Role } from './role.entity';

/**
 * Permission key (value from the `Permission` enum) granted to a role.
 * Composite PK on (roleId, permissionKey).
 */
@Entity('role_permissions')
export class RolePermission {
  @PrimaryColumn({ type: 'int' })
  roleId: number;

  @PrimaryColumn({ type: 'varchar', length: 64 })
  permissionKey: string;

  @ManyToOne(() => Role, (r) => r.permissions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roleId' })
  role: Role;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  grantedAt: Date;
}
