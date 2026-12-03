import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AtsProvider, CompanyBoard } from '@prisma/client';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { fetchBoard, NormalizedOffer } from './ats-sources';
import { CreateCompanyBoardDto } from './dto/jobs.dto';
import { JobsService } from './jobs.service';

export type BoardFetcher = (provider: AtsProvider, slug: string, company: string) => Promise<NormalizedOffer[]>;

/**
 * Watches company career pages through public ATS APIs (Greenhouse, Lever, Ashby):
 * fetch → normalize → dedupe → upsert → close postings that disappeared → re-match.
 */
@Injectable()
export class CompanyBoardsService {
  /** Overridable in tests; production uses the real HTTP fetcher. */
  fetcher: BoardFetcher = fetchBoard;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly logger: AppLoggerService,
  ) {}

  list() {
    return this.prisma.companyBoard.findMany({ orderBy: { name: 'asc' } });
  }

  /** Adds a board after checking it really exists, so typos fail loudly instead of scanning nothing. */
  async create(dto: CreateCompanyBoardDto) {
    const slug = dto.slug.trim().toLowerCase();
    const exists = await this.prisma.companyBoard.findUnique({
      where: { provider_slug: { provider: dto.provider, slug } },
    });
    if (exists) throw new ConflictException('This board is already watched');
    let count: number;
    try {
      count = (await this.fetcher(dto.provider, slug, dto.name.trim())).length;
    } catch (e) {
      throw new BadRequestException(`Board not reachable: ${e instanceof Error ? e.message : String(e)}`);
    }
    return this.prisma.companyBoard.create({
      data: { provider: dto.provider, slug, name: dto.name.trim(), lastStatus: 'VERIFIED', lastCount: count },
    });
  }

  async setActive(id: string, active: boolean) {
    await this.findOrThrow(id);
    return this.prisma.companyBoard.update({ where: { id }, data: { active } });
  }

  /** Removes the board and closes its open offers (matches stay visible as "closed"). */
  async remove(id: string) {
    const board = await this.findOrThrow(id);
    await this.closeMissing(board, []);
    await this.prisma.companyBoard.delete({ where: { id } });
  }

  /** Scans every active board, then re-runs matching once. Used by n8n (W5) and the admin "scan now" button. */
  async scanAll() {
    const boards = await this.prisma.companyBoard.findMany({ where: { active: true } });
    const stats = { boards: boards.length, failed: 0, upserted: 0, duplicates: 0, closed: 0 };
    const errors: string[] = [];

    for (const board of boards) {
      try {
        const r = await this.scanBoard(board);
        stats.upserted += r.upserted;
        stats.duplicates += r.duplicates;
        stats.closed += r.closed;
      } catch (e) {
        stats.failed += 1;
        const msg = e instanceof Error ? e.message : String(e);
        errors.push(`${board.name}: ${msg}`);
        await this.prisma.companyBoard.update({
          where: { id: board.id },
          data: { lastScanAt: new Date(), lastStatus: 'FAILED' },
        });
        this.logger.warn(`Company board scan failed (${board.provider}/${board.slug}): ${msg}`, 'CompanyBoards');
      }
    }

    const matching = boards.length > stats.failed ? await this.jobs.runMatching() : null;
    const status = stats.failed === 0 ? 'OK' : stats.failed < boards.length ? 'PARTIAL' : 'FAILED';
    await this.jobs.logRun({
      workflow: 'W5 company career pages',
      status,
      message: errors.length ? errors.join(' | ').slice(0, 1000) : `${stats.upserted} offers from ${boards.length} boards`,
      stats: { ...stats, matching },
    });
    return { status, ...stats, matching };
  }

  private async scanBoard(board: CompanyBoard) {
    const offers = await this.fetcher(board.provider, board.slug, board.name);
    const source = board.provider.toLowerCase();
    let upserted = 0;
    let duplicates = 0;

    for (const o of offers) {
      // shortcut: one lookup per offer; batch it if boards grow past a few thousand postings.
      const dup = await this.prisma.jobOffer.findFirst({
        where: {
          source: { not: source },
          closedAt: null,
          title: { equals: o.title, mode: 'insensitive' },
          company: { equals: o.company, mode: 'insensitive' },
          city: o.city ? { equals: o.city, mode: 'insensitive' } : null,
        },
        select: { id: true },
      });
      if (dup) {
        duplicates += 1;
        continue;
      }
      const data = {
        title: o.title,
        company: o.company,
        city: o.city,
        countryCode: o.countryCode,
        remote: o.remote,
        type: o.type,
        url: o.url,
        description: o.description,
        postedAt: o.postedAt,
        deadline: o.deadline,
        fetchedAt: new Date(),
        closedAt: null,
      };
      await this.prisma.jobOffer.upsert({
        where: { source_externalId: { source, externalId: o.externalId } },
        create: { source, externalId: o.externalId, ...data },
        update: data,
      });
      upserted += 1;
    }

    const closed = await this.closeMissing(board, offers.map((o) => o.externalId));
    await this.prisma.companyBoard.update({
      where: { id: board.id },
      data: { lastScanAt: new Date(), lastStatus: 'OK', lastCount: offers.length },
    });
    return { upserted, duplicates, closed };
  }

  /** Marks this board's open offers that are no longer published as closed. */
  private async closeMissing(board: CompanyBoard, stillOpen: string[]) {
    const { count } = await this.prisma.jobOffer.updateMany({
      where: {
        source: board.provider.toLowerCase(),
        externalId: { startsWith: `${board.slug}:`, notIn: stillOpen },
        closedAt: null,
      },
      data: { closedAt: new Date() },
    });
    return count;
  }

  private async findOrThrow(id: string) {
    const board = await this.prisma.companyBoard.findUnique({ where: { id } });
    if (!board) throw new NotFoundException('Company board not found');
    return board;
  }
}
