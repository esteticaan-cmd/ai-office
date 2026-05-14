import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class GenerateScriptsDto {
  @IsInt()
  @Min(1)
  @Max(50)
  @IsOptional()
  count?: number;

  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(8)
  @IsOptional()
  formats?: string[];

  @IsString()
  @IsOptional()
  personaModelId?: string;
}
