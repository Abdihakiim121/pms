import { MigrationInterface, QueryRunner } from 'typeorm';

export class TenantDocumentsAndSettings1739577600000
  implements MigrationInterface
{
  name = 'TenantDocumentsAndSettings1739577600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`system_settings\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`key\` varchar(120) NOT NULL,
        \`value\` text NOT NULL,
        UNIQUE INDEX \`UQ_system_settings_key\` (\`key\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      INSERT IGNORE INTO \`system_settings\` (\`key\`, \`value\`) VALUES
      ('tenant_documents.storage_subdirectory', 'tenants'),
      ('storage.public_url_prefix', '/uploads')
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`tenant_document_types\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`code\` varchar(64) NOT NULL,
        \`name\` varchar(160) NOT NULL,
        \`description\` text NULL,
        \`isActive\` tinyint NOT NULL DEFAULT 1,
        \`sortOrder\` int NOT NULL DEFAULT 0,
        UNIQUE INDEX \`UQ_tenant_document_types_code\` (\`code\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      INSERT IGNORE INTO \`tenant_document_types\` (\`code\`, \`name\`, \`description\`, \`isActive\`, \`sortOrder\`) VALUES
      ('PASSPORT', 'Passport', 'Government passport', 1, 10),
      ('DRIVING_LICENSE', 'Driving licence', 'Driver license / permit', 1, 20),
      ('NATIONAL_ID', 'National ID', 'National identification card', 1, 30),
      ('EMPLOYMENT_CARD', 'Employment card', 'Proof of employment', 1, 40),
      ('OTHER', 'Other', 'Miscellaneous supporting document', 1, 99)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`tenant_documents\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`tenantId\` int NOT NULL,
        \`documentTypeId\` int NOT NULL,
        \`originalFileName\` varchar(255) NOT NULL,
        \`storedRelativePath\` varchar(500) NOT NULL,
        \`mimeType\` varchar(120) NULL,
        \`sizeBytes\` int NULL,
        \`notes\` text NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        INDEX \`IDX_tenant_documents_tenantId\` (\`tenantId\`),
        PRIMARY KEY (\`id\`),
        CONSTRAINT \`FK_tenant_documents_tenant\` FOREIGN KEY (\`tenantId\`) REFERENCES \`tenants\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT \`FK_tenant_documents_type\` FOREIGN KEY (\`documentTypeId\`) REFERENCES \`tenant_document_types\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const hasDocuments = await queryRunner.hasColumn('tenants', 'documents');
    if (hasDocuments) {
      await queryRunner.dropColumn('tenants', 'documents');
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`tenant_documents\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`tenant_document_types\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`system_settings\``);
    await queryRunner.query(`
      ALTER TABLE \`tenants\` ADD \`documents\` json NULL
    `);
  }
}
