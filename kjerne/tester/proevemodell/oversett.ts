/**
 * Brevet i det nye formatet som brevet i modellen, for sammenligningen. Prøvekode (#3498).
 * Målbildet sier at utfallsdelen kan prøves mot modellen uten en oversettelse. Denne er den som trengs.
 */
import {
  akseptI,
  vederlagskravI,
  vederlagssvarI,
  type Brev,
  type Ingenting,
  type Innsigelse,
  type OmVederlaget,
  type Standpunkt,
  type Varsel,
} from '../../proeve/format.ts';
import type { Saken } from '../../proeve/leser.ts';
import type * as M from './typer.ts';

export class Oversetter {
  private numre = new Map<string, number>();
  private saken: Pick<Saken, 'hendelser'>;
  constructor(saken: Pick<Saken, 'hendelser'>) {
    this.saken = saken;
  }
  nr(id: string): number {
    if (!this.numre.has(id)) this.numre.set(id, this.numre.size + 1);
    return this.numre.get(id)!;
  }
  private varsel = (v: Varsel): M.Varsel => {
    const h = this.saken.hendelser.find((x) => x.id === v.sted.hendelse)!;
    return {
      punkt: `p${v.hjemmel.replaceAll('.', '_')}` as M.Punkt,
      sted: h.type === 'brev' ? { brev: this.nr(h.id) } : { dokument: this.nr(h.id) },
      dato: Date.parse(v.sted.dato) / 86_400_000,
      gjelder: v.hjemmel === '34.1.3' ? this.nr(v.utgifter) : 0,
    };
  };
  private oppgjoer(g: OmVederlaget | Ingenting): M.Oppgjoer {
    if ('ingenting' in g) return 0;
    if ('beloep' in g) return g.beloep;
    return g.oppgjoersform === 'regningsarbeid'
      ? 'regning'
      : g.justert
        ? 'justerteEnhetspriser'
        : 'enhetspriser';
  }
  private tilfeller<G, S>(
    t: Standpunkt<G>,
    punkt: (i: Innsigelse) => M.Punkt,
    svar: (g: G | Ingenting) => S
  ): M.Tilfeller<S> {
    return {
      hvis: (t.ledd ?? []).map((l) => ({
        innsigelse: { forSent: punkt(l.innsigelser[0]) },
        svar: svar(l.godkjenner),
      })),
      ellers: svar(t.ellers),
    };
  }
  brev(b: Brev, krav: Saken['stilling']['vederlag']['krav']): M.Brev {
    const hode = { nr: this.nr(b.id), dato: 0, foerstGitt: [] };
    const punkt = (i: Innsigelse) =>
      `p${krav!.varsler!.find((v) => v.id === i.varsel)!.hjemmel.replaceAll('.', '_')}` as M.Punkt;
    if (b.part === 'BH') {
      const f = b.svar?.find((s) => s.spor === 'forhold');
      const s = vederlagssvarI(b);
      return {
        ...hode,
        fra: 'BH',
        forholdet:
          f?.spor === 'forhold'
            ? this.tilfeller(f, punkt, (g) => ('resultat' in g ? g.resultat : 'avslaatt'))
            : null,
        omVarsler: [],
        spoer: null,
        fristen: null,
        // Modellen har svarene i samme rekkefølge som kravpostene. Formatet har dem etter ID.
        vederlaget: s
          ? krav!.poster.map((p) =>
              this.tilfeller(s.poster.find((x) => x.post === p.id)!, punkt, (g) => this.oppgjoer(g))
            )
          : null,
      };
    }
    const p = b.krav?.find((k) => k.spor === 'forhold');
    const k = vederlagskravI(b);
    return {
      ...hode,
      fra: 'TE',
      forholdet: p ? { paaberoper: { grunn: 'sviktEllerAnnet', dato: 0, varsler: [] } } : null,
      varsler: [],
      begrunner: [],
      fristen: null,
      vederlaget: akseptI(b)
        ? 'godtar'
        : k
          ? {
              trekkerKravposter: [],
              krever: k.poster.map((x) => ({
                navn: this.nr(x.id),
                oppgjoer:
                  x.oppgjoersform === 'tilbud'
                    ? x.beloep
                    : x.oppgjoersform === 'regningsarbeid'
                      ? 'regning'
                      : 'enhetspriser',
                saerskilt: !!x.saerskilt,
                varsler: k.varsler!.filter((v) => x.varsler?.includes(v.id)).map(this.varsel),
              })),
            }
          : null,
    };
  }
}
