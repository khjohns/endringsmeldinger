/**
 * Innsigelsene i forholdet og fristen etter tilfeldige forløp i alle sporene, med trekk og aksept av
 * avslaget på forholdet, prøvd mot fasiten i `innsigelsesfasit.ts` (VS-U137 og VS-U140). For
 * vederlaget prøves den i `trekkogsend.test.ts`.
 *
 * Alle brevene er sendt fra løsningen. Lokalt kjøres flere med `KOE_FORLOEP=300 KOE_FORLOEP_FRA=1000`.
 */

import type { Utledning } from '../utledning/typer.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { beforeAll, describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { innsigelseneFoer, uavklarteInnsigelser } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  INNLEGGET,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  somSvar,
} from './brevsak.ts';
import { type Hendelse, innsigelseneEtterVedtakene, type Uttalelse } from './innsigelsesfasit.ts';
import {
  gjeldende,
  HJEMLER,
  idene,
  kravet,
  type Post,
  svaretPaaKravet,
  svaretPaaVarselet,
} from './innsigelsessak.ts';

const antall = Number(process.env.KOE_FORLOEP ?? 40);
const fra = Number(process.env.KOE_FORLOEP_FRA ?? 1);
const FALLER_BORT = ['trekk av vederlagskravet', 'trekk av fristkravet', 'trekk av påberopelsen'];

type UtenDag<H> = H extends unknown ? Omit<H, 'dag'> : never;
type Avvik = Map<string, string[]>;
const meld = (avvik: Avvik, hva: string, om: string) =>
  avvik.set(hva, [...(avvik.get(hva) ?? []), om]);
const korteste = (avvik: Avvik) =>
  [...avvik].map(
    ([hva, forloep]) =>
      `${hva} i ${forloep.length} av ${antall}, kortest ${[...forloep].sort((a, b) => a.length - b.length)[0]}`
  );

describe('tilfeldige forløp i alle sporene', () => {
  const motFasiten: Avvik = new Map();
  const proevd = new Set<string>();

  function tilfeldig(seed: number) {
    let x = seed;
    return (n: number) => {
      x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
      return (x >> 12) % n;
    };
  }

  function proevForloepet(seed: number) {
    const n = tilfeldig(seed * 7919);
    const velg = <T>(liste: readonly T[]): T => liste[n(liste.length)];
    const s = sak();
    const logg: string[] = [];
    const meldt = new Set<string>();
    const dagen = (rad: { tidsstempel: string }) => rad.tidsstempel.slice(0, 10);

    /** Forløpet i fasiten, med varslene i forholdet og fristen. */
    const hendelser: Hendelse[] = [];
    const leggTil = (h: UtenDag<Hendelse>) =>
      hendelser.push({ ...h, dag: dagen(s.journal.at(-1)!) } as Hendelse);
    let paaberopelsen: string | null = null;
    /** Eget brev som kan få et svar for seg i forløpet. Kravbrevet kan også varsle. */
    let egetVarsel: string | null = null;
    const varsler: string[] = [];
    const om334 = (varsel: string) => ({ hjemmel: '33.4' as const, varsel, gjelder: varsel });
    let vedKravet: string | undefined;
    let valgtAvBH: string | undefined;
    /** Det første svaret på forespørselen, som er varselet etter § 33.6.2 (VS-U137 punkt 2). */
    const om3362 = (foresporsel: string) => ({
      hjemmel: '33.6.2' as const,
      varsel: `svaret på ${foresporsel}`,
      gjelder: foresporsel,
    });
    const svarer = (brev: string, krav: string | null, uttalelser: readonly Uttalelse[]) =>
      leggTil({ art: 'svar', brev, krav, uttalelser });

    const kontroller = () => {
      const u = s.u();
      expect(u.forstaatt, logg.join('\n')).toBe(true);
      const p = u;
      const iFasiten = innsigelseneEtterVedtakene(hendelser);
      // VS-U163 nr. 2–3 og VS-U146 nr. 13. Alle varslene er med. For det samlede svaret
      // teller første brev med en innsigelse som fortsatt står mot et av dem.
      const plass = (brev: string) =>
        hendelser.findIndex((h) => h.art === 'svar' && h.brev === brev);
      const motVarslene = iFasiten
        .filter((i) => i.hjemmel === '33.4')
        .sort((a, b) => plass(a.brev) - plass(b.brev));
      const samlet = motVarslene.find((i) => !i.maaTaStilling) ?? motVarslene[0];
      for (const spor of ['forhold', 'frist'] as const) {
        const krav = u.spor[spor].gjeldendeKrav?.id;
        if (!krav) continue;
        const lest = [
          ...innsigelseneFoer(p, spor, krav).map((i) => ({ ...i, art: 'står' })),
          ...uavklarteInnsigelser(p, spor, krav).map((i) => ({ ...i, art: 'må ta stilling' })),
        ]
          .map((i) => `${i.hjemmel} ${i.art}, ${i.dokument}`)
          .sort();
        const fasit = iFasiten
          .filter((i) => i.hjemmel !== '33.4' || i === samlet)
          .filter((i) => (i.hjemmel === '32.2') === (spor === 'forhold'))
          .map((i) => `${i.hjemmel} ${i.maaTaStilling ? 'må ta stilling' : 'står'}, ${i.brev}`)
          .sort();
        if (String(lest) === String(fasit)) continue;
        const utenBrev = (x: string[]) => x.map((y) => y.split(',')[0]).join(' og ') || 'ingen';
        const hva = `leste ${utenBrev(lest)}, ventet ${utenBrev(fasit)}`;
        if (!meldt.has(hva)) meld(motFasiten, hva, `seed ${seed}\n    ${logg.join('\n    ')}`);
        meldt.add(hva);
      }
    };

    const send = (part: 'TE' | 'BH', hva: string, kommando: Data): string | null => {
      if (s.avvisning(part, kommando)) return null;
      const rad = s.send(part, kommando, n(5) === 0);
      proevd.add(hva);
      logg.push(`${dagen(rad)} ${hva}`);
      return rad.event_id;
    };

    const forholdet = () => s.u().spor.forhold;
    const kravposter = (): Post[] => {
      const { kravpostvarsler } = s.u().spor.vederlag;
      const foer = gjeldendeEllerNull() ? idene(s) : [];
      const ny = (): Post => {
        const v = n(3) ? kravpostvarsler.filter((x) => x.hjemmel === hjemmel) : [];
        return v.length ? { varsel: velg(v).id } : { kravetErVarselet: true };
      };
      return [
        ...foer.map((id) => ({
          id,
          varsel: kravposterI(gjeldendeEllerNull()!)
            .find((p) => p.id === id)
            ?.varsler?.find((v) => v.hjemmel === hjemmel)?.id,
        })),
        ...(n(2) || !foer.length ? [ny()] : []),
      ];
    };
    const gjeldendeEllerNull = () => s.u().spor.vederlag.gjeldendeKrav;
    const hjemmel = velg(HJEMLER);

    const handlingene: (() => string | null)[] = [
      () => {
        const brev = send('TE', 'påberopelse', PAABEROPELSE);
        if (!brev) return null;
        const { id } = forholdet().gjeldendeKrav!;
        paaberopelsen ??= id;
        const felles = [{ hjemmel: '32.2' as const, varsel: paaberopelsen }];
        leggTil({ art: 'krav', spor: 'forhold', id, poster: [], felles });
        return brev;
      },
      () => {
        const krav = forholdet().gjeldendeKrav;
        if (!krav) return null;
        const avslag = n(2) === 0;
        const iTide = n(2) === 0;
        const v = {
          resultat: avslag ? 'avslaatt' : 'godkjent',
          grunnlag_varslet_i_tide: iTide,
        };
        const resultat = regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler);
        const { gjeldendeSvar } = forholdet();
        const innhold = svar('forhold', krav.id, v, resultat);
        const brev = send(
          'BH',
          avslag ? 'avslag av forholdet' : 'godkjent forhold',
          gjeldendeSvar
            ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: innhold }
            : { type: 'brev', svar: [innhold] }
        );
        if (brev) svarer(brev, krav.id, [{ hjemmel: '32.2', varsel: paaberopelsen, iTide }]);
        return brev;
      },
      () => {
        const { sisteSvar } = forholdet();
        if (sisteSvar?.standpunkter.every((x) => x.art !== 'forhold' || x.resultat !== 'avslaatt'))
          return null;
        const brev = sisteSvar
          ? send('TE', 'aksept av avslaget', {
              type: 'aksept',
              spor: 'forhold',
              svar: sisteSvar.id,
              regelversjon: KJERNE.regler.versjon,
            })
          : null;
        if (!brev) return null;
        for (const spor of ['frist', 'vederlag'] as const) leggTil({ art: 'trekk', spor });
        paaberopelsen = egetVarsel = null;
        varsler.length = 0;
        valgtAvBH = undefined;
        return brev;
      },
      () => {
        if (n(2)) return null;
        const brev = send('TE', 'trekk av påberopelsen', { type: 'trekk', spor: 'forhold' });
        if (!brev) return null;
        leggTil({ art: 'trekk av påberopelsen' });
        paaberopelsen = egetVarsel = null;
        varsler.length = 0;
        return brev;
      },
      () => {
        if (s.u().spor.frist.krav.length || egetVarsel) return null;
        const brev = send('TE', 'varsel om fristforlengelse', {
          type: 'send_varsel',
          varsler: [{ hjemmel: '33.4' }],
        });
        if (!brev) return null;
        egetVarsel = (s.journal.at(-1)!.data.utsagn as { id: string }[])[0]!.id;
        varsler.push(egetVarsel);
        leggTil({ art: 'varsel', id: egetVarsel });
        return brev;
      },
      () => {
        const foresporsler = s.u().spor.frist.foresporsler;
        const valgt = foresporsler.find((f) => !f.svar);
        const brev = send('TE', 'krav om fristforlengelse', {
          ...FRISTKRAV,
          innhold: {
            frister: [{ navn: 'Sluttfristen', dager: 10 + n(20) }],
            ...(valgt
              ? {
                  svarer_paa: [
                    { hendelse: valgt.hendelse, element: valgt.foresporsel, dato: valgt.sendt },
                  ],
                }
              : {}),
          },
        });
        if (!brev) return null;
        const { id } = s.u().spor.frist.gjeldendeKrav!;
        if (!varsler.length) varsler.push(id);
        // VS-U163 nr. 4–5. Et nytt svar b endrer ikke hvilken forespørsel BH har valgt.
        const svarene = foresporsler.filter((f) => f.svar);
        vedKravet =
          valgt?.foresporsel ??
          valgtAvBH ??
          (svarene.length === 1 ? svarene[0].foresporsel : undefined);
        leggTil({
          art: 'krav',
          spor: 'frist',
          id,
          poster: [],
          felles: [
            ...varsler.map(om334),
            ...(vedKravet ? [om3362(vedKravet)] : []),
            { hjemmel: '33.6.1' as const, varsel: id },
          ],
        });
        return brev;
      },
      () => {
        const brev = send('TE', 'trekk av fristkravet', { type: 'trekk', spor: 'frist' });
        if (!brev) return null;
        // OV-U148 nr. 46. Varselet står også når det sto i det trukne kravet.
        leggTil({ art: 'trekk', spor: 'frist' });
        return brev;
      },
      () =>
        send('BH', 'forespørsel om fristkravet', {
          type: 'foresporsel',
          spor: 'frist',
          hjemmel: '33.6.2',
          gjelder: 'Forsinket levering av tegninger.',
        }),
      () => {
        const f = s.u().spor.frist.foresporsler.find((x) => x.svar === null);
        return f && n(2)
          ? send('TE', 'begrunnelse for å vente med kravet', {
              type: 'foresporselssvar',
              svarer_paa: [{ hendelse: f.hendelse, element: f.foresporsel, dato: f.sendt }],
              utdypning: 'Dagene kan ikke beregnes ennå.',
            })
          : null;
      },
      () => {
        const krav = s.u().spor.frist.gjeldendeKrav;
        if (!egetVarsel || krav) return null;
        const iTide = n(2) === 0;
        const brev = send('BH', 'svar på varselet', {
          type: 'brev',
          svar: [
            {
              ...svar('frist', egetVarsel, { varslet_i_tide: iTide }, {}, null),
            },
          ],
        });
        if (brev) svarer(brev, null, [{ ...om334(egetVarsel), iTide }]);
        return brev;
      },
      () => {
        const { gjeldendeKrav: krav, foresporsler } = s.u().spor.frist;
        if (!krav) return null;
        const [i334, i3362, i3361] = [n(2) === 0, n(2) === 0, n(2) === 0];
        const besvart = foresporsler.find((f) => f.foresporsel === vedKravet);
        const v = medFristen({
          frist_varsel_ok: i334,
          ...(besvart
            ? {
                foresporsel_svar_ok: i3362,
                foresporsler: [
                  { hendelse: besvart.hendelse, element: besvart.foresporsel, dato: besvart.sendt },
                ],
              }
            : {}),
          spesifisert_krav_ok: i3361,
          ...(i3361 ? {} : { dager_maatte_forstaa: 5 }),
          vilkar_oppfylt: true,
          dager: 8,
        });
        let resultat: Data;
        try {
          resultat = regnUtSvar(
            'frist',
            v,
            {
              krav,
              paaberopelse: s.u().spor.forhold.gjeldendeKrav,
              foresporsel: foresporselForFristsvar(s.u(), v.foresporsler),
            },
            KJERNE.regler
          ) as Data;
        } catch (feil) {
          if (feil instanceof UgyldigVurdering) return null;
          throw feil;
        }
        const hva = `svar på fristkravet${besvart ? ' etter en forespørsel' : ''}`;
        const brev = send('BH', hva, {
          type: 'brev',
          svar: [svar('frist', krav.id, v, resultat)],
        });
        if (!brev) return null;
        valgtAvBH = besvart?.foresporsel;
        svarer(brev, krav.id, [
          ...varsler.map((id) => ({ ...om334(id), iTide: i334 })),
          ...(besvart ? [{ ...om3362(besvart.foresporsel), iTide: i3362 }] : []),
          { hjemmel: '33.6.1' as const, varsel: krav.id, iTide: i3361 },
        ]);
        return brev;
      },
      () =>
        send('TE', 'varsel for en kravpost', {
          type: 'send_varsel',
          varsler: [{ hjemmel, arbeid: 'Graving' }],
        }),
      () => {
        const { kravpostvarsler } = s.u().spor.vederlag;
        return kravpostvarsler.length
          ? send(
              'BH',
              'svar på varselet for kravposten',
              svaretPaaVarselet(hjemmel, velg(kravpostvarsler).id, velg(['for sent', 'i tide']))
            )
          : null;
      },
      () =>
        forholdet().krav.length ? send('TE', 'vederlagskrav', kravet(hjemmel, kravposter())) : null,
      () => send('TE', 'trekk av vederlagskravet', { type: 'trekk', spor: 'vederlag' }),

      () => {
        if (!gjeldendeEllerNull()) return null;
        const x = idene(s).map(() => velg(['for sent', 'i tide', 'ikke nevnt'] as const));
        let kommando: Data;
        try {
          kommando = svaretPaaKravet(s, x, gjeldende(s));
        } catch (feil) {
          if (feil instanceof UgyldigVurdering) return null;
          throw feil;
        }
        return send('BH', 'svar på vederlagskravet', kommando);
      },
    ];

    // De fleste handlingene i et forløp er i ett av kravsporene, så de følger på hverandre.
    const sporet = n(2) ? handlingene.slice(4, 11) : handlingene.slice(11);
    handlingene[0]!();
    for (let steg = 0; steg < 40 && s.journal.length < 18; steg++)
      if (velg(n(4) ? sporet : handlingene)()) kontroller();
    s.send('TE', { ...INNLEGGET, gjelder: s.u().journal.find((h) => h.art === 'dokument')!.id });
    kontroller();
  }

  beforeAll(() => {
    for (let seed = fra; seed < fra + antall; seed++) proevForloepet(seed);
  }, 600_000);

  it('innsigelsene i forholdet og fristen følger vedtakene, også etter et trekk og en aksept (VS-U137 punkt 2, 5 og 6, VS-U140)', () => {
    expect(korteste(motFasiten)).toEqual([]);
  });

  it('har prøvd hver type hendelse', () => {
    const hver = [
      ...FALLER_BORT,
      'aksept av avslaget',
      'svar på varselet',
      'svar på fristkravet',
      'svar på fristkravet etter en forespørsel',
      'forespørsel om fristkravet',
      'begrunnelse for å vente med kravet',
      'svar på vederlagskravet',
      'svar på varselet for kravposten',
      'avslag av forholdet',
    ];
    expect(hver.filter((x) => !proevd.has(x))).toEqual([]);
  });
});

describe('innsigelsen i svaret på fristkravet, når bare fristkravet trekkes', () => {
  const fristkravet = FRISTKRAV;
  const trekket = { type: 'trekk', spor: 'frist' };
  const medFristkravet = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    return s;
  };
  type Sak = ReturnType<typeof medFristkravet>;
  const svaret = (s: Sak, vurderinger: Data) => {
    const { gjeldendeKrav: krav } = s.u().spor.frist;
    const v = medFristen(vurderinger);
    const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
    const foresporsel = foresporselForFristsvar(s.u());
    const kontekst = { krav: krav!, paaberopelse, foresporsel };
    const resultat = regnUtSvar('frist', v, kontekst, KJERNE.regler) as Data;
    return s.send('BH', { type: 'brev', svar: [svar('frist', krav!.id, v, resultat)] });
  };
  const hjemlene = (p: Utledning) => innsigelseneFoer(p, 'frist').map((i) => i.hjemmel);
  it.each(['begrunnelsen', 'kravet'] as const)(
    'står innsigelsen om at %s som svarte på forespørselen, kom for sent, også mot et nytt krav (VS-U140, IM-52)',
    (svarteMed) => {
      const s = medFristkravet();
      s.send('BH', {
        type: 'foresporsel',
        spor: 'frist',
        hjemmel: '33.6.2',
        gjelder: 'Forsinket levering av tegninger.',
      });
      if (svarteMed === 'begrunnelsen') {
        const [f] = s.u().spor.frist.foresporsler;
        s.send('TE', {
          type: 'foresporselssvar',
          svarer_paa: [{ hendelse: f.hendelse, element: f.foresporsel, dato: f.sendt }],
          utdypning: 'Dagene kan ikke beregnes ennå.',
        });
      }
      s.send('TE', svarteMed === 'kravet' ? somSvar(s, fristkravet) : fristkravet);
      const svaretMed = (iTide: boolean) =>
        svaret(s, {
          frist_varsel_ok: true,
          spesifisert_krav_ok: true,
          foresporsel_svar_ok: iTide,
          vilkar_oppfylt: true,
          dager: 20,
        });
      svaretMed(false);
      expect(hjemlene(s.u()), 'forutsetning').toEqual(['33.6.2']);
      s.send('TE', trekket);
      s.send('TE', fristkravet);
      expect(hjemlene(s.u())).toEqual(['33.6.2']);
      svaretMed(true);
      expect(hjemlene(s.u()), 'gitt opp i svaret på det nye kravet').toEqual([]);
    }
  );
});
