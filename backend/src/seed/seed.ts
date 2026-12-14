import {
  ROLE_DEFINITIONS,
  type ChildSex,
  type ChildStatus,
  type EmploymentType,
  type GuardianRelationship,
  type SponsorType,
  type WorkerStatus,
} from '@anlm/shared';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { env } from '../config/env';
import { connectDb, disconnectDb, getDb, newId } from '../db/client';
import {
  academicRecords,
  assignments,
  attendance,
  branches,
  childHistory,
  children,
  events,
  guardians,
  organizations,
  roles,
  schools,
  sponsors,
  sponsorships,
  systemSettings,
  users,
  workers,
} from '../db/schema';
import { ensureDeveloperProfile } from '../services/developer.service';
import { hashPassword } from '../utils/password';

interface DemoGuardian {
  name: string;
  relationship: GuardianRelationship;
  phone: string;
  occupation?: string;
  isPrimary?: boolean;
}

interface DemoChild {
  officialId: string;
  firstName: string;
  lastName: string;
  sex: ChildSex;
  dateOfBirth: string;
  district: string;
  sector: string;
  village: string;
  status: ChildStatus;
  estimatedBirthDate?: boolean;
  healthNotes?: string;
  notes?: string;
  archived?: boolean;
  guardians: DemoGuardian[];
}

/**
 * Fictional pilot records only. Every value below was invented for development
 * and contains no real child or guardian information.
 */
const DEMO_CHILDREN: DemoChild[] = [
  {
    officialId: 'BUG-2026-0001',
    firstName: 'Aline',
    lastName: 'Uwase',
    sex: 'female',
    dateOfBirth: '2014-03-12',
    district: 'Bugesera',
    sector: 'Rilima',
    village: 'Kigasa',
    status: 'active',
    guardians: [
      {
        name: 'Josiane Uwase',
        relationship: 'mother',
        phone: '+250788000101',
        occupation: 'Farmer',
        isPrimary: true,
      },
      { name: 'Emmanuel Uwase', relationship: 'father', phone: '+250788000102' },
    ],
  },
  {
    officialId: 'BUG-2026-0002',
    firstName: 'Eric',
    lastName: 'Nshimiyimana',
    sex: 'male',
    dateOfBirth: '2012-07-08',
    district: 'Bugesera',
    sector: 'Nyamata',
    village: 'Nyamata Town',
    status: 'active',
    guardians: [
      {
        name: 'Claudine Nyirahabimana',
        relationship: 'mother',
        phone: '+250788000103',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0003',
    firstName: 'Diane',
    lastName: 'Ingabire',
    sex: 'female',
    dateOfBirth: '2015-11-02',
    district: 'Bugesera',
    sector: 'Gashora',
    village: 'Muyange',
    status: 'active',
    guardians: [
      {
        name: 'Verena Mukandayisenga',
        relationship: 'grandparent',
        phone: '+250788000104',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0004',
    firstName: 'Patrick',
    lastName: 'Habimana',
    sex: 'male',
    dateOfBirth: '2011-01-25',
    district: 'Bugesera',
    sector: 'Ruhuha',
    village: 'Bihari',
    status: 'active',
    guardians: [
      {
        name: 'Jean Habimana',
        relationship: 'father',
        phone: '+250788000105',
        isPrimary: true,
      },
      { name: 'Alice Habimana', relationship: 'mother', phone: '+250788000106' },
    ],
  },
  {
    officialId: 'BUG-2026-0005',
    firstName: 'Sandrine',
    lastName: 'Mukeshimana',
    sex: 'female',
    dateOfBirth: '2016-05-19',
    district: 'Bugesera',
    sector: 'Mayange',
    village: 'Mayange',
    status: 'active',
    healthNotes: 'Mild seasonal asthma. Inhaler kept with the center nurse.',
    guardians: [
      {
        name: 'Chantal Mukeshimana',
        relationship: 'mother',
        phone: '+250788000107',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0006',
    firstName: 'Thierry',
    lastName: 'Bizimana',
    sex: 'male',
    dateOfBirth: '2013-09-30',
    district: 'Bugesera',
    sector: 'Rilima',
    village: 'Kigasa',
    status: 'active',
    guardians: [
      {
        name: 'Alice Uwimana',
        relationship: 'legal_guardian',
        phone: '+250788000108',
        occupation: 'Teacher',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0007',
    firstName: 'Gloria',
    lastName: 'Nyiraneza',
    sex: 'female',
    dateOfBirth: '2010-02-14',
    district: 'Bugesera',
    sector: 'Nyamata',
    village: 'Kanombe',
    status: 'active',
    guardians: [
      {
        name: 'Solange Nyiraneza',
        relationship: 'aunt_uncle',
        phone: '+250788000109',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0008',
    firstName: 'Samuel',
    lastName: 'Nkurunziza',
    sex: 'male',
    dateOfBirth: '2009-12-03',
    district: 'Bugesera',
    sector: 'Gashora',
    village: 'Gashora',
    status: 'active',
    notes: 'Guardian requested follow-up support with school materials.',
    guardians: [
      {
        name: 'Pierre Nkurunziza',
        relationship: 'father',
        phone: '+250788000110',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0009',
    firstName: 'Immaculee',
    lastName: 'Umutoni',
    sex: 'female',
    dateOfBirth: '2017-06-21',
    district: 'Bugesera',
    sector: 'Ruhuha',
    village: 'Ruhuha',
    status: 'active',
    guardians: [
      {
        name: 'Beatrice Umutoni',
        relationship: 'mother',
        phone: '+250788000111',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0010',
    firstName: 'Olivier',
    lastName: 'Rwema',
    sex: 'male',
    dateOfBirth: '2018-04-05',
    district: 'Bugesera',
    sector: 'Mayange',
    village: 'Mayange',
    status: 'active',
    estimatedBirthDate: true,
    guardians: [
      {
        name: 'Jean-Paul Rwema',
        relationship: 'father',
        phone: '+250788000112',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0011',
    firstName: 'Esther',
    lastName: 'Mutesi',
    sex: 'female',
    dateOfBirth: '2008-08-17',
    district: 'Bugesera',
    sector: 'Nyamata',
    village: 'Nyamata Town',
    status: 'graduated',
    guardians: [
      {
        name: 'Grace Mutesi',
        relationship: 'mother',
        phone: '+250788000113',
        isPrimary: true,
      },
    ],
  },
  {
    officialId: 'BUG-2026-0012',
    firstName: 'Fabrice',
    lastName: 'Ndayisaba',
    sex: 'male',
    dateOfBirth: '2015-10-11',
    district: 'Bugesera',
    sector: 'Rilima',
    village: 'Kigasa',
    status: 'inactive',
    archived: true,
    guardians: [
      {
        name: 'Esperance Ndayisaba',
        relationship: 'mother',
        phone: '+250788000114',
        isPrimary: true,
      },
    ],
  },
];

async function seedPilotChildren(orgId: string, branchId: string): Promise<void> {
  const db = getDb();
  const existingRows = await db
    .select({ total: count() })
    .from(children)
    .where(eq(children.organizationId, orgId));
  const existing = Number(existingRows[0]?.total ?? 0);
  if (existing > 0) {
    console.log(`Child records already present (${existing}); skipping pilot child seed.`);
    return;
  }

  for (const [index, demo] of DEMO_CHILDREN.entries()) {
    const registrationDate = new Date(Date.UTC(2026, 0, 6 + index * 7));
    const archivedAt = demo.archived ? new Date(Date.UTC(2026, 9, 2)) : null;
    const childId = newId();

    await db.insert(children).values({
      id: childId,
      organizationId: orgId,
      branchId,
      officialId: demo.officialId,
      firstName: demo.firstName,
      lastName: demo.lastName,
      sex: demo.sex,
      dateOfBirth: new Date(`${demo.dateOfBirth}T00:00:00.000Z`),
      estimatedBirthDate: demo.estimatedBirthDate ?? false,
      status: demo.status,
      registrationDate,
      district: demo.district,
      sector: demo.sector,
      village: demo.village,
      healthNotes: demo.healthNotes ?? null,
      notes: demo.notes ?? null,
      isArchived: demo.archived ?? false,
      archivedAt,
    });

    await db.insert(guardians).values(
      demo.guardians.map((guardian, guardianIndex) => ({
        id: newId(),
        organizationId: orgId,
        branchId,
        childId,
        name: guardian.name,
        relationship: guardian.relationship,
        phone: guardian.phone,
        occupation: guardian.occupation ?? null,
        isPrimary: guardian.isPrimary ?? guardianIndex === 0,
      })),
    );

    await db.insert(childHistory).values({
      id: newId(),
      organizationId: orgId,
      branchId,
      childId,
      type: 'created',
      title: 'Child registered',
      description: 'Fictional pilot record created by the development seed.',
      actorName: 'Development seed',
      occurredAt: registrationDate,
    });

    if (demo.archived) {
      await db.insert(childHistory).values({
        id: newId(),
        organizationId: orgId,
        branchId,
        childId,
        type: 'archived',
        title: 'Record archived',
        reason: 'Fictional archive sample used to test archived record handling.',
        actorName: 'Development seed',
        occurredAt: archivedAt ?? registrationDate,
      });
    }
  }

  console.log(`Pilot children ready: ${DEMO_CHILDREN.length} fictional records`);
}

interface DemoSponsor {
  name: string;
  type: SponsorType;
  contactPerson: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  notes?: string;
}

const DEMO_SPONSORS: DemoSponsor[] = [
  {
    name: 'Grace Community Church',
    type: 'church',
    contactPerson: 'Daniel Mwangi',
    email: 'partnerships@gracecommunity.example',
    phone: '+250788000201',
    city: 'Kigali',
    address: '12 Unity Avenue, Kigali',
    notes: 'Fictional pilot sponsor supporting primary school children.',
  },
  {
    name: 'The Rutledge Family',
    type: 'individual',
    contactPerson: 'Sarah Rutledge',
    email: 'rutledge.family@example.org',
    phone: '+1 512 555 0142',
    city: 'Austin',
    address: '78 Cedar Lane, Austin, Texas',
  },
  {
    name: 'Hope Bridge Partners',
    type: 'organization',
    contactPerson: 'Mireille Kamikazi',
    email: 'programs@hopebridge.example',
    phone: '+250788000203',
    city: 'Kigali',
    address: '4 Innovation Park, Kigali',
    notes: 'Fictional organization sponsoring secondary education.',
  },
  {
    name: 'Bugesera Craft Collective',
    type: 'corporate',
    contactPerson: 'Patrick Ndayambaje',
    email: 'community@bugeseracraft.example',
    phone: '+250788000204',
    city: 'Nyamata',
    address: 'Nyamata Market Road',
  },
];

interface DemoWorker {
  employeeCode: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  employmentType: EmploymentType;
  status: WorkerStatus;
  phone: string;
  email: string;
  startDate: string;
}

const DEMO_WORKERS: DemoWorker[] = [
  {
    employeeCode: 'BUG-W-001',
    firstName: 'Claudine',
    lastName: 'Mutoni',
    jobTitle: 'Child Development Officer',
    employmentType: 'full_time',
    status: 'active',
    phone: '+250788000301',
    email: 'claudine.mutoni@anlmnexus.example',
    startDate: '2024-02-05',
  },
  {
    employeeCode: 'BUG-W-002',
    firstName: 'Emmanuel',
    lastName: 'Nkurunziza',
    jobTitle: 'Mentor',
    employmentType: 'full_time',
    status: 'active',
    phone: '+250788000302',
    email: 'emmanuel.nkurunziza@anlmnexus.example',
    startDate: '2025-01-13',
  },
  {
    employeeCode: 'BUG-W-003',
    firstName: 'Solange',
    lastName: 'Uwingabire',
    jobTitle: 'Mentor',
    employmentType: 'part_time',
    status: 'active',
    phone: '+250788000303',
    email: 'solange.uwingabire@anlmnexus.example',
    startDate: '2025-04-21',
  },
  {
    employeeCode: 'BUG-W-004',
    firstName: 'Jean-Baptiste',
    lastName: 'Mugisha',
    jobTitle: 'Mentor',
    employmentType: 'volunteer',
    status: 'active',
    phone: '+250788000304',
    email: 'jeanbaptiste.mugisha@anlmnexus.example',
    startDate: '2025-09-08',
  },
];

async function seedPilotWorkforce(
  orgId: string,
  branchId: string,
  actorId: string,
): Promise<void> {
  const db = getDb();
  const sponsorCountRows = await db
    .select({ total: count() })
    .from(sponsors)
    .where(eq(sponsors.organizationId, orgId));
  const sponsorCount = Number(sponsorCountRows[0]?.total ?? 0);
  if (sponsorCount === 0) {
    await db.insert(sponsors).values(
      DEMO_SPONSORS.map((sponsor) => ({
        id: newId(),
        organizationId: orgId,
        branchId,
        name: sponsor.name,
        type: sponsor.type,
        status: 'active',
        contactPerson: sponsor.contactPerson,
        email: sponsor.email,
        phone: sponsor.phone,
        country: sponsor.type === 'individual' ? 'United States' : 'Rwanda',
        city: sponsor.city,
        address: sponsor.address,
        notes: sponsor.notes ?? null,
        createdBy: actorId,
      })),
    );
  }

  const workerCountRows = await db
    .select({ total: count() })
    .from(workers)
    .where(eq(workers.organizationId, orgId));
  const workerCount = Number(workerCountRows[0]?.total ?? 0);
  if (workerCount === 0) {
    await db.insert(workers).values(
      DEMO_WORKERS.map((worker) => ({
        id: newId(),
        organizationId: orgId,
        branchId,
        employeeCode: worker.employeeCode,
        firstName: worker.firstName,
        lastName: worker.lastName,
        phone: worker.phone,
        email: worker.email,
        jobTitle: worker.jobTitle,
        employmentType: worker.employmentType,
        status: worker.status,
        startDate: new Date(`${worker.startDate}T00:00:00.000Z`),
        createdBy: actorId,
      })),
    );
  }

  const childRows = await db
    .select({ id: children.id, officialId: children.officialId })
    .from(children)
    .where(
      and(
        eq(children.organizationId, orgId),
        inArray(
          children.officialId,
          DEMO_CHILDREN.map((child) => child.officialId),
        ),
      ),
    );
  const childByOfficialId = new Map(childRows.map((child) => [child.officialId, child.id]));

  const assignmentCountRows = await db
    .select({ total: count() })
    .from(assignments)
    .where(eq(assignments.organizationId, orgId));
  const assignmentCount = Number(assignmentCountRows[0]?.total ?? 0);
  if (assignmentCount === 0) {
    const workerRows = await db
      .select({ id: workers.id, employeeCode: workers.employeeCode })
      .from(workers)
      .where(eq(workers.organizationId, orgId));
    const workerByCode = new Map(workerRows.map((worker) => [worker.employeeCode, worker.id]));

    const plans: Array<{ code: string; officialIds: string[]; notes: string }> = [
      {
        code: 'BUG-W-002',
        officialIds: ['BUG-2026-0001', 'BUG-2026-0002', 'BUG-2026-0005'],
        notes: 'Fictional mentoring caseload for pilot reporting.',
      },
      {
        code: 'BUG-W-004',
        officialIds: ['BUG-2026-0003', 'BUG-2026-0007'],
        notes: 'Fictional volunteer mentoring caseload.',
      },
    ];

    const docs = plans.flatMap((plan) => {
      const workerId = workerByCode.get(plan.code);
      if (!workerId) return [];
      return plan.officialIds.flatMap((officialId, index) => {
        const childId = childByOfficialId.get(officialId);
        if (!childId) return [];
        return [
          {
            id: newId(),
            organizationId: orgId,
            branchId,
            workerId,
            childId,
            status: 'active' as const,
            assignedAt: new Date(Date.UTC(2026, 1, 2 + index)),
            assignedBy: actorId,
            assignedByName: 'Development seed',
            notes: plan.notes,
          },
        ];
      });
    });

    if (docs.length > 0) {
      await db.insert(assignments).values(docs);
    }
  }

  const sponsorshipCountRows = await db
    .select({ total: count() })
    .from(sponsorships)
    .where(eq(sponsorships.organizationId, orgId));
  const sponsorshipCount = Number(sponsorshipCountRows[0]?.total ?? 0);
  if (sponsorshipCount === 0) {
    const sponsorRows = await db
      .select({ id: sponsors.id, name: sponsors.name })
      .from(sponsors)
      .where(eq(sponsors.organizationId, orgId));
    const sponsorByName = new Map(sponsorRows.map((sponsor) => [sponsor.name, sponsor.id]));

    const plans: Array<{
      sponsor: string;
      officialId: string;
      startDate: string;
      status: 'active' | 'ended';
      endDate?: string;
      endedReason?: string;
    }> = [
      {
        sponsor: 'Grace Community Church',
        officialId: 'BUG-2026-0001',
        startDate: '2026-01-12',
        status: 'active',
      },
      {
        sponsor: 'The Rutledge Family',
        officialId: 'BUG-2026-0003',
        startDate: '2026-02-02',
        status: 'active',
      },
      {
        sponsor: 'Hope Bridge Partners',
        officialId: 'BUG-2026-0006',
        startDate: '2026-02-16',
        status: 'active',
      },
      {
        sponsor: 'Grace Community Church',
        officialId: 'BUG-2026-0009',
        startDate: '2026-03-02',
        status: 'active',
      },
      {
        sponsor: 'Bugesera Craft Collective',
        officialId: 'BUG-2026-0011',
        startDate: '2024-01-15',
        status: 'ended',
        endDate: '2026-06-30',
        endedReason: 'Sponsorship completed when the child graduated from the program.',
      },
    ];

    const docs = plans.flatMap((plan) => {
      const sponsorId = sponsorByName.get(plan.sponsor);
      const childId = childByOfficialId.get(plan.officialId);
      if (!sponsorId || !childId) return [];
      return [
        {
          id: newId(),
          organizationId: orgId,
          branchId,
          sponsorId,
          childId,
          status: plan.status,
          startDate: new Date(`${plan.startDate}T00:00:00.000Z`),
          endDate: plan.endDate ? new Date(`${plan.endDate}T00:00:00.000Z`) : null,
          endedReason: plan.endedReason ?? null,
          endedBy: plan.status === 'ended' ? actorId : null,
          createdBy: actorId,
        },
      ];
    });

    if (docs.length > 0) {
      await db.insert(sponsorships).values(docs);
    }
  }

  console.log(
    `Pilot workforce ready: ${DEMO_SPONSORS.length} sponsors, ${DEMO_WORKERS.length} workers`,
  );
}

/**
 * Idempotent bootstrap seed:
 * - organization
 * - pilot branch (Bugesera)
 * - system role catalog
 * - initial super administrator (password only set when the account is created)
 *
 * Operational demo data (children, staff, events) is seeded per module phase.
 */
interface DemoSchool {
  name: string;
  code: string;
  type: 'public' | 'private' | 'faith_based' | 'community' | 'other';
  location: string;
  sector: string;
  phone: string;
}

const DEMO_SCHOOLS: DemoSchool[] = [
  {
    name: 'Rilima Primary School',
    code: 'RIL-P',
    type: 'public',
    location: 'Rilima Center',
    sector: 'Rilima',
    phone: '+250788000401',
  },
  {
    name: 'Nyamata Secondary School',
    code: 'NYA-S',
    type: 'public',
    location: 'Nyamata Town',
    sector: 'Nyamata',
    phone: '+250788000402',
  },
  {
    name: 'Gashora Community School',
    code: 'GAS-C',
    type: 'community',
    location: 'Gashora',
    sector: 'Gashora',
    phone: '+250788000403',
  },
];

function defaultGrade(average: number): string {
  if (average >= 80) return 'A';
  if (average >= 70) return 'B';
  if (average >= 60) return 'C';
  if (average >= 50) return 'D';
  if (average >= 40) return 'E';
  return 'F';
}

function buildSubjects(marks: Array<[string, number, number]>) {
  const subjects = marks.map(([name, score, outOf]) => {
    const percent = Math.round((score / outOf) * 1000) / 10;
    return { name, marks: score, outOf, percent, grade: defaultGrade(percent) };
  });
  const average =
    Math.round(
      (subjects.reduce((sum, subject) => sum + subject.percent, 0) / subjects.length) * 10,
    ) / 10;
  return { subjects, average, grade: defaultGrade(average) };
}

async function seedPilotAcademics(
  orgId: string,
  branchId: string,
  actorId: string,
): Promise<void> {
  const db = getDb();
  const schoolCountRows = await db
    .select({ total: count() })
    .from(schools)
    .where(eq(schools.organizationId, orgId));
  const schoolCount = Number(schoolCountRows[0]?.total ?? 0);
  if (schoolCount === 0) {
    await db.insert(schools).values(
      DEMO_SCHOOLS.map((school) => ({
        id: newId(),
        organizationId: orgId,
        branchId,
        name: school.name,
        code: school.code,
        type: school.type,
        location: school.location,
        sector: school.sector,
        phone: school.phone,
        isActive: true,
        createdBy: actorId,
      })),
    );
  }

  const schoolRows = await db
    .select({ id: schools.id, code: schools.code })
    .from(schools)
    .where(eq(schools.organizationId, orgId));
  const schoolByCode = new Map(schoolRows.map((school) => [school.code, school.id]));

  const childRows = await db
    .select({ id: children.id, officialId: children.officialId, branchId: children.branchId })
    .from(children)
    .where(eq(children.organizationId, orgId))
    .orderBy(asc(children.officialId));

  const placements: Array<{ code: string; className: string }> = [
    { code: 'RIL-P', className: 'P4' },
    { code: 'NYA-S', className: 'S1' },
    { code: 'GAS-C', className: 'P4' },
    { code: 'RIL-P', className: 'P5' },
    { code: 'RIL-P', className: 'P4' },
    { code: 'NYA-S', className: 'S2' },
    { code: 'GAS-C', className: 'P5' },
    { code: 'RIL-P', className: 'P6' },
    { code: 'NYA-S', className: 'S1' },
    { code: 'GAS-C', className: 'P4' },
    { code: 'RIL-P', className: 'P5' },
    { code: 'NYA-S', className: 'S3' },
  ];

  const academicCountRows = await db
    .select({ total: count() })
    .from(academicRecords)
    .where(eq(academicRecords.organizationId, orgId));
  const academicCount = Number(academicCountRows[0]?.total ?? 0);
  if (academicCount === 0) {
    for (const [index, child] of childRows.entries()) {
      const placement = placements[index % placements.length];
      if (!placement) continue;
      const schoolId = schoolByCode.get(placement.code);
      if (!schoolId) continue;
      await db
        .update(children)
        .set({ schoolId, className: placement.className, academicYear: '2026' })
        .where(eq(children.id, child.id));
      if (index >= 8) continue;

      const base = 55 + (index % 5) * 6;
      const first = buildSubjects([
        ['English', Math.min(base + 8, 98), 100],
        ['Mathematics', Math.min(base + 3, 96), 100],
        ['Kinyarwanda', Math.min(base + 12, 99), 100],
      ]);
      await db.insert(academicRecords).values({
        id: newId(),
        organizationId: orgId,
        branchId: child.branchId,
        childId: child.id,
        schoolId,
        academicYear: '2026',
        term: 'term1',
        className: placement.className,
        ...first,
        teacherComment:
          index % 3 === 0
            ? 'Fictional comment: consistent participation and improved reading fluency.'
            : 'Fictional comment: steady progress; continue practising mathematics at home.',
        recordedBy: actorId,
        recordedByName: 'Development seed',
      });

      if (index < 5) {
        const second = buildSubjects([
          ['English', Math.min(base + 10, 99), 100],
          ['Mathematics', Math.min(base + 5, 98), 100],
          ['Kinyarwanda', Math.min(base + 13, 100), 100],
        ]);
        await db.insert(academicRecords).values({
          id: newId(),
          organizationId: orgId,
          branchId: child.branchId,
          childId: child.id,
          schoolId,
          academicYear: '2025',
          term: 'term3',
          className: placement.className,
          ...second,
          teacherComment: 'Fictional comment: strong end-of-year results.',
          recordedBy: actorId,
          recordedByName: 'Development seed',
        });
      }
    }
  }

  const settingRows = await db
    .select({ id: systemSettings.id })
    .from(systemSettings)
    .where(
      and(
        eq(systemSettings.organizationId, orgId),
        eq(systemSettings.key, 'academic_settings'),
      ),
    )
    .limit(1);
  if (!settingRows[0]) {
    await db.insert(systemSettings).values({
      id: newId(),
      organizationId: orgId,
      key: 'academic_settings',
      value: {
        gradingScale: [
          { min: 80, grade: 'A', remark: 'Excellent' },
          { min: 70, grade: 'B', remark: 'Very good' },
          { min: 60, grade: 'C', remark: 'Good' },
          { min: 50, grade: 'D', remark: 'Satisfactory' },
          { min: 40, grade: 'E', remark: 'Needs improvement' },
          { min: 0, grade: 'F', remark: 'Unsatisfactory' },
        ],
      },
      updatedBy: actorId,
    });
  }

  const eventCountRows = await db
    .select({ total: count() })
    .from(events)
    .where(eq(events.organizationId, orgId));
  const eventCount = Number(eventCountRows[0]?.total ?? 0);
  if (eventCount === 0) {
    await db.insert(events).values([
      {
        id: newId(),
        organizationId: orgId,
        branchId,
        title: 'February Center Day',
        type: 'center_day',
        date: new Date('2026-02-14T00:00:00.000Z'),
        startTime: '08:30',
        endTime: '13:00',
        location: 'Rilima community hall',
        notes: 'Fictional pilot event used for development testing.',
        status: 'completed',
        createdBy: actorId,
        createdByName: 'Development seed',
      },
      {
        id: newId(),
        organizationId: orgId,
        branchId,
        title: 'COMPASS workshop',
        type: 'compass',
        date: new Date('2026-03-07T00:00:00.000Z'),
        startTime: '09:00',
        endTime: '12:30',
        location: 'Nyamata youth center',
        notes: 'Fictional pilot workshop used for development testing.',
        status: 'completed',
        createdBy: actorId,
        createdByName: 'Development seed',
      },
      {
        id: newId(),
        organizationId: orgId,
        branchId,
        title: 'Community sports day',
        type: 'other',
        date: new Date('2026-04-18T00:00:00.000Z'),
        startTime: '14:00',
        endTime: '16:30',
        location: 'Gashora playground',
        notes: 'Fictional pilot event used for development testing.',
        status: 'scheduled',
        createdBy: actorId,
        createdByName: 'Development seed',
      },
    ]);
  }

  const attendanceCountRows = await db
    .select({ total: count() })
    .from(attendance)
    .where(eq(attendance.organizationId, orgId));
  const attendanceCount = Number(attendanceCountRows[0]?.total ?? 0);
  if (attendanceCount === 0) {
    const eventRows = await db
      .select({ id: events.id, date: events.date })
      .from(events)
      .where(eq(events.organizationId, orgId))
      .orderBy(asc(events.date));
    const centerDay = eventRows[0];
    const compass = eventRows[1];
    if (centerDay) {
      const centerDayRecords = childRows.flatMap((child, index) => {
        if (index > 9) return [];
        return [
          {
            id: newId(),
            organizationId: orgId,
            branchId,
            eventId: centerDay.id,
            childId: child.id,
            status: index === 2 || index === 7 ? 'absent' : 'present',
            checkInAt: new Date(
              `2026-02-14T${index === 2 || index === 7 ? '08' : '08'}:${String(10 + index).padStart(2, '0')}:00.000Z`,
            ),
            recordedBy: actorId,
            recordedByName: 'Development seed',
            method: 'id_lookup',
            notes: null,
          },
        ];
      });
      if (centerDayRecords.length > 0) {
        await db.insert(attendance).values(centerDayRecords);
      }
    }
    if (compass) {
      const compassRecords = childRows.slice(0, 8).map((child, index) => ({
        id: newId(),
        organizationId: orgId,
        branchId,
        eventId: compass.id,
        childId: child.id,
        status: index === 5 ? 'absent' : 'present',
        checkInAt: new Date(`2026-03-07T09:${String(5 + index).padStart(2, '0')}:00.000Z`),
        recordedBy: actorId,
        recordedByName: 'Development seed',
        method: 'id_lookup',
        notes: null,
      }));
      if (compassRecords.length > 0) {
        await db.insert(attendance).values(compassRecords);
      }
    }
  }

  console.log(
    `Pilot academics ready: ${DEMO_SCHOOLS.length} schools, academic records, events and attendance`,
  );
}

async function seed(): Promise<void> {
  await connectDb();
  const db = getDb();

  const orgRows = await db
    .select()
    .from(organizations)
    .orderBy(asc(organizations.createdAt))
    .limit(1);
  let org = orgRows[0];
  if (!org) {
    const createdRows = await db
      .insert(organizations)
      .values({
        id: newId(),
        name: 'Africa New Life Ministries',
        shortName: 'ANLM',
        country: 'Rwanda',
        timezone: 'Africa/Kigali',
      })
      .returning();
    org = createdRows[0];
    if (!org) throw new Error('Organization was not created');
    console.log(`Organization created: ${org.name}`);
  }

  const branchRows = await db
    .select()
    .from(branches)
    .where(and(eq(branches.organizationId, org.id), eq(branches.code, 'BUG')))
    .limit(1);
  let branch = branchRows[0];
  if (!branch) {
    const createdRows = await db
      .insert(branches)
      .values({
        id: newId(),
        organizationId: org.id,
        name: 'Bugesera',
        code: 'BUG',
        timezone: 'Africa/Kigali',
        isActive: true,
      })
      .returning();
    branch = createdRows[0];
    if (!branch) throw new Error('Pilot branch was not created');
  }
  console.log(`Pilot branch ready: ${branch.name} (${branch.code})`);

  for (const def of ROLE_DEFINITIONS) {
    const existingRows = await db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.organizationId, org.id), eq(roles.key, def.key)))
      .limit(1);
    const existingRole = existingRows[0];
    if (existingRole) {
      await db
        .update(roles)
        .set({
          name: def.name,
          description: def.description,
          scope: def.scope,
          permissions: def.permissions,
          isSystem: true,
          isActive: true,
        })
        .where(eq(roles.id, existingRole.id));
    } else {
      await db.insert(roles).values({
        id: newId(),
        organizationId: org.id,
        key: def.key,
        name: def.name,
        description: def.description,
        scope: def.scope,
        permissions: def.permissions,
        isSystem: true,
        isActive: true,
      });
    }
  }
  console.log(`Roles ready: ${ROLE_DEFINITIONS.length}`);

  const adminRoleRows = await db
    .select()
    .from(roles)
    .where(and(eq(roles.organizationId, org.id), eq(roles.key, 'super_admin')))
    .limit(1);
  const adminRole = adminRoleRows[0];
  if (!adminRole) throw new Error('super_admin role was not seeded');

  const email = env.SEED_ADMIN_EMAIL.toLowerCase();
  const existingAdminRows = await db.select().from(users).where(eq(users.email, email)).limit(1);

  let adminUser = existingAdminRows[0];
  if (!adminUser) {
    const createdRows = await db
      .insert(users)
      .values({
        id: newId(),
        organizationId: org.id,
        name: env.SEED_ADMIN_NAME,
        email,
        passwordHash: await hashPassword(env.SEED_ADMIN_PASSWORD),
        roleId: adminRole.id,
        branchIds: [branch.id],
        isActive: true,
        mustChangePassword: false,
      })
      .returning();
    adminUser = createdRows[0];
    if (!adminUser) throw new Error('Super administrator was not created');
    console.log(`Super administrator created: ${email}`);
    console.log('Sign in with SEED_ADMIN_PASSWORD from the server environment.');
  } else {
    const passwordHash = await hashPassword(env.SEED_ADMIN_PASSWORD);
    await db
      .update(users)
      .set({
        passwordHash,
        isActive: true,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      })
      .where(eq(users.id, adminUser.id));
    console.log(`Super administrator verified and password synchronized: ${email}`);
  }

  if (env.SEED_BRANCH_ADMIN_EMAIL && env.SEED_BRANCH_ADMIN_PASSWORD) {
    const branchAdminRoleRows = await db
      .select()
      .from(roles)
      .where(and(eq(roles.organizationId, org.id), eq(roles.key, 'branch_admin')))
      .limit(1);
    const branchAdminRole = branchAdminRoleRows[0];
    if (!branchAdminRole) throw new Error('branch_admin role was not seeded');

    const branchAdminEmail = env.SEED_BRANCH_ADMIN_EMAIL.toLowerCase();
    const existingBranchAdminRows = await db
      .select()
      .from(users)
      .where(eq(users.email, branchAdminEmail))
      .limit(1);
    const existingBranchAdmin = existingBranchAdminRows[0];
    if (!existingBranchAdmin) {
      await db.insert(users).values({
        id: newId(),
        organizationId: org.id,
        name: env.SEED_BRANCH_ADMIN_NAME ?? 'Branch Administrator',
        email: branchAdminEmail,
        passwordHash: await hashPassword(env.SEED_BRANCH_ADMIN_PASSWORD),
        roleId: branchAdminRole.id,
        branchIds: [branch.id],
        isActive: true,
        mustChangePassword: false,
      });
      console.log(`Branch administrator created: ${branchAdminEmail}`);
    } else {
      const passwordHash = await hashPassword(env.SEED_BRANCH_ADMIN_PASSWORD);
      await db
        .update(users)
        .set({
          passwordHash,
          isActive: true,
          mustChangePassword: false,
          passwordChangedAt: new Date(),
        })
        .where(eq(users.id, existingBranchAdmin.id));
      console.log(`Branch administrator verified and password synchronized: ${branchAdminEmail}`);
    }
  }

  await seedPilotChildren(org.id, branch.id);
  await seedPilotWorkforce(org.id, branch.id, adminUser.id);
  await seedPilotAcademics(org.id, branch.id, adminUser.id);
  await ensureDeveloperProfile();
  console.log('Developer profile ready.');

  console.log('Seed complete.');
  await disconnectDb();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDb().catch(() => undefined);
  process.exit(1);
});
