import type { Branch } from '@/api/types';
import { t } from '@/i18n';

export interface BranchNode extends Branch {
  children: BranchNode[];
  depth: number;
}

/** Reconstruit l'arbre à partir de la liste à plat ; les racines sont les branches dont le parent n'est pas visible. */
export function buildTree(branches: Branch[]): BranchNode[] {
  const nodes = new Map<string, BranchNode>(branches.map((b) => [b.id, { ...b, children: [], depth: 0 }]));
  const roots: BranchNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const setDepth = (list: BranchNode[], depth: number) =>
    list.forEach((n) => {
      n.depth = depth;
      setDepth(n.children, depth + 1);
    });
  setDepth(roots, 0);
  return roots;
}

/** Liste à plat, dans l'ordre de l'arbre (pour les listes déroulantes). */
export function flattenTree(roots: BranchNode[]): BranchNode[] {
  return roots.flatMap((n) => [n, ...flattenTree(n.children)]);
}

/** Identifiants d'une branche et de toutes ses descendantes. */
export function subtreeIds(node: BranchNode): string[] {
  return [node.id, ...node.children.flatMap(subtreeIds)];
}

export const branchOptions = (branches: Branch[]) =>
  flattenTree(buildTree(branches)).map((b) => ({
    value: b.id,
    label: `${'— '.repeat(b.depth)}${b.name}${b.isActive ? '' : ` ${t('branches.disabledSuffix')}`}`,
  }));
