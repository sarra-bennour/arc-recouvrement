import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatDateFr } from '../../utils/format';
import { FieldLabel, PageHeader, btnClientPrimary, inputClass } from '../ui/Primitives';

export const ClientProfilView: React.FC = () => {
  const { currentUser, currentClient, updateOwnClientProfile, changeOwnPassword } = useApp();

  const [telephone, setTelephone] = useState(currentClient?.telephone ?? '');
  const [adresse, setAdresse] = useState(currentClient?.adresse ?? '');

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!currentUser || !currentClient) return null;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateOwnClientProfile({ telephone, adresse });
  };

  const handleChangePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    if (newPwd !== confirmPwd) {
      setPwdMsg({ type: 'err', text: 'Les nouveaux mots de passe ne correspondent pas.' });
      return;
    }
    const res = await changeOwnPassword(currentPwd, newPwd);
    if (res.ok) {
      setPwdMsg({ type: 'ok', text: 'Votre mot de passe a été modifié avec succès.' });
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } else {
      setPwdMsg({ type: 'err', text: res.message });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profil et mot de passe"
        subtitle="Consultation de votre fiche et mise à jour limitée de vos coordonnées de contact (§2.2)."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="overflow-hidden rounded-xl border-[1.5px] border-[#9BD4EB] bg-white shadow-xs"
        >
          <div className="border-b-[1.5px] border-[#9BD4EB] bg-[#E6F5FC] px-6 py-4">
            <h2 className="text-base font-bold text-[#0A4B63]">Informations personnelles</h2>
            <p className="text-xs font-medium text-[#007ACC]">
              Les champs encadrés en gris sont en lecture seule ; seuls le téléphone et l’adresse sont modifiables.
            </p>
          </div>
          <div className="space-y-4 p-6">
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="display-field">
                <dt className="font-semibold text-[#475569]">Référence client</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-[#007ACC]">{currentClient.reference}</dd>
              </div>
              <div className="display-field">
                <dt className="font-semibold text-[#475569]">Date d’enregistrement</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                  {formatDateFr(currentClient.dateCreation)}
                </dd>
              </div>
              <div className="display-field col-span-2">
                <dt className="font-semibold text-[#475569]">Nom / Raison sociale</dt>
                <dd className="mt-1 text-sm font-bold text-[#0F172A]">{currentClient.nomRaisonSociale}</dd>
              </div>
              <div className="display-field col-span-2">
                <dt className="font-semibold text-[#475569]">Identifiant de connexion (email)</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-[#0F172A]">{currentUser.identifiant}</dd>
              </div>
            </dl>

            <div className="border-t-[1.5px] border-[#E2E8F0] pt-4 space-y-4">
              <div>
                <FieldLabel htmlFor="prof-tel">Téléphone</FieldLabel>
                <input
                  id="prof-tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor="prof-adr">Adresse</FieldLabel>
                <input
                  id="prof-adr"
                  value={adresse}
                  onChange={(e) => setAdresse(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <p className="rounded-lg border border-[#9BD4EB] bg-[#E6F5FC] px-3 py-2 text-xs font-medium text-[#0A4B63]">
              Pour modifier votre raison sociale, votre CIN / matricule fiscal ou votre adresse email, veuillez adresser une demande au chef d’agence.
            </p>

            <button type="submit" className={btnClientPrimary}>
              Mettre à jour mes coordonnées
            </button>
          </div>
        </form>

        <form
          onSubmit={handleChangePwd}
          className="overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs"
        >
          <div className="border-b-[1.5px] border-[#B6CCE0] bg-[#EBF3FA] px-6 py-4">
            <h2 className="text-base font-bold text-[#003366]">Sécurité du compte</h2>
            <p className="text-xs font-medium text-[#003366]">
              Choisissez un mot de passe unique d’au moins 8 caractères (condensat SHA-256 salé).
            </p>
          </div>

          <div className="space-y-4 p-6">
            {pwdMsg ? (
              <div
                className={`rounded-xl border-[1.5px] px-4 py-3 text-sm font-semibold ${
                  pwdMsg.type === 'ok'
                    ? 'border-[#34D399] bg-[#ECFDF5] text-[#065F46]'
                    : 'border-[#F87171] bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {pwdMsg.text}
              </div>
            ) : null}

            <div>
              <FieldLabel htmlFor="pwd-cur" required>Mot de passe actuel</FieldLabel>
              <input
                id="pwd-cur"
                type="password"
                required
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="pwd-new" required>Nouveau mot de passe</FieldLabel>
              <input
                id="pwd-new"
                type="password"
                required
                minLength={8}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="pwd-conf" required>Confirmer le nouveau mot de passe</FieldLabel>
              <input
                id="pwd-conf"
                type="password"
                required
                minLength={8}
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                className={inputClass}
              />
            </div>

            <button type="submit" className={btnClientPrimary}>
              Modifier le mot de passe
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
