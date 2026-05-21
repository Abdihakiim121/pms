import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Drops the legacy `role` enum column from `users`.
 * All users have `roleId` (enforced by migration 1739577600004); the enum
 * column is no longer written or read by the application.
 */
export class DropUsersRoleEnumColumn1739577600005 implements MigrationInterface {
  name = 'DropUsersRoleEnumColumn1739577600005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('users');
    if (!hasTable) return;

    const columns = await queryRunner.getTable('users');
    const hasColumn = columns?.columns.some((c) => c.name === 'role');
    if (!hasColumn) return;

    await queryRunner.query(`ALTER TABLE users DROP COLUMN \`role\``);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('users');
    if (!hasTable) return;

    await queryRunner.query(`
      ALTER TABLE users
      ADD COLUMN \`role\` ENUM('SUPER_ADMIN','BRANCH_ADMIN','ACCOUNTANT','PROPERTY_MANAGER','STAFF')
      NOT NULL DEFAULT 'STAFF'
    `);
  }
}
