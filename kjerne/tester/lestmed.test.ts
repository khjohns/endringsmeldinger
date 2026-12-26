/**
 * MM-U69 (#2751): innsigelsene et svar ble lest med, lagres i beslutningsgrunnlaget, og merknaden om
 * endrede regler (`regelenErEndret` i `utledning/visning.ts`) leser dem derfra. For hvert svar i
 * startjournalene og brukerforløpene, også de registrerte, er de lagrede innsigelsene dem
 * innsamleren gir på saken før brevet, og merknaden vises ikke. Testen fastholder atferden fra før
 * lagringen; sammenligningen med den gamle innsamlingen står i PR-en.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dagenSendt, erRegistrert, lesJournal } from '../format/leser.ts';
import { innsigelserSvaretLesesMed, ulikeVirkninger, virkninger } from '../frosset/standpunkt.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { forskyvningIBrevet } from '../spor/vederlag/visning.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { paaberopelseFor } from '../utledning/predikater.ts';
import { visning } from '../utledning/visning.ts';
import { SPOR, type Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { svar } from './brevsak.ts';
import { kjoerBrukerforloep, kjoerbare, MAPPE } from './brukerforloep.ts';
import {
  gjeldende,
  idene,
  kravet,
  lagtTil,
  medVarsler,
  svaretPaaKravet,
  utenUtdypning,
} from './innsigelsessak.ts';
import { sakenPaaDagen } from '../utledning/rettingen.ts';

interface Avvik {
  brev: string;
  svar: string;
  gammelt: unknown;
  nytt: unknown;
}

interface Telling {
  svar: number;
  registrerte: number;
  lestMed: number;
}

const tekst = (liste: readonly { gjelder: string; hjemmel: string }[]) =>
  liste.map((x) => `${x.hjemmel} ${x.gjelder}`).sort();

/**
 * For hvert svar på vederlaget i `journal`: innsigelsene i saken før brevet, slik skrivingen leser
 * den, mot dem som er lagret, og merknaden med hver av dem.
 */
function sammenlign(journal: Journalrad[], telling: Telling): Avvik[] {
  const avvik: Avvik[] = [];
  const lik = (brev: string, svar: string, gammelt: unknown, nytt: unknown) => {
    if (JSON.stringify(gammelt) !== JSON.stringify(nytt)) avvik.push({ brev, svar, gammelt, nytt });
  };
  const u = utledJournal(journal, KJERNE);
  for (let i = 0; i < journal.length; i++) {
    const rad = journal[i]!;
    if (!((rad.data.svar ?? []) as unknown[]).length) continue;
    const h = lesJournal(journal.slice(0, i + 1), KJERNE.leserformat).at(-1)!;
    if (h.art !== 'dokument') continue;
    const d = h.dokument;
    const registrert = erRegistrert(d.opplysninger);
    const foer = utledJournal(journal.slice(0, i), KJERNE);
    for (const g of d.svar.filter((s) => s.spor === 'vederlag')) {
      if (!u.svar[g.id]) continue;
      telling.svar++;
      if (registrert) telling.registrerte++;
      const lagret = g.beslutningsgrunnlag.innsigelser_lest_med;
      if (lagret.length) telling.lestMed++;
      const sporet = u.spor.vederlag;
      const krav = [...sporet.krav, ...sporet.kravUtenforRekken].find((k) => k.id === g.gjelder);
      const dag = dagenSendt(g, d) ?? null;
      const gammelt = innsigelserSvaretLesesMed(
        g,
        krav,
        innsigelseneFoer(sakenPaaDagen(foer, registrert ? dag : null), 'vederlag')
      );
      const merknad = (staar: readonly { gjelder: string; hjemmel: string }[]) =>
        ulikeVirkninger(
          u.svar[g.id].virkninger,
          virkninger(
            g,
            paaberopelseFor(g, u),
            KJERNE.regler,
            forskyvningIBrevet(g, u),
            staar as never
          )
        );
      lik(d.id, g.id, tekst(gammelt), tekst(lagret));
      lik(d.id, g.id, merknad(gammelt), merknad(lagret));
      lik(d.id, g.id, merknad(gammelt), false);
    }
  }
  return avvik;
}

/** Merknaden om endrede regler i hvert spor etter hver rad i `journal`. */
function merknadene(journal: Journalrad[]): string[] {
  const ut: string[] = [];
  for (let i = 1; i <= journal.length; i++) {
    const v = visning(utledJournal(journal.slice(0, i), KJERNE), KJERNE.regler);
    for (const spor of SPOR)
      for (const e of v.spor[spor].etiketter)
        if (e.startsWith('regel_endret')) ut.push(`${i} ${spor} ${e}`);
  }
  return ut;
}

const STARTJOURNALENE = (
  JSON.parse(readFileSync(join(MAPPE, 'startjournaler.json'), 'utf8')) as {
    forlop: { id: string; journal: Journalrad[] }[];
  }
).forlop;

/** En sak der byggherren svarer på forholdet, og et taust svar lagt til leses med innsigelsen i svaret før. */
const medInnsigelsen = (forholdssvaretLagtTil = false) => {
  const { s, varsler } = medVarsler('34.3.3');
  const krav = s.u().spor.forhold.gjeldendeKrav!;
  const v = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
  const resultat = regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler);
  const utdypning = forholdssvaretLagtTil ? null : undefined;
  const paaForholdet = {
    type: 'brev',
    svar: [svar('forhold', krav.id, v, resultat, utdypning)],
  };
  const sendt = s.journal.at(-1)!.tidsstempel.slice(0, 10);
  s.send('BH', forholdssvaretLagtTil ? lagtTil(paaForholdet, sendt) : paaForholdet);
  s.send('TE', kravet('34.3.3', [{ varsel: varsler[0] }]));
  s.send('BH', svaretPaaKravet(s, ['for sent']));
  const nyVersjon = s.send('TE', kravet('34.3.3', [{ id: idene(s)[0] }]));
  const dag = nyVersjon.tidsstempel.slice(0, 10);
  const taust = svaretPaaKravet(s, ['ikke nevnt'], gjeldende(s), dag);
  s.send('BH', lagtTil(utenUtdypning(taust), dag));
  return { id: 'med innsigelsen', journal: s.journal };
};
const MED_INNSIGELSEN = medInnsigelsen();
const JOURNALENE = [...STARTJOURNALENE, MED_INNSIGELSEN];

describe('merknaden om endrede regler leser innsigelsene svaret ble lest med (MM-U69, #2751)', () => {
  it('de lagrede innsigelsene er dem i saken før brevet, og merknaden vises ikke, for hvert svar i startjournalene og i en sak der innsigelsen står', () => {
    const telling: Telling = { svar: 0, registrerte: 0, lestMed: 0 };
    const avvik = JOURNALENE.flatMap((f) =>
      sammenlign(f.journal, telling).map((a) => ({ forloep: f.id, ...a }))
    );
    expect(avvik).toEqual([]);
    expect(telling.lestMed, 'forutsetning: et svar ble lest med en innsigelse').toBeGreaterThan(0);
    expect(telling.registrerte, 'forutsetning: et registrert svar').toBeGreaterThan(0);
  });

  it('de lagrede innsigelsene er dem i saken før brevet, og merknaden vises ikke, for hvert svar i brukerforløpene', async () => {
    const telling: Telling = { svar: 0, registrerte: 0, lestMed: 0 };
    const avvik: unknown[] = [];
    for (const b of kjoerbare()) {
      const { bane } = await kjoerBrukerforloep(b);
      avvik.push(
        ...sammenlign(await bane.journal(), telling).map((a) => ({ forloep: b.id, ...a }))
      );
    }
    expect(avvik).toEqual([]);
    expect(telling.registrerte, 'forutsetning: et registrert svar').toBeGreaterThan(0);
  }, 120_000);

  it('vises ikke etter noen rad i startjournalene, med reglene journalene er skrevet med', () => {
    expect(
      STARTJOURNALENE.flatMap((f) => merknadene(f.journal).map((m) => `${f.id} ${m}`))
    ).toEqual([]);
  }, 120_000);
});

type Data = Record<string, unknown>;

/** Journalen og det siste svaret, som ble lest med en innsigelse. */
function journalenMedLestMed({ journal: kilden } = MED_INNSIGELSEN): {
  journal: Journalrad[];
  svar: Data;
} {
  const journal = structuredClone(kilden);
  const [svar] = journal.at(-1)!.data.svar as Data[];
  expect((svar!.beslutningsgrunnlag as Data).innsigelser_lest_med, 'forutsetning').toHaveLength(1);
  return { journal, svar: svar! };
}

const svarene = (journal: Journalrad[]) =>
  lesJournal(journal, KJERNE.leserformat).flatMap((h) =>
    h.art === 'dokument' ? h.dokument.svar : []
  );

describe('formatet for innsigelsene svaret ble lest med (MM-U69)', () => {
  it('kontrollsak: svaret leses med innsigelsene som er lagret', () => {
    const { journal, svar } = journalenMedLestMed();
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(true);
    expect(
      svarene(journal).find((s) => s.id === svar.id)?.beslutningsgrunnlag.innsigelser_lest_med
    ).toEqual((svar.beslutningsgrunnlag as Data).innsigelser_lest_med);
  });

  it('et svar lagret før feltet fantes, leses som lest uten innsigelser, og saken er forstått (MM-U2)', () => {
    const { journal, svar } = journalenMedLestMed();
    delete (svar.beslutningsgrunnlag as Data).innsigelser_lest_med;
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(true);
    expect(
      svarene(journal).find((s) => s.id === svar.id)?.beslutningsgrunnlag.innsigelser_lest_med
    ).toEqual([]);
  });

  it('innsigelsene svaret ble lest med, i et svar på fristen eller forholdet, gjør saken uforstått (MM-U69, MM-U2)', () => {
    const { journal, svar } = journalenMedLestMed(medInnsigelsen(true));
    expect(utledJournal(journal, KJERNE).forstaatt, 'kontrollsak').toBe(true);
    const lest = (svar.beslutningsgrunnlag as Data).innsigelser_lest_med;
    const annet = journal
      .flatMap((r) => (r.data.svar ?? []) as Data[])
      .find((s) => s.spor !== 'vederlag');
    expect(annet, 'forutsetning: et svar i et annet spor').toBeDefined();
    (annet!.beslutningsgrunnlag as Data).innsigelser_lest_med = lest;
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
  });
});
