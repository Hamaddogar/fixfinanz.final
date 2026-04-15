import { Request } from 'express';

export interface RequestWithUser extends Request {
  user: {
    id: string;
    role: string;
    email?: string;
    [key: string]: any;
  };
}
