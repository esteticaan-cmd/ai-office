import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TrainingMethod, PersonaImageRole } from '@prisma/client';

export class CreatePersonaDto {
  @IsString()
  @MaxLength(80)
  name!: string;

  @IsOptional() @IsString() @MaxLength(2000) bio?: string;
  @IsOptional() @IsString() @MaxLength(20) gender?: string;
  @IsOptional() @IsString() @MaxLength(20) ageRange?: string;
  @IsOptional() @IsString() @MaxLength(60) style?: string;

  @IsOptional()
  @IsEnum(TrainingMethod)
  trainingMethod?: TrainingMethod;
}

export class PersonaImageDto {
  @IsUrl({ require_tld: false })
  url!: string;

  @IsOptional() @IsString() @MaxLength(500) caption?: string;

  @IsOptional()
  @IsEnum(PersonaImageRole)
  role?: PersonaImageRole;
}

export class AddPersonaImagesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => PersonaImageDto)
  images!: PersonaImageDto[];
}

export class TrainingCallbackDto {
  @IsString()
  personaId!: string;

  @IsOptional() @IsString() loraUrl?: string;
  @IsOptional() @IsString() error?: string;

  @IsOptional()
  @IsObject()
  meta?: Record<string, unknown>;
}
