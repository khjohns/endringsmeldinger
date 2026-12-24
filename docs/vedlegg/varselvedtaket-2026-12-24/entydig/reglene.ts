// De fire reglene for hvilke krav som står når forholdet er gitt opp, til sammenligning (#3462). B er modellen.
import { type Oppgitt, type Regel, forholdet, frafaltDa, gyldige, oppgitt, sak } from './saken.ts';
import type { Sak, Utsagn } from './utsagn.ts';

const paaberopelser = (s: Utsagn[]) => s.filter((u) => u.hva === 'påberoper');
const etterDen = (k: { dag: number }, under: { dag: number; paaNytt?: true } | undefined, o: Oppgitt) => k.dag > o.dag || (k.dag === o.dag && under?.paaNytt === true && under.dag === o.dag);
/** Hypotesen leser bare svaret på den siste påberopelsen, også når det er godtatt senere. */
const bareSiste = (s: Utsagn[]) => {
  const v = paaberopelser(s), sist = v.find((x) => x.dag === Math.max(...v.map((y) => y.dag)) && (x.hva === 'påberoper' && (x.paaNytt || !v.some((y) => y !== x && y.dag === x.dag))));
  return sist?.hva === 'påberoper' ? s.filter((u) => !('om' in u && 'forholdet' in u.om) || u.om.forholdet === sist.versjon) : s;
};
export const REGLENE: Record<string, { regel: Regel; les?: (s: Utsagn[]) => Utsagn[] }> = {
  /** Et svar på selve kravet etter godtakelsen holder det i live. Det gjør også totalentreprenørens godtakelse av det. */
  A: { regel: (s, k, under, p) => frafaltDa(s, k, under, p) && oppgitt(s).some((o) => !etterDen(k, under, o) && (o.trekk || !s.some((u) => u.hva === 'svarer' && 'versjon' in u.om && u.om.versjon === k.versjon && u.om.post === p.id && u.dag > o.dag))) },
  /** Kravposten er frafalt når totalentreprenøren ikke har sagt noe om den siden. */
  B: { regel: frafaltDa },
  /** B slik den først var: Bare et nytt krav teller. */
  'B uten godtakelsen': { regel: (s, k, under) => oppgitt(s).some((o) => !etterDen(k, under, o)) },
  /** Kravene teller ikke så lenge partene er enige om avslaget. */
  C: { regel: (s, k, under) => oppgitt(s).some((o) => o.trekk && !etterDen(k, under, o)) || forholdet(s) === 'enige om avslaget' },
  /** C slik den står i bestillingen: Kravet viser til påberopelsen det er sendt under, og teller bare når den er den siste. */
  hypotesen: {
    les: bareSiste,
    regel: (s, k, under) => { const v = paaberopelser(s), sist = v.filter((x) => x.dag === Math.max(...v.map((y) => y.dag))); return !sist.some((x) => x === under) || ['enige om avslaget', 'trukket'].includes(forholdet(s)); },
  },
  /** Den enkleste: Å godta avslaget er det samme som å trekke påberopelsen. */
  D: {
    regel: frafaltDa,
    les: (s) => s.map((u) => {
      if (u.hva !== 'godtar' || !('forholdet' in u.om)) return u;
      const v = paaberopelser(s).filter((x) => x.dag <= u.dag && !(x.hva === 'påberoper' && x.paaNytt && x.dag === u.dag)).sort((a, b) => b.dag - a.dag)[0];
      return { hva: 'trekker', versjon: v.hva === 'påberoper' ? v.versjon : '', fra: u.fra, dag: u.dag, brev: u.brev } as Utsagn;
    }),
  },
};
export const lesMed = (n: string, s: Utsagn[]): Sak => sak((REGLENE[n].les ?? ((x) => x))(gyldige(s)), REGLENE[n].regel);
export const kort = (x: Sak) => {
  const k = (y: Sak['frist']) => (y === null || typeof y === 'string' ? y : [y.versjon, y.svar, y.avklart]);
  return [x.forholdet, k(x.vederlag), x.aapen, ...(x.frist ? [k(x.frist)] : [])];
};
