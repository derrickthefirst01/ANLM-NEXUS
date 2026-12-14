import {
  CHILD_SEX_LABELS,
  CHILD_STATUS_LABELS,
  GUARDIAN_RELATIONSHIP_LABELS,
  type ChildSex,
  type ChildStatus,
  type GuardianRelationship,
} from '@anlm/shared';
import { Badge } from '@/components/ui/badge';

const STATUS_VARIANTS: Record<ChildStatus, 'success' | 'secondary' | 'warning' | 'maroon'> = {
  active: 'success',
  inactive: 'secondary',
  transferred: 'warning',
  graduated: 'maroon',
};

export function ChildStatusBadge({ status }: { status: ChildStatus }) {
  return <Badge variant={STATUS_VARIANTS[status]}>{CHILD_STATUS_LABELS[status]}</Badge>;
}

export function sexLabel(sex: ChildSex): string {
  return CHILD_SEX_LABELS[sex];
}

export function relationshipLabel(relationship: GuardianRelationship): string {
  return GUARDIAN_RELATIONSHIP_LABELS[relationship];
}
