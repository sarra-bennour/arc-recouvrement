import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppDatabase,
  AppSettings,
  AuditAction,
  Client,
  ClientStatus,
  ClientType,
  Dossier,
  DossierPriority,
  DossierStatusCode,
  JournalAudit,
  MessageEchange,
  NotificationEventKey,
  NotificationItem,
  OperationSuivi,
  Relance,
  Role,
  SessionState,
  StatusConfig,
  TypeIntervention,
  Utilisateur,
} from '../types';
import { buildSeedDatabase } from '../data/seed';
import { generateId, generateMfaCode, generateSalt, generateTempPassword, hashPassword, verifyPassword } from '../utils/crypto';
import { formatClientRef, formatDossierRef, getStatusLabel } from '../utils/format';
import type { ParsedImportDossier } from '../utils/export';

const DB_STORAGE_KEY = 'recouvrasuivi_db_v2';
const SESSION_STORAGE_KEY = 'recouvrasuivi_session_v2';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface AuthAttemptResult {
  status: 'SUCCESS' | 'MFA_REQUIRED' | 'ERROR';
  message?: string;
  pendingUserId?: string;
  mfaDemoCode?: string;
}

export interface CreateClientInput {
  type: ClientType;
  nomRaisonSociale: string;
  cinMatriculeFiscal: string;
  adresse: string;
  telephone: string;
  email: string;
  statut: ClientStatus;
  observationsInternes: string;
  creerComptePortail: boolean;
  motDePasseInitial?: string;
}

export interface CreateDossierInput {
  clientId: string;
  referenceExterne: string;
  objet: string;
  nature: string;
  dateReception: string;
  priorite: DossierPriority;
  statut: DossierStatusCode;
  observationInterne: string;
  observationCommunicable: string;
  publierObservationInitiale: boolean;
}

export interface UpdateDossierStatusInput {
  dossierId: string;
  nouveauStatut: DossierStatusCode;
  observationInterne: string;
  observationClient: string;
  publieAuClient: boolean;
  motifRejet?: string;
  motifSuspensionInterne?: string;
  autorisationReouverture?: boolean;
}

export interface CreateOperationInput {
  dossierId: string;
  date: string;
  typeIntervention: TypeIntervention;
  description: string;
  resultat: string;
  prochaineAction: string;
  dateProchaineAction?: string;
  publieAuClient: boolean;
  creerRelanceAuto?: boolean;
}

interface AppContextValue {
  ready: boolean;
  db: AppDatabase | null;
  currentUser: Utilisateur | null;
  currentClient: Client | null;
  sessionWarningSeconds: number | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (message: string, type?: ToastMessage['type']) => void;

  // Auth & Security (§2.3, §9.2)
  attemptLogin: (email: string, password: string) => Promise<AuthAttemptResult>;
  verifyMfaAndLogin: (userId: string, code: string) => AuthAttemptResult;
  logout: (reason?: string) => void;
  extendSession: () => void;
  requestPasswordReset: (email: string, newPassword: string) => Promise<{ ok: boolean; message: string }>;
  changeOwnPassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; message: string }>;
  logAccessDenied: (target: string, details: string) => void;

  // Clients (§3)
  createClient: (input: CreateClientInput) => Promise<{ ok: boolean; client?: Client; tempPassword?: string; error?: string }>;
  updateClient: (clientId: string, updates: Partial<Pick<Client, 'type' | 'nomRaisonSociale' | 'cinMatriculeFiscal' | 'adresse' | 'telephone' | 'email' | 'statut' | 'observationsInternes'>>) => { ok: boolean; error?: string };
  updateOwnClientProfile: (updates: Pick<Client, 'telephone' | 'adresse'>) => { ok: boolean; error?: string };

  // Dossiers (§4)
  createDossier: (input: CreateDossierInput) => { ok: boolean; dossier?: Dossier; error?: string };
  updateDossierInfo: (dossierId: string, updates: Partial<Pick<Dossier, 'referenceExterne' | 'objet' | 'nature' | 'dateReception' | 'priorite' | 'observationInterne' | 'observationCommunicable'>>) => { ok: boolean; error?: string };
  updateDossierStatus: (input: UpdateDossierStatusInput) => { ok: boolean; error?: string };
  importStructuredDossiers: (rows: ParsedImportDossier[]) => { imported: number; skipped: number };

  // Operations de suivi & Relances (§5)
  addOperationSuivi: (input: CreateOperationInput) => { ok: boolean; error?: string };
  addRelance: (input: Omit<Relance, 'id' | 'creePar' | 'statut'>) => { ok: boolean; error?: string };
  completeRelance: (relanceId: string, resultat: string, prochaineDate?: string) => { ok: boolean; error?: string };
  rescheduleRelance: (relanceId: string, nouvelleDate: string) => { ok: boolean; error?: string };

  // Messaging (§6.3 — text-only RG18)
  createClientMessage: (dossierId: string, sujet: string, contenu: string) => { ok: boolean; error?: string };
  replyToMessage: (messageId: string, contenu: string, cloturer?: boolean) => { ok: boolean; error?: string };

  // Notifications (§6.4)
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;

  // Users & Accounts (§2.3, §13.1 #9)
  createPortalAccountForClient: (clientId: string, email: string, nomComplet: string, customPwd?: string) => Promise<{ ok: boolean; tempPassword?: string; error?: string }>;
  toggleUserActive: (userId: string) => { ok: boolean; error?: string };
  toggleUserMfa: (userId: string) => { ok: boolean; error?: string };
  adminResetUserPassword: (userId: string, newPassword?: string) => Promise<{ ok: boolean; tempPassword?: string; error?: string }>;

  // Settings & Backup (§9.5, §13.1 #11)
  updateSettings: (updates: Partial<AppSettings>) => void;
  updateStatusConfig: (code: DossierStatusCode, updates: Partial<Pick<StatusConfig, 'label' | 'description' | 'active'>>) => void;
  recordAuditExport: (format: 'PDF' | 'Excel', count: number) => void;
  exportBackupJson: () => string;
  restoreBackupJson: (rawJson: string) => { ok: boolean; message: string };
  resetDemoData: () => Promise<void>;

  // Scoped selectors (strict isolation RG10)
  getAccessibleDossiers: () => Dossier[];
  getAccessibleDossierById: (idOrRef: string) => Dossier | null;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function appendAudit(
  logs: JournalAudit[],
  user: { id: string | null; nom: string; role: Role | 'SYSTEME' | 'ANONYME' },
  action: AuditAction,
  cible: string,
  details: string
): JournalAudit[] {
  const entry: JournalAudit = {
    id: generateId('aud'),
    dateHeure: new Date().toISOString(),
    utilisateurId: user.id,
    utilisateurNom: user.nom,
    role: user.role,
    action,
    cible,
    details,
  };
  return [entry, ...logs].slice(0, 500);
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [session, setSession] = useState<SessionState | null>(null);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sessionWarningSeconds, setSessionWarningSeconds] = useState<number | null>(null);

  const pendingMfaRef = useRef<{ userId: string; code: string; expiresAt: number } | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = generateId('tst');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Hydrate database & session from localStorage
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const stored = localStorage.getItem(DB_STORAGE_KEY);
        let loadedDb: AppDatabase;
        if (stored) {
          loadedDb = JSON.parse(stored) as AppDatabase;
          let migrated = false;
          if (
            loadedDb.settings?.nomAgence === 'Agence de Recouvrement Atlas' ||
            loadedDb.settings?.nomAgence === 'Ar recouvrement' ||
            loadedDb.settings?.nomAgence === 'ArcRecouvrement'
          ) {
            loadedDb.settings.nomAgence = 'ARC Recouvrement';
            migrated = true;
          }
          if (loadedDb.settings?.emailContact === 'direction@recouvrasuivi.tn') {
            loadedDb.settings.emailContact = 'contact@arc-recouvrement.tn';
            migrated = true;
          }
          if (loadedDb.settings?.telephoneContact === '+216 71 840 210') {
            loadedDb.settings.telephoneContact = '+216 70 221 477';
            migrated = true;
          }
          if (
            loadedDb.settings?.adresseAgence === '18 Avenue Habib Bourguiba, Centre Urbain Nord, Tunis'
          ) {
            loadedDb.settings.adresseAgence =
              '51 Avenue Habib Bourguiba, Appartement 4, 2080 Ariana, Tunis';
            migrated = true;
          }
          const replaceOldChef = (name: string) =>
            name === 'Youssef Trabelsi' ? ((migrated = true), 'Ridha Alouene') : name;
          loadedDb.users = loadedDb.users.map((u) =>
            u.nomComplet === 'Youssef Trabelsi' ? ((migrated = true), { ...u, nomComplet: 'Ridha Alouene' }) : u
          );
          loadedDb.historique = loadedDb.historique.map((h) => ({ ...h, auteurNom: replaceOldChef(h.auteurNom) }));
          loadedDb.operations = loadedDb.operations.map((o) => ({ ...o, auteurNom: replaceOldChef(o.auteurNom) }));
          loadedDb.relances = loadedDb.relances.map((r) => ({ ...r, creePar: replaceOldChef(r.creePar) }));
          loadedDb.messages = loadedDb.messages.map((m) => ({
            ...m,
            reponses: m.reponses.map((rep) => ({ ...rep, auteurNom: replaceOldChef(rep.auteurNom) })),
          }));
          loadedDb.notifications = loadedDb.notifications.map((n) =>
            n.resumeEmail.includes('RecouvraSuivi') ||
            n.resumeEmail.includes('Ar recouvrement') ||
            n.resumeEmail.includes('ArcRecouvrement')
              ? (
                  (migrated = true),
                  {
                    ...n,
                    resumeEmail: n.resumeEmail
                      .replaceAll('RecouvraSuivi', 'ARC Recouvrement')
                      .replaceAll('Ar recouvrement', 'ARC Recouvrement')
                      .replaceAll('ArcRecouvrement', 'ARC Recouvrement'),
                  }
                )
              : n
          );
          loadedDb.auditLogs = loadedDb.auditLogs.map((a) => ({
            ...a,
            utilisateurNom: replaceOldChef(a.utilisateurNom),
          }));
          if (migrated) {
            localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(loadedDb));
          }
        } else {
          loadedDb = await buildSeedDatabase();
          localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(loadedDb));
        }
        const storedSession = localStorage.getItem(SESSION_STORAGE_KEY);
        let loadedSession: SessionState | null = null;
        if (storedSession) {
          const parsed = JSON.parse(storedSession) as SessionState;
          const user = loadedDb.users.find((u) => u.id === parsed.userId && u.actif);
          if (user) {
            const timeoutMs = (loadedDb.settings.inactiviteMinutes || 15) * 60 * 1000;
            const elapsed = Date.now() - new Date(parsed.lastActivityAt).getTime();
            if (elapsed < timeoutMs) {
              loadedSession = parsed;
            } else {
              localStorage.removeItem(SESSION_STORAGE_KEY);
            }
          }
        }
        if (active) {
          setDb(loadedDb);
          setSession(loadedSession);
          setReady(true);
        }
      } catch {
        const fallback = await buildSeedDatabase();
        localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(fallback));
        if (active) {
          setDb(fallback);
          setSession(null);
          setReady(true);
        }
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  // Persist DB changes
  useEffect(() => {
    if (!db || !ready) return;
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Storage quota exceeded or unavailable
    }
  }, [db, ready]);

  // Persist Session changes
  useEffect(() => {
    if (!ready) return;
    try {
      if (session) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [session, ready]);

  const currentUser = useMemo(() => {
    if (!db || !session) return null;
    const found = db.users.find((u) => u.id === session.userId);
    if (!found || !found.actif) return null;
    return found;
  }, [db, session]);

  const currentClient = useMemo(() => {
    if (!db || !currentUser || currentUser.role !== 'CLIENT' || !currentUser.clientId) return null;
    return db.clients.find((c) => c.id === currentUser.clientId) ?? null;
  }, [db, currentUser]);

  const logout = useCallback(
    (reason?: string) => {
      if (currentUser) {
        setDb((prev) =>
          prev
            ? {
                ...prev,
                auditLogs: appendAudit(
                  prev.auditLogs,
                  { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                  'DECONNEXION',
                  currentUser.identifiant,
                  reason || 'Déconnexion manuelle de la session.'
                ),
              }
            : prev
        );
      }
      setSession(null);
      setSessionWarningSeconds(null);
      pendingMfaRef.current = null;
      if (reason) notify(reason, 'info');
    },
    [currentUser, notify]
  );

  const extendSession = useCallback(() => {
    setSession((prev) => (prev ? { ...prev, lastActivityAt: new Date().toISOString() } : null));
    setSessionWarningSeconds(null);
  }, []);

  // Track user activity to reset inactivity timer
  useEffect(() => {
    if (!session || !db) return;
    let lastTouch = Date.now();
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastTouch > 15000) {
        lastTouch = now;
        setSession((prev) => (prev ? { ...prev, lastActivityAt: new Date(now).toISOString() } : null));
        setSessionWarningSeconds(null);
      }
    };
    const events: Array<keyof WindowEventMap> = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
    };
  }, [session, db]);

  // Enforce automatic inactivity logout (§2.3)
  useEffect(() => {
    if (!session || !db) {
      setSessionWarningSeconds(null);
      return;
    }
    const timer = window.setInterval(() => {
      const timeoutMs = (db.settings.inactiviteMinutes || 15) * 60 * 1000;
      const elapsed = Date.now() - new Date(session.lastActivityAt).getTime();
      const remainingSec = Math.ceil((timeoutMs - elapsed) / 1000);
      if (remainingSec <= 0) {
        logout('Session expirée suite à une période d’inactivité.');
      } else if (remainingSec <= 60) {
        setSessionWarningSeconds(remainingSec);
      } else {
        setSessionWarningSeconds(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, db, logout]);

  const maybeCreateNotification = useCallback(
    (
      prev: AppDatabase,
      evenement: NotificationEventKey,
      destinataireUserId: string,
      titre: string,
      resumeEmail: string,
      clientId?: string,
      dossierId?: string
    ): NotificationItem[] => {
      const rule = prev.settings.notifications.find((r) => r.key === evenement);
      const emailEnabled = rule ? rule.emailEnabled : true;
      const notif: NotificationItem = {
        id: generateId('notif'),
        destinataireUserId,
        clientId,
        dossierId,
        evenement,
        titre,
        resumeEmail,
        dateHeure: new Date().toISOString(),
        lue: false,
        emailSimuleEnvoye: emailEnabled,
      };
      return [notif, ...prev.notifications].slice(0, 300);
    },
    []
  );

  // AUTH: Step 1 (Identifier + Password + Rate limiting)
  const attemptLogin = useCallback(
    async (email: string, password: string): Promise<AuthAttemptResult> => {
      if (!db) return { status: 'ERROR', message: 'Base locale en cours de chargement.' };
      const normalized = email.trim().toLowerCase();
      const user = db.users.find((u) => u.identifiant.toLowerCase() === normalized);

      if (!user) {
        setDb((prev) =>
          prev
            ? {
                ...prev,
                auditLogs: appendAudit(
                  prev.auditLogs,
                  { id: null, nom: normalized || 'Inconnu', role: 'ANONYME' },
                  'ECHEC_AUTHENTIFICATION',
                  normalized || '—',
                  'Identifiant introuvable.'
                ),
              }
            : prev
        );
        return { status: 'ERROR', message: 'Identifiant ou mot de passe incorrect.' };
      }

      if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
        const waitSec = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 1000);
        return {
          status: 'ERROR',
          message: `Trop de tentatives. Veuillez réessayer dans ${waitSec} seconde(s).`,
        };
      }

      if (!user.actif) {
        setDb((prev) =>
          prev
            ? {
                ...prev,
                auditLogs: appendAudit(
                  prev.auditLogs,
                  { id: user.id, nom: user.nomComplet, role: user.role },
                  'ECHEC_AUTHENTIFICATION',
                  user.identifiant,
                  'Tentative de connexion sur un compte désactivé ou suspendu.'
                ),
              }
            : prev
        );
        return {
          status: 'ERROR',
          message: 'Votre compte est actuellement suspendu. Veuillez contacter le responsable de l’agence.',
        };
      }

      const valid = await verifyPassword(password, user.salt, user.passwordHash);
      if (!valid) {
        const attempts = (user.failedAttempts || 0) + 1;
        const lockUntil = attempts >= 5 ? new Date(Date.now() + 30 * 1000).toISOString() : null;
        setDb((prev) =>
          prev
            ? {
                ...prev,
                users: prev.users.map((u) =>
                  u.id === user.id ? { ...u, failedAttempts: attempts, lockedUntil: lockUntil } : u
                ),
                auditLogs: appendAudit(
                  prev.auditLogs,
                  { id: user.id, nom: user.nomComplet, role: user.role },
                  'ECHEC_AUTHENTIFICATION',
                  user.identifiant,
                  lockUntil
                    ? `Mot de passe incorrect (${attempts}e échec). Verrouillage temporaire de 30 s.`
                    : `Mot de passe incorrect (tentative ${attempts}/5).`
                ),
              }
            : prev
        );
        return {
          status: 'ERROR',
          message: lockUntil
            ? '5 tentatives échouées. Compte temporairement verrouillé pendant 30 secondes.'
            : `Identifiant ou mot de passe incorrect (${attempts}/5).`,
        };
      }

      // Check MFA requirement for Chef d'agence (§2.3, §9.2)
      const needsMfa = user.role === 'CHEF_AGENCE' && (user.mfaActive || db.settings.mfaObligatoireChef);
      if (needsMfa) {
        const code = generateMfaCode();
        pendingMfaRef.current = {
          userId: user.id,
          code,
          expiresAt: Date.now() + 5 * 60 * 1000,
        };
        return {
          status: 'MFA_REQUIRED',
          pendingUserId: user.id,
          mfaDemoCode: code,
        };
      }

      // Complete login
      const now = new Date().toISOString();
      setDb((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === user.id ? { ...u, failedAttempts: 0, lockedUntil: null, lastLoginAt: now } : u
              ),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: user.id, nom: user.nomComplet, role: user.role },
                'CONNEXION',
                user.identifiant,
                'Connexion réussie au portail.'
              ),
            }
          : prev
      );
      setSession({ userId: user.id, startedAt: now, lastActivityAt: now });
      return { status: 'SUCCESS' };
    },
    [db]
  );

  // AUTH: Step 2 (MFA verification)
  const verifyMfaAndLogin = useCallback(
    (userId: string, code: string): AuthAttemptResult => {
      if (!db) return { status: 'ERROR', message: 'Base locale indisponible.' };
      const pending = pendingMfaRef.current;
      const user = db.users.find((u) => u.id === userId);
      if (!pending || !user || pending.userId !== userId || Date.now() > pending.expiresAt) {
        return { status: 'ERROR', message: 'Le code de vérification a expiré. Veuillez vous reconnecter.' };
      }
      if (code.trim() !== pending.code) {
        setDb((prev) =>
          prev
            ? {
                ...prev,
                auditLogs: appendAudit(
                  prev.auditLogs,
                  { id: user.id, nom: user.nomComplet, role: user.role },
                  'ECHEC_AUTHENTIFICATION',
                  user.identifiant,
                  'Code MFA invalide.'
                ),
              }
            : prev
        );
        return { status: 'ERROR', message: 'Code à 6 chiffres incorrect.' };
      }
      pendingMfaRef.current = null;
      const now = new Date().toISOString();
      setDb((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === user.id ? { ...u, failedAttempts: 0, lockedUntil: null, lastLoginAt: now } : u
              ),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: user.id, nom: user.nomComplet, role: user.role },
                'CONNEXION',
                user.identifiant,
                'Authentification multifacteur (MFA) validée.'
              ),
            }
          : prev
      );
      setSession({ userId: user.id, startedAt: now, lastActivityAt: now });
      return { status: 'SUCCESS' };
    },
    [db]
  );

  const requestPasswordReset = useCallback(
    async (email: string, newPassword: string): Promise<{ ok: boolean; message: string }> => {
      if (!db) return { ok: false, message: 'Système indisponible.' };
      if (newPassword.length < 8) {
        return { ok: false, message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' };
      }
      const user = db.users.find((u) => u.identifiant.toLowerCase() === email.trim().toLowerCase());
      if (!user) {
        return { ok: false, message: 'Aucun compte associé à cet identifiant.' };
      }
      const salt = generateSalt();
      const hash = await hashPassword(newPassword, salt);
      setDb((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === user.id
                  ? { ...u, salt, passwordHash: hash, failedAttempts: 0, lockedUntil: null, mustChangePassword: false }
                  : u
              ),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: user.id, nom: user.nomComplet, role: user.role },
                'REINITIALISATION_MDP',
                user.identifiant,
                'Mot de passe réinitialisé via la procédure de récupération.'
              ),
            }
          : prev
      );
      return { ok: true, message: 'Votre mot de passe a été réinitialisé. Vous pouvez maintenant vous connecter.' };
    },
    [db]
  );

  const changeOwnPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<{ ok: boolean; message: string }> => {
      if (!currentUser) return { ok: false, message: 'Non authentifié.' };
      if (newPassword.length < 8) {
        return { ok: false, message: 'Le mot de passe doit comporter au moins 8 caractères.' };
      }
      const ok = await verifyPassword(currentPassword, currentUser.salt, currentUser.passwordHash);
      if (!ok) return { ok: false, message: 'Le mot de passe actuel est incorrect.' };
      const salt = generateSalt();
      const hash = await hashPassword(newPassword, salt);
      setDb((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === currentUser.id ? { ...u, salt, passwordHash: hash, mustChangePassword: false } : u
              ),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'REINITIALISATION_MDP',
                currentUser.identifiant,
                'Modification du mot de passe personnel.'
              ),
            }
          : prev
      );
      notify('Mot de passe mis à jour avec succès.', 'success');
      return { ok: true, message: 'Mot de passe mis à jour.' };
    },
    [currentUser, notify]
  );

  const logAccessDenied = useCallback(
    (target: string, details: string) => {
      setDb((prev) =>
        prev
          ? {
              ...prev,
              auditLogs: appendAudit(
                prev.auditLogs,
                currentUser
                  ? { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role }
                  : { id: null, nom: 'Anonyme', role: 'ANONYME' },
                'ACCES_REFUSE',
                target,
                details
              ),
            }
          : prev
      );
    },
    [currentUser]
  );

  // Scoped selectors (RG10 strict isolation)
  const getAccessibleDossiers = useCallback((): Dossier[] => {
    if (!db || !currentUser) return [];
    if (currentUser.role === 'CHEF_AGENCE') return db.dossiers;
    return db.dossiers.filter((d) => d.clientId === currentUser.clientId);
  }, [db, currentUser]);

  const getAccessibleDossierById = useCallback(
    (idOrRef: string): Dossier | null => {
      if (!db || !currentUser) return null;
      const found = db.dossiers.find((d) => d.id === idOrRef || d.reference.toLowerCase() === idOrRef.toLowerCase());
      if (!found) return null;
      if (currentUser.role === 'CHEF_AGENCE') return found;
      if (found.clientId === currentUser.clientId) return found;
      return null;
    },
    [db, currentUser]
  );

  // CLIENTS
  const createClient = useCallback(
    async (input: CreateClientInput) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const trimmedEmail = input.email.trim().toLowerCase();
      if (!input.nomRaisonSociale.trim() || !trimmedEmail) {
        return { ok: false, error: 'Le nom / raison sociale et l’email sont obligatoires.' };
      }
      if (input.creerComptePortail && db.users.some((u) => u.identifiant.toLowerCase() === trimmedEmail)) {
        return { ok: false, error: 'Un compte utilisateur existe déjà avec cette adresse email.' };
      }

      const clientId = generateId('cli');
      const nextNum = db.clients.length + 1;
      let ref = formatClientRef(nextNum);
      let guard = nextNum;
      while (db.clients.some((c) => c.reference === ref)) {
        guard += 1;
        ref = formatClientRef(guard);
      }

      const newClient: Client = {
        id: clientId,
        reference: ref,
        type: input.type,
        nomRaisonSociale: input.nomRaisonSociale.trim(),
        cinMatriculeFiscal: input.cinMatriculeFiscal.trim(),
        adresse: input.adresse.trim(),
        telephone: input.telephone.trim(),
        email: trimmedEmail,
        dateCreation: new Date().toISOString(),
        statut: input.statut,
        observationsInternes: input.observationsInternes.trim(),
      };

      let newUser: Utilisateur | null = null;
      let tempPassword: string | undefined;
      if (input.creerComptePortail) {
        tempPassword = input.motDePasseInitial?.trim() || generateTempPassword();
        const salt = generateSalt();
        const passwordHash = await hashPassword(tempPassword, salt);
        newUser = {
          id: generateId('usr'),
          identifiant: trimmedEmail,
          nomComplet: newClient.nomRaisonSociale,
          role: 'CLIENT',
          clientId,
          passwordHash,
          salt,
          actif: input.statut === 'Actif',
          mfaActive: false,
          failedAttempts: 0,
          createdAt: new Date().toISOString(),
          mustChangePassword: true,
        };
      }

      setDb((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          clients: [newClient, ...prev.clients],
          users: newUser ? [...prev.users, newUser] : prev.users,
          auditLogs: appendAudit(
            prev.auditLogs,
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            'CREATION_CLIENT',
            newClient.reference,
            `Création du client ${newClient.nomRaisonSociale}${newUser ? ' avec compte portail activé' : ''}.`
          ),
        };
      });

      notify(`Client ${newClient.reference} enregistré.`, 'success');
      return { ok: true, client: newClient, tempPassword };
    },
    [db, currentUser, notify]
  );

  const updateClient = useCallback(
    (
      clientId: string,
      updates: Partial<Pick<Client, 'type' | 'nomRaisonSociale' | 'cinMatriculeFiscal' | 'adresse' | 'telephone' | 'email' | 'statut' | 'observationsInternes'>>
    ) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const target = db.clients.find((c) => c.id === clientId);
      if (!target) return { ok: false, error: 'Client introuvable.' };

      setDb((prev) => {
        if (!prev) return prev;
        const shouldDisablePortal = updates.statut === 'Suspendu' || updates.statut === 'Archivé';
        return {
          ...prev,
          clients: prev.clients.map((c) => (c.id === clientId ? { ...c, ...updates } : c)),
          users:
            updates.statut !== undefined
              ? prev.users.map((u) =>
                  u.clientId === clientId ? { ...u, actif: !shouldDisablePortal } : u
                )
              : prev.users,
          auditLogs: appendAudit(
            prev.auditLogs,
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            'MODIFICATION_CLIENT',
            target.reference,
            `Mise à jour de la fiche client ${target.nomRaisonSociale}${updates.statut ? ` (statut : ${updates.statut})` : ''}.`
          ),
        };
      });
      notify('Fiche client mise à jour.', 'success');
      return { ok: true };
    },
    [db, currentUser, notify]
  );

  const updateOwnClientProfile = useCallback(
    (updates: Pick<Client, 'telephone' | 'adresse'>) => {
      if (!db || !currentUser || currentUser.role !== 'CLIENT' || !currentUser.clientId) {
        return { ok: false, error: 'Accès non autorisé.' };
      }
      const clientId = currentUser.clientId;
      const target = db.clients.find((c) => c.id === clientId);
      if (!target) return { ok: false, error: 'Profil introuvable.' };

      setDb((prev) =>
        prev
          ? {
              ...prev,
              clients: prev.clients.map((c) =>
                c.id === clientId
                  ? { ...c, telephone: updates.telephone.trim(), adresse: updates.adresse.trim() }
                  : c
              ),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'MODIFICATION_CLIENT',
                target.reference,
                'Mise à jour limitée des coordonnées personnelles (téléphone / adresse) par le client.'
              ),
            }
          : prev
      );
      notify('Coordonnées mises à jour.', 'success');
      return { ok: true };
    },
    [db, currentUser, notify]
  );

  // DOSSIERS
  const createDossier = useCallback(
    (input: CreateDossierInput) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const client = db.clients.find((c) => c.id === input.clientId);
      if (!client) return { ok: false, error: 'Veuillez sélectionner un client existant (RG04).' };
      if (!input.objet.trim()) return { ok: false, error: 'L’objet du dossier est obligatoire.' };

      const dossierId = generateId('dos');
      let seq = db.dossiers.length + 1;
      let ref = formatDossierRef(seq);
      while (db.dossiers.some((d) => d.reference === ref)) {
        seq += 1;
        ref = formatDossierRef(seq);
      }

      const now = new Date().toISOString();
      const newDossier: Dossier = {
        id: dossierId,
        reference: ref,
        clientId: client.id,
        referenceExterne: input.referenceExterne.trim(),
        objet: input.objet.trim(),
        nature: input.nature.trim() || 'Créance commerciale',
        dateReception: input.dateReception || now,
        dateCreation: now,
        priorite: input.priorite,
        statut: input.statut,
        dateDerniereMaj: now,
        datePremiereMaj: null,
        dateCloture: input.statut === 'CLOTURE' ? now : null,
        observationInterne: input.observationInterne.trim(),
        observationCommunicable: input.publierObservationInitiale ? input.observationCommunicable.trim() : '',
      };

      const histEntry = {
        id: generateId('his'),
        dossierId,
        dateHeure: now,
        ancienStatut: null,
        nouveauStatut: input.statut,
        auteurId: currentUser.id,
        auteurNom: currentUser.nomComplet,
        observationInterne: input.observationInterne.trim() || 'Création initiale du dossier.',
        observationClient: input.publierObservationInitiale
          ? input.observationCommunicable.trim() || `Enregistrement de votre dossier sous la référence ${ref}.`
          : '',
        publieAuClient: input.publierObservationInitiale,
      };

      const clientUser = db.users.find((u) => u.clientId === client.id && u.role === 'CLIENT');

      setDb((prev) => {
        if (!prev) return prev;
        let notifications = prev.notifications;
        if (clientUser) {
          notifications = maybeCreateNotification(
            prev,
            'CREATION_DOSSIER',
            clientUser.id,
            `Nouveau dossier enregistré — ${ref}`,
            'Un nouveau dossier a été associé à votre espace client. Connectez-vous au portail ARC Recouvrement pour consulter sa référence et son statut.',
            client.id,
            dossierId
          );
        }
        return {
          ...prev,
          dossiers: [newDossier, ...prev.dossiers],
          historique: [histEntry, ...prev.historique],
          notifications,
          auditLogs: appendAudit(
            prev.auditLogs,
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            'CREATION_DOSSIER',
            ref,
            `Création du dossier pour ${client.nomRaisonSociale} (${client.reference}).`
          ),
        };
      });

      notify(`Dossier ${ref} créé.`, 'success');
      return { ok: true, dossier: newDossier };
    },
    [db, currentUser, maybeCreateNotification, notify]
  );

  const updateDossierInfo = useCallback(
    (
      dossierId: string,
      updates: Partial<Pick<Dossier, 'referenceExterne' | 'objet' | 'nature' | 'dateReception' | 'priorite' | 'observationInterne' | 'observationCommunicable'>>
    ) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const dossier = db.dossiers.find((d) => d.id === dossierId);
      if (!dossier) return { ok: false, error: 'Dossier introuvable.' };

      const now = new Date().toISOString();
      setDb((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          dossiers: prev.dossiers.map((d) =>
            d.id === dossierId
              ? {
                  ...d,
                  ...updates,
                  dateDerniereMaj: now,
                  datePremiereMaj: d.datePremiereMaj || now,
                }
              : d
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            'MODIFICATION_DOSSIER',
            dossier.reference,
            'Actualisation des informations générales du dossier.'
          ),
        };
      });
      notify(`Dossier ${dossier.reference} mis à jour.`, 'success');
      return { ok: true };
    },
    [db, currentUser, notify]
  );

  const updateDossierStatus = useCallback(
    (input: UpdateDossierStatusInput) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const dossier = db.dossiers.find((d) => d.id === input.dossierId);
      if (!dossier) return { ok: false, error: 'Dossier introuvable.' };

      // RG13: Closed dossier requires explicit authorization to reopen
      if (dossier.statut === 'CLOTURE' && input.nouveauStatut !== 'CLOTURE' && !input.autorisationReouverture) {
        return { ok: false, error: 'Un dossier clôturé nécessite une autorisation explicite pour être réouvert (RG13).' };
      }
      // RG14: Rejected dossier requires a reason
      if (input.nouveauStatut === 'REJETE' && !input.motifRejet?.trim()) {
        return { ok: false, error: 'Un motif de rejet est obligatoire pour passer au statut Rejeté (RG14).' };
      }
      // RG15: Suspended dossier requires an internal reason
      if (input.nouveauStatut === 'SUSPENDU' && !input.motifSuspensionInterne?.trim()) {
        return { ok: false, error: 'Un motif interne est obligatoire pour suspendre un dossier (RG15).' };
      }

      const now = new Date().toISOString();
      const statusChanged = dossier.statut !== input.nouveauStatut;
      const oldLabel = getStatusLabel(dossier.statut, db.statuts);
      const newLabel = getStatusLabel(input.nouveauStatut, db.statuts);

      const obsInterne = [
        input.observationInterne.trim(),
        input.nouveauStatut === 'REJETE' && input.motifRejet ? `Motif de rejet : ${input.motifRejet.trim()}` : '',
        input.nouveauStatut === 'SUSPENDU' && input.motifSuspensionInterne
          ? `Motif interne de suspension : ${input.motifSuspensionInterne.trim()}`
          : '',
        dossier.statut === 'CLOTURE' && input.nouveauStatut !== 'CLOTURE'
          ? 'Réouverture autorisée par le chef d’agence.'
          : '',
      ]
        .filter(Boolean)
        .join(' — ');

      const histEntry = {
        id: generateId('his'),
        dossierId: dossier.id,
        dateHeure: now,
        ancienStatut: dossier.statut,
        nouveauStatut: input.nouveauStatut,
        auteurId: currentUser.id,
        auteurNom: currentUser.nomComplet,
        observationInterne: obsInterne || `Mise à jour du statut : ${newLabel}`,
        observationClient: input.publieAuClient ? input.observationClient.trim() : '',
        publieAuClient: input.publieAuClient,
      };

      const clientUser = db.users.find((u) => u.clientId === dossier.clientId && u.role === 'CLIENT');

      setDb((prev) => {
        if (!prev) return prev;
        let notifications = prev.notifications;

        if (clientUser && input.publieAuClient) {
          let eventKey: NotificationEventKey = 'PUBLICATION_ETAPE';
          let titre = `Nouvelle étape publiée — ${dossier.reference}`;
          if (input.nouveauStatut === 'CLOTURE' && statusChanged) {
            eventKey = 'CLOTURE_DOSSIER';
            titre = `Clôture du dossier ${dossier.reference}`;
          } else if (input.nouveauStatut === 'SUSPENDU' && statusChanged) {
            eventKey = 'SUSPENSION_DOSSIER';
            titre = `Suspension temporaire — ${dossier.reference}`;
          } else if (statusChanged) {
            eventKey = 'CHANGEMENT_STATUT';
            titre = `Changement de statut — ${dossier.reference}`;
          }
          notifications = maybeCreateNotification(
            prev,
            eventKey,
            clientUser.id,
            titre,
            'Une mise à jour est disponible sur l’un de vos dossiers. Connectez-vous au portail ARC Recouvrement pour consulter les détails.',
            dossier.clientId,
            dossier.id
          );
        }

        const isReopen = dossier.statut === 'CLOTURE' && input.nouveauStatut !== 'CLOTURE';
        let logs = appendAudit(
          prev.auditLogs,
          { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
          isReopen
            ? 'REOUVERTURE_AUTORISEE'
            : input.publieAuClient
              ? 'PUBLICATION_OBSERVATION'
              : 'CHANGEMENT_STATUT',
          dossier.reference,
          `${statusChanged ? `${oldLabel} → ${newLabel}` : `Observation ajoutée (${newLabel})`}${
            input.publieAuClient ? ' · Publié au client' : ' · Interne uniquement'
          }.`
        );

        return {
          ...prev,
          dossiers: prev.dossiers.map((d) =>
            d.id === dossier.id
              ? {
                  ...d,
                  statut: input.nouveauStatut,
                  dateDerniereMaj: now,
                  datePremiereMaj: d.datePremiereMaj || now,
                  dateCloture:
                    input.nouveauStatut === 'CLOTURE'
                      ? now
                      : statusChanged
                        ? null
                        : d.dateCloture,
                  observationInterne: input.observationInterne.trim() || d.observationInterne,
                  observationCommunicable:
                    input.publieAuClient && input.observationClient.trim()
                      ? input.observationClient.trim()
                      : d.observationCommunicable,
                  motifRejet: input.nouveauStatut === 'REJETE' ? input.motifRejet?.trim() : d.motifRejet,
                  motifSuspensionInterne:
                    input.nouveauStatut === 'SUSPENDU'
                      ? input.motifSuspensionInterne?.trim()
                      : d.motifSuspensionInterne,
                }
              : d
          ),
          historique: [histEntry, ...prev.historique],
          notifications,
          auditLogs: logs,
        };
      });

      notify(
        input.publieAuClient
          ? `Mise à jour enregistrée et publiée au client (${dossier.reference}).`
          : `Mise à jour interne enregistrée (${dossier.reference}).`,
        'success'
      );
      return { ok: true };
    },
    [db, currentUser, maybeCreateNotification, notify]
  );

  const importStructuredDossiers = useCallback(
    (rows: ParsedImportDossier[]) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { imported: 0, skipped: rows.length };
      }
      const validRows = rows.filter((r) => r.valide);
      const clientByRef = new Map(db.clients.map((c) => [c.reference.toUpperCase(), c]));
      const existingRefs = new Set(db.dossiers.map((d) => d.reference));

      const createdDossiers: Dossier[] = [];
      const createdHist: AppDatabase['historique'] = [];
      let seq = db.dossiers.length + 1;
      const now = new Date().toISOString();

      for (const row of validRows) {
        const client = clientByRef.get(row.clientRef.toUpperCase());
        if (!client) continue;
        let ref = formatDossierRef(seq);
        while (existingRefs.has(ref)) {
          seq += 1;
          ref = formatDossierRef(seq);
        }
        existingRefs.add(ref);
        seq += 1;

        const id = generateId('dos');
        createdDossiers.push({
          id,
          reference: ref,
          clientId: client.id,
          referenceExterne: row.referenceExterne,
          objet: row.objet,
          nature: row.nature,
          dateReception: row.dateReception,
          dateCreation: now,
          priorite: row.priorite,
          statut: 'NOUVEAU',
          dateDerniereMaj: now,
          datePremiereMaj: null,
          observationInterne: row.observationInterne,
          observationCommunicable: row.observationCommunicable,
        });
        createdHist.push({
          id: generateId('his'),
          dossierId: id,
          dateHeure: now,
          ancienStatut: null,
          nouveauStatut: 'NOUVEAU',
          auteurId: currentUser.id,
          auteurNom: currentUser.nomComplet,
          observationInterne: 'Import structuré depuis tableur (fichier source non conservé).',
          observationClient: row.observationCommunicable || `Enregistrement du dossier ${ref}.`,
          publieAuClient: Boolean(row.observationCommunicable),
        });
      }

      if (createdDossiers.length > 0) {
        setDb((prev) =>
          prev
            ? {
                ...prev,
                dossiers: [...createdDossiers, ...prev.dossiers],
                historique: [...createdHist, ...prev.historique],
                auditLogs: appendAudit(
                  prev.auditLogs,
                  { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                  'IMPORT_EXCEL_DONNEES',
                  `${createdDossiers.length} dossier(s)`,
                  `Intégration de ${createdDossiers.length} ligne(s) structurée(s) en mémoire. Aucun fichier archivé.`
                ),
              }
            : prev
        );
        notify(`${createdDossiers.length} dossier(s) importé(s) sans archivage de fichier.`, 'success');
      }

      return { imported: createdDossiers.length, skipped: rows.length - createdDossiers.length };
    },
    [db, currentUser, notify]
  );

  // OPERATIONS DE SUIVI & RELANCES (§5)
  const addOperationSuivi = useCallback(
    (input: CreateOperationInput) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const dossier = db.dossiers.find((d) => d.id === input.dossierId);
      if (!dossier) return { ok: false, error: 'Dossier introuvable.' };
      if (!input.description.trim()) return { ok: false, error: 'La description de l’intervention est obligatoire.' };

      const op: OperationSuivi = {
        id: generateId('op'),
        dossierId: dossier.id,
        date: input.date || new Date().toISOString(),
        typeIntervention: input.typeIntervention,
        description: input.description.trim(),
        resultat: input.resultat.trim(),
        prochaineAction: input.prochaineAction.trim(),
        dateProchaineAction: input.dateProchaineAction || undefined,
        auteurNom: currentUser.nomComplet,
        publieAuClient: input.publieAuClient,
      };

      const maybeRelance: Relance | null =
        input.creerRelanceAuto && input.dateProchaineAction
          ? {
              id: generateId('rel'),
              dossierId: dossier.id,
              datePrevue: input.dateProchaineAction,
              objet: input.prochaineAction.trim() || `Suite : ${input.typeIntervention}`,
              typeAction: 'Relance',
              statut: 'A_FAIRE',
              creePar: currentUser.nomComplet,
            }
          : null;

      const now = new Date().toISOString();
      const clientUser = db.users.find((u) => u.clientId === dossier.clientId && u.role === 'CLIENT');

      setDb((prev) => {
        if (!prev) return prev;
        const histUpdate = input.publieAuClient
          ? [
              {
                id: generateId('his'),
                dossierId: dossier.id,
                dateHeure: now,
                ancienStatut: dossier.statut,
                nouveauStatut: dossier.statut,
                auteurId: currentUser.id,
                auteurNom: currentUser.nomComplet,
                observationInterne: `${input.typeIntervention} : ${input.description.trim()}`,
                observationClient: `${input.typeIntervention} — ${input.resultat.trim() || input.description.trim()}`,
                publieAuClient: true,
              },
              ...prev.historique,
            ]
          : prev.historique;

        const notifications =
          input.publieAuClient && clientUser
            ? maybeCreateNotification(
                prev,
                'PUBLICATION_ETAPE',
                clientUser.id,
                `Nouvelle intervention publiée — ${dossier.reference}`,
                'Une nouvelle étape a été publiée sur l’un de vos dossiers. Connectez-vous au portail pour la consulter.',
                dossier.clientId,
                dossier.id
              )
            : prev.notifications;

        return {
          ...prev,
          operations: [op, ...prev.operations],
          relances: maybeRelance ? [maybeRelance, ...prev.relances] : prev.relances,
          historique: histUpdate,
          notifications,
          dossiers: prev.dossiers.map((d) =>
            d.id === dossier.id
              ? { ...d, dateDerniereMaj: now, datePremiereMaj: d.datePremiereMaj || now }
              : d
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            'OPERATION_SUIVI',
            dossier.reference,
            `Enregistrement d’une intervention (${input.typeIntervention})${maybeRelance ? ' avec relance programmée' : ''}.`
          ),
        };
      });

      notify('Opération de suivi enregistrée.', 'success');
      return { ok: true };
    },
    [db, currentUser, maybeCreateNotification, notify]
  );

  const addRelance = useCallback(
    (input: Omit<Relance, 'id' | 'creePar' | 'statut'>) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const dossier = db.dossiers.find((d) => d.id === input.dossierId);
      if (!dossier) return { ok: false, error: 'Dossier introuvable.' };

      const newRelance: Relance = {
        ...input,
        id: generateId('rel'),
        statut: 'A_FAIRE',
        creePar: currentUser.nomComplet,
      };

      setDb((prev) =>
        prev
          ? {
              ...prev,
              relances: [newRelance, ...prev.relances],
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'RELANCE',
                dossier.reference,
                `Relance programmée pour le ${input.datePrevue} : ${input.objet}.`
              ),
            }
          : prev
      );
      notify('Relance programmée.', 'success');
      return { ok: true };
    },
    [db, currentUser, notify]
  );

  const completeRelance = useCallback(
    (relanceId: string, resultat: string, prochaineDate?: string) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const rel = db.relances.find((r) => r.id === relanceId);
      if (!rel) return { ok: false, error: 'Relance introuvable.' };
      const dossier = db.dossiers.find((d) => d.id === rel.dossierId);
      const now = new Date().toISOString();

      setDb((prev) => {
        if (!prev) return prev;
        const followUpRelance: Relance | null = prochaineDate
          ? {
              id: generateId('rel'),
              dossierId: rel.dossierId,
              datePrevue: prochaineDate,
              objet: `Suite : ${rel.objet}`,
              typeAction: rel.typeAction,
              statut: 'A_FAIRE',
              creePar: currentUser.nomComplet,
            }
          : null;

        const newOp: OperationSuivi = {
          id: generateId('op'),
          dossierId: rel.dossierId,
          date: now,
          typeIntervention: rel.typeAction,
          description: `Relance exécutée : ${rel.objet}`,
          resultat: resultat.trim(),
          prochaineAction: prochaineDate ? 'Relance suivante programmée' : 'Aucune',
          dateProchaineAction: prochaineDate || undefined,
          auteurNom: currentUser.nomComplet,
          publieAuClient: false,
        };

        return {
          ...prev,
          relances: [
            ...(followUpRelance ? [followUpRelance] : []),
            ...prev.relances.map((r) =>
              r.id === relanceId
                ? { ...r, statut: 'EFFECTUEE' as const, resultat: resultat.trim(), dateRealisation: now }
                : r
            ),
          ],
          operations: [newOp, ...prev.operations],
          dossiers: prev.dossiers.map((d) =>
            d.id === rel.dossierId
              ? { ...d, dateDerniereMaj: now, datePremiereMaj: d.datePremiereMaj || now }
              : d
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            'RELANCE',
            dossier?.reference ?? rel.dossierId,
            `Résultat de relance enregistré${prochaineDate ? ` · Nouvelle échéance : ${prochaineDate}` : ''}.`
          ),
        };
      });

      notify('Résultat de la relance enregistré.', 'success');
      return { ok: true };
    },
    [db, currentUser, notify]
  );

  const rescheduleRelance = useCallback(
    (relanceId: string, nouvelleDate: string) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const rel = db.relances.find((r) => r.id === relanceId);
      if (!rel) return { ok: false, error: 'Relance introuvable.' };
      const dossier = db.dossiers.find((d) => d.id === rel.dossierId);

      setDb((prev) =>
        prev
          ? {
              ...prev,
              relances: prev.relances.map((r) =>
                r.id === relanceId ? { ...r, datePrevue: nouvelleDate, statut: 'A_FAIRE' } : r
              ),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'RELANCE',
                dossier?.reference ?? rel.dossierId,
                `Date de relance actualisée au ${nouvelleDate}.`
              ),
            }
          : prev
      );
      notify('Échéance de relance mise à jour.', 'success');
      return { ok: true };
    },
    [db, currentUser, notify]
  );

  // MESSAGING (Text-only RG18)
  const createClientMessage = useCallback(
    (dossierId: string, sujet: string, contenu: string) => {
      if (!db || !currentUser) return { ok: false, error: 'Non authentifié.' };
      if (!sujet.trim() || !contenu.trim()) {
        return { ok: false, error: 'Le sujet et le message texte sont obligatoires.' };
      }
      const dossier = getAccessibleDossierById(dossierId);
      if (!dossier) {
        logAccessDenied(dossierId, 'Tentative d’envoi de message sur un dossier non autorisé.');
        return { ok: false, error: 'Dossier introuvable ou accès refusé.' };
      }

      const now = new Date().toISOString();
      const message: MessageEchange = {
        id: generateId('msg'),
        dossierId: dossier.id,
        clientId: dossier.clientId,
        sujet: sujet.trim(),
        statut: 'EN_ATTENTE',
        dateCreation: now,
        dateDerniereReponse: null,
        reponses: [
          {
            id: generateId('rep'),
            auteurId: currentUser.id,
            auteurNom: currentUser.nomComplet,
            auteurRole: currentUser.role,
            contenu: contenu.trim(),
            dateHeure: now,
          },
        ],
      };

      const chefUser = db.users.find((u) => u.role === 'CHEF_AGENCE');

      setDb((prev) => {
        if (!prev) return prev;
        const notifications =
          chefUser && currentUser.role === 'CLIENT'
            ? maybeCreateNotification(
                prev,
                'NOUVELLE_DEMANDE_CLIENT',
                chefUser.id,
                `Nouvelle demande client — ${dossier.reference}`,
                `Une demande textuelle a été envoyée sur le portail concernant ${dossier.reference}.`,
                dossier.clientId,
                dossier.id
              )
            : prev.notifications;
        return {
          ...prev,
          messages: [message, ...prev.messages],
          notifications,
          auditLogs: appendAudit(
            prev.auditLogs,
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            'DEMANDE_CLIENT',
            dossier.reference,
            `Nouvel échange textuel : « ${sujet.trim()} ».`
          ),
        };
      });

      notify('Demande envoyée avec succès.', 'success');
      return { ok: true };
    },
    [db, currentUser, getAccessibleDossierById, logAccessDenied, maybeCreateNotification, notify]
  );

  const replyToMessage = useCallback(
    (messageId: string, contenu: string, cloturer = false) => {
      if (!db || !currentUser) return { ok: false, error: 'Non authentifié.' };
      if (!contenu.trim()) return { ok: false, error: 'Le texte de la réponse est obligatoire.' };
      const msg = db.messages.find((m) => m.id === messageId);
      if (!msg) return { ok: false, error: 'Demande introuvable.' };

      if (currentUser.role === 'CLIENT' && msg.clientId !== currentUser.clientId) {
        logAccessDenied(messageId, 'Tentative de réponse sur un fil de message d’un autre client.');
        return { ok: false, error: 'Accès refusé.' };
      }

      const dossier = db.dossiers.find((d) => d.id === msg.dossierId);
      const clientUser = db.users.find((u) => u.clientId === msg.clientId && u.role === 'CLIENT');
      const chefUser = db.users.find((u) => u.role === 'CHEF_AGENCE');
      const now = new Date().toISOString();

      setDb((prev) => {
        if (!prev) return prev;
        let notifications = prev.notifications;
        if (currentUser.role === 'CHEF_AGENCE' && clientUser) {
          notifications = maybeCreateNotification(
            prev,
            'REPONSE_DEMANDE',
            clientUser.id,
            `Réponse à votre demande — ${dossier?.reference ?? 'Dossier'}`,
            'L’agence a répondu à votre message. Connectez-vous à votre portail sécurisé pour lire la réponse.',
            msg.clientId,
            msg.dossierId
          );
        } else if (currentUser.role === 'CLIENT' && chefUser) {
          notifications = maybeCreateNotification(
            prev,
            'NOUVELLE_DEMANDE_CLIENT',
            chefUser.id,
            `Suite d’échange client — ${dossier?.reference ?? 'Dossier'}`,
            'Le client a ajouté un message textuel dans un fil existant.',
            msg.clientId,
            msg.dossierId
          );
        }

        return {
          ...prev,
          messages: prev.messages.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  statut: cloturer ? 'CLOTURE' : currentUser.role === 'CHEF_AGENCE' ? 'REPONDU' : 'EN_ATTENTE',
                  dateDerniereReponse: currentUser.role === 'CHEF_AGENCE' ? now : m.dateDerniereReponse,
                  reponses: [
                    ...m.reponses,
                    {
                      id: generateId('rep'),
                      auteurId: currentUser.id,
                      auteurNom: currentUser.nomComplet,
                      auteurRole: currentUser.role,
                      contenu: contenu.trim(),
                      dateHeure: now,
                    },
                  ],
                }
              : m
          ),
          notifications,
          auditLogs: appendAudit(
            prev.auditLogs,
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            currentUser.role === 'CHEF_AGENCE' ? 'REPONSE_CLIENT' : 'DEMANDE_CLIENT',
            dossier?.reference ?? messageId,
            currentUser.role === 'CHEF_AGENCE'
              ? `Réponse publiée au client${cloturer ? ' (échange clôturé)' : ''}.`
              : 'Message complémentaire transmis par le client.'
          ),
        };
      });

      notify('Réponse enregistrée.', 'success');
      return { ok: true };
    },
    [db, currentUser, logAccessDenied, maybeCreateNotification, notify]
  );

  // NOTIFICATIONS
  const markNotificationRead = useCallback((notifId: string) => {
    setDb((prev) =>
      prev
        ? {
            ...prev,
            notifications: prev.notifications.map((n) => (n.id === notifId ? { ...n, lue: true } : n)),
          }
        : prev
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    if (!currentUser) return;
    setDb((prev) =>
      prev
        ? {
            ...prev,
            notifications: prev.notifications.map((n) =>
              n.destinataireUserId === currentUser.id ? { ...n, lue: true } : n
            ),
          }
        : prev
    );
  }, [currentUser]);

  // USERS MANAGEMENT
  const createPortalAccountForClient = useCallback(
    async (clientId: string, email: string, nomComplet: string, customPwd?: string) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const normalized = email.trim().toLowerCase();
      if (!normalized) return { ok: false, error: 'Email obligatoire.' };
      if (db.users.some((u) => u.identifiant.toLowerCase() === normalized)) {
        return { ok: false, error: 'Cet identifiant email est déjà utilisé.' };
      }
      const client = db.clients.find((c) => c.id === clientId);
      if (!client) return { ok: false, error: 'Client introuvable.' };

      const tempPassword = customPwd?.trim() || generateTempPassword();
      const salt = generateSalt();
      const passwordHash = await hashPassword(tempPassword, salt);

      const newUser: Utilisateur = {
        id: generateId('usr'),
        identifiant: normalized,
        nomComplet: nomComplet.trim() || client.nomRaisonSociale,
        role: 'CLIENT',
        clientId,
        passwordHash,
        salt,
        actif: client.statut === 'Actif',
        mfaActive: false,
        failedAttempts: 0,
        createdAt: new Date().toISOString(),
        mustChangePassword: true,
      };

      setDb((prev) =>
        prev
          ? {
              ...prev,
              users: [...prev.users, newUser],
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'MODIFICATION_COMPTE',
                newUser.identifiant,
                `Création d’un compte d’accès portail associé à ${client.reference}.`
              ),
            }
          : prev
      );
      notify('Compte portail client créé.', 'success');
      return { ok: true, tempPassword };
    },
    [db, currentUser, notify]
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const target = db.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Compte introuvable.' };
      if (target.id === currentUser.id) {
        return { ok: false, error: 'Vous ne pouvez pas suspendre votre propre compte.' };
      }
      const nextActif = !target.actif;
      setDb((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) => (u.id === userId ? { ...u, actif: nextActif } : u)),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'CHANGEMENT_DROITS',
                target.identifiant,
                nextActif ? 'Réactivation du compte utilisateur.' : 'Suspension du compte utilisateur.'
              ),
            }
          : prev
      );
      notify(nextActif ? 'Compte réactivé.' : 'Compte suspendu.', 'success');
      return { ok: true };
    },
    [db, currentUser, notify]
  );

  const toggleUserMfa = useCallback(
    (userId: string) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const target = db.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Compte introuvable.' };
      const next = !target.mfaActive;
      setDb((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) => (u.id === userId ? { ...u, mfaActive: next } : u)),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'CHANGEMENT_DROITS',
                target.identifiant,
                next ? 'Activation de la double authentification (MFA).' : 'Désactivation du MFA sur le compte.'
              ),
            }
          : prev
      );
      notify(next ? 'MFA activé.' : 'MFA désactivé.', 'info');
      return { ok: true };
    },
    [db, currentUser, notify]
  );

  const adminResetUserPassword = useCallback(
    async (userId: string, newPassword?: string) => {
      if (!db || !currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, error: 'Action réservée au chef d’agence.' };
      }
      const target = db.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Compte introuvable.' };
      const tempPassword = newPassword?.trim() || generateTempPassword();
      const salt = generateSalt();
      const hash = await hashPassword(tempPassword, salt);
      setDb((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === userId
                  ? { ...u, salt, passwordHash: hash, failedAttempts: 0, lockedUntil: null, mustChangePassword: true }
                  : u
              ),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'REINITIALISATION_MDP',
                target.identifiant,
                'Réinitialisation administrative du mot de passe temporaire.'
              ),
            }
          : prev
      );
      notify('Mot de passe temporaire généré.', 'success');
      return { ok: true, tempPassword };
    },
    [db, currentUser, notify]
  );

  // SETTINGS & BACKUP
  const updateSettings = useCallback(
    (updates: Partial<AppSettings>) => {
      if (!currentUser || currentUser.role !== 'CHEF_AGENCE') return;
      setDb((prev) =>
        prev
          ? {
              ...prev,
              settings: { ...prev.settings, ...updates },
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'PARAMETRAGE',
                'Paramètres généraux',
                'Mise à jour de la configuration de l’agence ou des notifications.'
              ),
            }
          : prev
      );
      notify('Paramètres enregistrés.', 'success');
    },
    [currentUser, notify]
  );

  const updateStatusConfig = useCallback(
    (code: DossierStatusCode, updates: Partial<Pick<StatusConfig, 'label' | 'description' | 'active'>>) => {
      if (!currentUser || currentUser.role !== 'CHEF_AGENCE') return;
      setDb((prev) =>
        prev
          ? {
              ...prev,
              statuts: prev.statuts.map((s) => (s.code === code ? { ...s, ...updates } : s)),
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'PARAMETRAGE',
                code,
                `Modification du paramétrage du statut ${code}.`
              ),
            }
          : prev
      );
      notify('Statut mis à jour.', 'success');
    },
    [currentUser, notify]
  );

  const recordAuditExport = useCallback(
    (format: 'PDF' | 'Excel', count: number) => {
      if (!currentUser) return;
      setDb((prev) =>
        prev
          ? {
              ...prev,
              auditLogs: appendAudit(
                prev.auditLogs,
                { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
                'EXPORT_RAPPORT',
                `Rapport ${format}`,
                `Exportation structurée de ${count} dossier(s) au format ${format}.`
              ),
            }
          : prev
      );
    },
    [currentUser]
  );

  const exportBackupJson = useCallback(() => {
    if (!db) return '{}';
    const now = new Date().toISOString();
    const snapshot = {
      ...db,
      settings: { ...db.settings, derniereSauvegarde: now },
    };
    setDb((prev) =>
      prev
        ? {
            ...prev,
            settings: { ...prev.settings, derniereSauvegarde: now },
            auditLogs: appendAudit(
              prev.auditLogs,
              currentUser
                ? { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role }
                : { id: null, nom: 'Système', role: 'SYSTEME' },
              'SAUVEGARDE_DONNEES',
              'Sauvegarde JSON',
              'Export de sauvegarde des données structurées (aucun document binaire).'
            ),
          }
        : prev
    );
    return JSON.stringify(snapshot, null, 2);
  }, [db, currentUser]);

  const restoreBackupJson = useCallback(
    (rawJson: string) => {
      if (!currentUser || currentUser.role !== 'CHEF_AGENCE') {
        return { ok: false, message: 'Action réservée au chef d’agence.' };
      }
      try {
        const parsed = JSON.parse(rawJson) as AppDatabase;
        if (!Array.isArray(parsed.users) || !Array.isArray(parsed.clients) || !Array.isArray(parsed.dossiers)) {
          return { ok: false, message: 'Structure de sauvegarde invalide.' };
        }
        setDb({
          ...parsed,
          auditLogs: appendAudit(
            parsed.auditLogs || [],
            { id: currentUser.id, nom: currentUser.nomComplet, role: currentUser.role },
            'SAUVEGARDE_DONNEES',
            'Restauration JSON',
            `Restauration complète effectuée (${parsed.clients.length} clients, ${parsed.dossiers.length} dossiers).`
          ),
        });
        notify('Sauvegarde restaurée avec succès.', 'success');
        return { ok: true, message: 'Données restaurées.' };
      } catch {
        return { ok: false, message: 'Impossible de lire le JSON de sauvegarde.' };
      }
    },
    [currentUser, notify]
  );

  const resetDemoData = useCallback(async () => {
    const fresh = await buildSeedDatabase();
    setDb(fresh);
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(fresh));
    notify('Données de démonstration réinitialisées.', 'info');
  }, [notify]);

  const value: AppContextValue = {
    ready,
    db,
    currentUser,
    currentClient,
    sessionWarningSeconds,
    toasts,
    dismissToast,
    notify,
    attemptLogin,
    verifyMfaAndLogin,
    logout,
    extendSession,
    requestPasswordReset,
    changeOwnPassword,
    logAccessDenied,
    createClient,
    updateClient,
    updateOwnClientProfile,
    createDossier,
    updateDossierInfo,
    updateDossierStatus,
    importStructuredDossiers,
    addOperationSuivi,
    addRelance,
    completeRelance,
    rescheduleRelance,
    createClientMessage,
    replyToMessage,
    markNotificationRead,
    markAllNotificationsRead,
    createPortalAccountForClient,
    toggleUserActive,
    toggleUserMfa,
    adminResetUserPassword,
    updateSettings,
    updateStatusConfig,
    recordAuditExport,
    exportBackupJson,
    restoreBackupJson,
    resetDemoData,
    getAccessibleDossiers,
    getAccessibleDossierById,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé à l’intérieur de AppProvider');
  return ctx;
}
