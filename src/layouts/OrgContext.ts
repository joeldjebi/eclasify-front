import { useOutletContext } from 'react-router';
import type { Organization } from '@/api/types';

export interface OrgContext {
  org: Organization;
}

/** Organisation courante du back-office (fournie par BackofficeLayout). */
export const useOrg = () => useOutletContext<OrgContext>();
