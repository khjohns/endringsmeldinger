#!/usr/bin/env node
// Hook etter verktøykall og etter komprimering: sier fra til hovedtråden når konteksten passerer
// grensene i arbeidsøkt-skillen («Tid og kontekst», #3220). Den stopper aldri et kall.
import { closeSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const NEDRE_GRENSE = 500_000;
const STOPPGRENSE = 550_000;
const GJENTAK = 25_000;
const STANDARDVINDU = 400_000;
const REGEL = '.claude/skills/arbeidsokt/SKILL.md, «Tid og kontekst»';

const FORSTE_UTSNITT = 256 * 1024;
const STORSTE_UTSNITT = 64 * 1024 * 1024;

/** Tokens i siste svar i hovedtråden etter siste komprimering, eller null. Hopper over en avkuttet linje. */
function tokensISisteSvar(linjer) {
  for (let i = linjer.length - 1; i >= 0; i--) {
    if (linjer[i].includes('"subtype":"compact_boundary"')) return null;
    if (!linjer[i].includes('"usage"')) continue;
    let post;
    try {
      post = JSON.parse(linjer[i]);
    } catch {
      continue;
    }
    const { usage, model } = post.message ?? {};
    if (post.type !== 'assistant' || post.isSidechain || !usage || model === '<synthetic>')
      continue;
    return (
      (usage.input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.output_tokens ?? 0)
    );
  }
  return null;
}

/** Leser transkriptet bakfra, i større utsnitt til et svar er funnet. */
function maalKontekst(transkript) {
  const fil = openSync(transkript, 'r');
  try {
    const { size } = fstatSync(fil);
    for (let lengde = FORSTE_UTSNITT; ; lengde *= 4) {
      const utsnitt = Buffer.alloc(Math.min(lengde, size));
      const lest = readSync(fil, utsnitt, 0, utsnitt.length, size - utsnitt.length);
      const svar = tokensISisteSvar(utsnitt.toString('utf8', 0, lest).split('\n'));
      if (svar !== null || lengde >= size || lengde >= STORSTE_UTSNITT) return svar;
    }
  } finally {
    closeSync(fil);
  }
}

/** Komprimeringsvinduet for modellen: linja i innstillingene, ellers standardvinduet. */
function komprimeringsvindu({ model, context_window }) {
  const innstillinger = JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../settings.json'), 'utf8')
  );
  const modell = String(model ?? '').replace(/\[.*\]$/, '');
  const vindu = innstillinger.modelSettings?.[modell]?.autoCompactWindow;
  return Math.min(
    Number.isInteger(vindu) ? vindu : STANDARDVINDU,
    context_window?.context_window_size ?? Infinity
  );
}

/** Grensene, senket i takt med vinduet når det er mindre enn 700 000. */
function grenser(inn) {
  const vindu = komprimeringsvindu(inn);
  return {
    nedre: Math.min(NEDRE_GRENSE, Math.round((vindu * 5) / 7)),
    stopp: Math.min(STOPPGRENSE, Math.round((vindu * 11) / 14)),
  };
}

/** Sant for det første kallet på trinnet. Kall som går samtidig, får bare ett varsel. */
function forsteGang(mappe, trinn) {
  try {
    mkdirSync(mappe, { recursive: true });
    mkdirSync(path.join(mappe, String(trinn)));
    return true;
  } catch (feil) {
    if (feil.code === 'EEXIST') return false;
    throw feil;
  }
}

/** Mappa med trinnene økta har fått varsel om. */
const varselmappe = ({ session_id }) =>
  path.join(tmpdir(), 'kontekstvakt', path.basename(String(session_id)));

function varselEtterKall(inn) {
  const tokens = maalKontekst(inn.transcript_path);
  if (tokens === null) return null;
  const { nedre, stopp } = grenser(inn);
  if (tokens < nedre) return null;
  const trinn = tokens < stopp ? 0 : 1 + Math.floor((tokens - stopp) / GJENTAK);
  if (!forsteGang(varselmappe(inn), trinn)) return null;
  const tall = `kontekstvakt: konteksten er ${tokens} tokens`;
  return trinn === 0
    ? `${tall}, over ${nedre}. Vurder om økta skal overlevere. Regelen: ${REGEL}.`
    : `${tall}, over stoppgrensen ${stopp}. Push, skriv tilstanden i PR-en, meld fra og stopp. Regelen: ${REGEL}.`;
}

/** Tellingen begynner på nytt etter en komprimering. */
function varselEtterKomprimering(inn) {
  rmSync(varselmappe(inn), { recursive: true, force: true });
  return (
    'kontekstvakt: økta er komprimert. Les vedtakene, issuet og PR-beskrivelsen på nytt før du ' +
    `fortsetter, og meld fra til orkestratoren hvis økta har en. Regelen: ${REGEL}.`
  );
}

try {
  const inn = JSON.parse(readFileSync(0, 'utf8'));
  const tekst = inn.agent_id
    ? null
    : inn.hook_event_name === 'SessionStart'
      ? inn.source === 'compact' && varselEtterKomprimering(inn)
      : varselEtterKall(inn);
  if (tekst)
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: { hookEventName: inn.hook_event_name, additionalContext: tekst },
      })
    );
} catch (feil) {
  process.stderr.write(`kontekstvakt: kunne ikke måle konteksten (${feil.message}).\n`);
}
