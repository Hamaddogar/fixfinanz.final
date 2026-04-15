import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    // Handle Supabase errors
    const errorMessage =
      exception.error?.message || exception.message || 'Internal server error';
    const errorDetails =
      exception.error?.details || exception.response?.message || null;

    const errorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: ctx.getRequest().url,
      message: errorMessage,
      error: exception.name || 'Error',
      details: errorDetails,
    };

    response.status(status).json(errorResponse);
  }
}
