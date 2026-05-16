import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'
import { Response, Request } from 'express'
import { EventEmitter2 } from '@nestjs/event-emitter'

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name)

  constructor(private readonly eventEmitter: EventEmitter2) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()
    const request = ctx.getRequest<Request>()

    let status = HttpStatus.INTERNAL_SERVER_ERROR
    let error = 'INTERNAL_SERVER_ERROR'
    let message = 'Внутренняя ошибка сервера'
    let details: unknown[] = []

    if (exception instanceof HttpException) {
      status = exception.getStatus()
      const resp = exception.getResponse() as any
      error = resp.error ?? exception.name
      message = resp.message ?? exception.message
      details = Array.isArray(resp.message) ? resp.message : []
      if (details.length) message = 'Validation failed'
      if (status === 429 && resp.retryAfter) {
        response.setHeader('Retry-After', String(resp.retryAfter))
      }
    }

    if (status >= 500) {
      this.logger.error(`${request.method} ${request.url} → ${status}: ${message}`, exception instanceof Error ? exception.stack : undefined)
      this.eventEmitter.emit('monitoring.5xx', { method: request.method, path: request.url, status })
    }

    response.status(status).json({ statusCode: status, error, message, details })
  }
}
