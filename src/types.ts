export type Role = 'CHEF_AGENCE' | 'CLIENT';

export type ClientType = 'Personne physique' | 'Personne morale';

export type ClientStatus = 'Actif' | 'Suspendu' | 'Archivé';

export type DossierPriority = 'Faible' | 'Normale' | 'Élevée' | 'Urgente';

export type DossierStatusCode =
  | 'NOUVEAU'
  | 'EN_VERIFICATION'
  | 'EN_TRAITEMENT'
  | 'EN_ATTENTE'
  | 'EN_NEGOCIATION'
  | 'EN_ATTENTE_REGLEMENT'
  | 'PARTIELLEMENT_TRAITE'
  | 'TRAITE'
  | 'CLOTURE'
  | 'REJETE'
  | 'SUSPENDU';

export interface StatusConfig {
  code: DossierStatusCode;
  label: string;
  description: string;
  active: boolean;
  category: 'nouveau' | 'en_cours' | 'en_attente' | 'cloture' | 'rejete' | 'suspendu';
  order: number;
}

export interface Utilisateur {
  id: string;
  identifiant: string; // email used as login identifier
  nomComplet: string;
  role: Role;
  clientId?: string; // Mandatory for CLIENT role, links strictly to one CLIENT
  passwordHash: string;
  salt: string;
  actif: boolean;
  mfaActive: boolean; // Used for CHEF_AGENCE
  failedAttempts: number;
  lockedUntil?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  mustChangePassword?: boolean;
}

export interface Client {
  id: string;
  reference: string; // CLI-YYYY-NNN (unique - RG01)
  type: ClientType;
  nomRaisonSociale: string;
  cinMatriculeFiscal: string;
  adresse: string;
  telephone: string;
  email: string;
  dateCreation: string;
  statut: ClientStatus;
  observationsInternes: string;
}

export interface Dossier {
  id: string;
  reference: string; // DOS-YYYY-NNNN (unique - RG03)
  clientId: string; // RG04
  referenceExterne: string;
  objet: string;
  nature: string;
  dateReception: string;
  dateCreation: string;
  priorite: DossierPriority;
  statut: DossierStatusCode; // RG05
  dateDerniereMaj: string;
  datePremiereMaj?: string | null;
  dateCloture?: string | null;
  observationInterne: string; // Strictly agency-only (RG08)
  observationCommunicable: string; // Visible to client when published (RG07/RG09)
  motifRejet?: string; // Mandatory if REJETE (RG14)
  motifSuspensionInterne?: string; // Mandatory if SUSPENDU (RG15)
}

export interface HistoriqueDossier {
  id: string;
  dossierId: string;
  dateHeure: string;
  ancienStatut: DossierStatusCode | null;
  nouveauStatut: DossierStatusCode;
  auteurId: string;
  auteurNom: string;
  observationInterne: string;
  observationClient: string;
  publieAuClient: boolean; // RG09: only validated steps are visible in client portal
}

export type TypeIntervention =
  | 'Appel téléphonique'
  | 'Email'
  | 'Courrier'
  | 'Relance'
  | 'Prise de contact'
  | 'Négociation'
  | 'Réponse reçue'
  | 'Intervention administrative'
  | 'Intervention juridique'
  | 'Autre action';

export interface OperationSuivi {
  id: string;
  dossierId: string;
  date: string;
  typeIntervention: TypeIntervention;
  description: string;
  resultat: string;
  prochaineAction: string;
  dateProchaineAction?: string;
  auteurNom: string;
  publieAuClient: boolean; // Internal operations never auto-exposed to client
}

export type RelanceStatut = 'A_FAIRE' | 'EFFECTUEE' | 'REPORTEE';

export interface Relance {
  id: string;
  dossierId: string;
  datePrevue: string;
  objet: string;
  typeAction: TypeIntervention;
  statut: RelanceStatut;
  resultat?: string;
  dateRealisation?: string;
  creePar: string;
}

export type MessageStatut = 'EN_ATTENTE' | 'REPONDU' | 'CLOTURE';

export interface MessageEchange {
  id: string;
  dossierId: string;
  clientId: string;
  sujet: string;
  statut: MessageStatut;
  dateCreation: string;
  dateDerniereReponse?: string | null;
  reponses: Array<{
    id: string;
    auteurId: string;
    auteurNom: string;
    auteurRole: Role;
    contenu: string; // Exclusively text (RG18)
    dateHeure: string;
  }>;
}

export type NotificationEventKey =
  | 'CREATION_DOSSIER'
  | 'CHANGEMENT_STATUT'
  | 'PUBLICATION_ETAPE'
  | 'REPONSE_DEMANDE'
  | 'CLOTURE_DOSSIER'
  | 'SUSPENSION_DOSSIER'
  | 'NOUVELLE_DEMANDE_CLIENT';

export interface NotificationItem {
  id: string;
  destinataireUserId: string;
  clientId?: string;
  dossierId?: string;
  evenement: NotificationEventKey;
  titre: string;
  resumeEmail: string; // Non-confidential summary inviting portal login (§6.4)
  dateHeure: string;
  lue: boolean;
  emailSimuleEnvoye: boolean;
}

export type AuditAction =
  | 'CONNEXION'
  | 'DECONNEXION'
  | 'ECHEC_AUTHENTIFICATION'
  | 'ACCES_REFUSE'
  | 'CREATION_CLIENT'
  | 'MODIFICATION_CLIENT'
  | 'CREATION_DOSSIER'
  | 'MODIFICATION_DOSSIER'
  | 'CHANGEMENT_STATUT'
  | 'REOUVERTURE_AUTORISEE'
  | 'PUBLICATION_OBSERVATION'
  | 'OPERATION_SUIVI'
  | 'RELANCE'
  | 'REPONSE_CLIENT'
  | 'DEMANDE_CLIENT'
  | 'MODIFICATION_COMPTE'
  | 'CHANGEMENT_DROITS'
  | 'REINITIALISATION_MDP'
  | 'EXPORT_RAPPORT'
  | 'IMPORT_EXCEL_DONNEES'
  | 'SAUVEGARDE_DONNEES'
  | 'PARAMETRAGE';

export interface JournalAudit {
  id: string;
  dateHeure: string;
  utilisateurId: string | null;
  utilisateurNom: string;
  role: Role | 'SYSTEME' | 'ANONYME';
  action: AuditAction;
  cible: string;
  details: string;
}

export interface NotificationRuleConfig {
  key: NotificationEventKey;
  label: string;
  description: string;
  emailEnabled: boolean;
  destinataire: 'CLIENT' | 'CHEF_AGENCE';
}

export interface AppSettings {
  nomAgence: string;
  emailContact: string;
  telephoneContact: string;
  adresseAgence: string;
  inactiviteMinutes: number;
  seuilSansMajJours: number;
  mfaObligatoireChef: boolean;
  notifications: NotificationRuleConfig[];
  derniereSauvegarde?: string | null;
}

export interface AppDatabase {
  users: Utilisateur[];
  clients: Client[];
  dossiers: Dossier[];
  statuts: StatusConfig[];
  historique: HistoriqueDossier[];
  operations: OperationSuivi[];
  relances: Relance[];
  messages: MessageEchange[];
  notifications: NotificationItem[];
  auditLogs: JournalAudit[];
  settings: AppSettings;
}

export interface SessionState {
  userId: string;
  startedAt: string;
  lastActivityAt: string;
}

export type AgencyTab =
  | 'dashboard'
  | 'clients'
  | 'dossiers'
  | 'historique'
  | 'operations'
  | 'relances'
  | 'messages'
  | 'comptes'
  | 'reporting'
  | 'parametres';

export type ClientTab =
  | 'dashboard'
  | 'dossiers'
  | 'historique'
  | 'notifications'
  | 'messages'
  | 'profil';

export const DOSSIER_NATURES = [
  'Créance commerciale',
  'Impayé bancaire',
  'Facture B2B échue',
  'Loyer commercial impayé',
  'Traite / Chèque impayé',
  'Solde prestation de service',
  'Créance contentieuse',
  'Autre créance',
] as const;

export const INTERVENTION_TYPES: TypeIntervention[] = [
  'Appel téléphonique',
  'Email',
  'Courrier',
  'Relance',
  'Prise de contact',
  'Négociation',
  'Réponse reçue',
  'Intervention administrative',
  'Intervention juridique',
  'Autre action',
];
