import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class DuplicateTemplateFilter implements ExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    // Handle Supabase unique constraint violation
    if (
      error.message?.includes(
        'notification_templates_user_id_category_type_key',
      )
    ) {
      return response.status(HttpStatus.CONFLICT).json({
        statusCode: HttpStatus.CONFLICT,
        message:
          'A notification template for this category and type already exists for your account. Please update the existing template instead of creating a new one.',
        error: 'Duplicate Template',
        timestamp: new Date().toISOString(),
        path: ctx.getRequest().url,
      });
    }

    // Handle invalid UUID format for signature_id
    if (error.message?.includes('invalid input syntax for type uuid')) {
      return response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'The provided signature ID is not a valid UUID format.',
        error: 'Invalid Signature ID',
        timestamp: new Date().toISOString(),
        path: ctx.getRequest().url,
      });
    }

    // Handle validation errors
    if (error instanceof BadRequestException) {
      const errorResponse = error.getResponse() as any;
      let message = errorResponse.message;

      // If it's an array of validation errors, make them more user-friendly
      if (Array.isArray(message)) {
        message = message.map((msg) => {
          if (msg.includes('cc_emails')) {
            return 'Please provide valid email addresses for CC emails.';
          }
          if (msg.includes('signature_id')) {
            return 'Please provide a valid signature ID.';
          }
          return msg;
        });
      }

      return response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message: Array.isArray(message) ? message[0] : message,
        error: 'Validation Error',
        timestamp: new Date().toISOString(),
        path: ctx.getRequest().url,
      });
    }

    // Handle any other database errors
    if (error.code === '23503') {
      // Foreign key violation
      return response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message:
          'The provided signature ID does not exist. Please provide a valid signature ID.',
        error: 'Invalid Reference',
        timestamp: new Date().toISOString(),
        path: ctx.getRequest().url,
      });
    }

    // If it's not one of our handled errors, return a generic error
    return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'An unexpected error occurred. Please try again later.',
      error: 'Internal Server Error',
      timestamp: new Date().toISOString(),
      path: ctx.getRequest().url,
    });
  }
}
