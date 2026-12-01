import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

describe('HealthController', () => {
  let controller: HealthController;
  let prisma: { isHealthy: jest.Mock };
  let storage: { isHealthy: jest.Mock };

  beforeEach(async () => {
    prisma = { isHealthy: jest.fn().mockResolvedValue(true) };
    storage = { isHealthy: jest.fn().mockResolvedValue(true) };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: storage },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('should return liveness ok', () => {
    const res = controller.liveness();
    expect(res.status).toBe('ok');
    expect(res.service).toBe('career-assistant-backend');
  });

  it('should report ok when db and storage are up', async () => {
    const res = await controller.dependencies();
    expect(res.status).toBe('ok');
    expect(res.dependencies).toEqual({ database: 'up', storage: 'up' });
  });

  it('should report degraded when db is down', async () => {
    prisma.isHealthy.mockResolvedValueOnce(false);
    const res = await controller.dependencies();
    expect(res.status).toBe('degraded');
    expect(res.dependencies).toEqual({ database: 'down', storage: 'up' });
  });
});
