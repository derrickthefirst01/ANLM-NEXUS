import {
  and,
  asc,
  count,
  eq,
  inArray,
} from 'drizzle-orm';
import type {
  BranchDto,
  CreateBranchInput,
  OrganizationDto,
  UpdateBranchInput,
  UpdateOrganizationInput,
} from '@anlm/shared';
import { getDb, newId } from '../db/client';
import { branches, children, organizations } from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { toBranchDto, toOrganizationDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { recordAudit } from './audit.service';

export async function getOrganization(auth: AuthContext): Promise<OrganizationDto> {
  const rows = await getDb()
    .select()
    .from(organizations)
    .where(eq(organizations.id, auth.organizationId))
    .limit(1);
  const org = rows[0];
  if (!org) throw AppError.notFound('Organization not found');
  return toOrganizationDto(org);
}

export async function updateOrganization(
  auth: AuthContext,
  input: UpdateOrganizationInput,
): Promise<OrganizationDto> {
  const rows = await getDb()
    .update(organizations)
    .set({
      name: input.name,
      shortName: input.shortName,
      email: input.email || null,
      phone: input.phone || null,
      website: input.website || null,
      address: input.address || null,
      country: input.country,
      timezone: input.timezone,
    })
    .where(eq(organizations.id, auth.organizationId))
    .returning();

  const updated = rows[0];
  if (!updated) throw AppError.notFound('Organization not found');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'organization.updated',
    entityType: 'organization',
    entityId: auth.organizationId,
    metadata: { fields: Object.keys(input) },
  });

  return toOrganizationDto(updated);
}

export async function listBranches(auth: AuthContext): Promise<BranchDto[]> {
  const db = getDb();
  const rows =
    auth.scope === 'branch'
      ? await db
          .select()
          .from(branches)
          .where(
            and(
              eq(branches.organizationId, auth.organizationId),
              inArray(branches.id, auth.branchIds),
            ),
          )
          .orderBy(asc(branches.name))
      : await db
          .select()
          .from(branches)
          .where(eq(branches.organizationId, auth.organizationId))
          .orderBy(asc(branches.name));
  return rows.map(toBranchDto);
}

export async function createBranch(
  auth: AuthContext,
  input: CreateBranchInput,
): Promise<BranchDto> {
  const db = getDb();
  const existing = await db
    .select({ id: branches.id })
    .from(branches)
    .where(
      and(eq(branches.organizationId, auth.organizationId), eq(branches.code, input.code)),
    )
    .limit(1);
  if (existing.length > 0) throw AppError.conflict('A branch with this code already exists');

  const rows = await db
    .insert(branches)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      name: input.name,
      code: input.code,
      address: input.address || null,
      phone: input.phone || null,
      email: input.email || null,
      timezone: input.timezone ?? 'Africa/Kigali',
      isActive: input.isActive ?? true,
    })
    .returning();

  const branch = rows[0];
  if (!branch) throw new Error('Could not create branch');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'branch.created',
    entityType: 'branch',
    entityId: branch.id,
    branchId: branch.id,
    metadata: { code: branch.code },
  });

  return toBranchDto(branch);
}

export async function updateBranch(
  auth: AuthContext,
  branchId: string,
  input: UpdateBranchInput,
): Promise<BranchDto> {
  if (!isRecordId(branchId)) throw AppError.notFound('Branch not found');

  const db = getDb();
  const existing = await db
    .select()
    .from(branches)
    .where(and(eq(branches.id, branchId), eq(branches.organizationId, auth.organizationId)))
    .limit(1);
  const branch = existing[0];
  if (!branch) throw AppError.notFound('Branch not found');

  if (input.isActive === false && branch.isActive) {
    const childRows = await db
      .select({ total: count() })
      .from(children)
      .where(
        and(
          eq(children.organizationId, auth.organizationId),
          eq(children.branchId, branch.id),
          eq(children.isArchived, false),
        ),
      );
    const childCount = Number(childRows[0]?.total ?? 0);
    if (childCount > 0) {
      throw AppError.conflict(
        `This branch still has ${childCount} active child record(s). Transfer them before deactivating the branch.`,
      );
    }
  }

  const rows = await db
    .update(branches)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.address !== undefined ? { address: input.address || null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
      ...(input.email !== undefined ? { email: input.email || null } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    })
    .where(eq(branches.id, branch.id))
    .returning();

  const updated = rows[0];
  if (!updated) throw AppError.notFound('Branch not found');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'branch.updated',
    entityType: 'branch',
    entityId: branch.id,
    branchId: branch.id,
    metadata: { fields: Object.keys(input), isActive: input.isActive },
  });

  return toBranchDto(updated);
}
