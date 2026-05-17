import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Unit } from './entities/unit.entity';
import { PropertyUnitSlot } from './entities/property-unit-slot.entity';
import { Property } from '../properties/entities/property.entity';
import { UnitsController } from './units.controller';
import { UnitsService } from './units.service';
import { PropertyUnitSlotsController } from './property-unit-slots.controller';
import { PropertyUnitSlotsService } from './property-unit-slots.service';

@Module({
  imports: [TypeOrmModule.forFeature([Unit, Property, PropertyUnitSlot])],
  controllers: [UnitsController, PropertyUnitSlotsController],
  providers: [UnitsService, PropertyUnitSlotsService],
  exports: [UnitsService, PropertyUnitSlotsService],
})
export class UnitsModule {}
