-- Topicen får typen etter sakstypen (KT-U12, #3512). Jobbkjøreren ser ikke `koe.sak_metadata`,
-- så sakstypen fryses på jobben, som tittelen.

ALTER TABLE koe.jobb ADD
  sakstype nvarchar(40) NULL CONSTRAINT jobb_sakstype REFERENCES koe.sakstype (sakstype)
    CONSTRAINT jobb_sakstype_form
      CHECK (NOT sakstype COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^a-z_]%');
GO

-- Jobbene fra før leses med policyen av, som i `20261222120000_kontraktsoversikt.sql`.
ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF);
GO
UPDATE j
   SET sakstype = m.sakstype
  FROM koe.jobb j
  JOIN koe.sak_metadata m ON m.sak_id = j.sak_id
 WHERE j.jobbtype = N'catenda_topic';
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = ON);
GO

ALTER TABLE koe.jobb ADD CONSTRAINT jobb_topicens_sakstype
  CHECK (jobbtype <> N'catenda_topic' OR sakstype IS NOT NULL);
GO
