# AuditFlow – Prototyp procesu bezpečnostního auditu (OMO1 – Ú6)

**Autoři:** David Faltus, Matyáš Brouček  
**Předmět:** OMO1 – Ú6: Ověření procesu prototypem / AI návrhem  
**Živá aplikace (GitHub Pages):** https://mbroucek1.github.io/omo1/  
**Typ aplikace:** Statická webová aplikace (čisté HTML / CSS / JavaScript, bez serveru, perzistence v `localStorage`), nasazená na **GitHub Pages**.

---

## 1. Účel prototypu
Prototyp **AuditFlow** ověřuje navržený TO-BE proces **Auditorské agentury** (`OMO1_U4_TO-BE_Faltus_David_Broucek_Matyas.bpmn`) a analytické zadání z Ú5 (`OMO1_U5_Analyticke_zadani`). Umožňuje projít celý životní cyklus zakázky auditu (`ZakazkaAuditu`) od vzniku objednávky či periodické kontroly až po vygenerování finální PDF zprávy – včetně všech výjimek a DMN rozhodovacích pravidel.

## 2. Spuštění aplikace
- **Lokálně:** Otevřete soubor `index.html` v libovolném moderním webovém prohlížeči (Chrome, Edge, Firefox). Není vyžadován žádný server ani instalace balíčků.
- **GitHub Pages:** Po nahrání repozitáře na GitHub zapněte v *Settings → Pages → Deploy from a branch* větev `main` a složku `/ (root)`.

## 3. Pokrytí rolí a funkčních požadavků (Ú5)
Aplikace obsahuje přepínač všech 4 rolí z Ú5 s indikátorem čekajících úkolů:
1. **Bezpečnostní manažer** – založení zakázky (`FR-01`), dohled nad kapacitami (`FR-02`), výstupní kontrola kvality, sepsání nedostatků (`FR-13`, `AC-05`), kompletace finální PDF zprávy a uzavření (`FR-14`, `AC-06`), správa Příručky rizik (`NFR-06`).
2. **Auditor fyzické bezpečnosti** – kontrola úplnosti a pravdivosti nahrané klientské dokumentace, odeslání výzvy k doplnění nebo storno zakázky (`FR-06`, `UC-01`, `AC-02`).
3. **Vedoucí auditor** – posouzení nedostatků od manažera, sestavení harmonogramu (`FR-07`), paralelní on-site inspekce směrnic / perimetru / EZS (`FR-08`, `NFR-02`, `NFR-03`), evidence odchylek dle DMN Příručky rizik (`FR-09`, `FR-10`, `AC-03`), fotodokumentace (`FR-11`) a agregace zjištění (`FR-12`, `AC-04`).
4. **Zákazník (Klientský portál)** – výběr náhradního termínu v rezervačním systému (`FR-03`, `UC-04`, `AC-01`), nahrání a doplnění dokumentace přes jednorázový přístupový token (`FR-05`, `NFR-01`), stažení finální zprávy (`FR-14`).

## 4. DMN rozhodovací pravidla (Standardizovaná příručka rizik)
Skóre rizika se počítá jako $S = \text{Pravděpodobnost (1–5)} \times \text{Dopad (1–5)}$:

| Pravidlo | Rozsah skóre $S$ | Závažnost | Řešitelné na místě (`Gateway_0ko9z71`) | Akce v procesu |
| :--- | :--- | :--- | :--- | :--- |
| **R1** | $1 \le S \le 6$ | Nízká | **Ano** | Zaevidovat nález a dohodnout nápravu na místě (`Activity_0xrjigo`) |
| **R2** | $7 \le S \le 12$ | Střední | **Ano** (písemná dohoda) | Dohoda o nápravě na místě + fotodokumentace (`Activity_0xrjigo`) |
| **R3** | $13 \le S \le 19$ | Vysoká | **Podmíněně** | Okamžité kompenzační opatření, jinak ukončení auditu |
| **R4** | $S \ge 20$ nebo příznak *Kritická* | Kritická | **Ne** | Okamžité zrušení zakázky (`Event_0ri7zis`, `AC-03`) |

## 5. Rychlé ověření testovacích scénářů
V aplikaci v záložce **Trasovatelnost & Testy** jsou připravena tlačítka pro okamžité založení všech klíčových testovacích případů (fiktivní anonymizovaná data):
- **Happy Path** (dostupná kapacita `2026-12-18` → portál → inspekce → schválení → PDF zpráva)
- **Výjimka: Nedostatek kapacit** (obsazený termín `2026-12-15` → výběr slotu nebo expirace `End_Rejected`)
- **Hraniční DMN & Kritická chyba** (test $S=12$ vs. $S=15$ vs. $S=20$ a okamžité zrušení `Event_0ri7zis`)
- **Výjimka: Vrácení podkladů manažerem** (`Activity_1meigyi` → `Activity_0gia24k` → úprava harmonogramu)

## 6. Struktura repozitáře
```text
.
├── index.html                    # Hlavní aplikace (všechny 4 role, modaly, DMN, trasovatelnost)
├── styles.css                    # Responzivní styly (NFR-02) + tiskové styly pro PDF zprávu
├── app.js                        # Stavový automat TO-BE, DMN engine, offline cache (NFR-03), auditní log (NFR-05)
├── .nojekyll                     # Přímé nasazení statických souborů na GitHub Pages
├── docs/
│   └── TO-BE_audit_model.bpmn    # Referenční TO-BE BPMN 2.0 model z Ú4
└── README.md
```
