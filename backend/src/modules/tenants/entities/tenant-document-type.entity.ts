import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { TenantDocument } from './tenant-document.entity';

@Entity('tenant_document_types')
export class TenantDocumentType {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 64, unique: true })
  code: string;

  @Column({ length: 160 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @OneToMany(() => TenantDocument, (d) => d.documentType)
  documents: TenantDocument[];
}
