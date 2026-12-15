import { PageHeader } from '@/components/PageHeader';
import { AdminTestimoniesList } from '@/components/testimonies/AdminTestimoniesList';

/** Super Admin : témoignages des fidèles dans tous les ministères. */
export function AdminTestimoniesPage() {
  return (
    <>
      <PageHeader
        title="Témoignages"
        description="Ce que les prédications ont changé pour les fidèles. Chaque église relit ses témoignages avant publication ; vous pouvez en masquer un (motif obligatoire) ou le réafficher."
      />
      <AdminTestimoniesList />
    </>
  );
}
