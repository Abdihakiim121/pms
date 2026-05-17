import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SystemSetting } from './entities/system-setting.entity';

/** Well-known keys — keep in sync with DB seed / migration. */
export const SETTING_KEYS = {
  TENANT_DOCS_SUBDIR: 'tenant_documents.storage_subdirectory',
  PUBLIC_UPLOAD_PREFIX: 'storage.public_url_prefix',
} as const;

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(SystemSetting)
    private readonly repo: Repository<SystemSetting>,
  ) {}

  async get(key: string, defaultValue: string): Promise<string> {
    const row = await this.repo.findOne({ where: { key } });
    return row?.value?.trim() || defaultValue;
  }

  /** Folder under `process.cwd()` / `UPLOAD_DEST` where tenant files live (e.g. `tenants`). */
  async tenantDocumentsSubdirectory(): Promise<string> {
    const v = await this.get(SETTING_KEYS.TENANT_DOCS_SUBDIR, 'tenants');
    return v.replace(/^\/+|\/+$/g, '');
  }

  /** URL prefix for static files (must match `ServeStaticModule` `serveRoot`). */
  async publicUploadUrlPrefix(): Promise<string> {
    const v = await this.get(SETTING_KEYS.PUBLIC_UPLOAD_PREFIX, '/uploads');
    return v.replace(/\/+$/, '') || '/uploads';
  }
}
