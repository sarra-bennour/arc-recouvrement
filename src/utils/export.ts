import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Client, Dossier, DossierPriority, DossierStatusCode, StatusConfig } from '../types';
import { formatDateFr, getStatusLabel } from './format';

export interface ReportFilterSummary {
  periode: string;
  client: string;
  statut: string;
  nature: string;
  priorite: string;
}

export function exportDossiersToExcel(
  dossiers: Dossier[],
  clients: Client[],
  statuts: StatusConfig[],
  filters: ReportFilterSummary,
  agencyName: string
): void {
  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const rows = dossiers.map((d) => {
    const client = clientMap.get(d.clientId);
    return {
      'Référence dossier': d.reference,
      'Référence client': client?.reference ?? '—',
      'Client': client?.nomRaisonSociale ?? '—',
      'Référence externe': d.referenceExterne || '—',
      'Objet du dossier': d.objet,
      'Nature': d.nature,
      'Date de réception': formatDateFr(d.dateReception),
      'Priorité': d.priorite,
      'Statut': getStatusLabel(d.statut, statuts),
      'Dernière mise à jour': formatDateFr(d.dateDerniereMaj),
      'Observation communicable': d.observationCommunicable || '',
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
    { wch: 16 },
    { wch: 36 },
    { wch: 22 },
    { wch: 15 },
    { wch: 11 },
    { wch: 22 },
    { wch: 18 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Dossiers');

  const metaRows = [
    { Paramètre: 'Agence', Valeur: agencyName },
    { Paramètre: 'Date d’export', Valeur: formatDateFr(new Date().toISOString()) },
    { Paramètre: 'Nombre de dossiers', Valeur: String(dossiers.length) },
    { Paramètre: 'Période', Valeur: filters.periode },
    { Paramètre: 'Filtre client', Valeur: filters.client },
    { Paramètre: 'Filtre statut', Valeur: filters.statut },
    { Paramètre: 'Filtre nature', Valeur: filters.nature },
    { Paramètre: 'Filtre priorité', Valeur: filters.priorite },
    { Paramètre: 'Note de confidentialité', Valeur: 'Aucune pièce jointe ni note interne incluse.' },
  ];
  const metaSheet = XLSX.utils.json_to_sheet(metaRows);
  metaSheet['!cols'] = [{ wch: 26 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, metaSheet, 'Synthèse');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `rapport-dossiers-${stamp}.xlsx`);
}

export function exportDossiersToPdf(
  dossiers: Dossier[],
  clients: Client[],
  statuts: StatusConfig[],
  filters: ReportFilterSummary,
  agencyName: string
): void {
  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(16);
  doc.setTextColor(0, 51, 102);
  doc.text(`${agencyName} — Rapport de suivi des dossiers`, 40, 42);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Généré le ${formatDateFr(new Date().toISOString())}  ·  Total : ${dossiers.length} dossier(s)  ·  Période : ${filters.periode}  ·  Client : ${filters.client}  ·  Statut : ${filters.statut}`,
    40,
    60
  );
  doc.text(
    `Nature : ${filters.nature}  ·  Priorité : ${filters.priorite}  ·  Données structurées uniquement (aucun document stocké).`,
    40,
    74
  );

  const body = dossiers.map((d) => {
    const client = clientMap.get(d.clientId);
    return [
      d.reference,
      client?.nomRaisonSociale ?? '—',
      d.referenceExterne || '—',
      d.objet,
      d.nature,
      formatDateFr(d.dateReception),
      d.priorite,
      getStatusLabel(d.statut, statuts),
      formatDateFr(d.dateDerniereMaj),
    ];
  });

  autoTable(doc, {
    startY: 90,
    head: [['Référence', 'Client', 'Réf. externe', 'Objet', 'Nature', 'Réception', 'Priorité', 'Statut', 'Dernière MAJ']],
    body,
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [20, 28, 36],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [0, 51, 102],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [235, 246, 252],
    },
    margin: { left: 40, right: 40 },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`rapport-dossiers-${stamp}.pdf`);
}

export interface ParsedImportDossier {
  clientRef: string;
  referenceExterne: string;
  objet: string;
  nature: string;
  dateReception: string;
  priorite: DossierPriority;
  statut: DossierStatusCode;
  observationInterne: string;
  observationCommunicable: string;
  valide: boolean;
  erreur?: string;
}

const VALID_PRIORITIES: DossierPriority[] = ['Faible', 'Normale', 'Élevée', 'Urgente'];

/**
 * Parses structured tabular rows from an Excel/CSV file purely in memory.
 * Per TDR §11: "Les fichiers Excel importés ne devront pas être conservés comme pièces jointes.
 * Seules les données structurées autorisées seront intégrées dans la base."
 */
export async function parseDossiersSpreadsheet(
  file: File,
  clients: Client[]
): Promise<ParsedImportDossier[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const clientRefSet = new Set(clients.map((c) => c.reference.trim().toUpperCase()));

  return rawRows.map((row) => {
    const clientRef = String(row['RefClient'] || row['Référence client'] || row['clientRef'] || '').trim().toUpperCase();
    const objet = String(row['Objet'] || row['Objet du dossier'] || row['objet'] || '').trim();
    const nature = String(row['Nature'] || row['nature'] || 'Créance commerciale').trim();
    const referenceExterne = String(row['RefExterne'] || row['Référence externe'] || row['referenceExterne'] || '').trim();
    const dateRaw = String(row['DateReception'] || row['Date de réception'] || '').trim();
    const prioRaw = String(row['Priorite'] || row['Priorité'] || 'Normale').trim();
    const observationInterne = String(row['ObservationInterne'] || row['Observation interne'] || '').trim();
    const observationCommunicable = String(row['ObservationCommunicable'] || row['Observation communicable'] || '').trim();

    const priorite: DossierPriority = VALID_PRIORITIES.includes(prioRaw as DossierPriority)
      ? (prioRaw as DossierPriority)
      : 'Normale';

    let dateReception = new Date().toISOString();
    if (dateRaw && !Number.isNaN(new Date(dateRaw).getTime())) {
      dateReception = new Date(dateRaw).toISOString();
    }

    let erreur: string | undefined;
    if (!clientRef || !clientRefSet.has(clientRef)) {
      erreur = `Client introuvable (${clientRef || 'vide'})`;
    } else if (!objet) {
      erreur = 'Objet du dossier manquant';
    }

    return {
      clientRef,
      referenceExterne,
      objet,
      nature: nature || 'Créance commerciale',
      dateReception,
      priorite,
      statut: 'NOUVEAU',
      observationInterne,
      observationCommunicable,
      valide: !erreur,
      erreur,
    };
  });
}

export function downloadExcelImportTemplate(): void {
  const rows = [
    {
      RefClient: 'CLI-2026-001',
      RefExterne: 'FAC-2026-9910',
      Objet: 'Recouvrement facture logistique trimestrielle',
      Nature: 'Facture B2B échue',
      DateReception: new Date().toISOString().slice(0, 10),
      Priorite: 'Normale',
      ObservationInterne: 'Note strictement interne à l’agence.',
      ObservationCommunicable: 'Dossier enregistré et pris en charge.',
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 16 },
    { wch: 38 },
    { wch: 22 },
    { wch: 14 },
    { wch: 12 },
    { wch: 32 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Modele_Import');
  XLSX.writeFile(wb, 'modele-import-dossiers.xlsx');
}
