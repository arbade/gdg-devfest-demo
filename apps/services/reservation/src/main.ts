import 'reflect-metadata';
import { ValidationPipe, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { IoAdapter } from '@nestjs/platform-socket.io';

import { AppModule } from './app.module';
import { AuthenticatedIoAdapter } from './common/websocket.adapter';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule);

  // Get configuration service
  const configService = app.get(ConfigService);
  const port = configService.get<number>('port', 3005);
  const nodeEnv = configService.get<string>('nodeEnv', 'development');
  const corsOrigins = configService.get<string[]>('cors.origins', [
    'http://localhost:3000',
  ]);

  // Enable CORS
  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // API prefix
  app.setGlobalPrefix('api');

  // Swagger documentation (only in development)
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Reservation Service API')
      .setDescription(
        'Reservation management API for the restaurant reservation platform',
      )
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .addTag('Health', 'Health check endpoints')
      .addTag('Reservations', 'Reservation management endpoints')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);

    logger.log(`Swagger documentation available at http://localhost:${port}/api/docs`);
  }

  // Configure WebSocket adapter with JWT authentication
  const jwtService = app.get(JwtService);
  const authenticatedAdapter = new AuthenticatedIoAdapter(jwtService, configService);
  app.useWebSocketAdapter(authenticatedAdapter);

  await app.listen(port);

  logger.log(`Reservation service running on port ${port} in ${nodeEnv} mode`);
  logger.log(`Health check: http://localhost:${port}/api/health`);
  logger.log(`WebSocket server ready for real-time updates`);
}

bootstrap();
