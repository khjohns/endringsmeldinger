// Slipper bare kjente linjer fra `azd` og hooken i infra/utrulling.sh til loggen i
// «Utrulling til Azure» (utrulling.yml), som er offentlig. Navn og ID-er i Azure og det basen
// svarer, vises ikke. Antallet linjer som er holdt tilbake, står til slutt.
import { createInterface } from 'node:readline';

const FIL = String.raw`\d{14}_[a-z0-9_]+\.sql`;
const HEL_FIL = new RegExp(`^${FIL}$`);

/** Mønsteret for hele linjen, og det som vises når det ikke er linjen selv. */
const LINJER = [
  [/^SUCCESS: Environment refresh completed$/],
  [/^(SUCCESS: Your application was provisioned in Azure)( in [\d a-z]+)?\.?$/],
  [/^(Initialize bicep provider|Provisioning Azure resources) *(\(azd provision\))?$/],
  [
    /^(Creating a deployment plan|Comparing deployment state|Validating deployment|Creating\/Updating resources)$/,
  ],
  [/^\(.\) (Done|Failed|Skipped): ([A-Z][A-Za-z ]+): \S+( \([\d.a-z]+\))?$/, '$1: $2$3'],
  [/^Environment variable: ([A-Z_]+)$/, 'Mangler: $1'],
  [/^Anvender migrasjonene fra [0-9a-f]{40}\.$/],
  [/^Migreringen feilet\. Utrullingen stopper før bildene bygges og taggen endres\.$/],
  [/^Bygger koe-(web|server):[0-9a-f]{40}\.$/],
  [/^koe-(web|server):[0-9a-f]{40} finnes\.$/],
  [/^BILDETAG \(\S+\) er ikke lik HEAD .*$/, 'BILDETAG er ikke lik HEAD.'],
  [/^Arbeidstreet har ucommitterte endringer\..*$/, 'Arbeidstreet har ucommitterte endringer.'],
  [/^SQL_SERVER_FQDN og SQL_DATABASE mangler .*$/, 'SQL_SERVER_FQDN og SQL_DATABASE mangler.'],
  [/^Registeret finnes ikke i azd-miljøet\..*$/, 'Registeret finnes ikke i azd-miljøet.'],
];

/** Setningene i en avvisning fra `server/migrering.ts` som ikke har noe fra basen. */
const SETNINGER = new RegExp(
  [
    `${FIL} er anvendt, men finnes ikke i mappa\\.`,
    `${FIL} er endret etter at den ble anvendt\\.`,
    `${FIL} er ikke anvendt og kommer foran \\d{14}, som er anvendt\\.`,
    'Ingenting fra fila er lagret\\.',
    'Fila committet runnerens transaksjon, så det den gjorde før COMMIT, er lagret uten historikkrad\\.',
    'Tilstanden etter feilen kunne ikke leses, så det fila gjorde før en COMMIT, kan være lagret\\.',
  ].join('|'),
  'g'
);

/** Feltene fra `server/logg.ts` som kan vises. */
function fraServeren(post) {
  const fil = (navn) => typeof navn === 'string' && HEL_FIL.test(navn);
  const vist = {};
  // `sted` er en fast tekst i koden.
  if (typeof post.sted === 'string') vist.sted = post.sted;
  if (Number.isInteger(post.antall)) vist.antall = post.antall;
  if (Array.isArray(post.filer)) vist.filer = post.filer.filter(fil);
  for (const felt of ['feilet_fil', 'uvisst_fil']) if (fil(post[felt])) vist[felt] = post[felt];
  if (Number.isInteger(post.feilnummer)) vist.feilnummer = post.feilnummer;
  if (/^[A-Z][A-Z0-9_]{0,39}$/.test(post.feilkode)) vist.feilkode = post.feilkode;
  const aarsak = String(post.aarsak ?? '').match(SETNINGER);
  if (aarsak) vist.aarsak = aarsak.join(' ');
  return JSON.stringify(vist);
}

function vis(linje) {
  const tekst = linje.trim();
  if (tekst.startsWith('{"tidspunkt"')) {
    try {
      return fraServeren(JSON.parse(tekst));
    } catch {
      return undefined;
    }
  }
  for (const [moenster, vist] of LINJER)
    if (moenster.test(tekst)) return vist === undefined ? tekst : tekst.replace(moenster, vist);
  if (/^ERROR\b/.test(tekst)) return 'ERROR: Steget feilet. Detaljene vises ikke her og står i Azure.';
  const kode = /\bcode"?: *"?([A-Z][A-Za-z]{2,60})\b/i.exec(tekst);
  return kode ? `Feilkode fra Azure: ${kode[1]}` : undefined;
}

let skjult = 0;
for await (const linje of createInterface({ input: process.stdin })) {
  if (linje.trim() === '') continue;
  const vist = vis(linje);
  if (vist === undefined) skjult += 1;
  else console.log(vist);
}
if (skjult > 0) console.log(`${skjult} linjer er ikke vist, fordi de kan ha navn eller ID-er fra Azure.`);
