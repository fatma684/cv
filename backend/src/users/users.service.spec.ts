import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { UsersService } from './users.service';

describe('UsersService account deletion', () => {
  const hash = bcrypt.hashSync('correct-horse', 4);
  let prisma: { user: { findUnique: jest.Mock; count: jest.Mock; delete: jest.Mock } };
  let storage: { deleteUserObjects: jest.Mock };
  let service: UsersService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'u1', role: 'USER', passwordHash: hash }),
        count: jest.fn().mockResolvedValue(1),
        delete: jest.fn().mockResolvedValue({}),
      },
    };
    storage = { deleteUserObjects: jest.fn().mockResolvedValue(2) };
    service = new UsersService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageService,
      new AppLoggerService(),
      { log: jest.fn() } as never,
    );
  });

  it('refuses a wrong password and deletes nothing', async () => {
    await expect(service.deleteAccount('u1', 'nope')).rejects.toThrow(UnauthorizedException);
    expect(storage.deleteUserObjects).not.toHaveBeenCalled();
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it('keeps the last administrator', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', role: 'ADMIN', passwordHash: hash });
    await expect(service.deleteAccount('u1', 'correct-horse')).rejects.toThrow(BadRequestException);
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it('removes files before the database rows', async () => {
    const order: string[] = [];
    storage.deleteUserObjects.mockImplementation(async () => { order.push('files'); return 2; });
    prisma.user.delete.mockImplementation(async () => { order.push('rows'); });
    await service.deleteAccount('u1', 'correct-horse');
    expect(order).toEqual(['files', 'rows']);
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'u1' } });
  });

  it('keeps the account when file removal fails', async () => {
    storage.deleteUserObjects.mockRejectedValue(new Error('minio down'));
    await expect(service.deleteAccount('u1', 'correct-horse')).rejects.toThrow('minio down');
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });
});
