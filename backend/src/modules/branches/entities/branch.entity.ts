import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Property } from '../../properties/entities/property.entity';
import { Tenant } from '../../tenants/entities/tenant.entity';

@Entity('branches')
@Index(['isActive'])
export class Branch {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 500 })
  location: string;

  @Column({ length: 50 })
  phone: string;

  @Column({ default: true })
  isActive: boolean;

  @OneToMany(() => User, (u) => u.branch)
  users: User[];

  @OneToMany(() => Property, (p) => p.branch)
  properties: Property[];

  @OneToMany(() => Tenant, (t) => t.branch)
  tenants: Tenant[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
