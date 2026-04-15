import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { IUser } from '@api/types/user.types';
import { UserRole } from '@api/types/user.types';

@Injectable()
export class AdminGuard implements CanActivate {
  private readonly logger = new Logger(AdminGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user: IUser = request.user;

    if (!user) {
      this.logger.error('User not found in request');
      throw new ForbiddenException('User not authenticated');
    }

    if (!user.role || user.role !== UserRole.ADMIN) {
      this.logger.warn(
        `User ${user.id} with role ${user.role} attempted to access admin resource`,
      );
      throw new ForbiddenException('Admin access required');
    }

    return true;
  }
}

