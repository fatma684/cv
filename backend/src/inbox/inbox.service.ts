import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailKind, FolderStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { ApplicationsService } from '../applications/applications.service';
import { PrismaService } from '../prisma/prisma.service';
import { classifyEmail, linkFolder, suggestReply } from './email-classifier';

/**
 * Recruiter emails the user forwards to a personal address. n8n (W6) reads the inbound
 * mailbox and posts each message here. We classify, link to an application, and suggest
 * a reply. We never read the user's own mailbox and never send email.
 */
@Injectable()
export class InboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly applications: ApplicationsService,
    private readonly config: ConfigService,
  ) {}

  private domain() {
    return this.config.get<string>('INBOUND_EMAIL_DOMAIN', 'in.careerpilot.app');
  }

  async address(userId: string) {
    const profile = await this.prisma.profile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Profile not found');
    let alias = profile.inboxAlias;
    if (!alias) {
      const first = profile.firstName.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 12) || 'me';
      alias = `${first}.${randomBytes(3).toString('hex')}`;
      await this.prisma.profile.update({ where: { userId }, data: { inboxAlias: alias } });
    }
    return { address: `${alias}@${this.domain()}` };
  }

  /** Called by n8n with a message from the inbound mailbox. Unknown aliases are ignored (404). */
  async receive(input: { to: string; from: string; subject: string; text: string }) {
    const alias = input.to.toLowerCase().match(/([a-z0-9._-]+)@/)?.[1];
    const profile = alias ? await this.prisma.profile.findUnique({ where: { inboxAlias: alias } }) : null;
    if (!profile) throw new NotFoundException('Unknown inbox address');
    const folders = await this.prisma.applicationFolder.findMany({ where: { userId: profile.userId }, select: { id: true, company: true } });
    const kind = classifyEmail(input.subject, input.text);
    const folder = linkFolder(folders, input.from, input.subject, input.text);
    return this.prisma.inboundEmail.create({
      data: {
        userId: profile.userId,
        fromAddr: input.from.slice(0, 300),
        subject: input.subject.slice(0, 300),
        body: input.text.slice(0, 20000),
        kind,
        folderId: folder?.id,
      },
      select: { id: true, kind: true, folderId: true },
    });
  }

  async list(userId: string) {
    const [emails, profile] = await Promise.all([
      this.prisma.inboundEmail.findMany({ where: { userId }, orderBy: { receivedAt: 'desc' }, take: 100 }),
      this.prisma.profile.findUnique({ where: { userId }, select: { firstName: true, lastName: true, preferredLocale: true } }),
    ]);
    const folderIds = emails.map((e) => e.folderId).filter((x): x is string => !!x);
    const folders = await this.prisma.applicationFolder.findMany({ where: { id: { in: folderIds } }, select: { id: true, title: true } });
    const titles = new Map(folders.map((f) => [f.id, f.title]));
    const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ');
    return emails.map((e) => ({ ...e, folderTitle: e.folderId ? titles.get(e.folderId) ?? null : null, reply: suggestReply(e.kind, profile?.preferredLocale ?? 'fr', name) }));
  }

  /** Applies what the email means to the linked application, once. */
  async act(userId: string, id: string) {
    const email = await this.prisma.inboundEmail.findFirst({ where: { id, userId } });
    if (!email) throw new NotFoundException('Email not found');
    if (email.folderId && !email.handled) {
      if (email.kind === EmailKind.INTERVIEW) await this.applications.update(userId, email.folderId, { status: FolderStatus.INTERVIEW });
      if (email.kind === EmailKind.REJECTION) await this.applications.update(userId, email.folderId, { status: FolderStatus.REJECTED });
      if (email.kind === EmailKind.RECEIVED) {
        await this.applications.update(userId, email.folderId, { status: FolderStatus.SUBMITTED, proof: `Confirmation email from ${email.fromAddr} (${email.receivedAt.toISOString().slice(0, 10)})` });
      }
      if (email.kind === EmailKind.DOCUMENTS) {
        await this.applications.addChecklistItem(userId, email.folderId, { title: `Requested by email: ${email.subject}`.slice(0, 160), description: email.body.slice(0, 500), isRequired: true });
      }
    }
    return this.prisma.inboundEmail.update({ where: { id: email.id }, data: { handled: true } });
  }
}
