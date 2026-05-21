import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Backfills all users without a roleId and makes the roleId column non-nullable.
 * This enforces that every user must have a role assigned.
 *
 * Backfill strategy:
 * 1. Map legacy role enum values to their corresponding built-in role IDs
 * 2. Assign any NULL roleId users to their enum-based role
 * 3. Assign any remaining NULL roleId to STAFF role (safe default)
 * 4. Add NOT NULL constraint
 */
export class MakeRoleIdNonNullable1739577600004 implements MigrationInterface {
  name = 'MakeRoleIdNonNullable1739577600004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasUsersTable = await queryRunner.hasTable('users');
    const hasRolesTable = await queryRunner.hasTable('roles');

    if (!hasUsersTable || !hasRolesTable) return;

    // Get all built-in role mappings (role name → role.id)
    const builtInRoles: { name: string; id: number }[] = await queryRunner.query(`
      SELECT id, name FROM roles WHERE isSystem = true
    `);

    const roleIdMap: Record<string, number> = {};
    for (const role of builtInRoles) {
      roleIdMap[role.name] = role.id;
    }

    // Map legacy role enum values to role names
    const enumToRoleName: Record<string, string> = {
      SUPER_ADMIN: 'SUPER_ADMIN',
      BRANCH_ADMIN: 'BRANCH_ADMIN',
      ACCOUNTANT: 'ACCOUNTANT',
      PROPERTY_MANAGER: 'PROPERTY_MANAGER',
      STAFF: 'STAFF',
    };

    // Backfill users with NULL roleId based on their role enum
    for (const [enumValue, roleName] of Object.entries(enumToRoleName)) {
      const roleId = roleIdMap[roleName];
      if (roleId) {
        await queryRunner.query(
          `UPDATE users SET roleId = ? WHERE role = ? AND roleId IS NULL`,
          [roleId, enumValue],
        );
      }
    }

    // Any remaining NULL roleId users get assigned STAFF role (safe default)
    const staffRoleId = roleIdMap['STAFF'];
    if (staffRoleId) {
      await queryRunner.query(`UPDATE users SET roleId = ? WHERE roleId IS NULL`, [
        staffRoleId,
      ]);
    }

    // Add NOT NULL constraint
    await queryRunner.query(`
      ALTER TABLE users
      MODIFY COLUMN roleId INT NOT NULL
    `);

    // Add foreign key constraint if not exists
    const fkExists: { x?: number }[] = await queryRunner.query(`
      SELECT 1 AS x FROM information_schema.referential_constraints
      WHERE constraint_schema = DATABASE()
        AND table_name = 'users'
        AND constraint_name = 'FK_users_roleId_roles'
      LIMIT 1
    `);

    if (!Array.isArray(fkExists) || fkExists.length === 0) {
      await queryRunner.query(`
        ALTER TABLE users
        ADD CONSTRAINT FK_users_roleId_roles
        FOREIGN KEY (roleId) REFERENCES roles(id) ON DELETE RESTRICT
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasUsersTable = await queryRunner.hasTable('users');
    if (!hasUsersTable) return;

    // Remove NOT NULL constraint and foreign key
    await queryRunner.query(`
      ALTER TABLE users
      DROP FOREIGN KEY FK_users_roleId_roles
    `);

    await queryRunner.query(`
      ALTER TABLE users
      MODIFY COLUMN roleId INT NULL
    `);
  }
}
