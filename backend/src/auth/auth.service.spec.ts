import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };
  let jwt: { signAsync: jest.Mock; verifyAsync: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    jwt = {
      signAsync: jest.fn().mockResolvedValue('signed.jwt.token'),
      verifyAsync: jest.fn(),
    };
    const config = {
      get: jest.fn((key: string, def?: string) => {
        const map: Record<string, string> = {
          JWT_SECRET: 'test-access-secret-value-at-least-32-chars',
          JWT_REFRESH_SECRET: 'test-refresh-secret-value-at-least-32-chars',
          JWT_EXPIRES_IN: '15m',
          JWT_REFRESH_EXPIRES_IN: '7d',
          NODE_ENV: 'test',
        };
        return map[key] ?? def;
      }),
    } as unknown as ConfigService;

    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
      config,
      new AppLoggerService(),
    );
  });

  it('rejects duplicate email registration', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ id: 'u1' });
    await expect(
      service.register({
        email: 'dup@example.com',
        password: 'Password123!',
        firstName: 'Ali',
        lastName: 'Zaid',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('registers user with hashed password and returns sanitized user + tokens', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.user.create.mockResolvedValueOnce({
      id: 'u-new',
      email: 'ali@example.com',
      passwordHash: 'hashed',
      refreshTokenHash: null,
      resetTokenHash: null,
      role: Role.USER,
      isActive: true,
      profile: { firstName: 'Ali', lastName: 'Zaid' },
      subscription: { plan: 'FREE' },
    });

    const result = await service.register({
      email: 'ALI@Example.com',
      password: 'Password123!',
      firstName: 'Ali',
      lastName: 'Zaid',
    });

    expect(result.accessToken).toBe('signed.jwt.token');
    expect((result.user as Record<string, unknown>).passwordHash).toBeUndefined();
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid password on login', async () => {
    const hash = await bcrypt.hash('CorrectPass123!', 4);
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'u@example.com',
      passwordHash: hash,
      role: Role.USER,
      isActive: true,
    });

    await expect(
      service.login({ email: 'u@example.com', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects expired or invalid reset token', async () => {
    prisma.user.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.resetPassword({
        token: 'a'.repeat(32),
        newPassword: 'NewPassword123!',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
