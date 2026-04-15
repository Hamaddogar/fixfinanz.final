import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { swaggerConfig } from '@api/config/swagger.config';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { Logger } from '@nestjs/common';
import { HttpExceptionFilter } from '@api/filters/http-exception.filter';
import { json, urlencoded } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'debug', 'log', 'verbose'],
    rawBody: true, // Enable raw body for webhook signature verification
  });

  // Increase body size limits to allow large contract HTML payloads
  app.use(json({ limit: '5mb' }));
  app.use(urlencoded({ extended: true, limit: '5mb' }));

  const CORS =
     process.env.FRONTEND_URL ?? 'https://fixfinanz.de,http://localhost:9000,http://13.49.243.204,http://localhost:3000,http://localhost:3002,http://127.0.0.1:3000,http://127.0.2.2:3000';
  const methods = ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'];

  app.enableCors({
    methods: methods,
    credentials: true,
    allowedHeaders: [
      'Origin',
      'X-Requested-With',
      'Content-Type',
      'Accept',
      'Authorization',
    ],
    origin: function (origin, callback) {
      determineOrigin(origin, callback, CORS);
    },
  });

  // Use Winston logger
  app.useLogger(app.get(WINSTON_MODULE_NEST_PROVIDER));

  // Use global exception filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // Configure Swagger
  swaggerConfig(app);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`Application is running on: http://localhost:${port}`);
}

function determineOrigin(origin, callback, whitelistedIPs) {
  if (!origin) {
    callback(null, true);
    return;
  }
  if (
    whitelistedIPs.includes(origin) ||
    !!origin.match(/localhost(:\d+)?$/) ||
    !!origin.match(/^http:\/\/127\.(0|\d+)\.(0|\d+)\.(\d+):\d+$/) ||
    !!origin.match(/master.d3muok6acru34g.amplifyapp.com$/)
  ) {
    callback(null, true);
  } else {
    callback(false);
  }
}

bootstrap();
