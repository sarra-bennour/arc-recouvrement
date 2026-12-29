import React, { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTimeFr } from '../../utils/format';
import { FieldLabel, PageHeader, btnDanger, btnPrimary, btnSecondary, inputClass } from '../ui/Primitives';

export const ParametresView: React.FC = () => {
  const {
    db,
    updateSettings,
    updateStatusConfig,
    exportBackupJson,
    restoreBackupJson,
    resetDemoData,
    notify,
  } = useApp();

  const [section, setSection] = useState<'general' | 'statuts' | 'notifications' | 'sauvegarde'>('general');

  const [nomAgence, setNomAgence] = useState(db?.settings.nomAgence ?? '');
  const [emailContact, setEmailContact] = useState(db?.settings.emailContact ?? '');
  const [telephoneContact, setTelephoneContact] = useState(db?.settings.telephoneContact ?? '');
  const [adresseAgence, setAdresseAgence] = useState(db?.settings.adresseAgence ?? '');
  const [inactiviteMinutes, setInactiviteMinutes] = useState(db?.settings.inactiviteMinutes ?? 15);
  const [seuilSansMajJours, setSeuilSansMajJours] = useState(db?.settings.seuilSansMajJours ?? 7);
  const [mfaObligatoireChef, setMfaObligatoireChef] = useState(db?.settings.mfaObligatoireChef ?? true);

  const [restoreText, setRestoreText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!db) return null;

  const saveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      nomAgence,
      emailContact,
      telephoneContact,
      adresseAgence,
      inactiviteMinutes: Math.max(2, Number(inactiviteMinutes) || 15),
      seuilSansMajJours: Math.max(1, Number(seuilSansMajJours) || 7),
      mfaObligatoireChef,
    });
  };

  const toggleNotifRule = (key: string) => {
    updateSettings({
      notifications: db.settings.notifications.map((r) =>
        r.key === key ? { ...r, emailEnabled: !r.emailEnabled } : r
      ),
    });
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sauvegarde-arcrecouvrement-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Sauvegarde JSON téléchargée.', 'success');
  };

  const handleRestore = () => {
    const res = restoreBackupJson(restoreText);
    if (res.ok) setRestoreText('');
    else notify(res.message, 'error');
  };

  const simulatedEmails = db.notifications
    .filter((n) => n.emailSimuleEnvoye)
    .sort((a, b) => new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Paramétrage des statuts et notifications"
        subtitle="Configuration de l’agence, règles de cycle de vie, notifications email non confidentielles et sauvegardes (RPO 24h / RTO 8h)."
      />

      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-[#E2E8F0]/70 p-1.5 w-fit">
        {(
          [
            { key: 'general', label: 'Agence & sécurité' },
            { key: 'statuts', label: 'Référentiel des statuts' },
            { key: 'notifications', label: 'Notifications & emails' },
            { key: 'sauvegarde', label: 'Sauvegarde & reprise' },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSection(t.key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              section === t.key
                ? 'bg-[#003366] text-white shadow-xs'
                : 'text-[#334155] hover:bg-white hover:text-[#0F172A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {section === 'general' ? (
        <form
          onSubmit={saveGeneral}
          className="max-w-2xl overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs"
        >
          <div className="border-b-[1.5px] border-[#B6CCE0] bg-[#EBF3FA] px-6 py-4">
            <h2 className="text-base font-bold text-[#0F172A]">Coordonnées & politique de sécurité</h2>
            <p className="text-xs font-medium text-[#003366]">
              Paramètres généraux de l’agence, délai d’inactivité et authentification MFA.
            </p>
          </div>
          <div className="space-y-4 p-6">
            <div>
              <FieldLabel required>Nom de l’agence</FieldLabel>
              <input required value={nomAgence} onChange={(e) => setNomAgence(e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel required>Email de contact</FieldLabel>
                <input type="email" required value={emailContact} onChange={(e) => setEmailContact(e.target.value)} className={inputClass} />
              </div>
              <div>
                <FieldLabel>Téléphone</FieldLabel>
                <input value={telephoneContact} onChange={(e) => setTelephoneContact(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div>
              <FieldLabel>Adresse</FieldLabel>
              <input value={adresseAgence} onChange={(e) => setAdresseAgence(e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t-[1.5px] border-[#E2E8F0] pt-4">
              <div>
                <FieldLabel hint="Déconnexion auto (§2.3)">Délai d’inactivité (minutes)</FieldLabel>
                <input
                  type="number"
                  min={2}
                  max={120}
                  value={inactiviteMinutes}
                  onChange={(e) => setInactiviteMinutes(Number(e.target.value))}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <FieldLabel hint="Alerte tableau de bord">Seuil « sans MAJ récente » (jours)</FieldLabel>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={seuilSansMajJours}
                  onChange={(e) => setSeuilSansMajJours(Number(e.target.value))}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>
            <label className="flex items-center gap-2.5 rounded-lg border-[1.5px] border-[#B6CCE0] bg-[#EBF3FA] p-3 text-sm font-medium text-[#003366] cursor-pointer">
              <input
                type="checkbox"
                checked={mfaObligatoireChef}
                onChange={(e) => setMfaObligatoireChef(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <span>Exiger l’authentification multifacteur (MFA) pour le chef d’agence</span>
            </label>
            <div className="pt-2">
              <button type="submit" className={btnPrimary}>Enregistrer les paramètres</button>
            </div>
          </div>
        </form>
      ) : null}

      {section === 'statuts' ? (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="table-head-agency border-b-[1.5px] border-[#B6CCE0] text-xs font-bold">
                <th className="px-4 py-3.5">Code</th>
                <th className="px-4 py-3.5">Libellé affiché</th>
                <th className="px-4 py-3.5">Signification</th>
                <th className="px-4 py-3.5 text-right">Actif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {db.statuts.map((s, idx) => (
                <tr key={s.code} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-[#003366] whitespace-nowrap">{s.code}</td>
                  <td className="px-4 py-3">
                    <input
                      value={s.label}
                      onChange={(e) => updateStatusConfig(s.code, { label: e.target.value })}
                      className={`${inputClass} py-1.5`}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      value={s.description}
                      onChange={(e) => updateStatusConfig(s.code, { description: e.target.value })}
                      className={`${inputClass} py-1.5`}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <input
                      type="checkbox"
                      checked={s.active}
                      onChange={(e) => updateStatusConfig(s.code, { active: e.target.checked })}
                      className="h-4 w-4 rounded cursor-pointer"
                      aria-label={`Activer le statut ${s.label}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {section === 'notifications' ? (
        <div className="space-y-6">
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
            <div className="border-b-[1.5px] border-[#B6CCE0] bg-[#EBF3FA] px-5 py-4">
              <h2 className="text-base font-bold text-[#0F172A]">Déclencheurs d’envoi email (§6.4)</h2>
              <p className="text-xs font-medium text-[#003366]">
                Les emails ne transmettent jamais d’informations confidentielles : ils invitent à se connecter au portail.
              </p>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {db.settings.notifications.map((rule, idx) => (
                <label
                  key={rule.key}
                  className={`flex items-center justify-between gap-4 px-5 py-3.5 cursor-pointer hover:bg-[#EBF3FA] transition-colors ${
                    idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A]">{rule.label}</div>
                    <div className="text-xs font-medium text-[#475569]">
                      {rule.description} · Destinataire :{' '}
                      <span className={rule.destinataire === 'CLIENT' ? 'font-bold text-[#007ACC]' : 'font-bold text-[#003366]'}>
                        {rule.destinataire === 'CLIENT' ? 'Client' : 'Chef d’agence'}
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={rule.emailEnabled}
                    onChange={() => toggleNotifRule(rule.key)}
                    className="h-4 w-4 rounded shrink-0"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#5CC0E6] bg-white shadow-xs">
            <div className="border-b-[1.5px] border-[#9BD4EB] bg-[#E6F5FC] px-5 py-4">
              <h2 className="text-base font-bold text-[#0A4B63]">Journal des notifications envoyées (simulation SMTP)</h2>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {simulatedEmails.slice(0, 8).map((n, idx) => (
                <div key={n.id} className={`px-5 py-3.5 text-xs ${idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-bold text-[#0F172A]">{n.titre}</span>
                    <span className="font-mono font-semibold text-[#007ACC] tabular-nums">{formatDateTimeFr(n.dateHeure)}</span>
                  </div>
                  <p className="mt-1 text-[#334155]">{n.resumeEmail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {section === 'sauvegarde' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
            <div className="border-b-[1.5px] border-[#B6CCE0] bg-[#EBF3FA] px-6 py-4">
              <h2 className="text-base font-bold text-[#0F172A]">Sauvegarde des données structurées (§9.5)</h2>
            </div>
            <div className="space-y-4 p-6">
              <p className="text-sm text-[#334155]">
                Objectifs cibles : <strong className="text-[#0F172A]">RPO 24 heures</strong> et <strong className="text-[#0F172A]">RTO 8 heures maximum</strong>. L’archive ne contient aucun fichier binaire ni pièce jointe.
              </p>
              <div className="display-field text-xs">
                <p className="font-semibold text-[#475569]">Dernière sauvegarde enregistrée</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#003366] tabular-nums">
                  {formatDateTimeFr(db.settings.derniereSauvegarde)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <button type="button" onClick={handleDownloadBackup} className={btnPrimary}>
                  <Download className="h-4 w-4" />
                  <span>Télécharger la sauvegarde JSON</span>
                </button>
                {!confirmReset ? (
                  <button type="button" onClick={() => setConfirmReset(true)} className={btnDanger}>
                    <RotateCcw className="h-4 w-4" />
                    <span>Réinitialiser la démo</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await resetDemoData();
                        setConfirmReset(false);
                      }}
                      className={btnDanger}
                    >
                      Confirmer la réinitialisation
                    </button>
                    <button type="button" onClick={() => setConfirmReset(false)} className={btnSecondary}>
                      Annuler
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
            <div className="border-b-[1.5px] border-[#FCD34D] bg-[#FFFBEB] px-6 py-4">
              <h2 className="text-base font-bold text-[#92400E]">Restauration depuis un instantané JSON</h2>
            </div>
            <div className="space-y-3 p-6">
              <p className="text-xs font-medium text-[#475569]">
                Collez le contenu d’une sauvegarde JSON structurée pour restaurer les données.
              </p>
              <textarea
                rows={6}
                value={restoreText}
                onChange={(e) => setRestoreText(e.target.value)}
                placeholder='{"users": [...], "clients": [...], "dossiers": [...]}'
                className={`${inputClass} font-mono text-xs`}
              />
              <button
                type="button"
                disabled={!restoreText.trim()}
                onClick={handleRestore}
                className={btnSecondary}
              >
                Restaurer les données
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
