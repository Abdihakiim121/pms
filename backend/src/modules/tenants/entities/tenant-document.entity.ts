import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { TenantDocumentType } from './tenant-document-type.entity';

@Entity('tenant_documents')
@Index(['tenantId'])
export class TenantDocument {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  tenantId: number;

  @Column({ type: 'int' })
  documentTypeId: number;

  @ManyToOne(() => Tenant, (t) => t.tenantDocuments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant: Tenant;

  @ManyToOne(() => TenantDocumentType, (t) => t.documents, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'documentTypeId' })
  documentType: TenantDocumentType;

  @Column({ length: 255 })
  originalFileName: string;

  /** Path served by static host, e.g. `/uploads/tenants/12/file.pdf`. */
  @Column({ length: 500 })
  storedRelativePath: string;

  /** Explicit `varchar` avoids MySQL inferring `Object` from `string | null` + emitDecoratorMetadata. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  mimeType: string | null;

  @Column({ type: 'int', nullable: true })
  sizeBytes: number | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
