import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, HandCoins, Plus, Search, SquareArrowOutUpRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  SPONSORSHIP_STATUSES,
  SPONSORSHIP_STATUS_LABELS,
  SPONSOR_STATUSES,
  SPONSOR_STATUS_LABELS,
  SPONSOR_TYPE_LABELS,
  type SponsorshipStatus,
  type SponsorStatus,
} from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-context';
import { useBranches } from '@/features/organization/use-branches';
import { formatDateOnly } from '@/lib/format';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { EndSponsorshipDialog, SponsorDialog, SponsorshipDialog } from './sponsor-dialogs';
import {
  fetchSponsors,
  fetchSponsorships,
  sponsorListKey,
  sponsorshipListKey,
  type SponsorListParams,
  type SponsorshipListParams,
} from './sponsors-api';

const PAGE_SIZE = 20;

export function SponsorsPage() {
  const { can } = useAuth();
  const canReadSponsors = can('sponsors:read');
  const canWriteSponsors = can('sponsors:write');
  const canReadSponsorships = can('sponsorships:read');
  const canWriteSponsorships = can('sponsorships:write');
  const canReadChildren = can('children:read');
  const branchesQuery = useBranches(can('branches:read'));

  const [tab, setTab] = useState<'sponsors' | 'sponsorships'>(
    canReadSponsors ? 'sponsors' : 'sponsorships',
  );

  const [sponsorSearch, setSponsorSearch] = useState('');
  const [sponsorStatus, setSponsorStatus] = useState<SponsorStatus | ''>('');
  const [sponsorBranch, setSponsorBranch] = useState('');
  const [sponsorPage, setSponsorPage] = useState(1);

  const [sponsorshipSearch, setSponsorshipSearch] = useState('');
  const [sponsorshipStatus, setSponsorshipStatus] = useState<SponsorshipStatus | ''>('active');
  const [sponsorshipBranch, setSponsorshipBranch] = useState('');
  const [sponsorshipPage, setSponsorshipPage] = useState(1);

  const sponsorDebounced = useDebouncedValue(sponsorSearch.trim(), 300);
  const sponsorshipDebounced = useDebouncedValue(sponsorshipSearch.trim(), 300);

  useEffect(() => setSponsorPage(1), [sponsorDebounced, sponsorStatus, sponsorBranch]);
  useEffect(
    () => setSponsorshipPage(1),
    [sponsorshipDebounced, sponsorshipStatus, sponsorshipBranch],
  );

  const sponsorParams: SponsorListParams = {
    page: sponsorPage,
    pageSize: PAGE_SIZE,
    search: sponsorDebounced || undefined,
    status: sponsorStatus || undefined,
    branchId: sponsorBranch || undefined,
  };
  const sponsorsQuery = useQuery({
    queryKey: sponsorListKey(sponsorParams),
    queryFn: () => fetchSponsors(sponsorParams),
    enabled: canReadSponsors && tab === 'sponsors',
    placeholderData: keepPreviousData,
  });

  const sponsorshipParams: SponsorshipListParams = {
    page: sponsorshipPage,
    pageSize: PAGE_SIZE,
    search: sponsorshipDebounced || undefined,
    status: sponsorshipStatus || undefined,
    branchId: sponsorshipBranch || undefined,
  };
  const sponsorshipsQuery = useQuery({
    queryKey: sponsorshipListKey(sponsorshipParams),
    queryFn: () => fetchSponsorships(sponsorshipParams),
    enabled: canReadSponsorships && tab === 'sponsorships',
    placeholderData: keepPreviousData,
  });

  if (!canReadSponsors && !canReadSponsorships) {
    return (
      <div className="space-y-6">
        <PageHeader title="Sponsors & sponsorships" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view sponsor records.
        </Alert>
      </div>
    );
  }

  const branches = branchesQuery.data ?? [];
  const sponsorItems = sponsorsQuery.data?.items ?? [];
  const sponsorshipItems = sponsorshipsQuery.data?.items ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Partnerships"
        title="Sponsors & sponsorships"
        description="Manage sponsor relationships and keep each child’s active sponsorship current."
        actions={
          tab === 'sponsors' && canWriteSponsors ? (
            <SponsorDialog
              trigger={
                <Button>
                  <Plus />
                  Add sponsor
                </Button>
              }
            />
          ) : tab === 'sponsorships' && canWriteSponsorships ? (
            <SponsorshipDialog
              trigger={
                <Button>
                  <Plus />
                  Link sponsorship
                </Button>
              }
            />
          ) : null
        }
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as 'sponsors' | 'sponsorships')}>
        <TabsList>
          {canReadSponsors ? <TabsTrigger value="sponsors">Sponsors</TabsTrigger> : null}
          {canReadSponsorships ? (
            <TabsTrigger value="sponsorships">Sponsorships</TabsTrigger>
          ) : null}
        </TabsList>

        {canReadSponsors ? (
          <TabsContent value="sponsors">
            <Card>
              <CardContent className="space-y-4 p-4 sm:p-5">
                <div className="grid gap-3 md:grid-cols-[minmax(0,1.5fr)_repeat(2,minmax(0,1fr))]">
                  <div className="space-y-1.5">
                    <Label htmlFor="sponsor-search">Search</Label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <Input
                        id="sponsor-search"
                        value={sponsorSearch}
                        onChange={(event) => setSponsorSearch(event.target.value)}
                        placeholder="Name, contact, email or phone"
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sponsor-filter-branch">Branch</Label>
                    <Select
                      id="sponsor-filter-branch"
                      value={sponsorBranch}
                      onChange={(event) => setSponsorBranch(event.target.value)}
                    >
                      <option value="">All visible branches</option>
                      {branches.map((branch) => (
                        <option key={branch.id} value={branch.id}>
                          {branch.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sponsor-filter-status">Status</Label>
                    <Select
                      id="sponsor-filter-status"
                      value={sponsorStatus}
                      onChange={(event) =>
                        setSponsorStatus(event.target.value as SponsorStatus | '')
                      }
                    >
                      <option value="">All statuses</option>
                      {SPONSOR_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {SPONSOR_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {sponsorsQuery.isLoading ? (
                  <Skeleton className="h-48" />
                ) : sponsorItems.length === 0 ? (
                  <EmptyState
                    icon={HandCoins}
                    title="No sponsors found"
                    description="Add a sponsor to start recording partnerships for children."
                    action={
                      canWriteSponsors ? (
                        <SponsorDialog
                          trigger={
                            <Button size="sm">
                              <Plus />
                              Add sponsor
                            </Button>
                          }
                        />
                      ) : null
                    }
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sponsor</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Branch</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Active</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sponsorItems.map((sponsor) => (
                        <TableRow key={sponsor.id}>
                          <TableCell>
                            <p className="font-medium">{sponsor.name}</p>
                            <p className="text-xs text-muted-foreground">{sponsor.country}</p>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{SPONSOR_TYPE_LABELS[sponsor.type]}</Badge>
                          </TableCell>
                          <TableCell>{sponsor.branch.code}</TableCell>
                          <TableCell>
                            <p>{sponsor.contactPerson ?? '—'}</p>
                            <p className="text-xs text-muted-foreground">
                              {sponsor.email ?? sponsor.phone ?? ''}
                            </p>
                          </TableCell>
                          <TableCell>{sponsor.activeSponsorships}</TableCell>
                          <TableCell>
                            <Badge
                              variant={sponsor.status === 'active' ? 'success' : 'secondary'}
                            >
                              {SPONSOR_STATUS_LABELS[sponsor.status]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {canWriteSponsors ? (
                              <SponsorDialog
                                sponsor={sponsor}
                                trigger={
                                  <Button variant="ghost" size="sm">
                                    Edit
                                  </Button>
                                }
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}

                <Pagination
                  page={sponsorsQuery.data?.page ?? sponsorPage}
                  totalPages={sponsorsQuery.data?.totalPages ?? 0}
                  total={sponsorsQuery.data?.total ?? 0}
                  onChange={setSponsorPage}
                />
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        {canReadSponsorships ? (
          <TabsContent value="sponsorships">
            <Card>
              <CardContent className="space-y-4 p-4 sm:p-5">
                <div className="grid gap-3 md:grid-cols-[minmax(0,1.5fr)_repeat(2,minmax(0,1fr))]">
                  <div className="space-y-1.5">
                    <Label htmlFor="sponsorship-search">Search</Label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <Input
                        id="sponsorship-search"
                        value={sponsorshipSearch}
                        onChange={(event) => setSponsorshipSearch(event.target.value)}
                        placeholder="Sponsor or child name, official ID"
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sponsorship-filter-branch">Branch</Label>
                    <Select
                      id="sponsorship-filter-branch"
                      value={sponsorshipBranch}
                      onChange={(event) => setSponsorshipBranch(event.target.value)}
                    >
                      <option value="">All visible branches</option>
                      {branches.map((branch) => (
                        <option key={branch.id} value={branch.id}>
                          {branch.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sponsorship-filter-status">Status</Label>
                    <Select
                      id="sponsorship-filter-status"
                      value={sponsorshipStatus}
                      onChange={(event) =>
                        setSponsorshipStatus(event.target.value as SponsorshipStatus | '')
                      }
                    >
                      <option value="">All statuses</option>
                      {SPONSORSHIP_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {SPONSORSHIP_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {sponsorshipsQuery.isLoading ? (
                  <Skeleton className="h-48" />
                ) : sponsorshipItems.length === 0 ? (
                  <EmptyState
                    icon={HandCoins}
                    title="No sponsorships found"
                    description="Link an active sponsor to an active child to start a sponsorship."
                    action={
                      canWriteSponsorships ? (
                        <SponsorshipDialog
                          trigger={
                            <Button size="sm">
                              <Plus />
                              Link sponsorship
                            </Button>
                          }
                        />
                      ) : null
                    }
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sponsor</TableHead>
                        <TableHead>Child</TableHead>
                        <TableHead>Branch</TableHead>
                        <TableHead>Started</TableHead>
                        <TableHead>Ended</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sponsorshipItems.map((sponsorship) => (
                        <TableRow key={sponsorship.id}>
                          <TableCell className="font-medium">{sponsorship.sponsor.name}</TableCell>
                          <TableCell>
                            {canReadChildren ? (
                              <Link
                                to={`/children/${sponsorship.child.id}`}
                                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                              >
                                {sponsorship.child.officialId}
                                <SquareArrowOutUpRight className="h-3 w-3" />
                              </Link>
                            ) : (
                              <span>{sponsorship.child.officialId}</span>
                            )}
                            <p className="text-xs text-muted-foreground">
                              {sponsorship.child.firstName} {sponsorship.child.lastName}
                            </p>
                          </TableCell>
                          <TableCell>{sponsorship.branch.code}</TableCell>
                          <TableCell>{formatDateOnly(sponsorship.startDate)}</TableCell>
                          <TableCell>
                            {sponsorship.endDate ? formatDateOnly(sponsorship.endDate) : '—'}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={sponsorship.status === 'active' ? 'success' : 'secondary'}
                            >
                              {SPONSORSHIP_STATUS_LABELS[sponsorship.status]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {sponsorship.status === 'active' && canWriteSponsorships ? (
                              <EndSponsorshipDialog
                                sponsorship={sponsorship}
                                trigger={
                                  <Button variant="ghost" size="sm">
                                    End
                                  </Button>
                                }
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}

                <Pagination
                  page={sponsorshipsQuery.data?.page ?? sponsorshipPage}
                  totalPages={sponsorshipsQuery.data?.totalPages ?? 0}
                  total={sponsorshipsQuery.data?.total ?? 0}
                  onChange={setSponsorshipPage}
                />
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>
        {total === 0
          ? 'No records'
          : `Page ${page} of ${Math.max(totalPages, 1)} • ${total} record${total === 1 ? '' : 's'}`}
      </span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page <= 1}
        >
          <ChevronLeft />
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
        >
          Next
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
