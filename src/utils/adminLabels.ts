// Libellés de la console Super Admin (statuts, rôles, journal d'activité).
import type {
  AdminAccountStatus,
  AdminAuditEntry,
  AdminUserRole,
  DocumentStatus,
  DocumentType,
  NotVisibleReason,
} from '@/api/admin';
import { fullName } from '@/utils/format';

export const accountStatusLabels: Record<AdminAccountStatus, { label: string; color: string }> = {
  ACTIVE: { label: 'Actif', color: 'green' },
  SUSPENDED: { label: 'Suspendu', color: 'orange' },
  DELETION_SCHEDULED: { label: 'Suppression programmée', color: 'yellow' },
  DELETED: { label: 'Supprimé', color: 'gray' },
};

export const userRoleLabels: Record<AdminUserRole, string> = {
  BELIEVER: 'Fidèle',
  PREACHER: 'Prédicateur',
  ORG_STAFF: 'Équipe d’église',
  SUPER_ADMIN: 'Super Admin',
};

export const notVisibleReasonLabels: Record<NotVisibleReason, string> = {
  NOT_PUBLISHED: 'pas encore publié',
  SCHEDULED: 'publication programmée',
  HIDDEN_BY_ADMIN: 'masqué par Eclesify',
  MEDIA_NOT_READY: 'audio ou vidéo pas prêt',
  BRANCH_INACTIVE: 'branche désactivée',
  ORGANIZATION_NOT_VERIFIED: 'ministère non vérifié',
  FILM_REVIEW: 'premier film du ministère, à valider',
};

/** Pièces justificatives : nom et explication en mots simples. */
export const documentTypeLabels: Record<DocumentType, { label: string; help: string }> = {
  STATUTS: {
    label: 'Statuts du ministère',
    help: 'Le document qui décrit votre église ou votre association (souvent signé lors de sa création).',
  },
  RECEPISSE: {
    label: 'Récépissé de déclaration',
    help: 'Le papier remis par l’administration (ministère de l’Intérieur, préfecture…) qui prouve que votre église est déclarée.',
  },
  PIECE_IDENTITE_RESPONSABLE: {
    label: 'Pièce d’identité du responsable',
    help: 'Carte d’identité ou passeport du pasteur principal ou du responsable légal. Une photo nette suffit.',
  },
  AUTRE: {
    label: 'Autre document',
    help: 'Tout autre papier utile : attestation, courrier officiel, lettre de recommandation…',
  },
};

export const documentStatusLabels: Record<DocumentStatus | 'MISSING', { label: string; color: string }> = {
  MISSING: { label: 'À envoyer', color: 'gray' },
  PENDING: { label: 'En attente', color: 'blue' },
  ACCEPTED: { label: 'Accepté', color: 'green' },
  REJECTED: { label: 'À refaire', color: 'orange' },
};

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);

/** Phrase lisible pour une action du journal (« Marie Kouassi a masqué l’enseignement « … » »). */
export function describeAudit(e: AdminAuditEntry): string {
  const who = e.actor ? fullName(e.actor) : 'Le système';
  const target = e.entityLabel ? `« ${e.entityLabel} »` : '';
  const d = e.data ?? {};
  const status = str(d.status);
  const sentences: Record<string, string> = {
    'organization.create': `${who} a inscrit le ministère ${target}`,
    'organization.update': `${who} a modifié le ministère ${target}`,
    'organization.admin_update': `${who} a corrigé les informations du ministère ${target}`,
    'organization.verification':
      status === 'VERIFIED'
        ? `${who} a vérifié le ministère ${target}`
        : status === 'REJECTED'
          ? `${who} a refusé le ministère ${target}`
          : status === 'SUSPENDED'
            ? `${who} a suspendu le ministère ${target}`
            : `${who} a remis le ministère ${target} en attente`,
    'organization_document.upload': `${who} a envoyé une pièce justificative`,
    'organization_document.delete': `${who} a supprimé une pièce justificative`,
    'organization_document.review':
      status === 'ACCEPTED'
        ? `${who} a accepté une pièce justificative`
        : status === 'REJECTED'
          ? `${who} a demandé de refaire une pièce justificative`
          : `${who} a remis une pièce justificative en attente`,
    'branch.create': `${who} a créé la branche ${target}`,
    'branch.update': `${who} a modifié la branche ${target}`,
    'branch_role.create': `${who} a ajouté un membre d’équipe`,
    'branch_role.delete': `${who} a retiré un membre d’équipe`,
    'teaching.create': `${who} a créé l’enseignement ${target}`,
    'teaching.publish': `${who} a publié l’enseignement ${target}`,
    'teaching.submit': `${who} a soumis l’enseignement ${target} à validation`,
    'teaching.approve': `${who} a validé l’enseignement ${target}`,
    'teaching.reject': `${who} a refusé l’enseignement ${target}`,
    'teaching.archive': `${who} a archivé l’enseignement ${target}`,
    'teaching.comments_enable': `${who} a ouvert les commentaires de ${target}`,
    'teaching.comments_disable': `${who} a fermé les commentaires de ${target}`,
    'teaching.admin_hide': `${who} a masqué l’enseignement ${target} dans l’app`,
    'teaching.admin_unhide': `${who} a rétabli l’enseignement ${target} dans l’app`,
    'series.create': `${who} a créé la série ${target}`,
    'series.update': `${who} a modifié la série ${target}`,
    'series.delete': `${who} a supprimé une série`,
    'series.reorder': `${who} a réordonné les épisodes de ${target}`,
    'live.create': `${who} a ajouté le live ${target}`,
    'live.update': `${who} a modifié le live ${target}`,
    'live.start': `${who} a lancé le live ${target}`,
    'live.end': `${who} a terminé le live ${target}`,
    'live.delete': `${who} a retiré un live`,
    'live.admin_end': `${who} a terminé le live ${target} (Eclesify)`,
    'live.admin_hide': `${who} a masqué le live ${target} dans l’app`,
    'live.admin_unhide': `${who} a réaffiché le live ${target} dans l’app`,
    'live.approve': `${who} a validé le live ${target}`,
    'live.reject': `${who} a refusé le live ${target}`,
    'organization.live_trust_grant': `${who} a autorisé ${target} à publier ses lives sans validation`,
    'organization.live_trust_revoke': `${who} a rétabli la validation des lives de ${target}`,
    'comment.hide': `${who} a masqué un commentaire`,
    'comment.unhide': `${who} a réaffiché un commentaire`,
    'comment.pin': `${who} a épinglé un commentaire`,
    'comment.unpin': `${who} a désépinglé un commentaire`,
    'comment.dismiss': `${who} a ignoré les signalements d’un commentaire`,
    'comment.delete': `${who} a supprimé un commentaire`,
    'comment.auto_hide': 'Un commentaire a été masqué automatiquement après plusieurs signalements',
    'testimony.approve': `${who} a publié un témoignage`,
    'testimony.reject': `${who} a refusé un témoignage`,
    'testimony.admin_hide': `${who} a masqué un témoignage dans l’app`,
    'testimony.admin_unhide': `${who} a réaffiché un témoignage dans l’app`,
    'testimony.auto_hide': 'Un témoignage a été masqué automatiquement après plusieurs signalements',
    'media.delete': `${who} a supprimé le fichier ${target}`,
    'media.retry': `${who} a relancé la préparation de ${target}`,
    'country.create': `${who} a ajouté le pays ${target}`,
    'country.update': `${who} a modifié le pays ${target}`,
    'withdrawal.request': `${who} a demandé un retrait`,
    'withdrawal.cancel': `${who} a annulé une demande de retrait`,
    'withdrawal.approve': `${who} a approuvé une demande de retrait`,
    'withdrawal.reject': `${who} a refusé une demande de retrait`,
    'withdrawal.pay': `${who} a marqué un retrait comme payé`,
    'withdrawal.fail': `${who} a marqué un retrait en échec`,
    'payment_method.create': `${who} a ajouté un moyen de paiement`,
    'payment_method.update': `${who} a modifié un moyen de paiement`,
    'theme.create': `${who} a créé le thème ${target}`,
    'theme.update': `${who} a modifié le thème ${target}`,
    'theme.delete': `${who} a supprimé un thème`,
    'need.create': `${who} a créé le besoin ${target}`,
    'need.update': `${who} a modifié le besoin ${target}`,
    'need.reorder': `${who} a réordonné les besoins`,
    'need.delete': `${who} a supprimé un besoin`,
    'user.suspend': `${who} a suspendu le compte de ${target}`,
    'user.reactivate': `${who} a réactivé le compte de ${target}`,
    'user.logout_all': `${who} a déconnecté ${target} de tous ses appareils`,
    'user.super_admin_grant': `${who} a donné l’accès Super Admin à ${target}`,
    'user.super_admin_revoke': `${who} a retiré l’accès Super Admin à ${target}`,
    'featured.hero_update': `${who} a changé l’enseignement « À la une »`,
    'featured_collection.create': `${who} a créé la sélection ${target}`,
    'featured_collection.update': `${who} a modifié la sélection ${target}`,
    'featured_collection.items': `${who} a changé les enseignements de la sélection ${target}`,
    'featured_collection.reorder': `${who} a réordonné les sélections`,
    'featured_collection.delete': `${who} a supprimé une sélection`,
    'featured_collection.cover': `${who} a changé l’image de la sélection ${target}`,
    'featured_collection.cover_remove': `${who} a retiré l’image de la sélection ${target}`,
    'profile.update': `${who} a modifié son profil`,
    'profile.avatar': `${who} a changé sa photo`,
    'profile.avatar_remove': `${who} a retiré sa photo`,
    'profile.password': `${who} a changé son mot de passe`,
    'profile.phone': `${who} a changé son numéro de téléphone`,
    'preacher.profile.update': `${who} a modifié la présentation d’un prédicateur`,
    'account.deletion_schedule': `${who} a demandé la suppression de son compte`,
    'account.deletion_cancel': `${who} a annulé la suppression de son compte`,
    'account.deletion_blocked': 'Une suppression de compte a été bloquée',
    'account.delete': 'Un compte a été supprimé',
    'account.recovery_request': 'Une récupération de compte a été demandée',
    'account.recovery': 'Un compte a été récupéré',
    'sms.failed': 'Un SMS n’a pas pu être envoyé',
    'mail.failed': 'Un e-mail n’a pas pu être envoyé',
  };
  return (sentences[e.action] ?? `${who} · ${e.action}${target ? ` · ${target}` : ''}`).replace(/\s+/g, ' ').trim();
}

/** Familles d'actions pour le filtre du journal. */
export const auditActionFamilies = [
  { value: 'organization', label: 'Ministères' },
  { value: 'organization_document', label: 'Pièces justificatives' },
  { value: 'teaching', label: 'Enseignements' },
  { value: 'series', label: 'Séries' },
  { value: 'live', label: 'Lives' },
  { value: 'comment', label: 'Commentaires' },
  { value: 'testimony', label: 'Témoignages' },
  { value: 'branch', label: 'Branches' },
  { value: 'branch_role', label: 'Équipes' },
  { value: 'user', label: 'Comptes (Super Admin)' },
  { value: 'featured', label: 'À la une' },
  { value: 'featured_collection', label: 'Sélections' },
  { value: 'media', label: 'Fichiers' },
  { value: 'country', label: 'Pays' },
  { value: 'withdrawal', label: 'Retraits' },
  { value: 'theme', label: 'Thèmes' },
  { value: 'need', label: 'Besoins' },
  { value: 'profile', label: 'Profils' },
  { value: 'account', label: 'Suppression et récupération de compte' },
];

/** Lien vers l'élément concerné dans la console, s'il existe. */
export function auditTargetLink(e: AdminAuditEntry): string | null {
  if (!e.entityId) return e.organization ? `/admin/organizations/${e.organization.id}` : null;
  switch (e.entityType) {
    case 'organization':
      return `/admin/organizations/${e.entityId}`;
    case 'user':
      return `/admin/users/${e.entityId}`;
    case 'teaching':
      return `/admin/teachings?open=${e.entityId}`;
    case 'live':
      return e.organization ? `/admin/organizations/${e.organization.id}?tab=lives` : null;
    case 'comment':
      return '/admin/comments';
    case 'testimony':
      return e.organization ? `/admin/organizations/${e.organization.id}?tab=testimonies` : '/admin/testimonies';
    case 'featured_collection':
      return '/admin/featured';
    case 'country':
      return `/admin/countries/${e.entityId}`;
    case 'withdrawal':
      return `/admin/withdrawals?open=${e.entityId}`;
    case 'theme':
      return '/admin/themes';
    case 'life_need':
      return '/admin/needs';
    default:
      return e.organization ? `/admin/organizations/${e.organization.id}` : null;
  }
}

/** Rôles dans l'équipe d'un ministère (fiche Super Admin). */
export const orgRoleLabels: Record<import('@/api/admin').OrgRole, { label: string; color: string }> = {
  ORG_ADMIN: { label: 'Administrateur du ministère', color: 'blue' },
  BRANCH_ADMIN: { label: 'Responsable de branche', color: 'teal' },
  PREACHER: { label: 'Prédicateur', color: 'violet' },
  TREASURER: { label: 'Trésorier', color: 'yellow' },
  PRAYER_TEAM: { label: 'Équipe de prière', color: 'pink' },
};

