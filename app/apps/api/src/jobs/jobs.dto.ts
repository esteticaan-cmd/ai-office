import { ArrayMinSize, IsArray, IsInt, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateJobDto {
  @IsString()
  productId!: string;

  @IsString()
  @IsOptional()
  personaModelId?: string;

  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  scriptIds!: string[];
}

export class RenderCallbackDto {
  @IsString()
  variantId!: string;

  @IsUrl()
  @IsOptional()
  videoUrl?: string;

  @IsUrl()
  @IsOptional()
  thumbUrl?: string;

  @IsInt()
  @IsOptional()
  durationMs?: number;

  @IsString()
  @IsOptional()
  error?: string;

  @IsOptional()
  meta?: Record<string, unknown>;
}
