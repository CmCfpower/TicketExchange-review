import { LoggerService } from '@nestjs/common'
import * as winston from 'winston'

const isProd = process.env.NODE_ENV === 'production'

const winstonInstance = winston.createLogger({
  level: isProd ? 'info' : 'debug',
  format: isProd
    ? winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json(),
      )
    : winston.format.combine(
        winston.format.timestamp({ format: 'HH:mm:ss' }),
        winston.format.errors({ stack: true }),
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, context, trace, ...rest }) => {
          const ctx = context ? ` [${context}]` : ''
          const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : ''
          const stack = trace ? `\n${trace}` : ''
          return `${timestamp} ${level}${ctx} ${message}${extra}${stack}`
        }),
      ),
  transports: [new winston.transports.Console()],
})

export class WinstonLogger implements LoggerService {
  log(message: unknown, context?: string) {
    winstonInstance.info(this.str(message), { context })
  }

  error(message: unknown, trace?: string, context?: string) {
    winstonInstance.error(this.str(message), { context, trace })
  }

  warn(message: unknown, context?: string) {
    winstonInstance.warn(this.str(message), { context })
  }

  debug(message: unknown, context?: string) {
    winstonInstance.debug(this.str(message), { context })
  }

  verbose(message: unknown, context?: string) {
    winstonInstance.verbose(this.str(message), { context })
  }

  private str(msg: unknown): string {
    if (typeof msg === 'string') return msg
    return JSON.stringify(msg)
  }
}
