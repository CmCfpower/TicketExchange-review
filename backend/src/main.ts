import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger'
import { AppModule } from './app.module'
import { WinstonLogger } from './monitoring/winston.logger'

async function bootstrap() {
  // SEC-006: Reject startup if JWT_SECRET is absent or trivially weak in production
  if (process.env.NODE_ENV === 'production') {
    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret || jwtSecret === 'secret' || jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be a strong secret (≥32 chars) in production')
    }
  }

  const winstonLogger = new WinstonLogger()
  const app = await NestFactory.create(AppModule, { logger: winstonLogger, rawBody: true })
  app.useLogger(winstonLogger)

  app.setGlobalPrefix('api/v1')

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Биржа билетов API')
      .setDescription('P2P-платформа безопасной перепродажи билетов')
      .setVersion('1.0')
      .addBearerAuth()
      .build()
    const document = SwaggerModule.createDocument(app, config)
    SwaggerModule.setup('api/docs', app, document)
  }

  const frontendUrls = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map((u) => u.trim())
    : null
  app.enableCors({
    origin: frontendUrls ?? true,
    credentials: true,
  })

  await app.listen(process.env.PORT ?? 3000)
}

bootstrap()
