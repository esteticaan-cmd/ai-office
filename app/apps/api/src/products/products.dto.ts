import { IsEnum, IsInt, IsOptional, IsString, IsUrl, MaxLength, Min } from 'class-validator';
import { AssetKind } from '@prisma/client';

export class CreateProductDto {
  @IsString()
  @MaxLength(200)
  title!: string;

  @IsString()
  @MaxLength(4000)
  description!: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  priceRub?: number;

  @IsUrl()
  @IsOptional()
  marketplaceUrl?: string;

  @IsString()
  @IsOptional()
  audience?: string;

  @IsString()
  @IsOptional()
  keyBenefits?: string;
}

export class AddAssetDto {
  @IsEnum(AssetKind)
  kind!: AssetKind;

  @IsUrl()
  url!: string;
}
