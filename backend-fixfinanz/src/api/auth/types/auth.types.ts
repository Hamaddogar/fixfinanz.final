import { Request } from 'express';
import { UserRole } from '@api/types/user.types';

export interface RequestWithUser extends Request {
  user: {
    id: string;
    role: UserRole;
    email?: string;
    [key: string]: any;
  };
}

export interface AuthenticatedRequest extends Request {
  user: {
    id: string; // The actual UUID
    sub: string; // For compatibility
    email: string;
    role: UserRole;
    [key: string]: any;
  };
}
