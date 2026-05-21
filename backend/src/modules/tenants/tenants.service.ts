import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Express } from 'express';

import { Tenant } from './entities/tenant.entity';
import { TenantDocument } from './entities/tenant-document.entity';
import { TenantDocumentType } from './entities/tenant-document-type.entity';
import { Lease } from '../leases/entities/lease.entity';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { ListTenantsQueryDto } from './dto/list-tenants-query.dto';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import { LeaseStatus, Role } from '../../common/enums';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepo: Repository<Tenant>,
    @InjectRepository(TenantDocument)
    private readonly tenantDocRepo: Repository<TenantDocument>,
    @InjectRepository(TenantDocumentType)
    private readonly docTypeRepo: Repository<TenantDocumentType>,
    @InjectRepository(Lease)
    private readonly leaseRepo: Repository<Lease>,
    private readonly settings: SettingsService,
  ) {}

  assertBranchAssignable(user: JwtUserPayload, branchId: number) {
    if (user.role === Role.SUPER_ADMIN) return;

    if (!user.branchId || user.branchId !== branchId) {
      throw new ForbiddenException();
    }
  }

  async list(user: JwtUserPayload, query: ListTenantsQueryDto) {
    const scope = resolveEffectiveBranchScope(user, query.branchId);
    const qb = this.tenantRepo
      .createQueryBuilder('tenant')
      .leftJoinAndSelect('tenant.branch', 'branch')
      .where('tenant.deletedAt IS NULL')
      .orderBy('tenant.fullName', 'ASC');

    if (scope) qb.andWhere('tenant.branchId = :bid', { bid: scope });

    if (query.search?.trim()) {
      qb.andWhere(
        `(tenant.fullName LIKE :q OR tenant.phone LIKE :q OR tenant.email LIKE :q)`,
        { q: `%${query.search!.trim()}%` },
      );
    }

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, 100);
    qb.skip((page - 1) * limit).take(limit);

    const [rows, total] = await qb.getManyAndCount();
    return { data: rows, total, page, limit };
  }

  async findOne(user: JwtUserPayload, id: number) {
    const tenant = await this.tenantRepo.findOne({
      where: { id },
      relations: [
        'branch',
        'leases',
        'leases.unit',
        'leases.unit.property',
        'tenantDocuments',
        'tenantDocuments.documentType',
      ],
    });
    if (!tenant || tenant.deletedAt) throw new NotFoundException('Tenant not found');

    const scope = resolveEffectiveBranchScope(user, undefined);
    if (scope && tenant.branchId !== scope) throw new ForbiddenException();

    return tenant;
  }

  async create(user: JwtUserPayload, dto: CreateTenantDto) {
    this.assertBranchAssignable(user, dto.branchId);

    const entity = this.tenantRepo.create({
      ...dto,
      email: dto.email ?? null,
      nationalId: dto.nationalId ?? null,
      emergencyContact: dto.emergencyContact ?? null,
      emergencyPhone: dto.emergencyPhone ?? null,
    });
    return this.tenantRepo.save(entity);
  }

  async update(user: JwtUserPayload, id: number, dto: UpdateTenantDto) {
    const tenant = await this.findOnePlain(id);
    // Always validate against the existing branch to prevent cross-branch hijacking.
    // Only SUPER_ADMIN may reassign a tenant to a different branch.
    this.assertBranchAssignable(user, tenant.branchId);
    if (dto.branchId !== undefined && dto.branchId !== tenant.branchId) {
      if (user.role !== Role.SUPER_ADMIN) {
        throw new ForbiddenException('Cannot reassign tenant to another branch');
      }
    }
    Object.assign(tenant, dto);
    return this.tenantRepo.save(tenant);
  }

  async remove(user: JwtUserPayload, id: number) {
    const tenant = await this.findOnePlain(id);
    this.assertBranchAssignable(user, tenant.branchId);

    const hasActiveLease = await this.leaseRepo.exist({
      where: { tenantId: id, status: LeaseStatus.ACTIVE },
    });
    if (hasActiveLease) {
      throw new BadRequestException(
        'Cannot delete tenant: terminate all active leases first',
      );
    }

    await this.tenantRepo.softRemove(tenant);
    return { id };
  }

  async listDocumentTypes(): Promise<TenantDocumentType[]> {
    return this.docTypeRepo.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', id: 'ASC' },
    });
  }

  async listTenantDocuments(
    user: JwtUserPayload,
    tenantId: number,
  ): Promise<TenantDocument[]> {
    await this.findOne(user, tenantId);
    return this.tenantDocRepo.find({
      where: { tenantId },
      relations: ['documentType'],
      order: { createdAt: 'DESC' },
    });
  }

  async addDocument(
    user: JwtUserPayload,
    tenantId: number,
    file: Express.Multer.File,
    documentTypeId: number,
    notes?: string | null,
  ): Promise<TenantDocument> {
    const tenant = await this.findOnePlain(tenantId);
    if (tenant.deletedAt) throw new NotFoundException('Tenant not found');
    this.assertBranchAssignable(user, tenant.branchId);

    const docType = await this.docTypeRepo.findOne({
      where: { id: documentTypeId, isActive: true },
    });
    if (!docType) {
      throw new BadRequestException('Invalid or inactive document type');
    }

    const uploadRoot = process.env.UPLOAD_DEST ?? 'uploads';
    const subdir = await this.settings.tenantDocumentsSubdirectory();
    const publicPrefix = await this.settings.publicUploadUrlPrefix();

    const absDir = path.join(process.cwd(), uploadRoot, subdir, String(tenantId));
    if (!fs.existsSync(absDir)) {
      fs.mkdirSync(absDir, { recursive: true });
    }

    const safeOriginal = (file.originalname ?? 'file').replace(/[^\w.-]+/g, '_');
    const finalName = `${Date.now()}_${safeOriginal}`;
    const absFile = path.join(absDir, finalName);
    fs.writeFileSync(absFile, file.buffer);

    const prefix = publicPrefix.replace(/\/+$/, '');
    const relUrl = [prefix, subdir, String(tenantId), finalName].join('/');

    const row = this.tenantDocRepo.create({
      tenantId,
      documentTypeId,
      originalFileName: file.originalname ?? finalName,
      storedRelativePath: relUrl,
      mimeType: file.mimetype ?? null,
      sizeBytes: file.size ?? null,
      notes: notes?.trim() ? notes.trim() : null,
    });
    const saved = await this.tenantDocRepo.save(row);
    return this.tenantDocRepo.findOneOrFail({
      where: { id: saved.id },
      relations: ['documentType'],
    });
  }

  async removeDocument(
    user: JwtUserPayload,
    tenantId: number,
    documentId: number,
  ): Promise<{ id: number }> {
    const tenant = await this.findOnePlain(tenantId);
    this.assertBranchAssignable(user, tenant.branchId);

    const doc = await this.tenantDocRepo.findOne({
      where: { id: documentId, tenantId },
    });
    if (!doc) throw new NotFoundException('Document not found');

    const abs = await this.resolveAbsolutePath(doc.storedRelativePath);
    if (abs && fs.existsSync(abs)) {
      try {
        fs.unlinkSync(abs);
      } catch {
        /* file may already be gone */
      }
    }
    await this.tenantDocRepo.delete(doc.id);
    return { id: documentId };
  }

  private async resolveAbsolutePath(storedRelativePath: string): Promise<string | null> {
    const normalized = storedRelativePath.replace(/\\/g, '/');
    const uploadRoot = process.env.UPLOAD_DEST ?? 'uploads';
    const publicPrefix = (await this.settings.publicUploadUrlPrefix()).replace(
      /\/+$/,
      '',
    );

    let tail: string;
    if (normalized.startsWith(`${publicPrefix}/`)) {
      tail = normalized.slice(publicPrefix.length + 1);
    } else if (normalized.startsWith('/uploads/')) {
      tail = normalized.replace(/^\/uploads\//, '');
    } else {
      tail = normalized.replace(/^\/+/, '');
    }

    if (!tail) return null;
    return path.join(process.cwd(), uploadRoot, ...tail.split('/').filter(Boolean));
  }

  private async findOnePlain(id: number): Promise<Tenant> {
    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant || tenant.deletedAt) throw new NotFoundException('Tenant not found');
    return tenant;
  }
}
