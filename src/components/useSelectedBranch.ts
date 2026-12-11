import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useBranches } from '@/api/hooks';
import { useOrg } from '@/layouts/OrgContext';

/** Branche sélectionnée, gardée dans l'URL (?branch=…) ; par défaut la première accessible. */
export function useSelectedBranch() {
  const { org } = useOrg();
  const branches = useBranches(org.id);
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get('branch');
  const valid = branches.data?.some((b) => b.id === fromUrl);
  const branchId = valid ? fromUrl : (branches.data?.[0]?.id ?? null);

  useEffect(() => {
    if (branchId && branchId !== fromUrl) {
      setParams((p) => {
        p.set('branch', branchId);
        return p;
      }, { replace: true });
    }
  }, [branchId, fromUrl, setParams]);

  const select = (id: string) =>
    setParams((p) => {
      p.set('branch', id);
      return p;
    });
  return { branchId, branches: branches.data ?? [], select, isLoading: branches.isLoading };
}
