import { CommentModeration } from '@/components/CommentModeration';
import { PageHeader } from '@/components/PageHeader';

/** Super Admin : commentaires signalés dans tous les ministères. */
export function AdminCommentsPage() {
  return (
    <>
      <PageHeader
        title="Commentaires signalés"
        description="Signalements en attente dans tous les ministères. Trois signalements masquent automatiquement un commentaire jusqu’à vérification."
      />
      <CommentModeration path="/admin/comments" showOrganization teachingLink={(c) => `/admin/organizations/${c.organization.id}`} />
    </>
  );
}
