import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';
import * as FileType from 'file-type';
import { randomUUID } from 'crypto';
import * as path from 'path';
import { Readable } from 'stream';
import { AppLoggerService } from '../common/logger/app-logger.service';

const ALLOWED_MIME_TYPES = new Set<string>([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
]);

const ALLOWED_EXTENSIONS = new Set<string>(['.pdf', '.docx', '.png', '.jpg', '.jpeg']);

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly client: Minio.Client;
  private readonly bucket: string;
  private readonly maxFileBytes: number;

  constructor(
    private readonly config: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    this.bucket = this.config.get<string>('MINIO_BUCKET', 'career-documents');
    const maxMb = Number(this.config.get<string>('MAX_FILE_SIZE_MB', '10'));
    this.maxFileBytes = (Number.isFinite(maxMb) && maxMb > 0 ? maxMb : 10) * 1024 * 1024;

    this.client = new Minio.Client({
      endPoint: this.config.get<string>('MINIO_ENDPOINT', 'storage'),
      port: Number(this.config.get<string>('MINIO_PORT', '9000')),
      useSSL: this.config.get<string>('MINIO_USE_SSL', 'false') === 'true',
      accessKey: this.config.get<string>('MINIO_ROOT_USER', ''),
      secretKey: this.config.get<string>('MINIO_ROOT_PASSWORD', ''),
    });
  }

  async onModuleInit() {
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        await this.ensurePrivateBucket();
        return;
      } catch (err) {
        if (attempt === 5) {
          this.logger.warn(
            `MinIO bucket initialization deferred: ${err instanceof Error ? err.message : String(err)}`,
            'StorageService',
          );
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  async ensurePrivateBucket(): Promise<void> {
    const exists = await this.client.bucketExists(this.bucket);
    if (!exists) {
      await this.client.makeBucket(this.bucket);
      this.logger.log(`Created private MinIO bucket "${this.bucket}"`, 'StorageService');
    }
  }

  async isHealthy(): Promise<boolean> {
    try {
      await this.client.bucketExists(this.bucket);
      return true;
    } catch {
      return false;
    }
  }

  async validateUpload(
    buffer: Buffer,
    originalName: string,
    declaredMime?: string,
  ): Promise<{ mimeType: string; ext: string; safeName: string }> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Uploaded file is empty');
    }
    if (buffer.length > this.maxFileBytes) {
      throw new BadRequestException(
        `File exceeds maximum allowed size (${Math.round(this.maxFileBytes / (1024 * 1024))} MB)`,
      );
    }

    const ext = path.extname(originalName || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new BadRequestException(
        `Unsupported file extension "${ext}". Allowed: PDF, DOCX, PNG, JPG.`,
      );
    }

    const detected = await FileType.fromBuffer(buffer);
    let resolvedMime = detected?.mime ?? declaredMime ?? '';

    // DOCX files are ZIP archives under the hood; file-type may detect application/zip
    if (
      ext === '.docx' &&
      (resolvedMime === 'application/zip' ||
        resolvedMime === 'application/x-zip-compressed' ||
        declaredMime ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    ) {
      resolvedMime =
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }

    if (!ALLOWED_MIME_TYPES.has(resolvedMime)) {
      throw new BadRequestException(
        `Invalid or disallowed file content type (${resolvedMime || 'unknown'}).`,
      );
    }

    const baseName = path
      .basename(originalName, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 64);

    return {
      mimeType: resolvedMime,
      ext,
      safeName: `${baseName || 'document'}${ext}`,
    };
  }

  async uploadPrivateObject(params: {
    userId: string;
    folder: string;
    buffer: Buffer;
    originalName: string;
    declaredMime?: string;
  }): Promise<{
    objectKey: string;
    mimeType: string;
    size: number;
    safeName: string;
  }> {
    const { mimeType, safeName } = await this.validateUpload(
      params.buffer,
      params.originalName,
      params.declaredMime,
    );

    const safeFolder = params.folder.replace(/[^a-zA-Z0-9_-]/g, '');
    const objectKey = `users/${params.userId}/${safeFolder}/${randomUUID()}-${safeName}`;

    try {
      await this.ensurePrivateBucket();
      await this.client.putObject(
        this.bucket,
        objectKey,
        params.buffer,
        params.buffer.length,
        {
          'Content-Type': mimeType,
        },
      );
      return {
        objectKey,
        mimeType,
        size: params.buffer.length,
        safeName,
      };
    } catch (err) {
      this.logger.error(
        `Failed to upload object ${objectKey}: ${err instanceof Error ? err.message : String(err)}`,
        undefined,
        'StorageService',
      );
      throw new InternalServerErrorException('Document storage error');
    }
  }

  async getPrivateObjectStream(objectKey: string): Promise<Readable> {
    return this.client.getObject(this.bucket, objectKey);
  }

  async getPresignedDownloadUrl(
    objectKey: string,
    expirySeconds = 300,
  ): Promise<string> {
    return this.client.presignedGetObject(this.bucket, objectKey, expirySeconds);
  }

  async deleteObject(objectKey: string): Promise<void> {
    await this.client.removeObject(this.bucket, objectKey);
  }

  /** Removes every file a user uploaded (all keys live under users/{userId}/). Returns the count. */
  async deleteUserObjects(userId: string): Promise<number> {
    const keys: string[] = [];
    const stream = this.client.listObjectsV2(this.bucket, `users/${userId}/`, true);
    for await (const obj of stream) {
      if (obj.name) keys.push(obj.name);
    }
    if (keys.length) await this.client.removeObjects(this.bucket, keys);
    return keys.length;
  }
}
