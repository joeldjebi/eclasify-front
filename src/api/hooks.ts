import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { Branch, MyOrganization, Organization, PublicCountry, PublicTheme } from './types';

/** Pays actifs (inscription, numéros de téléphone). */
export const useActiveCountries = () =>
  useQuery({
    queryKey: ['countries', 'active'],
    queryFn: () => api.get<PublicCountry[]>('/countries'),
    staleTime: 60 * 60_000,
  });

export const useMyOrganizations = () =>
  useQuery({
    queryKey: ['organizations', 'mine'],
    queryFn: () => api.get<MyOrganization[]>('/organizations/mine'),
  });

export const useOrganization = (orgId: string) =>
  useQuery({
    queryKey: ['organizations', orgId],
    queryFn: () => api.get<Organization>(`/organizations/${orgId}`),
  });

export const useBranches = (orgId: string) =>
  useQuery({
    queryKey: ['organizations', orgId, 'branches'],
    queryFn: () => api.get<Branch[]>(`/organizations/${orgId}/branches`),
  });

/** Thèmes de besoin actifs (sélection sur les enseignements). */
export const useThemes = () =>
  useQuery({
    queryKey: ['themes', 'public'],
    queryFn: () => api.get<PublicTheme[]>('/catalog/themes'),
    staleTime: 10 * 60_000,
  });
