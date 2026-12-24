import { U, UAVKLART } from './format.ts'
import type {
  Kravpost, KravSvar, Leser, Oppgjoer, PostSvar, Svar, Ukjent, Utsagn, Varsel
} from './format.ts'

type Krav = Extract<Utsagn, { hva: 'krever' }>
type Grunn = Extract<Utsagn, { hva: 'påberoper' }>
type Svarbrev = Extract<Utsagn, { hva: 'svarer' }>
type Godtar = Extract<Utsagn, { hva: 'godtar' }>
type Trekk = Extract<Utsagn, { hva: 'trekker' }>
type Retting = Extract<Utsagn, { hva: 'retter datoen' }>
type Innsigelser = Exclude<PostSvar['innsigelser'], Ukjent>
type Beløp = Oppgjoer | null
type Strøk = { dag: number, id: string, avslag: boolean }

interface Sak {
  krav: Krav[]
  grunn: Grunn[]
  svar: Svarbrev[]
  godtakelser: Godtar[]
  trekk: Trekk[]
  rettet: Retting[]
}

// 1, 6, 7 og siste setning i B. Rollene følger utsagnstypene i formatet.
// Ingen slutning om fristoversittelse ut fra antall dager mellom brevene.
export function les(utsagn: Utsagn[]): Svar {
  const s: Sak = { krav: [], grunn: [], svar: [], godtakelser: [], trekk: [], rettet: [] }
  for (const u of utsagn) {
    switch (u.hva) {
      case 'gir endringsordre':
        return { endringsordre: true, forholdet: null, vederlag: null, frist: null }
      case 'påberoper': s.grunn.push(u); break
      case 'krever': s.krav.push(u); break
      case 'svarer': s.svar.push(u); break
      case 'godtar': s.godtakelser.push(u); break
      case 'trekker': s.trekk.push(u); break
      case 'retter datoen': s.rettet.push(u); break
    }
  }

  const f = lesGrunn(s)
  return {
    endringsordre: false,
    forholdet: f.status,
    vederlag: lesKrav(s, f, 'vederlag'),
    frist: lesKrav(s, f, 'frist')
  }
}

// 1–2. Samme innhold flere ganger på siste dato er ett svar.
// Ingen rekkefølge mellom brev fra samme dag.
function siste(svar: Svarbrev[]): { dag: number, verdi: Svarbrev['svar'] | typeof UAVKLART | undefined } {
  let dag = -Infinity
  let verdi: Svarbrev['svar'] | typeof UAVKLART | undefined
  for (const b of svar) {
    if (b.dag > dag) {
      dag = b.dag
      verdi = b.svar
    } else if (b.dag === dag && b.svar !== verdi) {
      verdi = UAVKLART
    }
  }
  return { dag, verdi }
}

// 3. Finn dagen til det bestemte svaret, også når brevet ikke er navngitt.
// Ulikt svar bryter godtakelsen selv om BH siden gjentar det første svaret.
function godtattDag(g: Godtar, svar: Svarbrev[], verdi: Svarbrev['svar'], til = Infinity): number {
  let dag = -Infinity
  for (const b of svar) {
    if (b.dag <= g.dag && (g.svaret === undefined || g.svaret === b.brev)) {
      dag = Math.max(dag, b.dag)
    }
  }
  if (dag === -Infinity || svar.some(b => b.dag >= dag && b.dag <= til && b.svar !== verdi)) {
    return -Infinity
  }
  return dag
}

// 4–5. Dagen det trekkes eller godtas avgjør hvilke andre påberopelser
// brevet omfatter. Brevet kan også nevne en påberopelse fra selve dagen.
function omfatter(x: Strøk, p: Grunn): boolean {
  return p.versjon === x.id || p.dag < x.dag
}

function svarOm(s: Sak, id: string): Svarbrev[] {
  return s.svar.filter(b => 'forholdet' in b.om && b.om.forholdet === id)
}

interface Forhold {
  status: Svar['forholdet']
  utenEnighet?: Svar['forholdet']
  varsler: Varsel[]
  strøket: number
  nySammeDag: boolean
  påNytt: number
  senere: number
}

function lesGrunn(s: Sak): Forhold {
  const f: Forhold = {
    status: 'ikke påberopt', varsler: [], strøket: -Infinity,
    nySammeDag: false, påNytt: -Infinity, senere: -Infinity
  }
  if (!s.grunn.length) return f

  // 4–5. Prøv godtakelsen med det som var sagt da. En senere ombestemmelse
  // kan avslutte enigheten, men aldri gjøre om strykingen.
  const strøk: Strøk[] = []
  for (const t of s.trekk) {
    if (s.grunn.some(p => p.versjon === t.versjon && p.dag <= t.dag)) {
      strøk.push({ dag: t.dag, id: t.versjon, avslag: false })
    }
  }
  for (const g of s.godtakelser) {
    if (!('forholdet' in g.om)) continue
    const id = g.om.forholdet
    const p = s.grunn.find(a => a.versjon === id && a.dag <= g.dag)
    if (!p || strøk.some(x => !x.avslag && x.dag < g.dag && omfatter(x, p))) continue
    if (godtattDag(g, svarOm(s, id), 'nei', g.dag) !== -Infinity) {
      strøk.push({ dag: g.dag, id: g.oppgir ?? id, avslag: true })
    }
  }

  // 5, 12. En ny påberopelse kan stå allerede på strykingsdagen.
  for (const x of strøk) {
    f.strøket = Math.max(f.strøket, x.dag)
    let første = Infinity
    for (const p of s.grunn) {
      if (p.dag < x.dag || strøk.some(y => y.dag === p.dag && y.id === p.versjon)) continue
      første = Math.min(første, p.dag)
      f.senere = Math.max(f.senere, p.dag)
    }
    if (første !== Infinity) f.påNytt = Math.max(f.påNytt, første)
  }
  f.nySammeDag = s.grunn.some(p => p.dag === f.strøket && !strøk.some(x => omfatter(x, p)))

  // 4–5. Velg siste dato før trukne versjoner tas ut. En eldre
  // påberopelse kommer aldri tilbake fordi en nyere trekkes.
  const dag = Math.max(...s.grunn.map(p => p.dag))
  const sisteDag = s.grunn.filter(p => p.dag === dag)
  const står = sisteDag.filter(p => !strøk.some(x => !x.avslag && omfatter(x, p)))
  if (!står.length) {
    f.status = 'trukket'
    return f
  }
  const nye = står.filter(p => !strøk.some(x => x.dag === dag && omfatter(x, p)))
  const aktuelle = nye.length ? nye : står

  // 2, 4. Finn også svaret som står hvis enigheten etter 5 er slutt.
  const p = aktuelle[0]
  if (aktuelle.length === 1) f.varsler = p.varsler ?? []
  const v = siste(svarOm(s, p.versjon)).verdi
  if (aktuelle.length > 1 || v === UAVKLART) f.status = UAVKLART
  else if (v === 'ja') f.status = 'godkjent'
  else if (v === 'nei') f.status = 'avslått'
  else if (v === 'frafaller') f.status = 'frafalt'
  else f.status = 'venter på svar'

  // 3, 5. Et nytt svar på en annen av de omfattede påberopelsene
  // kan enten bryte enigheten samlet eller bare for den ene.
  const gjelder = (a: Grunn, samlet: boolean) => strøk.some(x => x.avslag && omfatter(x, a) &&
    !s.grunn.some(q => (samlet ? omfatter(x, q) : q === a) &&
      svarOm(s, q.versjon).some(b => b.dag > x.dag && b.svar !== 'nei')))
  if (aktuelle.every(a => gjelder(a, false))) {
    if (aktuelle.every(a => gjelder(a, true))) f.status = 'enige om avslaget'
    else {
      f.utenEnighet = f.status
      f.status = U
    }
  }
  return f
}

// 3 og 9. En godtakelse av et generelt svar følger det svaret til nye
// poster. Et annet svar for én post bryter virkningen bare for den posten.
function godtattVarsel(s: Sak, v: Varsel, post: string, svar: Svarbrev[], etter = -Infinity): boolean {
  const verdi = siste(svar).verdi
  if (verdi !== 'ja' && verdi !== 'nei') return false
  for (const g of s.godtakelser) {
    if (!('varsel' in g.om) || g.om.varsel !== v) continue
    const nevnt = g.om.post
    const mål = nevnt === post ? svar : s.svar.filter(b =>
      'varsel' in b.om && b.om.varsel === v &&
      (b.om.post === undefined || b.om.post === nevnt))
    const dag = godtattDag(g, mål, verdi, g.dag)
    if (dag <= etter) continue
    // 5, 9. Ved spørsmål om en post står igjen, se etter et svar
    // som faktisk nevnte posten etter strykingen.
    if (etter > -Infinity && !mål.some(b => b.dag === dag && 'varsel' in b.om &&
      b.om.post === post && (g.svaret === undefined || g.svaret === b.brev))) continue
    if (nevnt !== post && !mål.some(b => b.dag === dag && 'varsel' in b.om &&
      b.om.post === undefined && (g.svaret === undefined || b.brev === g.svaret))) continue
    if (!svar.some(b => b.dag >= dag && b.svar !== verdi)) return true
  }
  return false
}

// 2, 9, 10. Generelle og særskilte svar møter hverandre på den enkelte
// posten. Varselsvar filtreres aldri på kravversjon eller strykingsdato.
function lesVarsel(s: Sak, v: Varsel, post: string) {
  const svar = s.svar.filter(b => 'varsel' in b.om && b.om.varsel === v &&
    (b.om.post === undefined || b.om.post === post))
  const { dag, verdi } = siste(svar)
  let innsigelse: Innsigelser[string] | undefined
  // Rad 34.4. Også motstridende svar kan her bare gjelde en merknad.
  if (!v.startsWith('34.4:')) {
    if (verdi === UAVKLART) innsigelse = UAVKLART
    if (verdi === 'nei') innsigelse = godtattVarsel(s, v, post, svar) ? 'godtatt' : 'åpen'
  }
  return { dag, verdi, innsigelse }
}

// 8 og rad 33.6.1. Formatet oppgir også egenvarsler. Antall dager
// varsles automatisk i hver fristversjon, også uten henvisning.
function varsler(k: Krav, p: Kravpost): Varsel[] {
  if (k.spor === 'frist') {
    const eget = '33.6.1:' + k.versjon
    if (!p.varsler.includes(eget)) return [...p.varsler, eget]
  }
  return p.varsler
}

// 12. Følg posten bakover, også forbi versjoner uten posten. En endring
// etter siste svar utløser spørsmål helt til det kommer et nytt svar.
function nyttVarsel(s: Sak, k: Krav, id: string, v: Varsel, svart: number): boolean | Ukjent {
  let før = k.dag
  let tvil = false
  while (før > svart) {
    let dag = -Infinity
    let med = false
    let uten = false
    for (const a of s.krav) {
      if (a.spor !== k.spor || a.dag >= før || a.dag < dag) continue
      const post = a.poster.find(p => p.id === id)
      if (!post) continue
      if (a.dag > dag) {
        dag = a.dag
        med = uten = false
      }
      if (varsler(a, post).includes(v)) med = true
      else uten = true
    }
    if (!med && uten) return true
    if (!med) break
    // 4, 12. Begge forgjengere er mulige. Dersom også veien via
    // versjonen med varselet gir ny bruk, er spørsmålet sikkert.
    if (uten) tvil = true
    før = dag
  }
  return tvil ? U : false
}

// 8, 12. Datoen er brevets, mens spørsmålet gjelder ett varsel.
// Nytt spørsmål opphever ikke svaret.
function spør(s: Sak, f: Forhold, k: Krav, p: Kravpost, v: Varsel,
  b: ReturnType<typeof lesVarsel>): boolean | Ukjent {
  if (b.verdi === undefined || b.verdi === UAVKLART || f.påNytt > b.dag) return true
  const brev = v.slice(v.indexOf(':') + 1)
  if (s.rettet.some(r => r.varselbrev === brev && r.dag > b.dag)) return true
  const nytt = nyttVarsel(s, k, p.id, v, b.dag)
  if (nytt === true) return true
  return f.senere > b.dag ? U : nytt
}

// 9. Innsigelsene er en mengde, uavhengig av rekkefølgen i brevet.
function samme(a: Varsel[], b: Varsel[]): boolean {
  return a.every(v => b.includes(v)) && b.every(v => a.includes(v))
}

// 2, 3, 9. Les ett vilkår om gangen. En oppgjørsform er et svar
// under alle vilkår. Godtakelsen av formen følger med.
function oppgjør(svar: Svarbrev[], godtar: Godtar[], vilkår: Varsel[]): { verdi: Oppgjoer | typeof UAVKLART | undefined, godtatt: boolean } {
  const passer = svar.filter(b => typeof b.svar !== 'number' ||
    ('versjon' in b.om && samme(b.om.forutsetter ?? [], vilkår)))
  const { verdi } = siste(passer)
  if (verdi === undefined || verdi === UAVKLART) return { verdi, godtatt: false }
  const godtatt = godtar.some(g => {
    if (!('versjon' in g.om)) return false
    const gitt = g.om.forutsetter
    if (typeof verdi === 'number') {
      if (!samme(gitt ?? [], vilkår)) return false
    } else if (gitt && !samme(gitt, vilkår)) {
      const mål = svar.filter(b => typeof b.svar !== 'number' ||
        ('versjon' in b.om && samme(b.om.forutsetter ?? [], gitt)))
      const dag = godtattDag(g, mål, verdi, g.dag)
      return dag !== -Infinity && !passer.some(b => b.dag >= dag && b.svar !== verdi)
    }
    return godtattDag(g, passer, verdi) !== -Infinity
  })
  // Formatet begrenser svar på oppgjør til Oppgjoer.
  return { verdi: verdi as Oppgjoer, godtatt }
}

// 5, 9, 10. En godtakelse under et annet vilkår kan holde posten
// i saken selv om beløpet ikke er det som gjelder nå.
function stårIgjen(svar: Svarbrev[], godtar: Godtar[]): boolean {
  if (!godtar.length) return false
  if (oppgjør(svar, godtar, []).godtatt) return true
  return svar.some(b => 'versjon' in b.om && b.om.forutsetter?.length &&
    oppgjør(svar, godtar, b.om.forutsetter).godtatt)
}

// 10. Etter stryking finnes det ikke lenger et krevd beløp å sammenligne med.
function enighet(svar: Svarbrev[], godtar: Godtar[], vilkår: Varsel[], krevd: Oppgjoer | undefined): Beløp | typeof UAVKLART {
  const r = oppgjør(svar, godtar, vilkår)
  if (r.verdi === UAVKLART) return UAVKLART
  if (r.verdi === undefined) return null
  return r.godtatt || r.verdi === krevd ? r.verdi : null
}

// 10 og radene 33.4, 33.6.2, 34.1.2. Bare ett helt tapt grunnlag trengs.
// Radene 33.6.1, 34.1.3 og 34.3.3 begrenser bare. Etter 7 og 33.6.2
// leses også en faktisk innsigelse etter 33.6.1 når løsningen advarer.
function tapt(k: Krav, vs: Varsel[], inn: Innsigelser): boolean {
  const rader = k.spor === 'frist' ? ['33.4:', '33.6.2:'] : ['34.1.2:']
  return rader.some(rad => vs.some(v => v.startsWith(rad)) &&
    vs.every(v => !v.startsWith(rad) || inn[v] === 'godtatt'))
}

type Resultat = { post: PostSvar, sum: number | Ukjent, dager: number | Ukjent }

// 10–11. Regn ut bidraget før eventuell tvil markeres. Forskjellen
// mellom null kroner og intet avklart beløp endrer ikke summen.
function bidrag(v: Beløp): number {
  return typeof v === 'number' ? v : 0
}

function lesPost(s: Sak, f: Forhold, k: Krav, p: Kravpost, krevd: boolean,
  svar: Svarbrev[], godtar: Godtar[]): Resultat {
  const vs = [...new Set(varsler(k, p))]
  const inn: Innsigelser = {}
  const spørsmål: Varsel[] = []
  let tvil = false
  let åpen = false
  // 8–10, 12. Bare postens egne varsler hører til postens to lister.
  for (const v of vs) {
    const b = lesVarsel(s, v, p.id)
    if (b.innsigelse !== undefined) {
      inn[v] = b.innsigelse
      if (b.innsigelse !== 'godtatt') åpen = true
    }
    const spørNå = spør(s, f, k, p, v, b)
    if (spørNå === U) tvil = true
    else if (spørNå) spørsmål.push(v)
  }

  // 10 og rad 32.2. En innsigelse her sperrer avklaring av forholdet
  // selv når den er godtatt. Undersøk også mulig tap av selve posten.
  const endring = new Set([...f.varsler, ...vs.filter(v => v.startsWith('32.2:'))])
  let sperret = false
  let alleGodtatt = endring.size > 0
  for (const v of endring) {
    const i = vs.includes(v) ? inn[v] : lesVarsel(s, v, p.id).innsigelse
    if (i !== undefined) sperret = true
    if (i !== 'godtatt') alleGodtatt = false
  }

  // 9–10. En åpen innsigelse hindrer ikke visning av svaret hvis alle
  // varsler kom i tide. Et sikkert tap går foran alle åpne spørsmål.
  const krever = krevd ? p.krevd : undefined
  const iTide = enighet(svar, godtar, [], krever)
  const tap = tapt(k, vs, inn)
  const vilkår = Object.keys(inn)
  const nå = tap ? 0 : åpen ? null : vilkår.length ? enighet(svar, godtar, vilkår, krever) : iTide
  const hvis = nå === UAVKLART ? null : nå
  const rett = !sperret && (f.status === 'godkjent' || f.status === 'frafalt')
  const avklart = tap ? 0 : rett ? hvis : null
  const muligTap = alleGodtatt && !tap
  // 5, 10. Uenighet om rekkevidden av et senere svar endrer bare
  // avklaringen dersom den andre lesningen faktisk gir et oppgjør.
  const muligRett = !tap && !sperret && hvis !== null &&
    (f.utenEnighet === 'godkjent' || f.utenEnighet === 'frafalt')

  // 11. De avtalte dagene er de som gjelder med dagens innsigelser.
  const dager = f.status === 'enige om avslaget' ? 0 : bidrag(hvis)
  return {
    post: {
      krevd,
      innsigelser: inn,
      spoer: tvil ? U : spørsmål.sort(),
      enigeHvisITide: iTide,
      enigeHvisForholdet: muligTap && hvis !== 0 ? U : hvis,
      avklart: muligTap || muligRett ? U : avklart
    },
    sum: muligRett && bidrag(hvis) !== 0 ? U : bidrag(avklart),
    dager: (muligTap || f.status === U) && dager !== 0 ? U : dager
  }
}

// 5. Sammenlign bare feltene et svar på selve strykingsdagen kan endre.
// Sammenlign bidragene separat, også når oppgjøret kan være en form.
function medEllerUtenSvar(a: Resultat, b: Resultat): Resultat {
  if (a.post.enigeHvisITide !== b.post.enigeHvisITide) a.post.enigeHvisITide = U
  if (a.post.enigeHvisForholdet !== b.post.enigeHvisForholdet) a.post.enigeHvisForholdet = U
  if (a.post.avklart !== b.post.avklart) a.post.avklart = U
  if (a.sum !== b.sum) a.sum = U
  if (a.dager !== b.dager) a.dager = U
  return a
}

// 11. Former og uavklarte poster bidrar med null i en tallfestet sum.
function leggTil(a: number | Ukjent, b: number | Ukjent): number | Ukjent {
  return a === U || b === U ? U : a + b
}

function versjon(s: Sak, f: Forhold, k: Krav): KravSvar {
  // 4–5. Unntaket på strykingsdagen gjelder den nye påberopelsen
  // og kravene fra dagen, aldri et tidligere krav.
  if (s.trekk.some(t => t.versjon === k.versjon && t.dag >= k.dag)) return null
  const unntak = f.nySammeDag && k.dag === f.strøket
  const krevd = k.dag > f.strøket || unntak
  const poster: Record<string, PostSvar | Ukjent> = {}
  let sum: number | Ukjent = 0
  let dager: number | Ukjent = 0
  let noen = false
  for (const p of k.poster) {
    // 4, 5, 9. Bare oppgjøret er bundet til en kravversjon.
    const svar = s.svar.filter(b => 'versjon' in b.om && b.om.versjon === k.versjon &&
      b.om.post === p.id && b.dag > f.strøket)
    const godtar = s.godtakelser.filter(g => 'versjon' in g.om &&
      g.om.versjon === k.versjon && g.om.post === p.id)
    if (!krevd && !stårIgjen(svar, godtar)) {
      // 5, 9. Et godtatt, postspesifikt varselsvar kan være «et svar
      // på den». Uten avtalt oppgjør er bidraget uansett null.
      const mulig = varsler(k, p).some(v =>
        godtattVarsel(s, v, p.id, s.svar.filter(b => 'varsel' in b.om &&
          b.om.varsel === v && (b.om.post === undefined || b.om.post === p.id)), f.strøket))
      if (mulig) Object.defineProperty(poster, p.id, { value: U, enumerable: true })
      continue
    }
    noen = true
    let r = lesPost(s, f, k, p, krevd, svar, godtar)
    if (unntak) {
      const sammeDag = s.svar.filter(b => 'versjon' in b.om && b.om.versjon === k.versjon &&
        b.om.post === p.id && b.dag === k.dag)
      if (sammeDag.length) {
        r = medEllerUtenSvar(r, lesPost(s, f, k, p, krevd, svar.concat(sammeDag), godtar))
      }
    }
    Object.defineProperty(poster, p.id, { value: r.post, enumerable: true, writable: true, configurable: true })
    sum = leggTil(sum, r.sum)
    dager = leggTil(dager, r.dager)
  }
  if (!krevd && !noen) return Object.keys(poster).length ? U : null
  const resultat = { versjon: k.versjon, poster, sum }
  return k.spor === 'frist' ? { ...resultat, iFristen: dager } : resultat
}

// 4–5. Bare versjoner på siste dato i hvert spor kan stå. Det må
// fortsatt stå to ulike versjoner for at valget skal være uavklart.
function lesKrav(s: Sak, f: Forhold, spor: Krav['spor']): KravSvar {
  let dag = -Infinity
  for (const k of s.krav) if (k.spor === spor) dag = Math.max(dag, k.dag)
  let valgt: KravSvar = null
  let mulig = false
  for (const k of s.krav) {
    if (k.spor !== spor || k.dag !== dag) continue
    const r = versjon(s, f, k)
    if (r === null) continue
    // 4, 5, 9. En mulig gjenopptatt versjon gir ikke to sikre
    // versjoner. To sikre versjoner er uavklart uansett den tredje.
    if (r === U) {
      mulig = true
      continue
    }
    if (valgt && typeof valgt === 'object' && valgt.versjon !== k.versjon) return UAVKLART
    valgt = r
  }
  return mulig ? U : valgt
}

// Der en lesning er valgt, står begrunnelsen sammen med den. Ellers
// brukes U bare for de delene av svaret som lesningene gir ulikt utslag i.
export const hull: Leser['hull'] = [
  {
    setning: '3. Godtakelsen gjelder det samme som svaret, og så lenge byggherren ikke har sagt noe annet samme dag eller senere enn svaret.',
    forloep: 'Dag 1 kreves 60 og 40 kr på A. Dag 2 protesterer BH generelt mot A. Dag 3 nevner TE bare posten på 60 kr når de godtar svaret.',
    lesninger: [
      'Valgt etter 3 og 9. Godtakelsen følger det generelle svaret til begge postene.',
      'Omtalen av én post begrenser godtakelsen til 60-kronersposten.'
    ]
  },
  {
    setning: '4. Står to versjoner fra samme dag, er det ikke avklart hvilken som gjelder.',
    forloep: 'Dag 1 kreves 80 og 90 kr i to versjoner. Dag 2 trekkes versjonen på 90 kr.',
    lesninger: [
      'Valgt ut fra «står». Bare versjonen på 80 kr står igjen.',
      'Begge var sist da de ble sendt. Tilbaketrekkingen av en siste versjon fjerner hele kravet.'
    ]
  },
  {
    setning: '4–5. Den siste versjonen gjelder, både av påberopelsen, kravet på vederlag og kravet på frist.',
    forloep: 'Dag 1 påberopes forholdet og 80 kr kreves. Dag 2 kreves 90 kr. Dag 3 trekkes påberopelsen. BH tilbyr 70 kr på første versjon dag 4. TE godtar dag 5.',
    lesninger: [
      'Valgt etter 4. Bare siste versjon kan stå igjen, så det er ikke noe krav.',
      'Etter strykingen kan et godtatt svar på en hvilken som helst versjon hente den tilbake.'
    ]
  },
  {
    setning: '5. Er avslaget godtatt, er partene enige om avslaget for dem alle til byggherren svarer noe annet.',
    forloep: 'Dag 1 påberopes A og 80 kr kreves. Dag 2 påberopes B. BH avslår B dag 3. TE godtar dag 4. BH godkjenner A dag 5.',
    lesninger: [
      'U. Svaret for A bryter enigheten for alle. For B står bare avslaget.',
      'Svaret for A bryter enigheten bare for A. For B er partene fortsatt enige om avslaget.'
    ]
  },
  {
    setning: '5. Påberopes forholdet på nytt samme dag, står den nye påberopelsen og kravene fra den dagen.',
    forloep: 'Dag 1 påberopes A. Dag 2 trekkes A, B påberopes og 80 kr kreves. BH svarer 80 kr dag 2.',
    lesninger: [
      'U. Unntaket omfatter også svaret på det nye kravet. Partene er enige om 80 kr hvis forholdet gir rett.',
      'Bare kravet er unntatt. Også dette svaret er strøket til og med dag 2.'
    ]
  },
  {
    setning: '5 og 9. En kravpost som er strøket, står igjen bare når totalentreprenøren krever den på nytt, eller godtar et svar på den som byggherren har gitt etter den dagen.',
    forloep: 'Dag 1 påberopes forholdet og 80 kr kreves på A. Dag 2 trekkes påberopelsen. Dag 3 protesterer BH mot A etter 34.1.2 særskilt for posten. TE godtar dag 4.',
    lesninger: [
      'U. Et svar på ett av de to spørsmålene om posten er nok. Posten står igjen og er tapt.',
      'Bare et oppgjørssvar kan hente tilbake posten. Varselsvaret følger A hvis posten kreves på nytt.'
    ]
  },
  {
    setning: '5 og 9. Med et beløp sier byggherren hvilke innsigelser det forutsetter, og beløpet gjelder bare når det er nøyaktig de innsigelsene som står.',
    forloep: 'Dag 1 påberopes forholdet og 80 kr kreves på A. Dag 2 trekkes påberopelsen. Dag 3 protesterer BH mot A og tilbyr 50 kr hvis A var i tide. TE godtar 50 kr dag 4.',
    lesninger: [
      'Valgt etter 5 og 10. Godtakelsen henter tilbake posten. De 50 kr vises bare som enighet hvis A var i tide.',
      'Posten står først igjen når vilkåret for de 50 kr er oppfylt.'
    ]
  },
  {
    setning: '8 og 10. Totalentreprenøren sier i hver versjon av kravet hvilke varsler hver kravpost bygger på.',
    forloep: 'Dag 1 påberopes en endring på 32.2:A. Dag 2 kreves 80 kr på 34.1.3:B. Dag 3 protesterer BH mot A.',
    lesninger: [
      'Valgt etter skillet i 10 og de to varsellistene i formatet. A prøves ved forholdet. Bare B inngår i postens lister.',
      'Posten bygger indirekte på A, så A inngår også i postens innsigelser og spørsmål.'
    ]
  },
  {
    setning: '9. En oppgjørsform gjelder uansett.',
    forloep: 'Dag 1 kreves regningsarbeid på 34.1.3:A. BH svarer regningsarbeid dag 2. Dag 3 protesterer BH mot A og tilbyr 80 kr hvis A var i tide. TE godtar innsigelsen dag 4.',
    lesninger: [
      'Valgt etter 2 og 9. Beløpet erstatter formen bare der beløpet gjelder. Med innsigelsen står regningsarbeid.',
      'Et nytt beløp erstatter oppgjørsformen helt. Da mangler et svar med innsigelsen.'
    ]
  },
  {
    setning: '10 og rad 32.2. Retten til å påberope pålegget som en endring er tapt.',
    forloep: 'Dag 1 påberopes en endring på A og 80 kr kreves. BH svarer 80 kr og protesterer mot A dag 2. TE godtar innsigelsen dag 3.',
    lesninger: [
      'U. Tapet omfatter alle postene som bygger på endringen. Posten er avklart til 0 kr.',
      'Bare retten til å påberope endringen er tapt. Forholdet kan ikke avklares, men posten er ikke selv avklart til 0 kr.'
    ]
  },
  {
    setning: '11. De regnes med i fristen også mens de er uenige om forholdet (GR-U39), men ikke når de er enige om at forholdet ikke gir rett til noe.',
    forloep: 'Dag 1 påberopes forholdet og det kreves 6 dager. Dag 2 svarer BH 6 dager uten å svare på forholdet.',
    lesninger: [
      'Valgt ut fra «også» og unntaket om enighet. Alle 6 dager teller mens TE venter på svar.',
      'Bare en uttrykkelig uenighet gir unntak fra avklaringskravet. Ingen dager teller ennå.'
    ]
  },
  {
    setning: '11. Unntaket er dager partene er enige om: De regnes med i fristen også mens de er uenige om forholdet (GR-U39), men ikke når de er enige om at forholdet ikke gir rett til noe.',
    forloep: 'Dag 1 kreves 8 dager. Dag 2 protesterer BH etter 33.6.1 og tilbyr 5 dager med innsigelsen. TE godtar 5 dager dag 3, men ikke innsigelsen.',
    lesninger: [
      'Valgt etter 9–11. Før innsigelsen er avgjort er de 5 dagene betinget. Ingen dager teller ennå.',
      'De 5 dagene teller allerede fordi partene har godtatt samme antall med den innsigelsen som står.'
    ]
  },
  {
    setning: '12. Den spør også når totalentreprenøren en senere dag enn svaret har rettet datoen for varselet, påberopt forholdet på nytt etter punkt 5, eller latt kravposten bygge på et varsel den ikke bygde på sist den var med.',
    forloep: 'BH svarer generelt ja til A dag 1. Dag 2 kreves en helt ny post på 80 kr på A.',
    lesninger: [
      'Valgt etter 9 og «sist den var med». Det finnes ingen tidligere bruk å sammenligne med. Det spørres ikke igjen.',
      'Også første bruk av A på en ny post utløser nytt spørsmål.'
    ]
  },
  {
    setning: '4 og 12. Den spør også når totalentreprenøren en senere dag enn svaret har rettet datoen for varselet, påberopt forholdet på nytt etter punkt 5, eller latt kravposten bygge på et varsel den ikke bygde på sist den var med.',
    forloep: 'Dag 1 kreves samme post i to versjoner, 80 kr på A og 90 kr på B. BH svarer ja til A dag 2. Dag 3 kreves 100 kr på A.',
    lesninger: [
      'U. Var 80-kronersversjonen den forrige, er A uendret og spørsmålet besvart.',
      'Var 90-kronersversjonen den forrige, er A nytt for posten og det spørres igjen.'
    ]
  },
  {
    setning: '5 og 12. Den spør også når totalentreprenøren en senere dag enn svaret har rettet datoen for varselet, påberopt forholdet på nytt etter punkt 5, eller latt kravposten bygge på et varsel den ikke bygde på sist den var med.',
    forloep: 'Dag 1 trekkes en tidligere påberopelse. Dag 2 påberopes forholdet igjen og 80 kr kreves på A. BH svarer ja til A dag 3. Dag 4 sendes enda en påberopelse.',
    lesninger: [
      'U. Bare første påberopelse etter strykingen utløser nytt spørsmål. Svaret dag 3 er nok.',
      'Alle senere påberopelser er på nytt etter punkt 5. Det spørres om A igjen dag 4.'
    ]
  }
]

