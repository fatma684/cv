import { Injectable, LoggerService } from '@nestjs/common';

@Injectable()
export class AppLoggerService implements LoggerService {
  private format(level: string, message: unknown, context?: string): string {
    const timestamp = new Date().toISOString();
    const ctx = context ? `[${context}]` : '';
    const msg = typeof message === 'string' ? message : JSON.stringify(message);
    return `${timestamp} ${level} ${ctx} ${msg}`;
  }

  log(message: unknown, context?: string) {
    console.log(this.format('INFO', message, context));
  }

  error(message: unknown, trace?: string, context?: string) {
    console.error(this.format('ERROR', message, context));
    if (trace && process.env.NODE_ENV !== 'production') {
      console.error(trace);
    }
  }

  warn(message: unknown, context?: string) {
    console.warn(this.format('WARN', message, context));
  }

  debug(message: unknown, context?: string) {
    if (process.env.NODE_ENV !== 'production') {
      console.debug(this.format('DEBUG', message, context));
    }
  }

  verbose(message: unknown, context?: string) {
    if (process.env.NODE_ENV !== 'production') {
      console.debug(this.format('VERBOSE', message, context));
    }
  }
}
