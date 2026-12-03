import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../common/audit/audit.service';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { StorageService } from '../storage/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly logger: AppLoggerService,
    private readonly audit: AuditService,
  ) {}

  /** Everything we hold about the user, as JSON (right of access / portability). Secrets are excluded. */
  async exportData(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        profile: true,
        subscription: true,
        jobPreference: true,
        cvs: { include: { versions: true } },
        coverLetters: true,
        applicationFolders: {
          include: { country: true, trainingType: true, language: true, checklist: { include: { items: true } } },
        },
        documents: true,
        aiAnalyses: true,
        jobMatches: { include: { jobOffer: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    this.logger.log(`Data export by user ${userId}`, 'UsersService');
    await this.audit.log(userId, 'user.export', userId);
    return {
      exportedAt: new Date().toISOString(),
      note: 'Uploaded files are listed under documents; download each one from its application folder.',
      ...user,
    };
  }

  /** Permanently deletes the account, its rows (DB cascades) and its uploaded files. */
  async deleteAccount(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Password is incorrect');
    }
    if (user.role === Role.ADMIN) {
      const admins = await this.prisma.user.count({ where: { role: Role.ADMIN, isActive: true } });
      if (admins <= 1) throw new BadRequestException('The last administrator cannot delete their account');
    }
    // Files first: if storage fails the account still exists and the user can retry.
    const files = await this.storage.deleteUserObjects(userId);
    await this.prisma.user.delete({ where: { id: userId } });
    this.logger.log(`Account ${userId} deleted (${files} files removed)`, 'UsersService');
    await this.audit.log(null, 'user.delete', userId, { files });
  }

  async getProfile(userId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
            subscription: true,
          },
        },
      },
    });
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
    return profile;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const existing = await this.prisma.profile.findUnique({ where: { userId } });
    if (!existing) {
      throw new NotFoundException('Profile not found');
    }

    return this.prisma.profile.update({
      where: { userId },
      data: { ...dto, universityCode: dto.universityCode !== undefined ? dto.universityCode.trim().toUpperCase() || null : undefined },
    });
  }

  async listUsers(page = 1, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 100);
    const skip = (Math.max(page, 1) - 1) * take;

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          profile: {
            select: { firstName: true, lastName: true, preferredLocale: true },
          },
          subscription: {
            select: { plan: true, status: true, monthlyAiUsed: true, monthlyAiQuota: true },
          },
        },
      }),
      this.prisma.user.count(),
    ]);

    return { items, total, page, limit: take };
  }

  async updateUserRole(targetUserId: string, role: Role, actorId?: string) {
    await this.audit.log(actorId ?? null, 'admin.role', targetUserId, { role });
    const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: { role },
      select: { id: true, email: true, role: true, isActive: true },
    });
  }

  async updateUserStatus(targetUserId: string, isActive: boolean, actorId?: string) {
    await this.audit.log(actorId ?? null, isActive ? 'admin.activate' : 'admin.deactivate', targetUserId);
    const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        isActive,
        refreshTokenHash: isActive ? undefined : null,
      },
      select: { id: true, email: true, role: true, isActive: true },
    });
  }
}
