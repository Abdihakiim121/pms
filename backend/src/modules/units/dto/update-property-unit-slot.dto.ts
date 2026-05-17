import { PartialType } from '@nestjs/mapped-types';
import { CreatePropertyUnitSlotDto } from './create-property-unit-slot.dto';

export class UpdatePropertyUnitSlotDto extends PartialType(
  CreatePropertyUnitSlotDto,
) {}
