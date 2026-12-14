import {
  DEVELOPER_PROFILE_DEFAULTS,
  type AcademicRecordDto,
  type AssignmentDto,
  type BranchDto,
  type ChildDto,
  type ChildGuardianDto,
  type ChildHistoryDto,
  type ChildListItemDto,
  type DeveloperPortfolioItem,
  type DeveloperProfileDto,
  type DeveloperServiceGroup,
  type DeveloperTeamMember,
  type DocumentDto,
  type OrganizationDto,
  type RoleDto,
  type SchoolDto,
  type SponsorDto,
  type SponsorshipDto,
  type UserDto,
  type WorkerDto,
} from '@anlm/shared';
import type {
  AcademicRecordRow,
  AssignmentRow,
  BranchRow,
  ChildHistoryRow,
  ChildRow,
  DeveloperProfileRow,
  DocumentRow,
  GuardianRow,
  OrganizationRow,
  RoleRow,
  SchoolRow,
  SponsorRow,
  SponsorshipRow,
  UserRow,
  WorkerRow,
} from '../db/schema';

const developerDefaults = DEVELOPER_PROFILE_DEFAULTS;

function teamFallback(): DeveloperTeamMember[] {
  return developerDefaults.team.map((member) => ({ ...member, focus: [...member.focus] }));
}

function portfolioFallback(): DeveloperPortfolioItem[] {
  return developerDefaults.portfolio.map((item) => ({ ...item }));
}

function serviceGroupsFallback(): DeveloperServiceGroup[] {
  return developerDefaults.serviceGroups.map((group) => ({ ...group, items: [...group.items] }));
}

export function toDeveloperProfileDto(profile: DeveloperProfileRow): DeveloperProfileDto {
  return {
    name: profile.name,
    role: profile.role,
    company: profile.company,
    tagline: profile.tagline ?? '',
    bio: profile.bio ?? '',
    email: profile.email,
    phone: profile.phone,
    whatsapp: profile.whatsapp,
    location: profile.location ?? '',
    website: profile.website ?? '',
    team: profile.team?.length
      ? profile.team.map((member) => ({ ...member, focus: member.focus ?? [] }))
      : teamFallback(),
    portfolio: profile.portfolio?.length
      ? profile.portfolio.map((item) => ({ ...item }))
      : portfolioFallback(),
    serviceGroups: profile.serviceGroups?.length
      ? profile.serviceGroups.map((group) => ({ ...group, items: group.items ?? [] }))
      : serviceGroupsFallback(),
    process: profile.process?.length ? [...profile.process] : [...developerDefaults.process],
    whyUs: profile.whyUs?.length ? [...profile.whyUs] : [...developerDefaults.whyUs],
    whatsappNumbers: profile.whatsappNumbers?.length
      ? [...profile.whatsappNumbers]
      : [...developerDefaults.whatsappNumbers],
    additionalPhones: profile.additionalPhones?.length
      ? [...profile.additionalPhones]
      : [...developerDefaults.additionalPhones],
    additionalEmails: profile.additionalEmails?.length
      ? [...profile.additionalEmails]
      : [...developerDefaults.additionalEmails],
    hasAvatar: Boolean(profile.avatarFileName),
    avatarUpdatedAt: profile.updatedAt ? new Date(profile.updatedAt).toISOString() : null,
    updatedAt: profile.updatedAt ? new Date(profile.updatedAt).toISOString() : null,
  };
}

export function toOrganizationDto(org: OrganizationRow): OrganizationDto {
  return {
    id: org.id,
    name: org.name,
    shortName: org.shortName,
    logoUrl: org.logoUrl ?? undefined,
    email: org.email ?? undefined,
    phone: org.phone ?? undefined,
    website: org.website ?? undefined,
    address: org.address ?? undefined,
    country: org.country,
    timezone: org.timezone,
  };
}

export function toBranchDto(branch: BranchRow): BranchDto {
  return {
    id: branch.id,
    name: branch.name,
    code: branch.code,
    address: branch.address ?? undefined,
    phone: branch.phone ?? undefined,
    email: branch.email ?? undefined,
    isActive: branch.isActive,
    timezone: branch.timezone,
  };
}

export function toRoleDto(role: RoleRow): RoleDto {
  return {
    id: role.id,
    key: role.key,
    name: role.name,
    description: role.description,
    scope: role.scope as RoleDto['scope'],
    permissions: role.permissions as RoleDto['permissions'],
    isSystem: role.isSystem,
    isActive: role.isActive,
  };
}

export function toUserDto(user: UserRow, role: RoleRow | undefined): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt ? new Date(user.lastLoginAt).toISOString() : undefined,
    role: {
      id: user.roleId,
      key: role?.key ?? 'unknown',
      name: role?.name ?? 'Unknown role',
      scope: (role?.scope ?? 'branch') as UserDto['role']['scope'],
    },
    branchIds: [...(user.branchIds ?? [])],
    permissionOverrides: (user.permissionOverrides ?? null) as UserDto['permissionOverrides'],
    createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : new Date(0).toISOString(),
  };
}

function dateOnly(value: Date | string): string {
  return new Date(value).toISOString().slice(0, 10);
}

export function toGuardianDto(guardian: GuardianRow): ChildGuardianDto {
  return {
    id: guardian.id,
    name: guardian.name,
    relationship: guardian.relationship as ChildGuardianDto['relationship'],
    phone: guardian.phone,
    altPhone: guardian.altPhone ?? undefined,
    email: guardian.email ?? undefined,
    nationalId: guardian.nationalId ?? undefined,
    occupation: guardian.occupation ?? undefined,
    address: guardian.address ?? undefined,
    isPrimary: guardian.isPrimary,
    notes: guardian.notes ?? undefined,
    createdAt: guardian.createdAt
      ? new Date(guardian.createdAt).toISOString()
      : new Date(0).toISOString(),
  };
}

export function toChildListItemDto(
  child: ChildRow,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'>,
  guardians: GuardianRow[],
  school?: { name: string; code: string },
): ChildListItemDto {
  const primary = guardians.find((guardian) => guardian.isPrimary) ?? guardians[0];
  return {
    id: child.id,
    officialId: child.officialId,
    firstName: child.firstName,
    lastName: child.lastName,
    otherNames: child.otherNames ?? undefined,
    sex: child.sex as ChildListItemDto['sex'],
    dateOfBirth: dateOnly(child.dateOfBirth),
    estimatedBirthDate: child.estimatedBirthDate,
    status: child.status as ChildListItemDto['status'],
    isArchived: child.isArchived,
    branch: { id: branch.id, name: branch.name, code: branch.code },
    registrationDate: dateOnly(child.registrationDate),
    primaryGuardian: primary
      ? {
          id: primary.id,
          name: primary.name,
          relationship: primary.relationship as NonNullable<
            ChildListItemDto['primaryGuardian']
          >['relationship'],
          phone: primary.phone,
        }
      : undefined,
    guardianCount: guardians.length,
    school:
      child.schoolId && school
        ? { id: child.schoolId, name: school.name, code: school.code }
        : undefined,
    className: child.className ?? undefined,
    academicYear: child.academicYear ?? undefined,
    createdAt: child.createdAt ? new Date(child.createdAt).toISOString() : new Date(0).toISOString(),
    updatedAt: child.updatedAt ? new Date(child.updatedAt).toISOString() : new Date(0).toISOString(),
  };
}

export function toChildDto(
  child: ChildRow,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'>,
  guardians: GuardianRow[],
  school?: { name: string; code: string },
): ChildDto {
  const { primaryGuardian: _primary, guardianCount: _count, ...base } = toChildListItemDto(
    child,
    branch,
    guardians,
    school,
  );
  return {
    ...base,
    district: child.district ?? undefined,
    sector: child.sector ?? undefined,
    cell: child.cell ?? undefined,
    village: child.village ?? undefined,
    address: child.address ?? undefined,
    healthNotes: child.healthNotes ?? undefined,
    notes: child.notes ?? undefined,
    archivedAt: child.archivedAt ? new Date(child.archivedAt).toISOString() : undefined,
    guardians: guardians.map(toGuardianDto),
  };
}

export function toChildHistoryDto(history: ChildHistoryRow): ChildHistoryDto {
  return {
    id: history.id,
    type: history.type as ChildHistoryDto['type'],
    title: history.title,
    description: history.description ?? undefined,
    reason: history.reason ?? undefined,
    changes: (history.changes ?? []).map((change) => ({
      field: change.field,
      label: change.label,
      from: change.from ?? undefined,
      to: change.to ?? undefined,
    })),
    actorName: history.actorName ?? undefined,
    occurredAt: new Date(history.occurredAt).toISOString(),
    createdAt: history.createdAt
      ? new Date(history.createdAt).toISOString()
      : new Date(history.occurredAt).toISOString(),
  };
}

export function toSponsorDto(
  sponsor: SponsorRow,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'>,
  activeSponsorships: number,
): SponsorDto {
  return {
    id: sponsor.id,
    name: sponsor.name,
    type: sponsor.type as SponsorDto['type'],
    status: sponsor.status as SponsorDto['status'],
    branch: { id: branch.id, name: branch.name, code: branch.code },
    contactPerson: sponsor.contactPerson ?? undefined,
    email: sponsor.email ?? undefined,
    phone: sponsor.phone ?? undefined,
    country: sponsor.country,
    city: sponsor.city ?? undefined,
    address: sponsor.address ?? undefined,
    notes: sponsor.notes ?? undefined,
    activeSponsorships,
    createdAt: sponsor.createdAt
      ? new Date(sponsor.createdAt).toISOString()
      : new Date(0).toISOString(),
    updatedAt: sponsor.updatedAt
      ? new Date(sponsor.updatedAt).toISOString()
      : new Date(0).toISOString(),
  };
}

export function toSponsorshipDto(
  sponsorship: SponsorshipRow,
  sponsor: Pick<SponsorRow, 'id' | 'name' | 'status'>,
  child: Pick<ChildRow, 'id' | 'officialId' | 'firstName' | 'lastName' | 'status' | 'isArchived'>,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'>,
): SponsorshipDto {
  return {
    id: sponsorship.id,
    sponsor: { id: sponsor.id, name: sponsor.name, status: sponsor.status as SponsorshipDto['sponsor']['status'] },
    child: {
      id: child.id,
      officialId: child.officialId,
      firstName: child.firstName,
      lastName: child.lastName,
      status: child.status as SponsorshipDto['child']['status'],
      isArchived: child.isArchived,
    },
    branch: { id: branch.id, name: branch.name, code: branch.code },
    status: sponsorship.status as SponsorshipDto['status'],
    startDate: dateOnly(sponsorship.startDate),
    endDate: sponsorship.endDate ? dateOnly(sponsorship.endDate) : undefined,
    reference: sponsorship.reference ?? undefined,
    notes: sponsorship.notes ?? undefined,
    endedReason: sponsorship.endedReason ?? undefined,
    createdAt: sponsorship.createdAt
      ? new Date(sponsorship.createdAt).toISOString()
      : new Date(0).toISOString(),
  };
}

export function toWorkerDto(
  worker: WorkerRow,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'>,
  activeAssignments: number,
  account?: { user: UserRow; role?: RoleRow },
): WorkerDto {
  return {
    id: worker.id,
    employeeCode: worker.employeeCode,
    firstName: worker.firstName,
    lastName: worker.lastName,
    fullName: `${worker.firstName} ${worker.lastName}`,
    branch: { id: branch.id, name: branch.name, code: branch.code },
    phone: worker.phone ?? undefined,
    email: worker.email ?? undefined,
    jobTitle: worker.jobTitle,
    employmentType: worker.employmentType as WorkerDto['employmentType'],
    status: worker.status as WorkerDto['status'],
    startDate: worker.startDate ? dateOnly(worker.startDate) : undefined,
    notes: worker.notes ?? undefined,
    account: account
      ? {
          userId: account.user.id,
          name: account.user.name,
          email: account.user.email,
          isActive: account.user.isActive,
          mustChangePassword: account.user.mustChangePassword,
          roleKey: account.role?.key,
          roleName: account.role?.name,
          customAccess: account.user.permissionOverrides != null,
        }
      : undefined,
    activeAssignments,
    createdAt: worker.createdAt
      ? new Date(worker.createdAt).toISOString()
      : new Date(0).toISOString(),
    updatedAt: worker.updatedAt
      ? new Date(worker.updatedAt).toISOString()
      : new Date(0).toISOString(),
  };
}

export function toSchoolDto(
  school: SchoolRow,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'>,
  childrenCount: number,
): SchoolDto {
  return {
    id: school.id,
    name: school.name,
    code: school.code,
    type: school.type as SchoolDto['type'],
    branch: { id: branch.id, name: branch.name, code: branch.code },
    location: school.location ?? undefined,
    sector: school.sector ?? undefined,
    phone: school.phone ?? undefined,
    email: school.email ?? undefined,
    contactPerson: school.contactPerson ?? undefined,
    notes: school.notes ?? undefined,
    isActive: school.isActive,
    childrenCount,
    createdAt: school.createdAt
      ? new Date(school.createdAt).toISOString()
      : new Date(0).toISOString(),
    updatedAt: school.updatedAt
      ? new Date(school.updatedAt).toISOString()
      : new Date(0).toISOString(),
  };
}

export function toAcademicRecordDto(
  record: AcademicRecordRow,
  child: Pick<ChildRow, 'id' | 'officialId' | 'firstName' | 'lastName' | 'status' | 'isArchived'>,
  school: Pick<SchoolRow, 'id' | 'name' | 'code'>,
): AcademicRecordDto {
  return {
    id: record.id,
    child: {
      id: child.id,
      officialId: child.officialId,
      firstName: child.firstName,
      lastName: child.lastName,
      status: child.status as AcademicRecordDto['child']['status'],
      isArchived: child.isArchived,
    },
    school: { id: school.id, name: school.name, code: school.code },
    academicYear: record.academicYear,
    term: record.term as AcademicRecordDto['term'],
    className: record.className,
    subjects: (record.subjects ?? []).map((subject) => ({
      name: subject.name,
      marks: subject.marks,
      outOf: subject.outOf,
      percent: subject.percent,
      grade: subject.grade,
    })),
    average: record.average,
    grade: record.grade,
    teacherComment: record.teacherComment ?? undefined,
    recordedByName: record.recordedByName ?? undefined,
    createdAt: record.createdAt
      ? new Date(record.createdAt).toISOString()
      : new Date(0).toISOString(),
    updatedAt: record.updatedAt
      ? new Date(record.updatedAt).toISOString()
      : new Date(0).toISOString(),
  };
}

export function toDocumentDto(
  document: DocumentRow,
  child: Pick<ChildRow, 'id' | 'officialId' | 'firstName' | 'lastName'>,
): DocumentDto {
  return {
    id: document.id,
    child: {
      id: child.id,
      officialId: child.officialId,
      firstName: child.firstName,
      lastName: child.lastName,
    },
    category: document.category as DocumentDto['category'],
    title: document.title,
    originalName: document.originalName,
    mimeType: document.mimeType,
    size: document.size,
    uploadedByName: document.uploadedByName ?? undefined,
    createdAt: document.createdAt
      ? new Date(document.createdAt).toISOString()
      : new Date(0).toISOString(),
  };
}

export function toAssignmentDto(
  assignment: AssignmentRow,
  worker: Pick<WorkerRow, 'id' | 'employeeCode' | 'firstName' | 'lastName' | 'status'>,
  child: Pick<ChildRow, 'id' | 'officialId' | 'firstName' | 'lastName' | 'status' | 'isArchived'>,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'>,
): AssignmentDto {
  return {
    id: assignment.id,
    worker: {
      id: worker.id,
      employeeCode: worker.employeeCode,
      fullName: `${worker.firstName} ${worker.lastName}`,
      status: worker.status as AssignmentDto['worker']['status'],
    },
    child: {
      id: child.id,
      officialId: child.officialId,
      firstName: child.firstName,
      lastName: child.lastName,
      status: child.status as AssignmentDto['child']['status'],
      isArchived: child.isArchived,
    },
    branch: { id: branch.id, name: branch.name, code: branch.code },
    status: assignment.status as AssignmentDto['status'],
    assignedAt: new Date(assignment.assignedAt).toISOString(),
    endedAt: assignment.endedAt ? new Date(assignment.endedAt).toISOString() : undefined,
    notes: assignment.notes ?? undefined,
    assignedByName: assignment.assignedByName ?? undefined,
    endedByName: assignment.endedByName ?? undefined,
    endedReason: assignment.endedReason ?? undefined,
  };
}
