import { Select } from '@mantine/core';
import { useBranches } from '@/api/hooks';
import { useOrg } from '@/layouts/OrgContext';
import { branchOptions } from '@/utils/tree';

export function BranchPicker({ value, onChange }: { value: string | null; onChange: (id: string) => void }) {
  const { org } = useOrg();
  const branches = useBranches(org.id);
  return (
    <Select
      label="Branche"
      w={280}
      data={branchOptions(branches.data ?? [])}
      value={value}
      onChange={(v) => v && onChange(v)}
      allowDeselect={false}
    />
  );
}
