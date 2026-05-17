import { MigrationInterface, QueryRunner } from 'typeorm';
import { PropertyUnitSlot } from '../../modules/units/entities/property-unit-slot.entity';

/**
 * Introduces `property_unit_slots` (catalog of labels per property) and
 * replaces `units.unitNumber` with `units.propertyUnitSlotId` FK.
 */
export class PropertyUnitSlotsAndUnitFk1739577600003
  implements MigrationInterface
{
  name = 'PropertyUnitSlotsAndUnitFk1739577600003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasUnits = await queryRunner.hasTable('units');
    if (!hasUnits) return;

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`property_unit_slots\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`propertyId\` int NOT NULL,
        \`label\` varchar(50) NOT NULL,
        \`sortOrder\` int NOT NULL DEFAULT 0,
        \`isActive\` tinyint NOT NULL DEFAULT 1,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        UNIQUE INDEX \`UQ_property_unit_slots_property_label\` (\`propertyId\`, \`label\`),
        INDEX \`IDX_property_unit_slots_propertyId\` (\`propertyId\`),
        PRIMARY KEY (\`id\`),
        CONSTRAINT \`FK_property_unit_slots_property\` FOREIGN KEY (\`propertyId\`) REFERENCES \`properties\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const idx = await queryRunner.query(`
      SELECT 1 AS x FROM information_schema.statistics
      WHERE table_schema = DATABASE() AND table_name = 'units'
        AND index_name = 'UQ_units_propertyId_unitNumber'
      LIMIT 1
    `);
    if (Array.isArray(idx) && idx.length > 0) {
      await queryRunner.query(
        `ALTER TABLE \`units\` DROP INDEX \`UQ_units_propertyId_unitNumber\``,
      );
    }

    const hasCol = await queryRunner.hasColumn('units', 'propertyUnitSlotId');
    if (!hasCol) {
      await queryRunner.query(
        `ALTER TABLE \`units\` ADD COLUMN \`propertyUnitSlotId\` int NULL`,
      );
    }

    const slotRepo = queryRunner.manager.getRepository(PropertyUnitSlot);
    const rows: { id: number; propertyId: number; unitNumber: string }[] =
      await queryRunner.query(
        `SELECT id, propertyId, unitNumber FROM units ORDER BY id ASC`,
      );

    for (const row of rows) {
      const labelBase =
        String(row.unitNumber ?? '')
          .trim()
          .slice(0, 50) || `U${row.id}`;
      let tryLabel = labelBase;
      let suffix = 0;

      while (true) {
        let slot = await slotRepo.findOne({
          where: { propertyId: row.propertyId, label: tryLabel },
        });

        if (!slot) {
          const ins = await slotRepo.insert({
            propertyId: row.propertyId,
            label: tryLabel,
            sortOrder: suffix,
            isActive: true,
          });
          const newId = ins.identifiers[0].id as number;
          await queryRunner.query(
            `UPDATE units SET propertyUnitSlotId = ? WHERE id = ?`,
            [newId, row.id],
          );
          break;
        }

        const other = await queryRunner.query(
          `SELECT id FROM units WHERE propertyUnitSlotId = ? AND id <> ? LIMIT 1`,
          [slot.id, row.id],
        );

        if (!Array.isArray(other) || other.length === 0) {
          await queryRunner.query(
            `UPDATE units SET propertyUnitSlotId = ? WHERE id = ?`,
            [slot.id, row.id],
          );
          break;
        }

        suffix += 1;
        tryLabel = `${labelBase}-${suffix + 1}`.slice(0, 50);
      }
    }

    await queryRunner.query(
      `ALTER TABLE \`units\` MODIFY COLUMN \`propertyUnitSlotId\` int NOT NULL`,
    );

    if (await queryRunner.hasColumn('units', 'unitNumber')) {
      await queryRunner.query(`ALTER TABLE \`units\` DROP COLUMN \`unitNumber\``);
    }

    await queryRunner.query(`
      ALTER TABLE \`units\`
      ADD CONSTRAINT \`FK_units_property_unit_slot\`
      FOREIGN KEY (\`propertyUnitSlotId\`) REFERENCES \`property_unit_slots\`(\`id\`)
      ON DELETE RESTRICT ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX \`UQ_units_propertyUnitSlotId\` ON \`units\` (\`propertyUnitSlotId\`)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const has = await queryRunner.hasColumn('units', 'propertyUnitSlotId');
    if (!has) return;

    await queryRunner.query(
      `ALTER TABLE \`units\` DROP FOREIGN KEY \`FK_units_property_unit_slot\``,
    );
    await queryRunner.query(
      `DROP INDEX \`UQ_units_propertyUnitSlotId\` ON \`units\``,
    );

    await queryRunner.query(`
      ALTER TABLE \`units\` ADD COLUMN \`unitNumber\` varchar(50) NOT NULL DEFAULT '' AFTER \`propertyId\`
    `);

    await queryRunner.query(`
      UPDATE units u
      INNER JOIN property_unit_slots s ON s.id = u.propertyUnitSlotId
      SET u.unitNumber = s.label
    `);

    await queryRunner.query(
      `ALTER TABLE \`units\` DROP COLUMN \`propertyUnitSlotId\``,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS \`property_unit_slots\``);
  }
}
