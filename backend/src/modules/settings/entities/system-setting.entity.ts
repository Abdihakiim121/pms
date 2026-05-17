import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Key/value settings (e.g. tenant document storage paths). Editable via DB
 * or future admin UI; defaults are seeded in migration.
 */
@Entity('system_settings')
export class SystemSetting {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120, unique: true })
  key: string;

  @Column({ type: 'text' })
  value: string;
}
