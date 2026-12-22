/**
 * Et brev i blankettform leses som sendt (#3160), henvisningene har en kilde (#3168), og
 * brevkontrollen oppdager et avvik i oppbygningen (#3164). Forventningene er
 * «Hva som fryses ved sending» og «Kontroller ved bygging» i
 * `docs/design/prototyper/brevblankett.md`.
 */

import { describe, expect, it } from 'vitest';
import { FORMAT_MED_BLANKETT } from '../format/format.ts';
import { brevtekstI, lesJournal } from '../format/leser.ts';
import { innsigelsesnoekkel } from '../format/blanketten.ts';
import { laastMedOppbygning } from '../format/brevet.ts';
import { gjengi, gjengirTro } from '../frosset/brevtekst.ts';
import { forhaandsvistBrev, tekstavvik, utledJournal } from '../kommandoer/skriving.ts';
import type { ForhaandsvistBrev } from '../kommandoer/kommando.ts';
import type {
  Avsnitt,
  Blankett,
  Blankettledd,
  Blankettramme,
  Blankettrute,
  Journalrad,
} from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Blankettsak,
  EKSEMPEL_11,
  EKSEMPEL_3,
  EKSEMPEL_9,
  dager,
  del,
  delen,
  eksempel11,
  eksempel3,
  eksempel9,
  kr,
  t,
} from './blankettbrev.ts';
import { INNLEGGET, PAABEROPELSE, sak, tilbud, TREKKET } from './brevsak.ts';

const avsnittene = (r: Journalrad) => r.data.brevtekst as Avsnitt[];
const rammen = (r: Journalrad) => r.data.blankettramme as Blankettramme;
const blanketten = (r: Journalrad, punkt: string) =>
  avsnittene(r).find((a) => a.punkt === punkt)!.oppbygning as Blankett;
type Rute<A extends Blankettrute['art']> = Extract<Blankettrute, { art: A }>;
const ruten = <A extends Blankettrute['art']>(r: Journalrad, punkt: string, art: A, plass = 0) =>
  blanketten(r, punkt).ruter.filter((x) => x.art === art)[plass] as Rute<A>;

/** Lager `laast` på nytt av oppbygningen, så prøven gjelder oppbygningen og ikke samsvaret. */
const medNyLaast = (r: Journalrad) => {
  for (const a of avsnittene(r)) a.laast = laastMedOppbygning(a)!;
  return r;
};

function endret({ brev }: Blankettsak, endre: (r: Journalrad) => void): Journalrad {
  const ny = structuredClone(brev);
  endre(ny);
  return medNyLaast(ny);
}

function uten<T extends object, F extends keyof T>(verdi: T, felt: F): Omit<T, F> {
  const ny = { ...verdi };
  delete ny[felt];
  return ny;
}

const grunnen = (r: Journalrad) => {
  const h = lesJournal([r], KJERNE.leserformat)[0]!;
  return h.art === 'ukjent' ? h.grunn : null;
};

const utled = ({ journal }: Blankettsak, brev?: Journalrad) =>
  utledJournal(brev ? [...journal.slice(0, -1), brev] : journal, KJERNE);

const EKSEMPLENE = [
  ['3', eksempel3, EKSEMPEL_3],
  ['9', eksempel9, EKSEMPEL_9],
  ['11', eksempel11, EKSEMPEL_11],
] as const;

describe('et brev i blankettform leses som sendt (#3160)', () => {
  it.each(EKSEMPLENE)(
    'eksempel %s er forstått, og ordene står i leserekkefølgen med partens tekst på plassen sin',
    (_nr, lag, forventet) => {
      const s = lag();
      expect(utled(s).begrensninger.map((b) => b.grunn)).toEqual([]);
      expect(utled(s).forstaatt).toBe(true);
      const lest = brevtekstI(s.brev);
      expect(lest && gjengi(lest)).toBe(forventet);
      expect(gjengirTro(forventet, avsnittene(s.brev))).toBe(true);
    }
  );

  it('partens egen tekst står ikke i den låste teksten, men på plassen sin i gjengivelsen', () => {
    const { brev } = eksempel3();
    const poster = avsnittene(brev).find((a) => a.punkt === 'kravpostene')!;
    const begrunnelsen = 'Ventetiden var over 30. september.';
    expect(poster.laast).not.toContain(begrunnelsen);
    expect(poster.laast.match(/Byggherrens begrunnelse/g)).toHaveLength(3);
    const ombyttet = EKSEMPEL_3.replace(begrunnelsen, 'X')
      .replace('120 timer er tilstrekkelig.', begrunnelsen)
      .replace('X', '120 timer er tilstrekkelig.');
    expect(gjengirTro(ombyttet, avsnittene(brev))).toBe(false);
  });

  it('et senere krav og nye opplysninger om prosjektet endrer verken teksten, ordene rundt eller kildene', () => {
    const { s, journal, brev, brevhode } = eksempel3();
    const lest = () => lesJournal(journal, KJERNE.leserformat).find((h) => h.id === brev.event_id);
    const foer = structuredClone({ data: brev.data, lest: lest() });
    expect(foer.lest).toMatchObject({
      art: 'dokument',
      dokument: { blankettramme: brev.data.blankettramme },
    });
    brevhode.prosjektnavn = 'Et nytt navn';
    const senere = s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(150000) });
    expect(senere.data.brevhode).toMatchObject({ prosjektnavn: 'Et nytt navn' });
    expect(s.u().forstaatt).toBe(true);
    expect({ data: brev.data, lest: lest() }).toEqual(foer);
    expect(gjengi(brevtekstI(brev)!)).toBe(EKSEMPEL_3);
  });

  it('to begrunnelser for samme post har hver sin nøkkel: beløpet og innsigelsen', () => {
    expect(innsigelsesnoekkel('P4', '34.1.3')).toBe('P4:34.1.3');
    expect(
      grunnen(
        endret(eksempel3(), (r) => {
          const { ruter } = ruten(r, 'kravpostene', 'post', 1).rad;
          for (const x of ruter!) if (x.art === 'utdypning') x.tekster[0]!.noekkel = 'P4';
        })
      )
    ).toBe('to begrunnelser i blanketten har nøkkelen «P4»');
  });

  it('0 kr og 0 dager er tall, og en celle uten ledd har ikke noe tall', () => {
    const tabellen = ruten(eksempel3().brev, 'vederlagsjustering', 'tabell');
    expect(tabellen.rader[1]!.celler[2]).toEqual({ tekst: [] });
    expect(tabellen.rader[2]!.celler[2]!.tekst).toEqual([kr(0)]);
    const medNull = endret(eksempel3(), (r) => {
      ruten(r, 'vederlagsjustering', 'tabell').rader[1]!.celler[2]!.tekst = [kr(0)];
    });
    expect(brevtekstI(medNull)![2]!.laast).toContain('Etter regning\t0 kr');
    expect(brevtekstI(eksempel3().brev)![2]!.laast).toContain('Etter regning\t\n');
  });

  it('alternative tall kan stå for én rad i en fotnote og for alle radene i en kolonne', () => {
    const post = ruten(eksempel3().brev, 'vederlagsjustering', 'tabell');
    expect(post.fotnoter![1]).toMatchObject({ merke: '**', tekst: [kr(30000), {}] });
    const frist = ruten(eksempel11().brev, 'fristforlengelsen', 'tabell');
    expect(frist.rader.map((x) => x.celler[3]!.tekst)).toEqual([[dager(6)], [dager(6)]]);
    expect(frist.kolonner[3]).toMatchObject({ merke: '**', vilkaar: 'fotnoten' });
  });

  it('sammendraget gjelder brevet selv og har ikke noe delnummer (BL-11)', () => {
    const sammendrag = (gjelder: string) =>
      delen(gjelder, 'sammendrag', 'Sammendrag', [
        {
          art: 'tabell',
          gjelder: 'del',
          kolonner: [{ overskrift: 'Del' }, { overskrift: 'Byggherrens svar' }],
          rader: [
            { noekkel: 'forholdet', celler: [{ tekst: [del(1)] }, { tekst: [t('Avslått')] }] },
          ],
        },
      ]);
    const s = eksempel3();
    const med = (gjelder: string) =>
      endret(s, (r) => (r.data.brevtekst = [sammendrag(gjelder), ...avsnittene(r)]));
    expect(grunnen(med(s.brev.event_id))).toBeNull();
    expect(grunnen(med(avsnittene(s.brev)[0]!.gjelder))).toBe(
      'en del av blanketten gjelder ikke et element i brevet'
    );
  });
});

describe('et brev i blankettform leseren ikke forstår, stopper saken (MM-U2)', () => {
  it('når den står i et brev i format 4 (B-10)', () => {
    const s = eksempel3();
    const data = uten(s.brev.data, 'blankettramme');
    expect(grunnen({ ...s.brev, format: 4 })).toContain('krever format 5 (B-10)');
    expect(brevtekstI({ ...s.brev, format: 4, data })).toBeNull();
    const u = utled(s, { ...s.brev, format: 4 });
    expect(u.forstaatt).toBe(false);
  });

  it('når teksten ikke er den oppbygningen gir', () => {
    const brev = structuredClone(eksempel11().brev);
    avsnittene(brev)[4]!.laast = avsnittene(brev)[4]!.laast.replace('3 dager', '6 dager');
    expect(grunnen(brev)).not.toBeNull();
    expect(brevtekstI(brev)).toBeNull();
  });

  it.each<[string, (r: Journalrad) => void]>([
    ['en rute', (r) => ((blanketten(r, 'forholdet').ruter[0] as { art: string }).art = 'ramme')],
    [
      'et ledd',
      (r) => ((ruten(r, 'forholdet', 'felt').tekst[0] as { art: string }).art = 'prosent'),
    ],
    ['oppbygningen', (r) => ((blanketten(r, 'forholdet') as { art: string }).art = 'skjema')],
  ])('når arten til %s er ukjent', (_hva, endre) => {
    const brev = structuredClone(eksempel3().brev);
    endre(brev);
    expect(grunnen(brev)).not.toBeNull();
    expect(brevtekstI(brev)).toBeNull();
  });

  const tabellen = (r: Journalrad) => ruten(r, 'vederlagsjustering', 'tabell');
  const posten = (r: Journalrad) => ruten(r, 'kravpostene', 'post', 1).rad;

  it.each<[string, (r: Journalrad) => void, string]>([
    [
      'et tall er skrevet som et annet tall',
      (r) =>
        (tabellen(r).rader[0]!.celler[2]!.tekst = [
          { ...kr(140000), beloep: 14000 } as Blankettledd,
        ]),
      'tallet 14000 i blanketten er skrevet «140 000 kr»',
    ],
    [
      'et tall er skrevet uten sifre',
      (r) =>
        (tabellen(r).rader[1]!.celler[2]!.tekst = [
          { art: 'beloep', beloep: 0, tekst: 'Etter regning' },
        ]),
      'tallet 0 i blanketten er skrevet «Etter regning»',
    ],
    [
      'en tallrad mangler tallet',
      (r) => ((posten(r).ruter![2] as Rute<'tallrad'>).verdi = [t('Etter regning')]),
      'en tallrad i blanketten har ikke noe tall',
    ],
    [
      'en rad mangler en celle',
      (r) => tabellen(r).rader[0]!.celler.pop(),
      'radene i tabellen i blanketten har ulikt antall kolonner',
    ],
    [
      'to rader har samme nøkkel',
      (r) => (tabellen(r).rader[1]!.noekkel = 'P1'),
      'to rader i tabellen i blanketten har samme nøkkel',
    ],
    [
      'et merke mangler fotnoten',
      (r) => tabellen(r).fotnoter!.pop(),
      'merkene og fotnotene i tabellen i blanketten svarer ikke til hverandre',
    ],
    [
      'to fotnoter har samme merke',
      (r) => (tabellen(r).fotnoter![1]!.merke = '*'),
      'to fotnoter i blanketten har samme merke',
    ],
    [
      'vilkåret for kolonnen skal stå i en fotnote, men kolonnen har ikke noe merke',
      (r) => delete tabellen(r).kolonner[2]!.merke,
      'en kolonne i blanketten viser til et vilkår i en fotnote, men har ikke noe merke',
    ],
    [
      'en post utenfor en tabell har et merke',
      (r) => (posten(r).celler[2]!.merke = '*'),
      'en kravpost eller frist i blanketten har et merke uten fotnote',
    ],
    [
      'en begrunnelse for en annen post står under posten',
      (r) => ((posten(r).ruter![1] as Rute<'utdypning'>).tekster[0]!.noekkel = 'P1:34.1.3'),
      'begrunnelsen «P1:34.1.3» står under P4 i blanketten',
    ],
    [
      'et delnummer mangler i rekkefølgen',
      (r) => {
        const a = avsnittene(r)[3]!;
        a.overskrift = '5 De enkelte kravpostene';
        (a.oppbygning as Blankett).del = 5;
      },
      'delene i blanketten er ikke nummerert fortløpende',
    ],
    [
      'overskriften har et annet nummer enn delen',
      (r) => (avsnittene(r)[3]!.overskrift = '3 De enkelte kravpostene'),
      'overskriften i blanketten begynner ikke med delnummeret (BL-17)',
    ],
    [
      'teksten viser til en del som ikke finnes',
      (r) => (tabellen(r).fotnoter![0]!.tekst[1] = del(7)),
      'blanketten viser til del 7, som ikke finnes',
    ],
    [
      'forutsetningen gjelder en del som ikke finnes',
      (r) => (ruten(r, 'vederlagsjustering', 'forutsetning').deler = [3, 5]),
      'blanketten viser til del 5, som ikke finnes',
    ],
    [
      'avsnittet også har partens tekst utenfor rutene',
      (r) => (avsnittene(r)[0]!.utdypning = 'En begrunnelse.'),
      'partens tekst og postene i blanketten står utenfor rutene',
    ],
    [
      'delen ikke gjelder noe i brevet',
      (r) => (avsnittene(r)[0]!.gjelder = '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c71'),
      'en del av blanketten gjelder ikke et element i brevet',
    ],
  ])('når %s', (_hva, endre, grunn) => {
    expect(grunnen(endret(eksempel3(), endre))).toBe(grunn);
  });

  it('når dagene for to frister er summert (KA-U74)', () => {
    const brev = endret(eksempel11(), (r) => {
      ruten(r, 'fristforlengelsen', 'tabell').sum = [
        { tekst: [t('Sum')] },
        { tekst: [dager(16)] },
        { tekst: [dager(3)] },
        { tekst: [dager(12)] },
      ];
    });
    expect(grunnen(brev)).toBe('bare en tabell med kravposter har en sum i blanketten (KA-U74)');
  });

  it('når begrunnelsen for en frist har navnet på en annen frist (BL-5)', () => {
    const brev = endret(eksempel11(), (r) => {
      const { tekster } = ruten(r, 'fristforlengelsen', 'utdypning');
      [tekster[0]!.noekkel, tekster[1]!.noekkel] = [tekster[1]!.noekkel, tekster[0]!.noekkel];
    });
    expect(grunnen(brev)).toBe(
      'begrunnelsen «delfrist» i blanketten har ikke navnet på fristen den gjelder'
    );
  });

  it('når ordene rundt blanketten står sammen med et ordinært avsnitt', () => {
    const brev = structuredClone(eksempel3().brev);
    const { gjelder } = avsnittene(brev)[0]!;
    avsnittene(brev).push({ gjelder, punkt: 'forbehold', laast: 'Et ordinært avsnitt.' });
    expect(grunnen(brev)).toBe('brevet har både blankettform og den ordinære formen (#3160)');
  });

  it('men ikke når deler i blankettform står i et brev med de ordinære ordene rundt (#3160)', () => {
    const saken = sak();
    saken.send('TE', PAABEROPELSE);
    const ordinaert = saken.send('TE', TREKKET);
    const brev = structuredClone(eksempel3().brev);
    delete brev.data.blankettramme;
    brev.data.rammetekst = ordinaert.data.rammetekst;
    expect(grunnen(brev)).toBeNull();
    expect(gjengi(brevtekstI(brev)!)).toBe(EKSEMPEL_3);
  });

  it('når brevet mangler ordene rundt brevteksten', () => {
    const brev = structuredClone(eksempel3().brev);
    delete brev.data.blankettramme;
    expect(grunnen(brev)).toContain('mangler ordene rundt brevteksten');
  });
});

describe('henvisningene til andre brev har en kilde i saken (BL-20, #3168)', () => {
  const henvisningen = (r: Journalrad) =>
    ruten(r, 'forholdet', 'felt').tekst.find((l) => l.art === 'brevhenvisning')!;

  const grunnene = (s: Blankettsak, endre: (r: Journalrad) => void) => {
    const brev = endret(s, endre);
    // Leseren ser bare ett brev om gangen, så kilden prøves når saken utledes.
    expect(grunnen(brev)).toBeNull();
    const u = utled(s, brev);
    expect(u.forstaatt).toBe(false);
    return u.begrensninger.map((b) => b.grunn).join('\n');
  };

  it('en henvisning til et brev som ikke finnes, stopper saken', () => {
    expect(
      grunnene(eksempel3(), (r) => {
        henvisningen(r).kilde.dokument = '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c72';
      })
    ).toContain('«brev 2 av 29. september 2026» viser ikke til et tidligere brev i saken');
  });

  it('en henvisning til brevet selv er ikke en henvisning til et tidligere brev', () => {
    expect(
      grunnene(eksempel3(), (r) => (henvisningen(r).kilde = { dokument: r.event_id }))
    ).toContain('viser ikke til et tidligere brev i saken');
  });

  it('en henvisning til et element i et annet brev enn det den navngir, stopper saken', () => {
    const s = eksempel3();
    expect(
      grunnene(s, (r) => (henvisningen(r).kilde.element = avsnittene(s.brev)[0]!.gjelder))
    ).toContain('viser til noe som ikke står i brevet');
  });

  it('«Svarer på» prøves på samme måte som henvisningene i brevteksten', () => {
    const s = eksempel9();
    expect(
      grunnene(s, (r) => {
        const linje = rammen(r).viser_til[0]!.linjer[0]!;
        for (const l of linje)
          if (l.art === 'brevhenvisning') l.kilde.dokument = s.journal[3]!.event_id;
      })
    ).toContain('viser til noe som ikke står i brevet');
  });

  it('parten fastholder og endrer bare sitt eget standpunkt (BL-19)', () => {
    const s = eksempel11();
    const kravet = s.journal.find((r) => (r.data.krav as unknown[] | undefined)?.length)!;
    const element = (kravet.data.krav as { id: string }[])[0]!.id;
    expect(
      grunnene(s, (r) => (henvisningen(r).kilde = { dokument: kravet.event_id, element }))
    ).toContain('viser ikke til et standpunkt fra parten selv');
    expect(grunnene(s, (r) => delete henvisningen(r).kilde.element)).toContain(
      'viser ikke til et standpunkt fra parten selv'
    );
  });
});

describe('brevkontrollen oppdager et avvik i oppbygningen (#3164, MM-U58)', () => {
  const vist = (r: Journalrad) => structuredClone(forhaandsvistBrev(r)!);
  const avvik = (v: ForhaandsvistBrev, r: Journalrad) => tekstavvik(v, vist(r));
  const annenOppbygning = {
    regel: 'ANNEN_BREVTEKST',
    melding: expect.stringContaining('Oppbygningen av brevet'),
  };

  it.each(EKSEMPLENE)('eksempel %s godtas uendret', (_nr, lag) => {
    const { brev } = lag();
    expect(avvik(vist(brev), brev)).toBeNull();
  });

  it('nye ID-er ved sendingen er ikke et avvik', () => {
    const s = eksempel11();
    const ider = [s.brev.event_id, avsnittene(s.brev)[0]!.gjelder];
    const nye = ['0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c73', '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c74'];
    const paaNytt = JSON.parse(
      ider.reduce((json, id, i) => json.replaceAll(id, nye[i]!), JSON.stringify(s.brev))
    ) as Journalrad;
    expect(avsnittene(paaNytt)[0]!.gjelder).toBe(nye[1]);
    expect(avvik(vist(s.brev), paaNytt)).toBeNull();
  });

  it('ombyttede begrunnelser for to frister avvises, også når alle de låste ordene er like', () => {
    const s = eksempel11();
    const byttet = endret(s, (r) => {
      const { tekster } = ruten(r, 'fristforlengelsen', 'utdypning');
      [tekster[0]!.tekst, tekster[1]!.tekst] = [tekster[1]!.tekst, tekster[0]!.tekst];
    });
    expect(grunnen(byttet)).toBeNull();
    expect(vist(byttet).brevtekst).toEqual(vist(s.brev).brevtekst);
    expect(avvik(vist(s.brev), byttet)).toMatchObject(annenOppbygning);
  });

  it.each<[string, () => Blankettsak, (r: Journalrad) => void]>([
    [
      'vilkåret for en kolonne',
      eksempel11,
      (r) => delete ruten(r, 'fristforlengelsen', 'tabell').kolonner[3]!.vilkaar,
    ],
    [
      'raden en frist står i',
      eksempel11,
      (r) => {
        const { rader } = ruten(r, 'fristforlengelsen', 'tabell');
        const { tekster } = ruten(r, 'fristforlengelsen', 'utdypning');
        for (const x of [...rader, ...tekster]) x.noekkel = `ny-${x.noekkel}`;
      },
    ],
    [
      'delene en forutsetning gjelder',
      eksempel11,
      (r) => (ruten(r, 'forutsetningen', 'forutsetning').deler = [4]),
    ],
    [
      'kravversjonen brevet erstatter',
      eksempel9,
      (r) => {
        for (const l of ruten(r, 'vederlagsjustering', 'felt').tekst)
          if (l.art === 'brevhenvisning') l.kilde.element = '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c75';
      },
    ],
    [
      'hva som er partens standpunkt',
      eksempel3,
      (r) => delete ruten(r, 'forholdet', 'felt').tekst[0]!.standpunkt,
    ],
    [
      '0 kr skrevet som ord',
      eksempel3,
      (r) => (ruten(r, 'vederlagsjustering', 'tabell').rader[2]!.celler[2]!.tekst = [t('0 kr')]),
    ],
  ])('%s er et avvik selv om ordene er like', (_hva, lag, endre) => {
    const s = lag();
    const annet = endret(s, endre);
    expect(grunnen(annet)).toBeNull();
    expect(vist(annet).brevtekst).toEqual(vist(s.brev).brevtekst);
    expect(avvik(vist(s.brev), annet)).toMatchObject(annenOppbygning);
  });

  it.each<[string, (ramme: Blankettramme) => void]>([
    ['prosjektet', (x) => (x.prosjekt = 'Et annet prosjekt')],
    ['merknaden', (x) => (x.merknad = null)],
    ['stillingen i underskriften', (x) => (x.underskrift.navn[0]!.stilling = 'Byggeleder')],
    ['kopilisten', (x) => (x.kopi = null)],
    ['vedleggsoversikten', (x) => (x.vedlegg = { etikett: 'Vedlegg', verdier: ['Plan.pdf'] })],
    ['bunnteksten', (x) => x.bunntekst.pop()],
    [
      'kilden i «Svarer på»',
      (x) => {
        for (const l of x.viser_til[0]!.linjer[0]!)
          if (l.art === 'brevhenvisning') delete l.kilde.element;
      },
    ],
  ])('%s er en del av det avsenderen kontrollerte', (_hva, endre) => {
    const { brev } = eksempel3();
    const annet = structuredClone(brev);
    endre(rammen(annet));
    expect(avvik(vist(brev), annet)).toMatchObject({
      regel: 'ANNEN_BREVTEKST',
      melding: expect.stringContaining('Ordene rundt blanketten'),
    });
  });

  it('datoen settes når brevet sendes, og er ikke et avvik', () => {
    const { brev } = eksempel3();
    const annet = structuredClone(brev);
    rammen(annet).dato.verdier = ['9. oktober 2026'];
    expect(avvik(vist(brev), annet)).toBeNull();
  });

  it('bare den gamle tekstlisten er ikke nok', () => {
    const { brev } = eksempel3();
    expect(avvik(uten(vist(brev), 'inndeling') as ForhaandsvistBrev, brev)).toMatchObject(
      annenOppbygning
    );
    expect(avvik(uten(vist(brev), 'blankettramme'), brev)).toMatchObject({
      regel: 'ANNEN_BREVTEKST',
    });
  });

  it('et ordinært brev sendes som før, og avvises når begrunnelsen hører til et annet avsnitt', () => {
    const s = sak();
    const paaberopelsen = s.send('TE', PAABEROPELSE);
    const innlegget = { ...INNLEGGET, gjelder: paaberopelsen.event_id };
    const rad = s.visRad('TE', innlegget)!;
    expect(rad.format).toBe(FORMAT_MED_BLANKETT);
    expect(avsnittene(rad).some((a) => a.oppbygning?.art === 'blankett')).toBe(false);
    expect(rad.data.blankettramme).toBeUndefined();
    expect(s.avvist('TE', innlegget)).toBeNull();
    const brev = vist(rad);
    const { inndeling } = brev;
    expect(inndeling.some((a) => a.utdypning !== undefined)).toBe(true);
    const flyttet = inndeling.map((a) => uten(a, 'utdypning'));
    expect(s.avvisning('TE', { ...innlegget, ...brev, inndeling: flyttet })).toMatchObject(
      annenOppbygning
    );
  });
});
