import { and, count, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import {
  buildPaginated,
  paginationSkip,
  type EndSponsorshipInput,
  type Paginated,
  type SponsorshipDto,
  type SponsorshipInput,
  type SponsorshipStatus,
} from '@anlm/shared';
import { getDb, newId } from '../db/client';
import {
  children,
  sponsors,
  sponsorships,
  type ChildRow,
  type SponsorRow,
  type SponsorshipRow,
} from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { toSponsorshipDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { containsPattern } from '../utils/search';
import { recordAudit } from './audit.service';
import { ensureBranchInScope, loadBranchMap } from './access.service';

export interface ListSponsorshipsQuery {
  page: number;
  pageSize: number;
  search?: string;
  status?: SponsorshipStatus;
  sponsorId?: string;
  childId?: string;
  branchId?: string;
}

async function loadSponsorship(auth: AuthContext, id: string): Promise<SponsorshipRow> {
  if (!isRecordId(id)) throw AppError.notFound('Sponsorship not found');
  const rows = await getDb()
    .select()
    .from(sponsorships)
    .where(and(eq(sponsorships.id, id), eq(sponsorships.organizationId, auth.organizationId)))
    .limit(1);
  const sponsorship = rows[0];
  if (!sponsorship) throw AppError.notFound('Sponsorship not found');
  ensureBranchInScope(auth, sponsorship.branchId);
  return sponsorship;
}

export async function listSponsorships(
  auth: AuthContext,
  query: ListSponsorshipsQuery,
): Promise<Paginated<SponsorshipDto>> {
  const db = getDb();
  const conditions = [eq(sponsorships.organizationId, auth.organizationId)];

  if (auth.scope === 'branch') {
    conditions.push(inArray(sponsorships.branchId, auth.branchIds));
  } else if (query.branchId) {
    if (!isRecordId(query.branchId)) {
      throw AppError.badRequest('Selected branch is invalid');
    }
    conditions.push(eq(sponsorships.branchId, query.branchId));
  }

  if (query.status) conditions.push(eq(sponsorships.status, query.status));
  if (query.sponsorId) {
    if (!isRecordId(query.sponsorId)) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
    conditions.push(eq(sponsorships.sponsorId, query.sponsorId));
  }
  if (query.childId) {
    if (!isRecordId(query.childId)) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
    conditions.push(eq(sponsorships.childId, query.childId));
  }

  if (query.search) {
    const pattern = containsPattern(query.search);
    const [sponsorRows, childRows] = await Promise.all([
      db
        .select({ id: sponsors.id })
        .from(sponsors)
        .where(
          and(eq(sponsors.organizationId, auth.organizationId), ilike(sponsors.name, pattern)),
        ),
      db
        .select({ id: children.id })
        .from(children)
        .where(
          and(
            eq(children.organizationId, auth.organizationId),
            or(
              ilike(children.officialId, pattern),
              ilike(children.firstName, pattern),
              ilike(children.lastName, pattern),
            )!,
          ),
        ),
    ]);
    if (sponsorRows.length === 0 && childRows.length === 0) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
    conditions.push(
      or(
        inArray(
          sponsorships.sponsorId,
          sponsorRows.map((row) => row.id),
        ),
        inArray(
          sponsorships.childId,
          childRows.map((row) => row.id),
        ),
      )!,
    );
  }

  const where = and(...conditions);

  const [sponsorshipRows, totalRows] = await Promise.all([
    db
      .select()
      .from(sponsorships)
      .where(where)
      .orderBy(desc(sponsorships.createdAt))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(sponsorships).where(where),
  ]);

  const [sponsorMap, childMap, branchMap] = await Promise.all([
    db
      .select({ id: sponsors.id, name: sponsors.name, status: sponsors.status })
      .from(sponsors)
      .where(
        inArray(
          sponsors.id,
          sponsorshipRows.map((row) => row.sponsorId),
        ),
      )
      .then((rows) => new Map(rows.map((row) => [row.id, row]))),
    db
      .select({
        id: children.id,
        officialId: children.officialId,
        firstName: children.firstName,
        lastName: children.lastName,
        status: children.status,
        isArchived: children.isArchived,
      })
      .from(children)
      .where(
        inArray(
          children.id,
          sponsorshipRows.map((row) => row.childId),
        ),
      )
      .then((rows) => new Map(rows.map((row) => [row.id, row]))),
    loadBranchMap(sponsorshipRows.map((row) => row.branchId)),
  ]);

  const items: SponsorshipDto[] = [];
  for (const sponsorship of sponsorshipRows) {
    const sponsor = sponsorMap.get(sponsorship.sponsorId);
    const child = childMap.get(sponsorship.childId);
    const branch = branchMap.get(sponsorship.branchId);
    if (!sponsor || !child || !branch) continue;
    items.push(toSponsorshipDto(sponsorship, sponsor, child, branch));
  }

  return buildPaginated(items, Number(totalRows[0]?.total ?? 0), query.page, query.pageSize);
}

export async function createSponsorship(
  auth: AuthContext,
  input: SponsorshipInput,
): Promise<SponsorshipDto> {
  if (!isRecordId(input.sponsorId)) throw AppError.badRequest('Select a valid sponsor');
  if (!isRecordId(input.childId)) throw AppError.badRequest('Select a valid child');

  const db = getDb();
  const [sponsorRows, childRows] = await Promise.all([
    db
      .select()
      .from(sponsors)
      .where(
        and(eq(sponsors.id, input.sponsorId), eq(sponsors.organizationId, auth.organizationId)),
      )
      .limit(1),
    db
      .select()
      .from(children)
      .where(
        and(eq(children.id, input.childId), eq(children.organizationId, auth.organizationId)),
      )
      .limit(1),
  ]);

  const sponsor: SponsorRow | undefined = sponsorRows[0];
  const child: ChildRow | undefined = childRows[0];

  if (!sponsor) throw AppError.notFound('Sponsor not found');
  if (!child) throw AppError.notFound('Child not found');
  ensureBranchInScope(auth, sponsor.branchId);
  ensureBranchInScope(auth, child.branchId);

  if (sponsor.status !== 'active') {
    throw AppError.badRequest('This sponsor is inactive. Reactivate the sponsor first.');
  }
  if (sponsor.branchId !== child.branchId) {
    throw AppError.badRequest('Sponsor and child must belong to the same branch');
  }
  if (child.isArchived) {
    throw AppError.badRequest('Archived child records cannot receive a new sponsorship');
  }
  if (child.status !== 'active') {
    throw AppError.badRequest('Only active children can receive a new sponsorship');
  }

  const existing = await db
    .select({ id: sponsorships.id })
    .from(sponsorships)
    .where(
      and(eq(sponsorships.childId, child.id), eq(sponsorships.status, 'active')),
    )
    .limit(1);
  if (existing.length > 0) {
    throw AppError.conflict('This child already has an active sponsorship');
  }

  const reference = input.reference?.trim() || null;
  if (reference) {
    const duplicate = await db
      .select({ id: sponsorships.id })
      .from(sponsorships)
      .where(
        and(
          eq(sponsorships.organizationId, auth.organizationId),
          eq(sponsorships.reference, reference),
        ),
      )
      .limit(1);
    if (duplicate.length > 0) {
      throw AppError.conflict('A sponsorship with this reference already exists');
    }
  }

  const rows = await db
    .insert(sponsorships)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: sponsor.branchId,
      sponsorId: sponsor.id,
      childId: child.id,
      status: 'active',
      startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : new Date(),
      reference,
      notes: input.notes?.trim() || null,
      createdBy: auth.userId,
    })
    .returning();

  const sponsorship = rows[0];
  if (!sponsorship) throw new Error('Could not create sponsorship');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'sponsorship.created',
    entityType: 'sponsorship',
    entityId: sponsorship.id,
    branchId: sponsor.branchId,
    metadata: { sponsorId: sponsor.id, childId: child.id },
  });

  const branch = (await loadBranchMap([sponsor.branchId])).get(sponsor.branchId);
  if (!branch) throw AppError.notFound('Branch not found');
  return toSponsorshipDto(sponsorship, sponsor, child, branch);
}

export async function endSponsorship(
  auth: AuthContext,
  sponsorshipId: string,
  input: EndSponsorshipInput,
): Promise<SponsorshipDto> {
  const sponsorship = await loadSponsorship(auth, sponsorshipId);
  if (sponsorship.status !== 'active') {
    throw AppError.conflict('This sponsorship has already ended');
  }

  const endDate = input.endDate ? new Date(`${input.endDate}T00:00:00.000Z`) : new Date();
  const startDay = new Date(sponsorship.startDate);
  startDay.setUTCHours(0, 0, 0, 0);
  if (endDate < startDay) {
    throw AppError.badRequest('End date cannot be before the sponsorship start date');
  }

  await getDb()
    .update(sponsorships)
    .set({
      status: 'ended',
      endDate,
      endedReason: input.reason?.trim() || null,
      endedBy: auth.userId,
    })
    .where(and(eq(sponsorships.id, sponsorship.id), eq(sponsorships.status, 'active')));

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'sponsorship.ended',
    entityType: 'sponsorship',
    entityId: sponsorship.id,
    branchId: sponsorship.branchId,
    metadata: { hasReason: Boolean(input.reason?.trim()) },
  });

  return getSponsorship(auth, sponsorshipId);
}

export async function getSponsorship(
  auth: AuthContext,
  sponsorshipId: string,
): Promise<SponsorshipDto> {
  const sponsorship = await loadSponsorship(auth, sponsorshipId);
  const db = getDb();
  const [sponsor, child, branch] = await Promise.all([
    db
      .select()
      .from(sponsors)
      .where(eq(sponsors.id, sponsorship.sponsorId))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select()
      .from(children)
      .where(eq(children.id, sponsorship.childId))
      .limit(1)
      .then((rows) => rows[0]),
    loadBranchMap([sponsorship.branchId]).then((map) => map.get(sponsorship.branchId)),
  ]);
  if (!sponsor || !child || !branch) throw AppError.notFound('Sponsorship not found');
  return toSponsorshipDto(sponsorship, sponsor, child, branch);
}
