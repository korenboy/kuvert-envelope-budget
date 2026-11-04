// Owned by agent A. Assign / un-assign / move money.
import type { AssignmentRepository } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

export function useAssignmentActions(): AssignmentRepository {
  return useData().assignments;
}
