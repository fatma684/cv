import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

/** Protects machine-to-machine endpoints used by n8n with a shared secret header. */
@Injectable()
export class AutomationKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('AUTOMATION_API_KEY', '');
    if (expected.length < 24 || expected.includes('CHANGE_ME')) {
      throw new ServiceUnavailableException('AUTOMATION_API_KEY is not configured (min 24 chars)');
    }
    const req = context.switchToHttp().getRequest<{ headers: Record<string, string | undefined> }>();
    const given = Buffer.from(req.headers['x-automation-key'] ?? '');
    const want = Buffer.from(expected);
    if (given.length !== want.length || !timingSafeEqual(given, want)) {
      throw new UnauthorizedException('Invalid automation key');
    }
    return true;
  }
}
