import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Idempotent defaults for catalogs that skipped the INSERT block in the
 * earlier migration or were created manually. INSERT IGNORE skips existing `code` values.
 */
export class EnsureDefaultTenantDocumentTypes1739577600001
  implements MigrationInterface
{
  name = 'EnsureDefaultTenantDocumentTypes1739577600001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const exists = await queryRunner.hasTable('tenant_document_types');
    if (!exists) return;

    await queryRunner.query(`
      INSERT IGNORE INTO \`tenant_document_types\` (\`code\`, \`name\`, \`description\`, \`isActive\`, \`sortOrder\`) VALUES
      ('PASSPORT', 'Passport', 'Government passport', 1, 10),
      ('DRIVING_LICENSE', 'Driving licence', 'Driver license / permit', 1, 20),
      ('NATIONAL_ID', 'National ID', 'National identification card', 1, 30),
      ('EMPLOYMENT_CARD', 'Employment card', 'Proof of employment', 1, 40),
      ('OTHER', 'Other', 'Miscellaneous supporting document', 1, 99)
    `);
  }

  public async down(): Promise<void> {
    /* Intentionally empty — do not DELETE rows that staff may rely on or have customised. */
  }
}
