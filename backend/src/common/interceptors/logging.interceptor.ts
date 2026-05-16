import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common'
import { Observable } from 'rxjs'
import { tap } from 'rxjs/operators'
import { randomUUID } from 'crypto'

// Paths whose request bodies contain sensitive data — never log them
const SENSITIVE_PATHS = ['/auth/', '/users/kyc', '/users/me']

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP')

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest()
    const { method, url, ip } = req as { method: string; url: string; ip: string }
    const userId: string | null = (req as any).user?.id ?? null
    const requestId = randomUUID()
    const start = Date.now()
    const sensitive = SENSITIVE_PATHS.some((p) => url.includes(p))

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse()
          this.logger.log({
            requestId,
            method,
            path: url,
            statusCode: res.statusCode,
            durationMs: Date.now() - start,
            userId,
            ip,
            sensitive,
          })
        },
        // errors are logged by AllExceptionsFilter
      }),
    )
  }
}
