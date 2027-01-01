/**
 * De hele forløpene i #3524 og #3529 som testsaker for `saksrute.ts --testsak <navn>`. Partene og
 * godkjenneren gjør alt i nettleseren, fra skjemaet for ny sak. `kall` sender en kommando rett til
 * serveren, for å vise at serveren avviser den også når skjemaet ikke tilbyr den. Hver avvisning har
 * en kommando som godtas når bare én ting er endret.
 */

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Handling } from '../../../kjerne/tester/klient.ts';
import { bildene, godkjennBrevet } from './godkjenningside.ts';
import type { Nettleseren, Side, Testsak } from './testsaker.ts';

/** Kroppen til `POST /api/kjerne/saker` (`nySakKropp`). */
type NySakKropp = { paaberopelse: { innhold: Record<string, unknown> } & Record<string, unknown> };
type Kropp = { kommando: Record<string, unknown> } & Record<string, unknown>;

const VENT = { timeout: 15_000 };
/** Knappen heter «Enig. Svaret er en endringsordre» når svaret er en endringsordre. */
const ENIG = /^Enig/;
const PDF = { mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') };

/** `faktisk` inneholder `ventet`, uten hensyn til mellomrom. */
const inneholder = (hva: string, faktisk: string, ...ventet: string[]) => {
  const tekst = faktisk.replace(/\s+/g, ' ');
  for (const v of ventet)
    if (!tekst.includes(v)) throw new Error(`${hva}: ventet «${v}» i «${tekst.slice(0, 1500)}»`);
  console.log(`    ${hva}: ${ventet.map((v) => `«${v}»`).join(', ')}`);
};

/** Det partene gjør i forløpene, i saken som opprettes i skjemaet. */
function forloepet({ te, bh, godkjenner, saksrute, ut, leggFram, kall, iSaken }: Nettleseren, prefiks: string) {
  for (const side of [te, bh]) side.setDefaultTimeout(15_000);
  const { origin, pathname } = new URL(saksrute);
  const prosjektet = `${origin}/${pathname.split('/')[1]}`;
  let sak = '';
  const siden = (spor = 'forhold') => `${prosjektet}/${sak}?spor=${spor}`;
  const trykk = (side: Side, name: string | RegExp) => side.getByRole('button', { name }).first().click(VENT);
  const bilde = (side: Side, navn: string) => bildene(side, ut, prefiks)(navn);
  const aapne = async (side: Side, spor = 'forhold') => {
    await side.goto(siden(spor));
    await side.getByRole('heading', { level: 1 }).first().waitFor(VENT);
    await side.waitForLoadState('networkidle');
  };
  const teksten = (side: Side): Promise<string> => side.getByRole('main').innerText();
  const journalen = async () => {
    const lest = await kall('TE', `/api/kjerne/saker/${sak}`);
    if (lest.status !== 200) throw new Error(`GET saken ga ${lest.status}`);
    return lest.kropp as { versjon: number; journal: { data: Record<string, unknown> }[] };
  };
  /** Svarene på forholdet i journalen, det eldste først. */
  const svarene = async () =>
    (await journalen()).journal.flatMap((r) => (r.data.svar ?? []) as { id: string; spor: string }[]);

  /** Sender kommandoen til serveren med den gjeldende versjonen, og krever statusen og feilkoden. */
  const proev = async (
    hva: string,
    part: 'TE' | 'BH',
    kommando: Record<string, unknown>,
    ventet: { status: number; feil?: string },
    rute = 'kommandoer',
    ekstra: Record<string, unknown> = {}
  ) => {
    const foer = await journalen();
    const svar = await kall(part, `/api/kjerne/saker/${sak}/${rute}`, {
      expected_version: foer.versjon,
      kommando_id: randomUUID(),
      kommando,
      ...ekstra,
    });
    const kropp = svar.kropp as { error?: string; rule?: string; message?: string };
    console.log(`${part}  ${hva}: ${svar.status} ${kropp.rule ?? kropp.error ?? ''} ${kropp.message ?? ''}`);
    if (svar.status !== ventet.status || (ventet.feil && ![kropp.rule, kropp.error].includes(ventet.feil)))
      throw new Error(`${hva}: ventet ${JSON.stringify(ventet)}, fikk ${JSON.stringify(svar)}`);
    if (svar.status >= 400 && (await journalen()).versjon !== foer.versjon)
      throw new Error(`${hva}: avvisningen skrev i journalen`);
  };

  /** Den siste kommandoen siden sendte til en adresse som slutter på `slutt`. */
  const sendt = new Map<string, Kropp>();
  for (const side of [te, bh])
    side.on('request', (r: Side) => {
      const slutt = new URL(r.url()).pathname.split('/').at(-1)!;
      if (r.method() === 'POST' && ['saker', 'kommandoer', 'godkjenninger'].includes(slutt))
        sendt.set(slutt, JSON.parse(r.postData()) as Kropp);
    });

  /** Totalentreprenøren kontrollerer brevet og sender det. Gir statusen og teksten i brevet. */
  const send = async (navn: string, ventet = 201) => {
    await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).waitFor(VENT);
    const brevet = (await te.getByTestId('laast-tekst').first().innerText()) as string;
    if (ventet === 201) await bilde(te, `${navn}-brevet`);
    await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
    const svar = te.waitForResponse(
      (r: Side) => r.request().method() === 'POST' && r.url().includes('/api/kjerne/saker')
    );
    await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
    const status = (await svar).status();
    console.log(`TE  ${navn}: ${status}`);
    if (status !== ventet) throw new Error(`${navn}: ventet ${ventet}, fikk ${status}: ${await (await svar).text()}`);
    return brevet;
  };

  return {
    te,
    bh,
    siden,
    trykk,
    bilde,
    aapne,
    teksten,
    journalen,
    svarene,
    proev,
    sendt,
    send,
    kjoeringen: () => iSaken(sak),

    /** Åpner skjemaet for ny sak og fyller ut et irregulært pålegg. */
    async nySak(tittel: string, mottatt: string) {
      await te.goto(`${prosjektet}/ny`);
      await te.getByRole('heading', { name: 'Nytt krav om endringsordre', level: 1 }).waitFor(VENT);
      await trykk(te, /^Endringer, jf/);
      await te.getByRole('radio', { name: /^Irregulær endring/ }).click();
      await te.getByLabel('Tittel på saken').fill(tittel);
      await te.getByLabel('Beskrivelse av pålegget').fill('Byggherren påla borede peler i stedet for rammede.');
      await te.getByLabel('Når mottok totalentreprenøren pålegget?').fill(mottatt);
    },
    /** Saken som nettopp er sendt fra skjemaet. */
    async sakenErSendt() {
      await te.waitForURL(/\/[0-9a-f-]{36}$/, VENT);
      await te.getByText('Påberopelsen er sendt.').waitFor(VENT);
      sak = new URL(te.url()).pathname.split('/').at(-1)!;
    },
    /** Byggherren svarer på forholdet, legger svaret fram, og godkjenneren sender det. */
    async svar(
      navn: string,
      o: { varselet: string; svaret: string | RegExp; begrunnelse?: string; varselbegrunnelse?: string; medBilder?: boolean; framlagt?: () => Promise<void> }
    ) {
      await aapne(bh);
      await bh.getByRole('main').getByRole('button', { name: /^(Svar på påberopelsen|Send nytt svar)/ }).first().click(VENT);
      await bh.getByText('Har du en innsigelse mot varselet?').waitFor(VENT);
      if (o.medBilder) {
        // Svaret kan ikke lages før byggherren har svart om varselet (VS-U146 punkt 12).
        await bh.getByRole('radio', { name: o.svaret, exact: true }).check();
        await trykk(bh, 'Se brevet før sending');
        await bh.getByText('Svar på om du har en innsigelse mot varselet.').first().waitFor(VENT);
        await bilde(bh, `${navn}-mangler`);
      }
      await bh.getByRole('radio', { name: o.varselet, exact: true }).check();
      await bh.getByRole('radio', { name: o.svaret, exact: true }).check();
      if (o.varselbegrunnelse)
        await bh.getByRole('textbox', { name: /Varselet punkt\s32\.2/ }).fill(o.varselbegrunnelse);
      if (o.begrunnelse) await bh.getByRole('textbox', { name: /^Begrunnelse(?!.*Varselet)/ }).fill(o.begrunnelse);
      await bilde(bh, `${navn}-skjema`);
      await trykk(bh, 'Se brevet før sending');
      await bh.getByRole('button', { name: 'Legg fram til godkjenning', exact: true }).waitFor(VENT);
      const brevet = (await bh.getByTestId('laast-tekst').first().innerText()) as string;
      await bilde(bh, `${navn}-brevet`);
      const foer = (await journalen()).versjon;
      await leggFram();
      if ((await journalen()).versjon !== foer) throw new Error(`${navn}: svaret står i saken før det er godkjent`);
      await o.framlagt?.();
      await godkjennBrevet(godkjenner, origin);
      if ((await journalen()).versjon !== foer + 1) throw new Error(`${navn}: svaret står ikke i saken etter godkjenningen`);
      return brevet;
    },

    /** Begge parter leser saken på nytt fra basen. */
    async begge(navn: string, ...ventet: string[]) {
      for (const [part, side] of [['te', te], ['bh', bh]] as const) {
        await aapne(side, navn.endsWith('-vederlaget') ? 'vederlag' : 'forhold');
        await bilde(side, `${navn}-${part}`);
        inneholder(`${navn}, ${part}`, await teksten(side), ...ventet);
      }
    },
    /** Merket og brevet ved vederlagskravet under «Tilknyttede krav» på siden for saken. */
    async merketVedVederlaget(navn: string, ...ventet: string[]) {
      for (const [part, side] of [['te', te], ['bh', bh]] as const) {
        await aapne(side);
        await trykk(side, 'Tilknyttede krav');
        const kravet = side
          .getByRole('region', { name: 'Tilknyttede krav' })
          .getByRole('listitem')
          .filter({ has: side.getByRole('heading', { name: 'Vederlagsjustering' }) });
        await kravet.first().waitFor(VENT);
        await bilde(side, `${navn}-${part}`);
        inneholder(`${navn}, ${part}`, await kravet.first().innerText(), ...ventet);
      }
    },
  };
}

/** Teksten i brevene jobbkjøreren har levert til Catenda. Venter til `antall` brev er levert. */
async function levertePdfer(side: Side, ut: string, antall: number): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const filene = readdirSync(ut).filter((f) => f.startsWith('levert-') && f.endsWith('.pdf'));
    const tekster = filene.flatMap((f) => {
      try {
        const tekst = execFileSync('pdftotext', ['-layout', join(ut, f), '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
        return tekst.trim() ? [`${f}\n${tekst}`] : [];
      } catch {
        return [];
      }
    });
    if (tekster.length >= antall) return tekster.join('\n');
    await side.waitForTimeout(1000);
  }
  throw new Error(`Ikke ${antall} brev som PDF i ${ut}`);
}

const dokumentet: Handling = {
  handling: 'registrert_brev',
  part: 'TE',
  sporene: ['forhold'],
  sendt: '2026-09-20',
  korrespondansetype: 'moetereferat',
  beskrivelse: 'Referat fra byggemøte 7',
  navn: 'R1',
};
const innlegget: Handling = { handling: 'innlegg', part: 'BH', gjelder: 'R1', tittel: 'Om referatet', navn: 'I1' };
const kravet: Handling = { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 300000 }] };

const godtatt = async (k: Awaited<ReturnType<Nettleseren['iSaken']>>, h: Handling) => {
  const utfall = await k.send(h);
  if (!utfall?.godtatt) throw new Error(`${h.handling} ble avvist: ${JSON.stringify(utfall)}`);
};

export const FORLOEPENE: Record<string, Testsak> = {
  'forloepet-avslaget': {
    tittel: 'Grunnlaget for forløpet med avslaget',
    formaal:
      '#3524 resultat 1–5: påberopelsen er varselet, byggherren svarer tre ganger, og totalentreprenøren godtar det siste avslaget, så saken er avsluttet (VS-U146 punkt 12 og 20, GFK-U34).',
    spor: 'forhold',
    steg: [],
    async iNettleseren(n) {
      const f = forloepet(n, 'avslaget');
      const { te, bh } = f;
      await f.nySak('Borede peler i akse 4', '2026-12-20');
      await f.trykk(te, 'Se brevet før sending');
      inneholder('påberopelsen', await f.send('paaberopelsen'), 'Brevet er varsel etter NS 8407 punkt 32.2.');
      await f.sakenErSendt();
      const { paaberopelse } = f.sendt.get('saker') as unknown as NySakKropp;
      const k = await f.kjoeringen();
      await godtatt(k, kravet);
      const vederlagskravet = f.sendt.get('kommandoer')!.kommando;

      // Det første svaret: avslått. Uten godkjenningen avvises det (GFK-U34).
      const avslaget = { varselet: 'Ingen innsigelse', svaret: 'Avslår', begrunnelse: 'Pelene følger av kontrakten.' };
      await f.svar('svar-1', {
        ...avslaget,
        medBilder: true,
        async framlagt() {
          const { kommando } = f.sendt.get('godkjenninger')!;
          await f.proev('svaret uten godkjenningen', 'BH', kommando, { status: 409, feil: 'SVARET_MAA_GODKJENNES' });
          await f.proev('svaret med godkjenning i kommandoen', 'BH', { ...kommando, godkjenning: { navn: 'Kari' } }, { status: 400 });
          await f.proev('svaret med godkjenning ved siden av kommandoen', 'BH', kommando, { status: 400 }, 'kommandoer', { godkjenning: { navn: 'Kari' } });
          await f.aapne(te);
          if (await te.getByRole('button', { name: /^Godta/ }).count())
            throw new Error('Totalentreprenøren kan godta svaret før det er godkjent');
        },
      });
      const [forste] = await f.svarene();
      await f.begge('svar-1-sendt', 'gjeldende svar på brev 1', 'Byggherren avslår');

      // Byggherren svarer på nytt før totalentreprenøren godtar. Det eldre avslaget kan ikke godtas.
      await f.aapne(te);
      await f.trykk(te, /^Godta avslaget/);
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).waitFor(VENT);
      await f.svar('svar-2', { varselet: 'Ingen innsigelse', svaret: ENIG });
      await f.send('avslaget-etter-godkjent-forhold', 409);
      const aksepten = { ...f.sendt.get('kommandoer')!.kommando };
      if (aksepten.svar !== forste!.id) throw new Error('Aksepten gjelder ikke det første svaret');
      // Godkjenningen er en endringsordre, så partene er alt enige om svaret.
      await f.proev('det eldre avslaget godtas ikke', 'TE', aksepten, { status: 400, feil: 'ENIGHET_I_SPORET' });
      await f.begge('svar-2-sendt', 'Byggherren er enig, og svaret er en endringsordre');
      if ((await f.teksten(te)).includes('saken er avsluttet')) throw new Error('Saken er avsluttet etter det andre svaret');

      // Det siste avslaget kan godtas, og bare det skiller det fra aksepten over.
      await f.svar('svar-3', avslaget);
      const sisteSvar = f.sendt.get('godkjenninger')!.kommando;
      await f.aapne(te);
      await f.trykk(te, /^Godta avslaget/);
      await f.send('aksepten');
      const siste = f.sendt.get('kommandoer')!.kommando;
      if (siste.type !== aksepten.type || siste.svar === aksepten.svar) throw new Error('Den siste aksepten gjelder ikke et nytt svar');
      await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor(VENT);
      await f.begge('avsluttet', 'Avslaget på forholdet er godtatt', 'saken er avsluttet', 'Avslaget i brev 5 er godtatt i brev 6, og saken er avsluttet.');
      await f.begge('avsluttet-vederlaget', 'Avslaget på forholdet er godtatt i brev 6, så kravet er falt bort.', 'P1 · Falt bort');
      for (const side of [te, bh])
        if (await side.getByRole('button', { name: /^(Send nytt svar|Svar på|Oppdater påberopelse|Send krav|Godta|Trekk)/ }).count())
          throw new Error('Den avsluttede saken tilbyr en handling som ikke kan gjøres');
      await f.merketVedVederlaget('avsluttet-kravene', 'Falt bort', 'brev 6');

      // Etterpå avvises det som ble godtatt før aksepten. Dokumenter, innlegg og rettinger godtas.
      const avsluttet = { status: 400, feil: 'SAK_AVSLUTTET' };
      await f.proev('et nytt krav', 'TE', vederlagskravet, avsluttet);
      await f.proev('en ny påberopelse', 'TE', paaberopelse, avsluttet);
      await f.proev('et nytt svar', 'BH', sisteSvar, avsluttet);
      await godtatt(k, dokumentet);
      await godtatt(k, innlegget);
      await godtatt(k, { handling: 'retting', gjelder: 'R1', dato: '2026-09-21', navn: 'R2' });
      await f.begge('avsluttet-med-dokument', 'saken er avsluttet', 'Referat fra byggemøte 7');

      const pdf = await levertePdfer(te, n.ut, 6);
      inneholder('svaret som PDF', pdf, 'Prosjektleder', 'Prosjektsjef', 'Dokumentet er elektronisk godkjent.');
    },
  },
  'forloepet-varselet-i-e-post': {
    tittel: 'Grunnlaget for forløpet med e-posten',
    formaal:
      '#3529 resultat 1–3: varselet er en e-post, byggherren mener først at det mangler og så at det kom for sent, og totalentreprenøren godtar det siste svaret, så saken er åpen (VS-U146 punkt 10, 12, 14 og 20).',
    spor: 'forhold',
    steg: [],
    async iNettleseren(n) {
      const { kall } = n;
      const f = forloepet(n, 'e-posten');
      const { te } = f;
      const tittel = 'Borede peler i akse 9';
      await f.nySak(tittel, '2026-12-01');
      await f.trykk(te, 'Varselet er gitt før');
      await te.getByRole('radio', { name: 'E-post', exact: true }).check(VENT);
      await te.getByLabel('Datoen det ble sendt').fill('2026-12-15');
      await te.getByLabel('Dokumentet du varslet i').setInputFiles({ name: 'varselet.pdf', ...PDF });
      await te.getByRole('button', { name: 'Fjern varselet.pdf' }).waitFor(VENT);
      await te.getByLabel(/Kort beskrivelse/).fill('E-post til byggelederen om pelene');
      await f.trykk(te, 'Se brevet før sending');

      // En feil i påberopelsen, som kommer etter dokumentet, etterlater ingenting. Alt annet er likt.
      await te.route('**/api/kjerne/saker', (rute: Side) => {
        const kropp = JSON.parse(rute.request().postData()) as NySakKropp;
        const paaberopelse = structuredClone(kropp.paaberopelse);
        paaberopelse.innhold.paalegg_mottatt = '2099-01-01';
        return rute.continue({ postData: JSON.stringify({ ...kropp, paaberopelse }) });
      });
      await f.send('ny-sak-med-feil', 400);
      await te.unroute('**/api/kjerne/saker');
      await f.bilde(te, 'ny-sak-avvist');
      inneholder('avvisningen', await f.teksten(te), 'pålegget ble mottatt 1. januar 2099, etter brevets dato');
      const sakene = await kall('TE', `/api/projects/${new URL(n.saksrute).pathname.split('/')[1]}/saker`);
      if (sakene.status !== 200 || !JSON.stringify(sakene.kropp).includes('Grunnlaget for forløpet'))
        throw new Error(`Sakslisten kan ikke leses: ${JSON.stringify(sakene)}`);
      if (JSON.stringify(sakene.kropp).includes(tittel)) throw new Error('Den avviste saken er lagret');
      inneholder(
        'påberopelsen',
        await f.send('ny-sak'),
        'bygger på varselet etter punkt 32.2 i totalentreprenørens e-post av 15. desember 2026'
      );
      await f.sakenErSendt();
      const typene = (await f.journalen()).journal.length;
      if (typene !== 3) throw new Error(`Saken har ${typene} hendelser, ikke opprettelsen, dokumentet og påberopelsen`);

      const svaret = ENIG;
      inneholder(
        'det første svaret',
        await f.svar('svar-1', { varselet: 'Varselet mangler', svaret, varselbegrunnelse: 'E-posten gjelder et annet pålegg.', medBilder: true }),
        'mangler'
      );
      await f.begge('svar-1-sendt', 'Byggherren gjør gjeldende at varselet etter punkt 32.2 mangler');
      await f.trykk(te, /^Godta svaret/);
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).waitFor(VENT);
      inneholder(
        'det andre svaret',
        await f.svar('svar-2', { varselet: 'Varselet kom for sent', svaret, varselbegrunnelse: 'E-posten kom to uker etter pålegget.' }),
        'for sent'
      );
      await f.send('det-foerste-svaret', 409);
      const eldre = f.sendt.get('kommandoer')!.kommando;
      await f.proev('det første svaret godtas ikke', 'TE', eldre, { status: 400, feil: 'IKKE_GJELDENDE_SVAR' });

      await f.aapne(te);
      await f.trykk(te, /^Godta svaret/);
      
      inneholder('aksepten', await f.send('aksepten'), 'godtar også byggherrens innsigelse etter punkt 32.2 om at varselet kom for sent. Innsigelsen gjelder varselet i totalentreprenørens e-post av 15. desember 2026. Saken er fortsatt åpen.');
      const [forste, andre] = await f.svarene();
      if (eldre.svar !== forste!.id || f.sendt.get('kommandoer')!.kommando.svar !== andre!.id)
        throw new Error('Aksepten gjelder ikke det siste svaret');
      await f.begge('innsigelsen-godtatt', 'godtatt i brev 4', 'kom for sent');
      if ((await f.teksten(te)).includes('saken er avsluttet')) throw new Error('Saken er avsluttet etter at innsigelsen er godtatt');

      // Saken er åpen og tar imot et nytt svar.
      await f.svar('svar-3', { varselet: 'Ingen innsigelse', svaret });
      await f.begge('svar-3-sendt', 'Byggherren er enig');

      const pdf = await levertePdfer(te, n.ut, 5);
      inneholder('brevene som PDF', pdf, 'Prosjektleder', 'Prosjektsjef', 'e-post av 15. desember 2026');
    },
  },
  'forloepet-frafallet': {
    tittel: 'Grunnlaget for forløpet med frafallet',
    formaal:
      '#3529 resultat 6: byggherren frafaller pålegget subsidiært, med innsigelsen mot varselet. Totalentreprenøren godtar, og byggherren godkjenner forholdet etterpå (VS-U146 punkt 12, C1 og SU-38b).',
    spor: 'forhold',
    steg: [],
    async iNettleseren(n) {
      const f = forloepet(n, 'frafallet');
      const { te } = f;
      await f.nySak('Borede peler i akse 12', '2026-12-01');
      await f.trykk(te, 'Se brevet før sending');
      await f.send('paaberopelsen');
      await f.sakenErSendt();
      await godtatt(await f.kjoeringen(), kravet);
      inneholder(
        'svaret',
        await f.svar('svar-1', {
          varselet: 'Varselet kom for sent',
          svaret: 'Frafaller pålegget',
          varselbegrunnelse: 'Varselet kom tre uker etter pålegget.',
          medBilder: true,
        }),
        'for sent'
      );
      await f.begge('svar-1-sendt', 'Byggherren gjør gjeldende at varselet', 'Byggherren frafaller pålegget');
      await f.aapne(te);
      await f.trykk(te, /^Godta svaret/);
      inneholder('aksepten', await f.send('aksepten'), 'godtar også byggherrens innsigelse etter punkt 32.2 om at varselet kom for sent. Innsigelsen gjelder varselet i brev', 'Saken er fortsatt åpen.', 'faller bort');
      await f.begge('godtatt', 'Innsigelsen etter punkt 32.2 er godtatt i brev 4', 'falt bort');
      await f.begge('godtatt-vederlaget', 'Innsigelsen etter punkt 32.2 er godtatt i brev 4, så kravet er falt bort.');
      await f.merketVedVederlaget('godtatt-kravene', 'Falt bort', 'brev 4');
      await f.svar('svar-2', { varselet: 'Ingen innsigelse', svaret: ENIG });
      await f.begge('godkjent-etterpaa', 'Byggherren er enig', 'Totalentreprenøren godtok det i brev 4');
      // Retten er tapt også når byggherren godkjenner forholdet etterpå (SU-38b).
      await f.begge('godkjent-etterpaa-vederlaget', 'Innsigelsen etter punkt 32.2 er godtatt i brev 4, så kravet er falt bort.', 'P1 · Falt bort');
    },
  },
};
