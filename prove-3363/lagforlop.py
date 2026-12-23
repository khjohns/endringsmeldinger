import json,sys
D='docs/domenetabell/brukerforlop/'
base=json.load(open(D+'BF-52.json'))
def gaa(d): return {"handling":"tiden_gaar","til":d}
def forhold(**k): return {"handling":"krav","spor":"forhold","hovedkategori":"svikt","underkategori":"grunnforhold","dato":"2026-09-15","navn":"K-g1","utdypning":"Grunnen er leire der rapporten viste fjell.",**k}
def frist(n,d,**k): return {"handling":"krav","spor":"frist","frister":[{"frist_id":1,"dager":d}],"navn":n,"utdypning":"Pelingen tar lengre tid.",**k}
def ved(n,b,post=True,**k): return {"handling":"krav","spor":"vederlag","kravposter":[{**({"post":"P1"} if post else {}),"belop":b}],"navn":n,**k}
def varsel(spor,n,sendt=None,**k): return {"handling":"varsel","spor":spor,"navn":n,**({"sendt":sendt,"korrespondansetype":"e_post"} if sendt else {}),**k}
def sgf(n): return {"handling":"brev","navn":n,"svar":[{"spor":"forhold","navn":"S-g"+n,"resultat":"godkjent","utdypning":"Byggherren er enig i at grunnen avviker fra rapporten."}]}
def sfr(n,d): return {"handling":"brev","navn":n,"svar":[{"spor":"frist","navn":"S-f"+n,"varsel_i_tide":True,"spesifisering_i_tide":True,"hindring":True,"frister":[{"dager":d}],"akseptfrist":"2027-01-15","utdypning":"Byggherren regner med færre dager."}]}
def sve(n,b): return {"handling":"brev","navn":n,"svar":[{"spor":"vederlag","navn":"S-v"+n,"varslet_i_tide":True,"kravposter":[{"post":"P1","vurdering":"delvis","godkjent_belop":b}],"utdypning":"Byggherren godtar en del av beløpet."}]}
def inn(p,g,n,t): return {"handling":"innlegg","part":p,"gjelder":g,"navn":n,"tittel":t,"utdypning":"Vi viser til brevet."}
def dok(p,spor,sendt,typ,b,n): return {"handling":"registrert_brev","part":p,"sporene":[spor],"sendt":sendt,"korrespondansetype":typ,"beskrivelse":b,"navn":n}
kort=[gaa("2026-09-22"),forhold(),varsel("frist","V-f","2026-09-18"),varsel("vederlag","V-v","2026-09-18"),gaa("2026-09-29"),ved("K-v1",120000,False),frist("K-f1",10)]
lang=[gaa("2026-09-18"),forhold(),gaa("2026-09-21"),varsel("frist","V-f"),varsel("vederlag","V-v"),gaa("2026-09-28"),sgf("A"),
 gaa("2026-10-05"),frist("K-f1",10),ved("K-v1",120000,False),gaa("2026-10-12"),sfr("B",4),gaa("2026-10-14"),sve("C",60000),
 gaa("2026-10-16"),inn("TE","B","I1","Dagene i fremdriftsplanen"),gaa("2026-10-20"),inn("BH","I1","I2","Kritisk linje"),
 dok("BH","frist","2026-10-19","moetereferat","Referat fra byggemøte 11","R1"),
 gaa("2026-10-26"),frist("K-f2",14),gaa("2026-11-02"),sfr("D",6),gaa("2026-11-04"),{"handling":"korrigering","navn":"KO","dato":"2026-09-14"},
 gaa("2026-11-09"),dok("TE","frist","2026-11-06","e_post","Revidert fremdriftsplan","R2"),inn("TE","D","I3","Revidert fremdriftsplan"),
 gaa("2026-11-16"),inn("BH","I3","I4","Merknader til fremdriftsplanen"),dok("BH","frist","2026-11-13","moetereferat","Referat fra byggemøte 13","R3"),
 gaa("2026-11-23"),frist("K-f3",18),ved("K-v2",150000),gaa("2026-11-30"),sfr("E",8),inn("TE","E","I5","Dagene ved kritisk linje"),
 gaa("2026-12-07"),ved("K-v3",160000),frist("K-f4",20)]
etter=[gaa("2026-10-20"),forhold(sendt="2026-09-17"),varsel("frist","V-f","2026-09-24"),varsel("vederlag","V-v","2026-09-24"),frist("K-f1",10,sendt="2026-10-02"),ved("K-v1",120000,False,sendt="2026-10-02"),
 {"handling":"retting","navn":"R1","gjelder":"V-f#varsel","dato":"2026-09-18"},{"handling":"retting","navn":"R2","gjelder":"V-v#varsel","dato":"2026-09-18"},gaa("2026-10-22"),dok("BH","frist","2026-10-06","moetereferat","Referat fra byggemøte 9","D1")]
trukket=[gaa("2026-09-18"),forhold(),gaa("2026-09-21"),varsel("frist","V-f"),gaa("2026-09-28"),frist("K-f1",10),gaa("2026-10-05"),sfr("B",2),gaa("2026-10-12"),{"handling":"trekk","spor":"frist","navn":"T1"},gaa("2026-11-02"),frist("K-f2",14)]
korr=[gaa("2026-09-22"),forhold(underkategori="irregulaer_endring",hovedkategori="endring"),{"handling":"korrigering","navn":"KO","dato":"2026-09-10"}]
for i,t,s in [("BF-94","Korrigert dato",korr),("BF-90","Kort sak",kort),("BF-91","Lang sak",lang),("BF-92","Lagt til i ettertid",etter),("BF-93","Trukket krav",trukket)][:5 if "med93" in sys.argv else 4]:
    d={k:v for k,v in base.items() if k not in("prototype",)}
    n=len(s)
    d.update(id=i,tittel=t,steg=s,kontrollpunkter=[{"id":a,"etter":n,"beskrivelse":"Alt er sendt.","part":b,"kontroller":[],"forstaaelse":[]} for a,b in(("alt","BH"),("te","TE"))])
    import re,datetime as dt
    d=json.loads(re.sub(r'2026-\d\d-\d\d',lambda m:(dt.date.fromisoformat(m[0])+dt.timedelta(14)).isoformat(),json.dumps(d)))
    json.dump(d,open(D+i+'.json','w'),ensure_ascii=False,indent=2)
