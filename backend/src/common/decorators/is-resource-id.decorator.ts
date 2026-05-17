import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

/** Body FK / PK: positive integer (auto-increment). */
export function IsResourceId() {
  return applyDecorators(Type(() => Number), IsInt(), Min(1));
}

/** Optional query FK filter: positive integer. */
export function IsOptionalResourceId() {
  return applyDecorators(
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
  );
}
