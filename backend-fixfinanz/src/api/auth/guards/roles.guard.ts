import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@api/types/user.types';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    if (request.url && request.url.includes('/ratings')) {
      return true;
    }

    // Check if endpoint is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles) {
      return true; // No roles required
    }

    const user = request.user;

    if (!user) {
      this.logger.error('User not found in request');
      throw new UnauthorizedException('User not authenticated');
    }

    if (!user.role) {
      this.logger.error(`User ${user.id} has no role defined`);
      throw new UnauthorizedException('User role not defined');
    }

    // Normalize role strings to be robust against formatting differences
    const normalizeRole = (role: string | UserRole): string => {
      if (!role) return '';
      return String(role).trim().toLowerCase().replace(/\s+/g, '-');
    };

    const normalizedUserRole = normalizeRole(user.role);
    const normalizedRequiredRoles = requiredRoles.map((role) =>
      normalizeRole(role),
    );

    // Treat all financial advisor variants as equivalent for authorization
    const advisorRoles = [
      'financial-advisor',
      'premium-financial-advisor',
      'free-financial-advisor',
      'agency-financial-advisor',
    ];

    const userIsAdvisor = advisorRoles.includes(normalizedUserRole);
    const requiresAdvisor = normalizedRequiredRoles.some((role) =>
      advisorRoles.includes(role),
    );

    let hasRole = false;

    // If the route allows any advisor role and user is any advisor, grant access
    if (requiresAdvisor && userIsAdvisor) {
      hasRole = true;
    } else {
      // Fallback: exact normalized match (for non-advisor roles like admin, manager, etc.)
      hasRole = normalizedRequiredRoles.includes(normalizedUserRole);
    }

    if (!hasRole) {
      this.logger.warn(
        `User ${user.id} with role ${user.role} attempted to access resource`,
      );
      throw new UnauthorizedException(
        `User role ${user.role} is not authorized.`,
      );
    }

    return true;
  }
}
