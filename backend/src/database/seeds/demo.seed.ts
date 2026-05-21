/**
 * Demo seed — populates a believable dataset for development/demos.
 *
 * Idempotent: if the demo branch already exists, exits with no changes.
 * Refuses to run when NODE_ENV === 'production'.
 *
 * Usage: npm run seed:demo
 */
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { AppDataSource } from '../data-source';

import { Branch } from '../../modules/branches/entities/branch.entity';
import { Role as RoleEntity } from '../../modules/roles/entities/role.entity';
import { User } from '../../modules/users/entities/user.entity';
import { Property } from '../../modules/properties/entities/property.entity';
import { Unit } from '../../modules/units/entities/unit.entity';
import { PropertyUnitSlot } from '../../modules/units/entities/property-unit-slot.entity';
import { Tenant } from '../../modules/tenants/entities/tenant.entity';
import { Lease, PaymentSchedule } from '../../modules/leases/entities/lease.entity';
import { Payment } from '../../modules/payments/entities/payment.entity';
import { MaintenanceRequest } from '../../modules/maintenance/entities/maintenance-request.entity';

import {
  UnitStatus,
  PropertyType,
  PropertyStatus,
  LeaseStatus,
  PaymentScheduleStatus,
  PaymentMethod,
  MaintenanceStatus,
} from '../../common/enums';
import {
  addMonthsUtcPreserveDay,
  formatDateOnlyUtc,
  parseDateOnlyUtc,
} from '../../common/helpers/date.helpers';

const DEMO_BRANCH_NAME = 'Demo Branch — Nairobi CBD';

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.error('[seed:demo] Refusing to run in production.');
    process.exit(1);
  }

  await AppDataSource.initialize();

  try {
    const existing = await AppDataSource.getRepository(Branch).findOne({
      where: { name: DEMO_BRANCH_NAME },
    });
    if (existing) {
      console.log(
        `[seed:demo] Demo branch already exists (id=${existing.id}). Nothing to do.`,
      );
      return;
    }

    await AppDataSource.transaction(async (m) => {
      const branchRepo = m.getRepository(Branch);
      const roleRepo = m.getRepository(RoleEntity);
      const userRepo = m.getRepository(User);

      // Look up built-in role IDs seeded by RolesModule.onModuleInit
      const builtInRoles = await roleRepo.find({ where: { isSystem: true } });
      const roleIdByName = new Map(builtInRoles.map((r) => [r.name, r.id]));
      const branchAdminRoleId = roleIdByName.get('BRANCH_ADMIN');
      const accountantRoleId = roleIdByName.get('ACCOUNTANT');
      if (!branchAdminRoleId || !accountantRoleId) {
        throw new Error('[seed:demo] Built-in roles not seeded yet — run the application once to initialise roles');
      }
      const propertyRepo = m.getRepository(Property);
      const unitRepo = m.getRepository(Unit);
      const slotRepo = m.getRepository(PropertyUnitSlot);
      const tenantRepo = m.getRepository(Tenant);
      const leaseRepo = m.getRepository(Lease);
      const scheduleRepo = m.getRepository(PaymentSchedule);
      const paymentRepo = m.getRepository(Payment);
      const maintenanceRepo = m.getRepository(MaintenanceRequest);

      // Branch
      const branch = await branchRepo.save(
        branchRepo.create({
          name: DEMO_BRANCH_NAME,
          location: '5th Avenue Suites, Nairobi',
          phone: '+254700000001',
          isActive: true,
        }),
      );

      // Users (one branch admin, one accountant). Super admin is bootstrapped via auth seed.
      const branchAdminPwd = await bcrypt.hash('Demo@1234', 10);
      const accountantPwd = await bcrypt.hash('Demo@1234', 10);
      const branchAdmin = await userRepo.save(
        userRepo.create({
          fullName: 'Asha Branch Admin',
          email: 'branch.admin@demo.local',
          password: branchAdminPwd,
          roleId: branchAdminRoleId,
          isActive: true,
          branchId: branch.id,
        }),
      );
      const accountant = await userRepo.save(
        userRepo.create({
          fullName: 'Brian Accountant',
          email: 'accountant@demo.local',
          password: accountantPwd,
          roleId: accountantRoleId,
          isActive: true,
          branchId: branch.id,
        }),
      );

      // Properties
      const apartments = await propertyRepo.save(
        propertyRepo.create({
          name: 'Acacia Heights',
          address: '12 Kileleshwa Road, Nairobi',
          ownerName: 'Acacia Holdings Ltd',
          ownerPhone: '+254700000010',
          type: PropertyType.APARTMENT,
          status: PropertyStatus.ACTIVE,
          description: 'Mixed-tier apartment block, 4 units.',
          images: [],
          branchId: branch.id,
        }),
      );
      const villa = await propertyRepo.save(
        propertyRepo.create({
          name: 'Karen Villa',
          address: '3 Bogani East, Karen',
          ownerName: 'Mr. Owino',
          ownerPhone: '+254700000020',
          type: PropertyType.VILLA,
          status: PropertyStatus.ACTIVE,
          description: 'Standalone villa, 2 wings rentable.',
          images: [],
          branchId: branch.id,
        }),
      );

      const apartmentSlots = await slotRepo.save(
        slotRepo.create([
          { propertyId: apartments.id, label: 'A-101', sortOrder: 1 },
          { propertyId: apartments.id, label: 'A-102', sortOrder: 2 },
          { propertyId: apartments.id, label: 'A-201', sortOrder: 3 },
          { propertyId: apartments.id, label: 'A-202', sortOrder: 4 },
        ]),
      );
      const villaSlots = await slotRepo.save(
        slotRepo.create([
          { propertyId: villa.id, label: 'V-East', sortOrder: 1 },
          { propertyId: villa.id, label: 'V-West', sortOrder: 2 },
        ]),
      );
      const [slotA101, slotA102, slotA201, slotA202] = apartmentSlots;
      const [slotVEast, slotVWest] = villaSlots;

      // Units (status set after lease creation below)
      const units = await unitRepo.save(
        unitRepo.create([
          {
            propertyUnitSlotId: slotA101.id,
            floor: 1,
            bedrooms: 2,
            bathrooms: 1,
            rentAmount: '45000.00',
            status: UnitStatus.VACANT,
            propertyId: apartments.id,
          },
          {
            propertyUnitSlotId: slotA102.id,
            floor: 1,
            bedrooms: 2,
            bathrooms: 1,
            rentAmount: '45000.00',
            status: UnitStatus.VACANT,
            propertyId: apartments.id,
          },
          {
            propertyUnitSlotId: slotA201.id,
            floor: 2,
            bedrooms: 3,
            bathrooms: 2,
            rentAmount: '75000.00',
            status: UnitStatus.VACANT,
            propertyId: apartments.id,
          },
          {
            propertyUnitSlotId: slotA202.id,
            floor: 2,
            bedrooms: 3,
            bathrooms: 2,
            rentAmount: '75000.00',
            status: UnitStatus.MAINTENANCE,
            propertyId: apartments.id,
          },
          {
            propertyUnitSlotId: slotVEast.id,
            floor: 1,
            bedrooms: 4,
            bathrooms: 3,
            rentAmount: '180000.00',
            status: UnitStatus.VACANT,
            propertyId: villa.id,
          },
          {
            propertyUnitSlotId: slotVWest.id,
            floor: 1,
            bedrooms: 4,
            bathrooms: 3,
            rentAmount: '180000.00',
            status: UnitStatus.VACANT,
            propertyId: villa.id,
          },
        ]),
      );
      const [unitA101, unitA102, unitA201, unitA202, unitVEast, unitVWest] =
        units;

      // Tenants
      const tenants = await tenantRepo.save(
        tenantRepo.create([
          {
            fullName: 'Wanjiru Mwangi',
            phone: '+254711111111',
            email: 'wanjiru@demo.local',
            nationalId: '12345678',
            emergencyContact: 'Mary Mwangi',
            emergencyPhone: '+254711111000',
            branchId: branch.id,
          },
          {
            fullName: 'Kevin Otieno',
            phone: '+254722222222',
            email: 'kevin@demo.local',
            nationalId: '23456789',
            emergencyContact: 'Lucy Otieno',
            emergencyPhone: '+254722222000',
            branchId: branch.id,
          },
          {
            fullName: 'Grace Akinyi',
            phone: '+254733333333',
            email: 'grace@demo.local',
            nationalId: '34567890',
            emergencyContact: 'Peter Akinyi',
            emergencyPhone: '+254733333000',
            branchId: branch.id,
          },
          {
            fullName: 'Brian Ndung’u',
            phone: '+254744444444',
            email: 'brian@demo.local',
            nationalId: '45678901',
            emergencyContact: 'Susan Ndung’u',
            emergencyPhone: '+254744444000',
            branchId: branch.id,
          },
        ]),
      );
      const [wanjiru, kevin /*, grace, brianTenant */] = tenants;

      // Leases — generate two ACTIVE leases. Use 12-month terms.
      // Lease #1: Wanjiru on A-101, started 6 months ago, 1 yr.
      // Lease #2: Kevin on V-East, started 2 months ago, 1 yr.
      const today = new Date();
      const leaseOneStart = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 6, 1),
      );
      const leaseOneEnd = new Date(
        Date.UTC(
          leaseOneStart.getUTCFullYear() + 1,
          leaseOneStart.getUTCMonth(),
          0,
        ),
      );
      const leaseTwoStart = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 2, 1),
      );
      const leaseTwoEnd = new Date(
        Date.UTC(
          leaseTwoStart.getUTCFullYear() + 1,
          leaseTwoStart.getUTCMonth(),
          0,
        ),
      );

      const leaseOne = await leaseRepo.save(
        leaseRepo.create({
          unitId: unitA101.id,
          tenantId: wanjiru.id,
          startDate: formatDateOnlyUtc(leaseOneStart),
          endDate: formatDateOnlyUtc(leaseOneEnd),
          monthlyRent: unitA101.rentAmount,
          deposit: unitA101.rentAmount,
          status: LeaseStatus.ACTIVE,
          contractFilePath: null,
        }),
      );
      const leaseTwo = await leaseRepo.save(
        leaseRepo.create({
          unitId: unitVEast.id,
          tenantId: kevin.id,
          startDate: formatDateOnlyUtc(leaseTwoStart),
          endDate: formatDateOnlyUtc(leaseTwoEnd),
          monthlyRent: unitVEast.rentAmount,
          deposit: unitVEast.rentAmount,
          status: LeaseStatus.ACTIVE,
          contractFilePath: null,
        }),
      );

      // Mark units occupied
      await unitRepo.update(
        { id: unitA101.id },
        { status: UnitStatus.OCCUPIED, currentLeaseId: leaseOne.id },
      );
      await unitRepo.update(
        { id: unitVEast.id },
        { status: UnitStatus.OCCUPIED, currentLeaseId: leaseTwo.id },
      );

      // Generate monthly payment schedules for each lease
      const generateSchedules = (
        leaseId: number,
        startIso: string,
        endIso: string,
        amount: string,
      ) => {
        const rows: Partial<PaymentSchedule>[] = [];
        let cursor = parseDateOnlyUtc(startIso);
        const endTs = parseDateOnlyUtc(endIso).getTime();
        while (cursor.getTime() <= endTs) {
          rows.push({
            leaseId,
            dueDate: formatDateOnlyUtc(cursor),
            amountDue: amount,
            amountPaid: '0',
            status: PaymentScheduleStatus.PENDING,
          });
          cursor = addMonthsUtcPreserveDay(cursor, 1);
        }
        return rows;
      };

      const schedulesOne = await scheduleRepo.save(
        scheduleRepo.create(
          generateSchedules(
            leaseOne.id,
            leaseOne.startDate,
            leaseOne.endDate,
            leaseOne.monthlyRent,
          ),
        ),
      );
      const schedulesTwo = await scheduleRepo.save(
        scheduleRepo.create(
          generateSchedules(
            leaseTwo.id,
            leaseTwo.startDate,
            leaseTwo.endDate,
            leaseTwo.monthlyRent,
          ),
        ),
      );

      // Mark the historic months of leaseOne as PAID with corresponding payments.
      // Wanjiru paid 4 of the first 6 months, missed last 2 (overdue + pending).
      const todayUtc = new Date(
        Date.UTC(
          today.getUTCFullYear(),
          today.getUTCMonth(),
          today.getUTCDate(),
        ),
      );
      const overdueIdx: number[] = [];
      schedulesOne
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .forEach((s, idx) => {
          const due = parseDateOnlyUtc(s.dueDate);
          if (due.getTime() < todayUtc.getTime()) {
            if (idx < 4) {
              s.amountPaid = s.amountDue;
              s.status = PaymentScheduleStatus.PAID;
            } else {
              s.status = PaymentScheduleStatus.OVERDUE;
              overdueIdx.push(idx);
            }
          }
        });
      await scheduleRepo.save(schedulesOne);

      // Kevin paid the first month, current month pending.
      const sortedTwo = schedulesTwo.sort((a, b) =>
        a.dueDate.localeCompare(b.dueDate),
      );
      if (sortedTwo[0]) {
        sortedTwo[0].amountPaid = sortedTwo[0].amountDue;
        sortedTwo[0].status = PaymentScheduleStatus.PAID;
        await scheduleRepo.save(sortedTwo[0]);
      }

      // Insert Payment rows for the PAID schedules.
      let receiptCounter = 1;
      const newReceiptNo = () => {
        const n = `${receiptCounter}`.padStart(4, '0');
        receiptCounter += 1;
        return `DEMO-${new Date().getFullYear()}-${n}`;
      };

      const paidOne = schedulesOne.filter(
        (s) => s.status === PaymentScheduleStatus.PAID,
      );
      for (const s of paidOne) {
        await paymentRepo.save(
          paymentRepo.create({
            scheduleId: s.id,
            amount: s.amountDue,
            method: PaymentMethod.MOBILE_MONEY,
            reference: `MP${Math.floor(Math.random() * 1e9)}`,
            receiptNumber: newReceiptNo(),
            notes: 'Seed payment',
            recordedById: accountant.id,
            paidAt: parseDateOnlyUtc(s.dueDate),
          }),
        );
      }
      const paidTwo = sortedTwo.filter(
        (s) => s.status === PaymentScheduleStatus.PAID,
      );
      for (const s of paidTwo) {
        await paymentRepo.save(
          paymentRepo.create({
            scheduleId: s.id,
            amount: s.amountDue,
            method: PaymentMethod.TRANSFER,
            reference: `TX${Math.floor(Math.random() * 1e9)}`,
            receiptNumber: newReceiptNo(),
            notes: 'Seed payment',
            recordedById: accountant.id,
            paidAt: parseDateOnlyUtc(s.dueDate),
          }),
        );
      }

      // Maintenance: one OPEN, one IN_PROGRESS, one RESOLVED
      await maintenanceRepo.save(
        maintenanceRepo.create([
          {
            title: 'Leaking kitchen tap',
            description: 'Slow drip under sink, please fix.',
            status: MaintenanceStatus.PENDING,
            unitId: unitA101.id,
            tenantId: wanjiru.id,
            assignedToId: null,
          },
          {
            title: 'Hallway light out',
            description: 'Second-floor hallway lamp not working.',
            status: MaintenanceStatus.IN_PROGRESS,
            unitId: unitA202.id,
            tenantId: null,
            assignedToId: branchAdmin.id,
          },
          {
            title: 'Replaced shower head',
            description: 'Old shower head replaced.',
            status: MaintenanceStatus.COMPLETED,
            unitId: unitVEast.id,
            tenantId: kevin.id,
            assignedToId: branchAdmin.id,
            cost: '2500.00',
            resolvedAt: new Date(),
          },
        ]),
      );

      console.log(
        `[seed:demo] Created branch=${branch.id}, ` +
          `users=2 (admin/accountant), properties=2, units=${units.length}, ` +
          `tenants=${tenants.length}, active leases=2, ` +
          `schedules=${schedulesOne.length + schedulesTwo.length}, ` +
          `overdue=${overdueIdx.length}, maintenance=3`,
      );
      console.log('[seed:demo] Login (demo): branch.admin@demo.local / Demo@1234');
      console.log('[seed:demo] Login (demo): accountant@demo.local / Demo@1234');
    });
  } catch (err) {
    console.error('[seed:demo] FAILED:', err);
    process.exitCode = 1;
  } finally {
    await AppDataSource.destroy();
  }
}

void main();
