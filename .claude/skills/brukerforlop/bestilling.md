# Et designvedtak som flyttes, blir et U-punkt

Del av [brukerforløp-skillen](SKILL.md). Leses når et designvedtak flyttes til et U-punkt i en bestilling.

Regelen står i SKILL.md (svar 5 i
[#1534](https://github.com/khjohns/endringsmeldinger/issues/1534#issuecomment-6623211248)):

- Punktet får et anker foran ID-en, `- <a id="u-12"></a>**U-12** …`, så det kan lenkes til.
  Ankeret er ID-en med små bokstaver og står én gang i fila.
- Posten i registeret får `flyttet_til = "BF-06.md#u-12"`, med bokstaven når forløpet har
  en (`BF-02A.md#u-3`). Lenkekontrollen feiler når ankeret ikke finnes
  ([registeret](../../../docs/vedtaksregister/README.md#klassen)).
- Teksten skrives etter språkreglene ([språkfila](../../../docs/sprak.md)).
  Den flyttede teksten er ny tekst. Den sier hva visningen bygger på, ikke «appens
  vurdering», som i lesningen av MM-U23.
- Har designvedtaket en del som binder partene, står den delen i vedtaket i `bindende_i`, og
  punktet viser til det.
