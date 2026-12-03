import { ExecutionContext, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AutomationKeyGuard } from './automation-key.guard';

const ctx = (key?: string) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ headers: { 'x-automation-key': key } }) }),
  }) as unknown as ExecutionContext;

const guard = (secret: string) =>
  new AutomationKeyGuard({ get: () => secret } as unknown as ConfigService);

describe('AutomationKeyGuard', () => {
  const secret = 'a-very-long-automation-secret-123';

  it('accepts the right key', () => {
    expect(guard(secret).canActivate(ctx(secret))).toBe(true);
  });

  it('rejects a wrong or missing key', () => {
    expect(() => guard(secret).canActivate(ctx('nope'))).toThrow(UnauthorizedException);
    expect(() => guard(secret).canActivate(ctx())).toThrow(UnauthorizedException);
  });

  it('refuses to work with a weak or placeholder secret', () => {
    expect(() => guard('short').canActivate(ctx('short'))).toThrow(ServiceUnavailableException);
    expect(() => guard('CHANGE_ME_xxxxxxxxxxxxxxxxxxxxxx').canActivate(ctx('x'))).toThrow(
      ServiceUnavailableException,
    );
  });
});
