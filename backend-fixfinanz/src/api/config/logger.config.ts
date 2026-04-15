import { WinstonModuleOptions } from 'nest-winston';
import { ConfigService } from '@nestjs/config';
import { format, transports } from 'winston';

export const createLoggerConfig = (
  configService: ConfigService,
): WinstonModuleOptions => {
  const isProduction = configService.get('NODE_ENV') === 'production';

  return {
    level: configService.get('LOG_LEVEL', 'info'),
    transports: [
      new transports.Console({
        format: format.combine(
          format.timestamp(),
          format.colorize(),
          format.printf(({ timestamp, level, message, context }) => {
            return `${timestamp} [${context}] ${level}: ${message}`;
          }),
        ),
      }),
      // Add file transport in production
      ...(isProduction
        ? [
            new transports.File({
              filename: 'logs/error.log',
              level: 'error',
            }),
            new transports.File({
              filename: 'logs/combined.log',
            }),
          ]
        : []),
    ],
  };
};
