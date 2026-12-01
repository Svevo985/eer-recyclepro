// ============================================================
// EER RecyclePro — A.S.H.A. (Analysis, Staging, Hardening, Approval)
// Workflow di remediation bug a doppia approvazione
// ============================================================

import { randomBytes, createHash } from 'crypto';
import { v4 as uuid } from 'uuid';

// ============================================================
// Tipi
// ============================================================

export type ASHAFase = 'autorizzazione' | 'riproduzione' | 'patch' | 'seconda_approvazione' | 'deploy';

export interface ASHAAutorizzazione {
  id: string;
  hash_incidente: string;
  admin_id: string;
  autorizzato: boolean;
  magic_link_token: string | null;
  creato_a: string;
  autorizzato_a: string | null;
}

export interface ASHABugReport {
  hash_incidente: string;
  fase: ASHAFase;
  errore: string;
  stack_trace: string;
  contesto_tecnico: string;
  area_colpita: string;
  gravita: 'bassa' | 'media' | 'alta' | 'critica';
  impatto: string;
  file_coinvolti: string[];
  riproducibile: boolean | null;
  patch_diff: string | null;
  patch_branch: string | null;
  smoke_test: boolean | null;
  regression_test: boolean | null;
  type_check: boolean | null;
  lint_check: boolean | null;
  sast_check: boolean | null;
  seconda_approvazione: boolean | null;
  admin_approvante: string | null;
  seconda_approvazione_token: string | null;
  creato_a: string;
  aggiornato_a: string;
}

export interface ASHADeployLog {
  hash_incidente: string;
  admin_id: string;
  deployato_a: string;
  commit_hash: string;
  rollback_available: boolean;
}

// ============================================================
// Stato A.S.H.A. (in-memory per produzione, DB per persistenza)
// ============================================================

interface ASHARunningState {
  autorizzazione: ASHAAutorizzazione | null;
  report: ASHABugReport | null;
  deployLog: ASHADeployLog | null;
}

const ashaStates = new Map<string, ASHARunningState>();

// ============================================================
// Generazione hash incidente da errore + contesto
// ============================================================

function generateIncidentHash(errore: string, contesto: string, file: string[]): string {
  const payload = `${errore}|${contesto}|${file.sort().join(',')}`;
  return createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

// ============================================================
// Generazione magic link monouso
// ============================================================

function generateMagicLinkToken(): string {
  return randomBytes(32).toString('hex');
}

// ============================================================
// Fase 1: Raccolta errore e richiesta autorizzazione
// ============================================================

export function ashaRaccogliErrore(
  errore: string,
  stackTrace: string,
  contestoTecnico: string,
  areaColpita: string,
  fileCoinvolti: string[],
  adminId: string
): { hash_incidente: string; autorizzazione_id: string; magic_link: string } {
  const hash = generateIncidentHash(errore, contestoTecnico, fileCoinvolti);

  // Verifica duplicati
  const existing = ashaStates.get(hash);
  if (existing && existing.autorizzazione && !existing.autorizzazione.autorizzato) {
    return {
      hash_incidente: hash,
      autorizzazione_id: existing.autorizzazione.id,
      magic_link: 'INCIDENTE_GIA_SEGALATO',
    };
  }

  const auth: ASHAAutorizzazione = {
    id: uuid(),
    hash_incidente: hash,
    admin_id: adminId,
    autorizzato: false,
    magic_link_token: generateMagicLinkToken(),
    creato_a: new Date().toISOString(),
    autorizzato_a: null,
  };

  const report: ASHABugReport = {
    hash_incidente: hash,
    fase: 'autorizzazione',
    errore,
    stack_trace: stackTrace,
    contesto_tecnico: contestoTecnico,
    area_colpita: areaColpita,
    gravita: 'media',
    impatto: '',
    file_coinvolti: fileCoinvolti,
    riproducibile: null,
    patch_diff: null,
    patch_branch: null,
    smoke_test: null,
    regression_test: null,
    type_check: null,
    lint_check: null,
    sast_check: null,
    seconda_approvazione: null,
    admin_approvante: null,
    seconda_approvazione_token: null,
    creato_a: new Date().toISOString(),
    aggiornato_a: new Date().toISOString(),
  };

  const state: ASHARunningState = {
    autorizzazione: auth,
    report,
    deployLog: null,
  };

  ashaStates.set(hash, state);

  return {
    hash_incidente: hash,
    autorizzazione_id: auth.id,
    magic_link: auth.magic_link_token,
  };
}

// ============================================================
// Fase 1: Verifica autorizzazione (magic link + MFA)
// ============================================================

export function ashaVerificaAutorizzazione(
  hash_incidente: string,
  magic_link_token: string,
  adminId: string,
  mfaCode: string
): { success: boolean; message: string } {
  const state = ashaStates.get(hash_incidente);
  if (!state || !state.autorizzazione) {
    return { success: false, message: 'Incidente non trovato' };
  }

  if (state.autorizzazione.autorizzato) {
    return { success: false, message: 'Autorizzazione già concessa' };
  }

  if (state.autorizzazione.magic_link_token !== magic_link_token) {
    return { success: false, message: 'Magic link non valido o scaduto' };
  }

  if (state.autorizzazione.admin_id !== adminId) {
    return { success: false, message: 'Admin non corrispondente' };
  }

  // Verifica MFA TOTP (placeholder — integrare con server/auth/mfa.ts)
  if (!mfaCode || mfaCode.length !== 6) {
    return { success: false, message: 'Codice MFA richiesto' };
  }

  // Autorizzazione concessa
  state.autorizzazione.autorizzato = true;
  state.autorizzazione.autorizzato_a = new Date().toISOString();
  state.autorizzazione.magic_link_token = null; // Invalida magic link
  state.report.fase = 'riproduzione';
  state.report.aggiornato_a = new Date().toISOString();

  return { success: true, message: 'Autorizzazione concessa. Fase 2: riproduzione in staging' };
}

// ============================================================
// Fase 2: Riproduzione bug in staging
// ============================================================

export function ashaSegnalaRiproduzione(
  hash_incidente: string,
  riproducibile: boolean,
  evidenza: string
): { success: boolean; message: string } {
  const state = ashaStates.get(hash_incidente);
  if (!state || !state.autorizzazione?.autorizzato) {
    return { success: false, message: 'Autorizzazione non concessa' };
  }

  if (state.report.fase !== 'riproduzione') {
    return { success: false, message: 'Fase non corrispondente' };
  }

  state.report.riproducibile = riproducibile;
  state.report.contesto_tecnico = `${state.report.contesto_tecnico}\n\nEvidenza: ${evidenza}`;
  state.report.fase = riproducibile ? 'patch' : 'autorizzazione'; // Se non riproducibile, torna indietro
  state.report.aggiornato_a = new Date().toISOString();

  if (!riproducibile) {
    return { success: false, message: 'Bug non riproducibile. Report generato. Notifica admin.' };
  }

  return { success: true, message: 'Bug riprodotto. Fase 3: generazione patch' };
}

// ============================================================
// Fase 3: Proposta patch e verifica
// ============================================================

export function ashaProponiPatch(
  hash_incidente: string,
  patchDiff: string,
  branchName: string
): { success: boolean; message: string } {
  const state = ashaStates.get(hash_incidente);
  if (!state || state.report.fase !== 'patch') {
    return { success: false, message: 'Fase patch non attiva' };
  }

  state.report.patch_diff = patchDiff;
  state.report.patch_branch = branchName;
  state.report.aggiornato_a = new Date().toISOString();

  return { success: true, message: 'Patch proposta. Eseguire test di verifica.' };
}

export function ashaAggiornaTestEsiti(
  hash_incidente: string,
  testResults: {
    smoke_test?: boolean;
    regression_test?: boolean;
    type_check?: boolean;
    lint_check?: boolean;
    sast_check?: boolean;
  }
): { success: boolean; message: string } {
  const state = ashaStates.get(hash_incidente);
  if (!state || state.report.fase !== 'patch') {
    return { success: false, message: 'Fase patch non attiva' };
  }

  if (testResults.smoke_test !== undefined) state.report.smoke_test = testResults.smoke_test;
  if (testResults.regression_test !== undefined) state.report.regression_test = testResults.regression_test;
  if (testResults.type_check !== undefined) state.report.type_check = testResults.type_check;
  if (testResults.lint_check !== undefined) state.report.lint_check = testResults.lint_check;
  if (testResults.sast_check !== undefined) state.report.sast_check = testResults.sast_check;

  state.report.aggiornato_a = new Date().toISOString();

  // Verifica che tutti i test siano passati
  const allPassed =
    state.report.smoke_test === true &&
    state.report.regression_test === true &&
    state.report.type_check === true &&
    state.report.lint_check === true &&
    state.report.sast_check === true;

  if (allPassed) {
    state.report.fase = 'seconda_approvazione';
    state.report.aggiornato_a = new Date().toISOString();
    return { success: true, message: 'Tutti i test passati. Fase 4: seconda approvazione' };
  }

  return { success: false, message: 'Alcuni test non passati. Patch non candidata al rilascio.' };
}

// ============================================================
// Fase 4: Seconda approvazione
// ============================================================

export function ashaRichiediSecondaApprovazione(hash_incidente: string): { success: boolean; message: string; token: string } {
  const state = ashaStates.get(hash_incidente);
  if (!state || state.report.fase !== 'seconda_approvazione') {
    return { success: false, message: 'Fase seconda approvazione non attiva', token: '' };
  }

  const token = generateMagicLinkToken();
  state.report.seconda_approvazione_token = token;
  state.report.aggiornato_a = new Date().toISOString();

  return { success: true, message: 'Seconda approvazione richiesta. Magic link inviato.', token };
}

export function ashaVerificaSecondaApprovazione(
  hash_incidente: string,
  token: string,
  adminId: string,
  mfaCode: string
): { success: boolean; message: string } {
  const state = ashaStates.get(hash_incidente);
  if (!state || state.report.fase !== 'seconda_approvazione') {
    return { success: false, message: 'Fase non corrispondente' };
  }

  if (state.report.seconda_approvazione === true) {
    return { success: false, message: 'Seconda approvazione già concessa' };
  }

  if (state.report.seconda_approvazione_token !== token) {
    return { success: false, message: 'Token non valido' };
  }

  if (!mfaCode || mfaCode.length !== 6) {
    return { success: false, message: 'Codice MFA richiesto' };
  }

  state.report.seconda_approvazione = true;
  state.report.admin_approvante = adminId;
  state.report.fase = 'deploy';
  state.report.aggiornato_a = new Date().toISOString();

  return { success: true, message: 'Seconda approvazione concessa. Fase 5: deploy controllato' };
}

// ============================================================
// Fase 5: Deploy controllato
// ============================================================

export function ashaRegistraDeploy(
  hash_incidente: string,
  adminId: string,
  commitHash: string,
  rollbackAvailable: boolean
): { success: boolean; message: string } {
  const state = ashaStates.get(hash_incidente);
  if (!state || state.report.fase !== 'deploy') {
    return { success: false, message: 'Fase deploy non attiva' };
  }

  const deployLog: ASHADeployLog = {
    hash_incidente,
    admin_id: adminId,
    deployato_a: new Date().toISOString(),
    commit_hash: commitHash,
    rollback_available: rollbackAvailable,
  };

  state.deployLog = deployLog;
  state.report.aggiornato_a = new Date().toISOString();

  return { success: true, message: 'Deploy registrato. Audit trail completo.' };
}

// ============================================================
// Query stato A.S.H.A.
// ============================================================

export function ashaGetReport(hash_incidente: string): ASHABugReport | null {
  const state = ashaStates.get(hash_incidente);
  return state?.report || null;
}

export function ashaGetAutorizzazione(hash_incidente: string): ASHAAutorizzazione | null {
  const state = ashaStates.get(hash_incidente);
  return state?.autorizzazione || null;
}

export function ashaGetDeployLog(hash_incidente: string): ASHADeployLog | null {
  const state = ashaStates.get(hash_incidente);
  return state?.deployLog || null;
}

export function ashaListaIncidenti(): Array<{ hash: string; fase: ASHAFase; gravita: string; creato_a: string }> {
  const result = [];
  for (const [hash, state] of ashaStates.entries()) {
    if (state.report) {
      result.push({
        hash,
        fase: state.report.fase,
        gravita: state.report.gravita,
        creato_a: state.report.creato_a,
      });
    }
  }
  return result;
}
