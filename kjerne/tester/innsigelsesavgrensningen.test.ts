/**
 * VS-U146 punkt 12, 15 og 16 (#3646): hva brevet sier når innsigelsen mot et varsel bare gjelder noen av kravpostene
 * eller noen av varslene, og brev som er sendt med setningen om at en tidligere innsigelse ikke gjelder kravposten.
 */

import { describe, expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, laast, vederlagskrav } from './brevsak.ts';
import {
  DELVIS,
  FAST,
  FULLT,
  paaberopt,
  postene,
  svarVederlag,
  varsle,
} from './omleggingsforloep.ts';

type Sak = ReturnType<typeof paaberopt>;
type Hjemmel = '34.1.3' | '34.3.3' | '34.4';

const teksten = (rad: Parameters<typeof laast>[0]) =>
  laast(rad).join('\n').replaceAll('\u00a0', ' ');

const TILFELLENE: Record<Hjemmel, { post: Data; forSent: Data; iTide: Data; motVarslene: string }> =
  {
    '34.1.3': {
      post: { ...FAST, saerskilt: 'produktivitet' },
      forSent: { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 },
      iTide: { ...FULLT, saerskilt_varslet_i_tide: true },
      motVarslene: 'saerskilt_mot_varslene',
    },
    '34.3.3': {
      post: { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per enhet' },
      forSent: { aksepterer: true, godtar_justering: true, varslet_i_tide: false },
      iTide: { aksepterer: true, godtar_justering: true, varslet_i_tide: true },
      motVarslene: 'mot_varslene',
    },
    '34.4': {
      post: { oppgjoersform: 'regningsarbeid', kostnadsoverslag: 200000 },
      forSent: { aksepterer: true, varslet_i_tide: false },
      iTide: { aksepterer: true, varslet_i_tide: true },
      motVarslene: 'mot_varslene',
    },
  };

/** Brevet for hver kravpost, fra betegnelsen og beskrivelsen i svarets del om den. */
function delen(brev: string, betegnelse: string, beskrivelse: string): string {
  const fra = brev.lastIndexOf(`\n${betegnelse}\t${beskrivelse}`);
  expect(fra, `${betegnelse} i brevet`).toBeGreaterThan(-1);
  const neste = brev.slice(fra + 1).search(/\nP\d+\t|\n\d Forbehold/);
  return brev.slice(fra, neste < 0 ? undefined : fra + 1 + neste);
}

describe.each(Object.keys(TILFELLENE) as Hjemmel[])('punkt %s', (hjemmel) => {
  const { post, forSent, iTide, motVarslene } = TILFELLENE[hjemmel];
  const krav = (s: Sak, ...poster: [string, Data[], string?][]) =>
    s.send(
      'TE',
      vederlagskrav(
        poster.map(([beskrivelse, varsler, id]) => ({
          ...post,
          beskrivelse,
          varsler: varsler.map((v) => ({ hjemmel, ...v })),
          ...(id ? { id } : {}),
        }))
      )
    );

  /** P1 har en innsigelse i brev 4. P2 er ny, med det samme varselet. */
  function medNyKravpost() {
    const s = paaberopt();
    const [a] = varsle(s, hjemmel, 'Betong');
    krav(s, ['Vegg', [a!]]);
    const foerste = svarVederlag(s, { P1: forSent });
    krav(s, ['Vegg', [a!], postene(s)[0]!.id], ['Tak', [a!]]);
    return { s, foerste };
  }

  it('gjelder den nye innsigelsen bare P1, står den bare ved P1 i brevet', () => {
    const { s } = medNyKravpost();
    const brev = teksten(svarVederlag(s, { P1: forSent, P2: iTide }));
    expect(delen(brev, 'P1', 'Vegg')).toMatch(/kom for sent|ikke varslet/);
    expect(delen(brev, 'P2', 'Tak')).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(brev).not.toMatch(/gjelder ikke P2|gjelder ikke kravposten/);
  });

  it('ny innsigelse for begge poster omtales uten automatisk henvisning', () => {
    const { s } = medNyKravpost();
    const brev = teksten(svarVederlag(s, { P1: forSent, P2: forSent }));
    // Er standpunktet likt for kravpostene, kan det stå én gang.
    expect(brev).toMatch(/kom for sent|ikke varslet/);
    expect(brev).toContain('Innsigelsen gjelder alle kravpostene.');
    expect(brev).not.toContain('jf. innsigelsen i brev 4');
    expect(tidligereSvar(s.u()).map((x) => x.standpunkt.gjelder)).toEqual([
      postene(s)[0].id,
      ...postene(s).map((p) => p.id),
    ]);
  });

  it('gjelder den nye innsigelsen bare ett av to varsler, sier brevet hvilket', () => {
    const s = paaberopt();
    const [a] = varsle(s, hjemmel, 'Betong');
    const [b] = varsle(s, hjemmel, 'Armering');
    krav(s, ['Vegg', [a!, b!]]);
    const brev = teksten(svarVederlag(s, { P1: { ...forSent, [motVarslene]: [b!.varsel] } }));
    expect(brev).toMatch(/Innsigelsen gjelder (?:bare )?varselet (?:om )?«Armering»/);
    expect(brev).not.toMatch(/Innsigelsen gjelder[^.]*«Betong»/);
  });

  it.each(['like', 'ulikt omfang'])(
    'innsigelsen står samlet bare når varslene og avgrensningen er like for kravpostene (%s, VS-U146 punkt 15)',
    (variant) => {
      const s = paaberopt();
      const varsler = varsle(s, hjemmel, 'Betong', 'Armering');
      const like = variant === 'like';
      krav(s, ['Vegg', like ? varsler : varsler.slice(0, 1)], ['Tak', varsler]);
      const brev = teksten(
        svarVederlag(s, {
          P1: forSent,
          P2: like ? forSent : { ...forSent, [motVarslene]: [varsler[0]!.varsel] },
        })
      );
      expect(brev.includes('Innsigelsen gjelder alle kravpostene.')).toBe(like);
      if (!like)
        expect(delen(brev, 'P2', 'Tak')).toMatch(
          /Innsigelsen gjelder (?:bare )?varselet (?:om )?«Betong»/
        );
    }
  );

  it('et brev som er sendt med setningen, leses og vises uendret', () => {
    const { s, foerste } = medNyKravpost();
    svarVederlag(s, { P1: forSent, P2: iTide });
    const journal = structuredClone(s.journal);
    const sendt = journal.at(-1)!;
    const setning =
      'Byggherrens innsigelse i brev 4 av 5. oktober 2026 mot varselet gjelder ikke P2.';
    // Setningen settes inn både i den låste teksten og i oppbygningen av den.
    const brevtekst = JSON.parse(
      JSON.stringify((sendt.data as Data).brevtekst).replaceAll('Byggherrens forbehold', setning)
    );
    (sendt.data as Data).brevtekst = brevtekst;
    expect(teksten(sendt)).toContain(setning);
    const u = utledJournal(journal, KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(u.forstaatt).toBe(true);
    const lest = u.journal.at(-1)!;
    expect(lest.art === 'dokument' && lest.dokument.brevtekst).toEqual(brevtekst);
    expect(tidligereSvar(u)).toMatchObject([
      { dokument: foerste.event_id },
      { dokument: sendt.event_id, standpunkt: { iTide: false } },
      { dokument: sendt.event_id, standpunkt: { iTide: true } },
    ]);
  });
});
