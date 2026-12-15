import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { useBranches, useMyOrganizations, useThemes } from '@/api/hooks';
import type { Branch, BranchRole, Media, Member, Series, Teaching } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { useT } from '@/i18n';
import { fullName } from '@/utils/format';
import { buildTree, flattenTree, subtreeIds } from '@/utils/tree';

export const PUBLISHER_ROLES: BranchRole[] = ['ORG_ADMIN', 'BRANCH_ADMIN', 'PREACHER'];

/** Branches où je peux publier (rôle direct ou hérité d'une branche parente). */
export function usePublishableBranches(orgId: string) {
  const mine = useMyOrganizations();
  const branches = useBranches(orgId);
  const tree = flattenTree(buildTree(branches.data ?? []));
  const roleBranchIds = (mine.data?.find((m) => m.id === orgId)?.roles ?? []).filter((r) => PUBLISHER_ROLES.includes(r.role)).map((r) => r.branchId);
  const publishable = tree.filter((b) => b.isActive && roleBranchIds.some((id) => subtreeIds(tree.find((x) => x.id === id) ?? b).includes(b.id)));
  return { publishable, loading: mine.isLoading || branches.isLoading };
}

/**
 * Tout ce dont le formulaire a besoin pour une branche : mes rôles, ses séries et podcasts,
 * les prédicateurs possibles et les thèmes.
 */
export function useTeachingData(branchId: string | null, teaching?: Teaching) {
  const { user } = useAuth();
  const { t } = useT();
  const branch = useQuery({ queryKey: ['branches', branchId], queryFn: () => api.get<Branch>(`/branches/${branchId}`), enabled: Boolean(branchId) });
  const myRoles = branch.data?.myRoles ?? [];
  const isManager = myRoles.includes('ORG_ADMIN') || myRoles.includes('BRANCH_ADMIN');
  const series = useQuery({ queryKey: ['branches', branchId, 'series'], queryFn: () => api.get<Series[]>(`/branches/${branchId}/series`), enabled: Boolean(branchId) });
  const members = useQuery({
    queryKey: ['branches', branchId, 'members'],
    queryFn: () => api.get<Member[]>(`/branches/${branchId}/members`),
    enabled: Boolean(branchId) && isManager,
  });
  const themes = useThemes();

  // Prédicateurs possibles : moi, et les membres de la branche qui peuvent publier
  const preacherOptions = [
    ...(user ? [{ value: user.id, label: t('teachingForm.me', { name: fullName(user) }) }] : []),
    ...(members.data ?? []).filter((m) => PUBLISHER_ROLES.includes(m.role) && m.user.id !== user?.id).map((m) => ({ value: m.user.id, label: fullName(m.user) })),
    ...(teaching && teaching.preacherId !== user?.id && !members.data?.some((m) => m.user.id === teaching.preacherId)
      ? [{ value: teaching.preacherId, label: fullName(teaching.preacher) }]
      : []),
  ].filter((o, i, all) => all.findIndex((x) => x.value === o.value) === i);
  const extraThemes = (teaching?.themes ?? []).filter((th) => !themes.data?.some((x) => x.id === th.id)).map((th) => ({ ...th, name: t('teachingForm.themeDisabled', { name: th.name }) }));

  return { branch, isManager, series, members, themes, preacherOptions, extraThemes };
}

/** Fichier du message, suivi toutes les 3 s tant qu'il est en préparation. */
export const useMedia = (mediaId: string | null) =>
  useQuery({
    queryKey: ['media', mediaId],
    queryFn: () => api.get<Media>(`/media/${mediaId}`),
    enabled: Boolean(mediaId),
    refetchInterval: (q) => (q.state.data?.status === 'PROCESSING' || q.state.data?.status === 'UPLOADED' ? 3000 : false),
  });
