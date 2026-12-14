import { and, asc, count, eq, ilike, inArray, or } from 'drizzle-orm';
import {
  buildPaginated,
  paginationSkip,
  type Paginated,
  type SponsorDto,
  type SponsorInput,
  type SponsorStatus,
  type UpdateSponsorInput,
} from '@anlm/shared';
import { getDb, newId } from '../db/client';
import { sponsors, sponsorships, type BranchRow, type SponsorRow } from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { toSponsorDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { containsPattern } from '../utils/search';
import { recordAudit } from './audit.service';
import { ensureBranchInScope, loadBranchMap, requireBranchAccess } from './access.service';

export interface ListSponsorsQuery {
  page: number;
  pageSize: number;
  search?: string;
  status?: SponsorStatus;
  branchId?: string;
}

const nullable = (value: string | undefined): string | null | undefined =>
  value === undefined ? undefined : value.trim() === '' ? null : value.trim();

function baseConditions(auth: AuthContext, branchId?: string) {
  const conditions = [eq(sponsors.organizationId, auth.organizationId)];
  if (auth.scope === 'branch') {
    conditions.push(inArray(sponsors.branchId, auth.branchIds));
  } else if (branchId) {
    ensureBranchInScope(auth, branchId);
    if (!isRecordId(branchId)) throw AppError.badRequest('Selected branch is invalid');
    conditions.push(eq(sponsors.branchId, branchId));
  }
  return conditions;
}

async function activeCounts(sponsorIds: string[]): Promise<Map<string, number>> {
  if (sponsorIds.length === 0) return new Map();
  const rows = await getDb()
    .select({ sponsorId: sponsorships.sponsorId, total: count() })
    .from(sponsorships)
    .where(
      and(inArray(sponsorships.sponsorId, sponsorIds), eq(sponsorships.status, 'active')),
    )
    .groupBy(sponsorships.sponsorId);
  return new Map(rows.map((row) => [row.sponsorId, Number(row.total)]));
}

async function activeSponsorshipCount(sponsorId: string): Promise<number> {
  const rows = await getDb()
    .select({ total: count() })
    .from(sponsorships)
    .where(and(eq(sponsorships.sponsorId, sponsorId), eq(sponsorships.status, 'active')));
  return Number(rows[0]?.total ?? 0);
}

async function loadSponsor(auth: AuthContext, sponsorId: string): Promise<SponsorRow> {
  if (!isRecordId(sponsorId)) throw AppError.notFound('Sponsor not found');
  const rows = await getDb()
    .select()
    .from(sponsors)
    .where(and(eq(sponsors.id, sponsorId), eq(sponsors.organizationId, auth.organizationId)))
    .limit(1);
  const sponsor = rows[0];
  if (!sponsor) throw AppError.notFound('Sponsor not found');
  ensureBranchInScope(auth, sponsor.branchId);
  return sponsor;
}

async function requireBranch(auth: AuthContext, branchId: string): Promise<BranchRow> {
  return requireBranchAccess(auth, branchId);
}

export async function listSponsors(
  auth: AuthContext,
  query: ListSponsorsQuery,
): Promise<Paginated<SponsorDto>> {
  const db = getDb();
  const conditions = baseConditions(auth, query.branchId);

  if (query.status) conditions.push(eq(sponsors.status, query.status));
  if (query.search) {
    const pattern = containsPattern(query.search);
    conditions.push(
      or(
        ilike(sponsors.name, pattern),
        ilike(sponsors.contactPerson, pattern),
        ilike(sponsors.email, pattern),
        ilike(sponsors.phone, pattern),
        ilike(sponsors.city, pattern),
      )!,
    );
  }

  const where = and(...conditions);

  const [sponsorRows, totalRows] = await Promise.all([
    db
      .select()
      .from(sponsors)
      .where(where)
      .orderBy(asc(sponsors.name))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(sponsors).where(where),
  ]);

  const branchMap = await loadBranchMap(sponsorRows.map((sponsor) => sponsor.branchId));
  const counts = await activeCounts(sponsorRows.map((sponsor) => sponsor.id));

  const items: SponsorDto[] = [];
  for (const sponsor of sponsorRows) {
    const branch = branchMap.get(sponsor.branchId);
    if (!branch) continue;
    items.push(toSponsorDto(sponsor, branch, counts.get(sponsor.id) ?? 0));
  }

  return buildPaginated(items, Number(totalRows[0]?.total ?? 0), query.page, query.pageSize);
}

export async function getSponsor(auth: AuthContext, sponsorId: string): Promise<SponsorDto> {
  const sponsor = await loadSponsor(auth, sponsorId);
  const [branch, counts] = await Promise.all([
    loadBranchMap([sponsor.branchId]).then((map) => map.get(sponsor.branchId)),
    activeCounts([sponsor.id]),
  ]);
  if (!branch) throw AppError.notFound('Sponsor not found');
  return toSponsorDto(sponsor, branch, counts.get(sponsor.id) ?? 0);
}

export async function createSponsor(
  auth: AuthContext,
  input: SponsorInput,
): Promise<SponsorDto> {
  const branch = await requireBranch(auth, input.branchId);

  const rows = await getDb()
    .insert(sponsors)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: branch.id,
      name: input.name,
      type: input.type,
      status: input.status ?? 'active',
      contactPerson: nullable(input.contactPerson) ?? null,
      email: nullable(input.email) ?? null,
      phone: nullable(input.phone) ?? null,
      country: input.country,
      city: nullable(input.city) ?? null,
      address: nullable(input.address) ?? null,
      notes: nullable(input.notes) ?? null,
      createdBy: auth.userId,
    })
    .returning();

  const sponsor = rows[0];
  if (!sponsor) throw new Error('Could not create sponsor');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'sponsor.created',
    entityType: 'sponsor',
    entityId: sponsor.id,
    branchId: branch.id,
    metadata: { type: sponsor.type },
  });

  return toSponsorDto(sponsor, branch, 0);
}

export async function updateSponsor(
  auth: AuthContext,
  sponsorId: string,
  input: UpdateSponsorInput,
): Promise<SponsorDto> {
  const sponsor = await loadSponsor(auth, sponsorId);
  const db = getDb();

  let branch: BranchRow | undefined;
  if (input.branchId && input.branchId !== sponsor.branchId) {
    branch = await requireBranch(auth, input.branchId);
    const active = await activeSponsorshipCount(sponsor.id);
    if (active > 0) {
      throw AppError.conflict('End active sponsorships before moving this sponsor to another branch');
    }
  }

  if (input.status === 'inactive' && sponsor.status === 'active') {
    const active = await activeSponsorshipCount(sponsor.id);
    if (active > 0) {
      throw AppError.conflict('End active sponsorships before deactivating this sponsor');
    }
  }

  await db
    .update(sponsors)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.branchId !== undefined && branch ? { branchId: branch.id } : {}),
      ...(input.contactPerson !== undefined
        ? { contactPerson: nullable(input.contactPerson) }
        : {}),
      ...(input.email !== undefined ? { email: nullable(input.email) } : {}),
      ...(input.phone !== undefined ? { phone: nullable(input.phone) } : {}),
      ...(input.country !== undefined ? { country: input.country } : {}),
      ...(input.city !== undefined ? { city: nullable(input.city) } : {}),
      ...(input.address !== undefined ? { address: nullable(input.address) } : {}),
      ...(input.notes !== undefined ? { notes: nullable(input.notes) } : {}),
    })
    .where(eq(sponsors.id, sponsor.id));

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'sponsor.updated',
    entityType: 'sponsor',
    entityId: sponsor.id,
    branchId: branch?.id ?? sponsor.branchId,
    metadata: { fields: Object.keys(input) },
  });

  return getSponsor(auth, sponsorId);
}
