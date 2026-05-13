import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { SignUpDto, SignInDto } from './auth.dto';
import { slugify } from '../common/slugify';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async signUp(dto: SignUpDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already in use');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const slug = await this.uniqueSlug(slugify(dto.brandName));

    const brand = await this.prisma.brand.create({
      data: {
        name: dto.brandName,
        slug,
        marketplace: dto.marketplace ?? 'WB',
        users: {
          create: {
            email: dto.email,
            passwordHash,
            name: dto.name,
            role: 'OWNER',
          },
        },
      },
      include: { users: true },
    });

    const user = brand.users[0];
    return this.issueToken(user.id, brand.id);
  }

  async signIn(dto: SignInDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    return this.issueToken(user.id, user.brandId);
  }

  private async issueToken(userId: string, brandId: string) {
    const accessToken = await this.jwt.signAsync({ sub: userId, brandId });
    return { accessToken };
  }

  private async uniqueSlug(base: string): Promise<string> {
    let slug = base;
    let i = 1;
    while (await this.prisma.brand.findUnique({ where: { slug } })) {
      slug = `${base}-${++i}`;
    }
    return slug;
  }
}
