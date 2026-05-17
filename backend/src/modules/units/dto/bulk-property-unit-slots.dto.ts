import { ArrayMinSize, IsArray, IsString, Length } from 'class-validator';

export class BulkPropertyUnitSlotsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Length(1, 50, { each: true })
  labels: string[];
}
