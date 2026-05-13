import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Marketplace } from '@prisma/client';

export class SignUpDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  brandName!: string;

  @IsString()
  @IsOptional()
  name?: string;

  @IsEnum(Marketplace)
  @IsOptional()
  marketplace?: Marketplace;
}

export class SignInDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}
