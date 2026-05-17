import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Enforces one unit label per property at the database level.
 * If duplicate (propertyId, TRIM(unitNumber)) rows exist, the lowest `id` in
 * each group keeps the label; others are renamed with a numeric suffix (`-2`,
 * `-3`, …) until unique — same idea as the later slot migration so
 * `migration:run` succeeds without manual SQL.
 */
export class UnitsUniquePropertyUnitNumber1739577600002
  implements MigrationInterface
{
  name = 'UnitsUniquePropertyUnitNumber1739577600002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const has = await queryRunner.hasTable('units');
    if (!has) return;

    const groups: {
      propertyId: number;
      n: string;
      keepId: number;
      ids: string;
    }[] = await queryRunner.query(`
      SELECT
        propertyId,
        TRIM(unitNumber) AS n,
        MIN(id) AS keepId,
        GROUP_CONCAT(id ORDER BY id SEPARATOR ',') AS ids
      FROM units
      GROUP BY propertyId, TRIM(unitNumber)
      HAVING COUNT(*) > 1
    `);

    for (const g of groups ?? []) {
      const propertyId = Number(g.propertyId);
      const base =
        String(g.n ?? '')
          .trim()
          .slice(0, 50) || 'Unit';
      const idList = String(g.ids ?? '')
        .split(',')
        .map((x) => Number(x.trim()))
        .filter((id) => Number.isFinite(id) && id !== Number(g.keepId));

      for (const unitId of idList) {
        let suffix = 2;
        let newLabel = '';
        for (;;) {
          newLabel = `${base}-${suffix}`.slice(0, 50);
          const clash: { id: number }[] = await queryRunner.query(
            `SELECT id FROM units
             WHERE propertyId = ? AND TRIM(unitNumber) = TRIM(?) AND id <> ?
             LIMIT 1`,
            [propertyId, newLabel, unitId],
          );
          if (!Array.isArray(clash) || clash.length === 0) break;
          suffix += 1;
        }
        await queryRunner.query(`UPDATE units SET unitNumber = ? WHERE id = ?`, [
          newLabel,
          unitId,
        ]);
      }
    }

    const idxExists: { x?: number }[] = await queryRunner.query(`
      SELECT 1 AS x FROM information_schema.statistics
      WHERE table_schema = DATABASE() AND table_name = 'units'
        AND index_name = 'UQ_units_propertyId_unitNumber'
      LIMIT 1
    `);
    if (Array.isArray(idxExists) && idxExists.length > 0) return;

    await queryRunner.query(`
      CREATE UNIQUE INDEX \`UQ_units_propertyId_unitNumber\`
      ON \`units\` (\`propertyId\`, \`unitNumber\`)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const has = await queryRunner.hasTable('units');
    if (!has) return;
    await queryRunner.query(`
      DROP INDEX \`UQ_units_propertyId_unitNumber\` ON \`units\`
    `);
  }
}
