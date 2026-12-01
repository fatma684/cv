import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { StorageService } from './storage.service';

describe('StorageService validation', () => {
  let service: StorageService;

  beforeEach(() => {
    const config = {
      get: jest.fn((key: string, defaultVal?: string) => {
        const map: Record<string, string> = {
          MINIO_BUCKET: 'career-documents',
          MAX_FILE_SIZE_MB: '2',
          MINIO_ENDPOINT: 'storage',
          MINIO_PORT: '9000',
          MINIO_USE_SSL: 'false',
          MINIO_ROOT_USER: 'test',
          MINIO_ROOT_PASSWORD: 'testpassword',
        };
        return map[key] ?? defaultVal;
      }),
    } as unknown as ConfigService;

    service = new StorageService(config, new AppLoggerService());
  });

  it('rejects empty buffers', async () => {
    await expect(
      service.validateUpload(Buffer.alloc(0), 'cv.pdf'),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects disallowed extensions', async () => {
    await expect(
      service.validateUpload(Buffer.from('echo hi'), 'script.sh'),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects files exceeding max size', async () => {
    const oversized = Buffer.alloc(3 * 1024 * 1024);
    await expect(
      service.validateUpload(oversized, 'large.pdf'),
    ).rejects.toThrow(BadRequestException);
  });

  it('accepts valid PDF magic bytes', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4\n%test content');
    const result = await service.validateUpload(
      pdfBuffer,
      'My Resume (2026).pdf',
      'application/pdf',
    );
    expect(result.mimeType).toBe('application/pdf');
    expect(result.ext).toBe('.pdf');
    expect(result.safeName).toBe('My_Resume__2026_.pdf');
  });
});
