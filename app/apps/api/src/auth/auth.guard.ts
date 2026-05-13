import { AuthGuard } from '@nestjs/passport';
import { Injectable, createParamDecorator, ExecutionContext } from '@nestjs/common';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}

export interface AuthContext {
  userId: string;
  brandId: string;
}

export const CurrentAuth = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthContext => {
    return ctx.switchToHttp().getRequest().user;
  },
);
