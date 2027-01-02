/**
 * Et brev i blankettform i visningen (#3165). Fasit er `docs/design/prototyper/brevblankett.html` og
 * reglene BL-1 til BL-27 i `brevblankett.md`. Brevene leses av prototypen
 * (`blankettbrevene.ts`), og 6 B venter på #1434.
 */

import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { avvikIBlankettdelen, avvikMellomDelene } from '#kjerne/format/blanketten.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { iBlankettform, delen, eksempel11, eksempel3, t } from '#kjerne/tester/blankettbrev.ts';
import { PAABEROPELSE, sak } from '#kjerne/tester/brevsak.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import Brev from '#lib/components/varden/Brev.svelte';
import { finnBrev } from '#lib/components/varden/brevsoek.ts';
import { brevene, brevinnholdene, underOverskriften } from '#lib/components/varden/lesing.ts';
import { partstekstene, standpunktstekstene } from '#lib/components/varden/blanketten.ts';
import {
  blankettbrevene,
  type Blankettbrevet,
} from '../../../../routes/demo/komponenter/blankettbrevene';
import { settInnStilen } from './komponentstil';

afterEach(cleanup);

const BREVENE = blankettbrevene();
const brevet = (id: string) => BREVENE.find((b) => b.id === id)!;

const vis = ({ tittel, ramme, avsnitt }: Blankettbrevet, ekstra: Record<string, unknown> = {}) =>
  render(Brev, {
    avsender: 'BH',
    merking: ramme?.brev.verdier[0] ?? null,
    dato: 'Settes ved sending',
    tittel,
    avsnitt,
    ...(ramme ? { blankettramme: ramme } : {}),
    ...ekstra,
  });

/** Ordene uten mellomrom, myke bindestreker og skilletegnet mellom vedlegg og kopimottakere. */
const ordene = (e: Element) => (e.textContent ?? '').replace(/[\s\u00ad·]/g, '');
const tekst = (e: Element | null | undefined) =>
  (e?.textContent ?? '')
    .replace(/\u00ad/g, '')
    .replace(/\s+/g, ' ')
    .trim();

describe('eksemplene i prototypen', () => {
  it('er alle tolv, med begge svarene i 12 og 6 uten B', () => {
    expect(new Set(BREVENE.map((b) => parseInt(b.id, 10))).size).toBe(12);
    expect(BREVENE.map((b) => b.id)).toEqual(expect.arrayContaining(['12 A', '12 B', '6 A svar']));
  });

  it.each(BREVENE.map((b) => [b.id, b] as const))(
    '%s har ordene i prototypen i samme rekkefølge, i en form kjernen leser',
    (_id, b) => {
      for (const a of b.avsnitt) expect(avvikIBlankettdelen(a)).toBeNull();
      if (b.ramme) expect(avvikMellomDelene(b.avsnitt)).toBeNull();
      vis(b);
      const arket = b.ramme ? screen.getByRole('article') : screen.getByTestId('laast-tekst');
      expect(ordene(arket)).toBe(ordene(b.ark));
    }
  );
});

describe('hodet, underskriften og bunnteksten (BL-9, BL-14–BL-17)', () => {
  it('byggherrens blankett har ingen logo, og viser hvem som utarbeidet og godkjente den', () => {
    vis(brevet('3 svar'));
    expect(screen.queryByRole('img')).toBeNull();
    const underskrift = screen.getByRole('heading', { name: 'For Byggherren KF' }).parentElement!;
    expect(tekst(underskrift)).toContain('Utarbeidet av Kari Lund');
    expect(tekst(underskrift)).toContain('Godkjent av Ola Berg');
    expect(tekst(underskrift)).toContain('Dokumentet er elektronisk godkjent.');
  });

  it('uten stilling står bare navnet (BL-15)', () => {
    const b = brevet('3 svar');
    const ramme = structuredClone(b.ramme!);
    for (const n of ramme.underskrift.navn) n.stilling = null;
    vis(b, { blankettramme: ramme });
    expect(screen.queryByText('Prosjektleder')).toBeNull();
    expect(screen.getByText('Kari Lund')).toBeInTheDocument();
  });

  it('forespørselen har én underskriver og ingen bekreftelse på godkjenning (BL-26)', () => {
    vis(brevet('12 forespørsel'));
    const underskrift = screen.getByRole('heading', { name: 'For Byggherren KF' }).parentElement!;
    expect(tekst(underskrift)).toBe('For Byggherren KF Kari Lund Prosjektleder');
    // VS-U181: brevet viser bare til det byggherren selv skriver.
    expect(screen.queryByText('Gjelder')).toBeNull();
  });

  it('i brevkontrollen er datoen den som settes ved sending, og i et sendt brev den frosne', () => {
    const b = brevet('3 svar');
    vis(b, { utkast: true });
    expect(tekst(screen.getByText('Dato').parentElement)).toBe('Dato Settes ved sending');
    cleanup();
    vis(b);
    expect(tekst(screen.getByText('Dato').parentElement)).toBe('Dato 8. oktober 2026');
  });

  // Kilde: spørsmål 23 i #3670.
  it('er det ikke kjent om brevet ble sendt, er datoen den som settes ved sending, uten stempelet for et utkast', () => {
    vis(brevet('3 svar'), { ukjentUtfall: true });
    expect(tekst(screen.getByText('Dato').parentElement)).toBe('Dato Settes ved sending');
    expect(screen.queryByText('Utkast · ikke sendt')).toBeNull();
  });

  it('et ordinært brev beholder logoen og referansefeltene (LV-U112)', () => {
    render(Brev, {
      avsender: 'BH',
      merking: 'K201-KOE-005-06',
      dato: '20. oktober 2026',
      tittel: 'Innlegg i sak KOE-5',
      avsnitt: [{ gjelder: 'innlegg', laast: 'Byggherren viser til møtet.' }],
    });
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.getByTestId('vaar-ref')).toHaveTextContent('K201-KOE-005-06');
  });
});

describe('delene (#3205)', () => {
  it('avsnittene i samme del står i samme ramme, og neste del i sin egen', () => {
    const felt = (tekst: string) => ({ art: 'felt' as const, tekst: [t(tekst)] });
    vis({
      ...brevet('3 svar'),
      avsnitt: [
        delen('s1', 'vilkaar', '1 Vilkår for fristforlengelse', [felt('Første vilkår')]),
        delen('s1', 'dagene', null, [felt('Andre vilkår')]),
        delen('s1', 'frister', '2 Fristforlengelse', [felt('Dagene')]),
      ],
    });
    const boksen = (tekst: string) => screen.getByText(tekst).closest('.boks');
    expect(boksen('Andre vilkår')).toBe(boksen('Første vilkår'));
    expect(boksen('Dagene')).not.toBe(boksen('Første vilkår'));
  });
});

describe('dokumentkoden (BL-14)', () => {
  it.each(['K201-KOE-017-04', 'BYGGETRINN2SKOLE2026-KOE-017-03'])(
    '%s har delingsstedene etter bindestrekene, og teksten er den samme',
    (kode) => {
      const b = brevet('3 svar');
      const ramme = structuredClone(b.ramme!);
      ramme.brev.verdier = [kode];
      vis(b, { blankettramme: ramme });
      const felt = screen.getByText('Brev').nextElementSibling!;
      expect(felt.textContent).toBe(kode);
      const foerDelingen = [...felt.querySelectorAll('wbr')].map((w) => {
        const foran = document.createRange();
        foran.setStart(felt, 0);
        foran.setEndBefore(w);
        return foran.toString();
      });
      expect(foerDelingen).toEqual([...kode.matchAll(/-/g)].map((m) => kode.slice(0, m.index + 1)));
    }
  );

  it('et beløp og en dato i teksten får ikke noe sted å deles', () => {
    const b = brevet('3 svar');
    vis(b);
    const beloep = [...document.querySelectorAll('.samlet')].filter((x) =>
      /kr$|oktober$/.test(x.textContent ?? '')
    );
    expect(beloep.length).toBeGreaterThan(0);
    for (const x of beloep) expect(x.querySelector('wbr')).toBeNull();
  });
});

describe('tallene, vilkårene og fotnotene (BL-3, BL-5, BL-22)', () => {
  it('fristene står i én tabell uten sumrad, og D2 er en vanlig rad (KA-U74)', () => {
    vis(brevet('11 svar'));
    const tabell = screen.getByRole('table', { name: '4 Fristforlengelse' });
    const rader = within(tabell).getAllByRole('row').slice(1);
    expect(rader.map((r) => [...r.children].map(tekst))).toEqual([
      ['Ferdigstillelse', '10 dager', '3 dager', '6 dager'],
      ['Delfrist D2 Tett bygg', '6 dager', '0 dager', '6 dager'],
    ]);
    for (const r of rader) expect(r).not.toHaveClass('sum');
    expect(within(tabell).getByRole('rowheader', { name: 'Delfrist D2 Tett bygg' })).toBeVisible();
  });

  it('hver kolonne under vilkår er beskrevet av sin egen fotnote', () => {
    vis(brevet('11 svar'));
    const [en, to] = screen.getAllByRole('columnheader').slice(-2);
    expect(en).toHaveAccessibleDescription(
      /^\* Hvis byggherren har risikoen og varselet kom i tide/
    );
    expect(to).toHaveAccessibleDescription(
      '** Hvis i tillegg kravet om antall dager kom i tide (del 3).'
    );
  });

  it('et alternativt beløp for én post er beskrevet av fotnoten til cellen', () => {
    vis(brevet('3 svar'));
    expect(screen.getByRole('cell', { name: '0 kr**' })).toHaveAccessibleDescription(
      /^\*\* 30 000 kr hvis også varselet etter punkt 34\.1\.3 kom i tide/
    );
  });

  it('begrunnelsene for fristene står med navnet på fristen, i samme rekkefølge som tabellen', () => {
    vis(brevet('4 svar'));
    const navnene = screen.getAllByRole('term').filter((t) => t.closest('.partstekst'));
    expect(navnene.map((t) => [tekst(t), tekst(t.nextElementSibling)])).toEqual([
      ['Ferdigstillelse', expect.stringMatching(/^Fire av dagene/)],
      ['Delfrist D2 Tett bygg', expect.stringMatching(/^Varselet nevnte bare ferdigstillelsen/)],
    ]);
  });

  it('sammendraget av kravene har tallene uthevet for seg selv, med navnet på fristen foran (BL-11, #3165)', () => {
    vis(brevet('10 krav'));
    const tabell = screen.getByRole('table', { name: 'Sammendrag' });
    const linjen = (navn: string) => {
      const rad = within(tabell)
        .getAllByRole('rowheader')
        .find((e) => tekst(e) === navn)!.parentElement!;
      return [...rad.querySelector('.tallinje')!.children].map((e) => [e.tagName, tekst(e)]);
    };
    expect(linjen('2 Vederlagsjustering')).toEqual([
      ['SPAN', ''],
      ['B', '36 000 kr'],
    ]);
    expect(linjen('3 Fristforlengelse')).toEqual([
      ['SPAN', 'Ferdigstillelse'],
      ['B', '3 dager'],
    ]);
  });

  it('fristtabellen i kravet har dagene uthevet, ikke fristene (eksempel 4, #3219)', () => {
    const fjernStilen = settInnStilen('Blankettdel');
    onTestFinished(fjernStilen);
    vis(brevet('4 krav'));
    const tabell = screen.getAllByRole('table').find((t) => /dager/.test(tekst(t)))!;
    const vekten = (e: Element) => getComputedStyle(e).fontWeight;
    const dagene = within(tabell)
      .getAllByRole('cell')
      .filter((e) => /dager$/.test(tekst(e)));
    expect(dagene.map(vekten)).toEqual(['600', '600']);
    expect(within(tabell).getAllByRole('rowheader').map(vekten)).toEqual(['400', '400']);
  });

  it('ved én frist står tallene i ruten, uten tabell', () => {
    vis(brevet('5 svar'));
    const frist = screen.getByRole('group', { name: 'Ferdigstillelse' });
    expect(tekst(frist)).toContain('Krevd 10 dager');
    expect(tekst(frist)).toContain(
      'Godkjent fristforlengelse hvis byggherren har risikoen 4 dager'
    );
    expect(screen.queryByRole('table', { name: '3 Fristforlengelse' })).toBeNull();
  });

  it('en svarrute for en kravpost har postnummeret og navnet som navn (BL-1)', () => {
    vis(brevet('3 svar'));
    const post = screen.getByRole('group', { name: 'P2 Utpumping og sikring av byggegrop' });
    expect(tekst(post)).toContain('Byggherren godtar regningsarbeid.');
  });
});

describe('deler i blankettform i et brev med de ordinære ordene rundt (#3160)', () => {
  it('viser rutene og partens begrunnelse, og ikke den låste teksten i ett avsnitt', () => {
    vis(brevet('3 svar'), { blankettramme: undefined });
    expect(screen.getByTestId('vaar-ref')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: '3 Vederlagsjustering' })).toBeInTheDocument();
    expect(screen.getAllByTestId('utdypning')[0]).toHaveTextContent('Totalentreprenøren fikk');
  });
});

describe('lesingen av et sendt brev i blankettform', () => {
  const utledet = (s: ReturnType<typeof eksempel3>) => utledJournal(s.journal, KJERNE);

  it('brevet har ordene rundt blanketten slik de ble frosset', () => {
    const s = eksempel3();
    const b = brevene(utledet(s)).at(-1)!;
    expect(b.blankettramme).toEqual(s.brev.data.blankettramme);
  });

  it.each([
    ['fristnavnet', 'Tett bygg'],
    ['fotnoten', 'med begrensningen i punkt'],
    ['begrunnelsen', 'seks dagers forsinkelse'],
  ])('søket finner %s', (_hva, ord) => {
    const alle = brevene(utledet(eksempel11()));
    const treffet = finnBrev(alle, ord).get(alle.at(-1)!.id);
    expect(treffet?.utdrag?.ord).toBe(ord);
  });

  it('begrunnelsen for en frist hører til fristen med samme nøkkel, også med like tall', () => {
    const { avsnitt } = brevet('11 svar');
    const paa = (noekkel: string) =>
      avsnitt.flatMap(partstekstene).filter((t) => t.noekkel === noekkel);
    expect(paa('Delfrist D2 Tett bygg')).toEqual([
      { noekkel: 'Delfrist D2 Tett bygg', tekst: expect.stringMatching(/^Varselet gjaldt bare/) },
    ]);
  });

  it('en ny versjon av påberopelsen får teksten parten skrev i blanketten', () => {
    const s = sak();
    const paaberopelsen = s.send('TE', PAABEROPELSE);
    const [krav] = paaberopelsen.data.krav as { id: string }[];
    const beskrivelsen = 'Østfløyen skulle være ryddet 7. september.\n\nInventaret står der.';
    s.journal[s.journal.length - 1] = iBlankettform(
      paaberopelsen,
      [
        delen(krav!.id, 'forhold', '1 Forholdet', [
          { art: 'felt', tekst: [{ art: 'tekst', tekst: 'Totalentreprenøren påberoper svikt.' }] },
          {
            art: 'utdypning',
            ledetekst: 'Totalentreprenørens beskrivelse',
            tekster: [{ noekkel: 'forhold', tekst: beskrivelsen }],
          },
        ]),
      ],
      []
    );
    const u = utledJournal(s.journal, KJERNE);
    expect(u.forstaatt).toBe(true);
    expect(brevinnholdene(u).get(paaberopelsen.event_id)?.utdypning).toBe(beskrivelsen);
  });

  it('utdraget fra en post har standpunktet, uten ledetekster, tall og partens begrunnelse', () => {
    const poster = brevet('3 svar').avsnitt.find((a) => a.punkt === 'poster')!;
    if (poster.oppbygning?.art !== 'blankett') throw new Error('ikke en blankett');
    expect(standpunktstekstene(poster.oppbygning, 'P3')).toEqual([
      'Byggherren aksepterer ikke tilbudet (punkt 34.2.2 første ledd) og mener at kontraktens enhetspriser er anvendelige for P3 (punkt 34.3.1).',
    ]);
    const forholdet = brevet('1 svar').avsnitt.find((a) => a.punkt === 'forhold')!;
    expect(underOverskriften(forholdet)).toEqual([
      'I brev 2 av 27. oktober 2026 ga byggherren endringsordre for flytting av slukene.',
    ]);
  });
});
