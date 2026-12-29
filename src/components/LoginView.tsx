import React, { useState } from 'react';
import { ArrowRight, ExternalLink, KeyRound, Lock, Mail, MapPin, Phone, ShieldCheck, UserCheck, Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_CREDENTIALS } from '../data/seed';
import { ArcLogo } from './ui/ArcLogo';
import { FieldLabel, btnPrimary, btnSecondary, inputClass } from './ui/Primitives';

type Mode = 'login' | 'mfa' | 'reset';

export const LoginView: React.FC = () => {
  const { attemptLogin, verifyMfaAndLogin, requestPasswordReset, db } = useApp();

  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [mfaDemoCode, setMfaDemoCode] = useState<string | null>(null);
  const [mfaInput, setMfaInput] = useState('');

  const [resetEmail, setResetEmail] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await attemptLogin(email, password);
      if (res.status === 'MFA_REQUIRED' && res.pendingUserId) {
        setPendingUserId(res.pendingUserId);
        setMfaDemoCode(res.mfaDemoCode ?? null);
        setMfaInput('');
        setMode('mfa');
      } else if (res.status === 'ERROR') {
        setError(res.message || 'Connexion impossible.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMfa = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!pendingUserId) return;
    const res = verifyMfaAndLogin(pendingUserId, mfaInput);
    if (res.status === 'ERROR') {
      setError(res.message || 'Code incorrect.');
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (resetPassword !== resetConfirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestPasswordReset(resetEmail, resetPassword);
      if (res.ok) {
        setSuccess(res.message);
        setEmail(resetEmail);
        setPassword('');
        setMode('login');
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (targetEmail: string, targetPassword: string) => {
    setMode('login');
    setError(null);
    setSuccess(null);
    setEmail(targetEmail);
    setPassword(targetPassword);
  };

  return (
    <div className="min-h-screen bg-[#F2F5F9] flex flex-col">
      <div className="arc-accent-bar w-full shrink-0" aria-hidden="true" />
      <div className="flex flex-1 flex-col lg:flex-row">
      {/* Panneau institutionnel officiel ARC Recouvrement (#003366 → #0A4B63) */}
      <div className="flex flex-col justify-between bg-gradient-to-br from-[#002244] via-[#003366] to-[#0A4B63] px-8 py-10 text-white lg:w-[46%] lg:px-14 lg:py-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <ArcLogo size="lg" />
          <a
            href="https://arc-recouvrement.tn/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#CCE6FF] transition-colors hover:bg-[#007ACC] hover:text-white whitespace-nowrap"
          >
            <span>arc-recouvrement.tn</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="my-10 max-w-lg lg:my-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
            Portail client &amp; gestion interne
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-[34px]">
            Suivi transparent et sécurisé de vos dossiers de recouvrement.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[#E0EEFA]">
            Espace intégré au site officiel d’<strong className="font-semibold text-white">ARC Recouvrement Tunisie</strong> permettant de suivre l’avancement amiable et judiciaire des dossiers en toute confidentialité.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-xs">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Lock className="h-4 w-4 text-[#7DD3FC]" />
                <span>Isolation stricte</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#DCEBF7]">
                Chaque client accède uniquement à ses propres références et observations publiées.
              </p>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-xs">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-[#00AAFF]" />
                <span>Zéro document stocké</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#DCEBF7]">
                Aucun contrat, facture ou pièce jointe n’est hébergé sur ce portail.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-white/15 pt-5 text-xs text-[#CCE6FF]">
          <div className="flex flex-wrap gap-x-5 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#00AAFF]" aria-hidden="true" />
              <span>51 Av. Habib Bourguiba, 2080 Ariana, Tunis</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Phone className="h-3.5 w-3.5 text-[#00AAFF]" aria-hidden="true" />
              <span>+216 70 221 477</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-[#00AAFF]" aria-hidden="true" />
              <span>{db?.settings.emailContact ?? 'contact@arc-recouvrement.tn'}</span>
            </span>
          </div>
          <p className="text-[11px] text-[#9BB9D8]">
            Conformité à la loi organique n° 2004-63 du 27 juillet 2004 relative à la protection des données personnelles.
          </p>
        </div>
      </div>

      {/* Zone du formulaire de connexion */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 sm:px-10 lg:px-16">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border-[1.5px] border-[#C5D3E0] bg-white shadow-lg">
          <div className="arc-accent-bar w-full" aria-hidden="true" />
          <div className="p-7 sm:p-8">
          {mode === 'login' && (
            <>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#003366]">
                Connexion au portail
              </h2>
              <p className="mt-1.5 text-sm text-[#475569]">
                Saisissez votre identifiant professionnel et votre mot de passe.
              </p>

              {error ? (
                <div role="alert" className="mt-5 rounded-lg border-2 border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]">
                  {error}
                </div>
              ) : null}
              {success ? (
                <div className="mt-5 rounded-lg border-2 border-[#059669] bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#065F46]">
                  {success}
                </div>
              ) : null}

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <FieldLabel htmlFor="login-email" required>
                    Identifiant (email)
                  </FieldLabel>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="prenom.nom@entreprise.tn"
                    className={inputClass}
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="login-password" className="text-[13px] font-semibold text-[#1E293B]">
                      Mot de passe <span className="font-bold text-[#DC2626]">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccess(null);
                        setResetEmail(email);
                        setMode('reset');
                      }}
                      className="text-xs font-semibold text-[#007ACC] hover:text-[#003366] hover:underline"
                    >
                      Mot de passe oublié ?
                    </button>
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Votre mot de passe"
                    className={inputClass}
                  />
                </div>

                <button type="submit" disabled={loading} className={`${btnPrimary} w-full py-3`}>
                  <span>{loading ? 'Vérification…' : 'Se connecter'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {/* Color-coded quick fill demo accounts */}
              <div className="mt-7 border-t-[1.5px] border-[#E2E8F0] pt-5">
                <p className="text-xs font-semibold text-[#475569]">
                  Comptes d’accès de démonstration
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => fillDemo(DEMO_CREDENTIALS.chef.email, DEMO_CREDENTIALS.chef.password)}
                    className="flex items-center justify-between rounded-xl border-[1.5px] border-[#9BB9D8] bg-[#EBF3FA] px-3.5 py-2.5 text-left transition-colors hover:bg-[#D6E6F5]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#003366] text-white">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#003366]">Chef d’agence — Ridha Alouene (MFA)</div>
                        <div className="truncate font-mono text-xs text-[#005599]">{DEMO_CREDENTIALS.chef.email}</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#003366] shrink-0">Remplir</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fillDemo(DEMO_CREDENTIALS.client1.email, DEMO_CREDENTIALS.client1.password)}
                    className="flex items-center justify-between rounded-xl border-[1.5px] border-[#7CCBE8] bg-[#ECF7FC] px-3.5 py-2.5 text-left transition-colors hover:bg-[#D7EFF9]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#007ACC] text-white">
                        <UserCheck className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#0A4B63]">Client — ST Logistique</div>
                        <div className="truncate font-mono text-xs text-[#007ACC]">{DEMO_CREDENTIALS.client1.email}</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#007ACC] shrink-0">Remplir</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fillDemo(DEMO_CREDENTIALS.client2.email, DEMO_CREDENTIALS.client2.password)}
                    className="flex items-center justify-between rounded-xl border-[1.5px] border-[#7CCBE8] bg-[#ECF7FC] px-3.5 py-2.5 text-left transition-colors hover:bg-[#D7EFF9]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#149ED3] text-white">
                        <UserCheck className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#0A4B63]">Client — Ben Ali Distribution</div>
                        <div className="truncate font-mono text-xs text-[#007ACC]">{DEMO_CREDENTIALS.client2.email}</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#007ACC] shrink-0">Remplir</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {mode === 'mfa' && (
            <>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#003366] text-white shadow-sm">
                <KeyRound className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#003366]">
                Vérification multifacteur
              </h2>
              <p className="mt-1.5 text-sm text-[#475569]">
                Saisissez le code temporaire à 6 chiffres pour accéder à l’espace de gestion de l’agence.
              </p>

              {mfaDemoCode ? (
                <div className="mt-5 rounded-xl border-2 border-[#007ACC] bg-[#EBF6FC] px-4 py-3.5 text-[#003366]">
                  <span className="block text-xs font-semibold text-[#005599]">Code temporaire simulé (session locale)</span>
                  <span className="mt-1 block font-mono text-2xl font-bold tracking-[0.25em] tabular-nums text-[#003366]">
                    {mfaDemoCode}
                  </span>
                </div>
              ) : null}

              {error ? (
                <div role="alert" className="mt-4 rounded-lg border-2 border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]">
                  {error}
                </div>
              ) : null}

              <form onSubmit={handleMfa} className="mt-5 space-y-4">
                <div>
                  <FieldLabel htmlFor="mfa-code" required>
                    Code de vérification (6 chiffres)
                  </FieldLabel>
                  <input
                    id="mfa-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={mfaInput}
                    onChange={(e) => setMfaInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className={`${inputClass} font-mono text-xl font-bold tracking-[0.25em] tabular-nums`}
                  />
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setPendingUserId(null);
                      setMfaDemoCode(null);
                    }}
                    className={btnSecondary}
                  >
                    Retour
                  </button>
                  <button type="submit" className={`${btnPrimary} flex-1 py-2.5`}>
                    Valider et accéder
                  </button>
                </div>
              </form>
            </>
          )}

          {mode === 'reset' && (
            <>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#003366]">
                Réinitialisation du mot de passe
              </h2>
              <p className="mt-1.5 text-sm text-[#475569]">
                Renseignez votre identifiant pour définir un nouveau mot de passe sécurisé (8 caractères minimum).
              </p>

              {error ? (
                <div role="alert" className="mt-5 rounded-lg border-2 border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]">
                  {error}
                </div>
              ) : null}

              <form onSubmit={handleReset} className="mt-6 space-y-4">
                <div>
                  <FieldLabel htmlFor="reset-email" required>
                    Identifiant (email)
                  </FieldLabel>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="votre.email@entreprise.tn"
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="reset-password" required>
                    Nouveau mot de passe
                  </FieldLabel>
                  <input
                    id="reset-password"
                    type="password"
                    required
                    minLength={8}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="Au moins 8 caractères"
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="reset-confirm" required>
                    Confirmer le mot de passe
                  </FieldLabel>
                  <input
                    id="reset-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={resetConfirm}
                    onChange={(e) => setResetConfirm(e.target.value)}
                    placeholder="Répétez le mot de passe"
                    className={inputClass}
                  />
                </div>
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={btnSecondary}
                  >
                    Annuler
                  </button>
                  <button type="submit" disabled={loading} className={`${btnPrimary} flex-1 py-2.5`}>
                    {loading ? 'Mise à jour…' : 'Réinitialiser'}
                  </button>
                </div>
              </form>
            </>
          )}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
