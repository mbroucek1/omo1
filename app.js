(() => {
  'use strict';

  const STORAGE_KEY = 'auditflow_u6_state_v1';

  const ROLE_LABELS = {
    manager: 'Bezpečnostní manažer',
    phys_auditor: 'Auditor fyzické bezpečnosti',
    lead_auditor: 'Vedoucí auditor',
    customer: 'Zákazník (Portál)'
  };

  const BUSY_DATES = ['2026-12-14', '2026-12-15', '2026-12-16'];

  const AVAILABLE_TEAMS = [
    { lead: 'Ing. Marek Dvořák', phys: 'Bc. Jana Králová' },
    { lead: 'Mgr. Tomáš Veselý', phys: 'Ing. Lucie Svobodová' }
  ];

  const REQUIRED_DOC_TYPES = [
    'Půdorysy objektu a perimetru',
    'Bezpečnostní směrnice a řád objektu',
    'Dokumentace EZS / kamerového systému'
  ];

  const STATE_META = {
    WAITING_SLOT_SELECTION: {
      label: 'Čeká na výběr náhradního termínu',
      badge: 'badge-warn',
      ownerRole: 'customer',
      bpmn: 'Activity_18tq86g / Event_0i7zn8y',
      stepIdx: 1
    },
    WAITING_RESERVED_DATE: {
      label: 'Čeká na rezervovaný termín',
      badge: 'badge-purple',
      ownerRole: 'manager',
      bpmn: 'Event_0f7zuaw',
      stepIdx: 1
    },
    WAITING_CLIENT_DOCS: {
      label: 'Čeká na dokumentaci klienta',
      badge: 'badge-info',
      ownerRole: 'customer',
      bpmn: 'Activity_0dsl2t0 / Catch_Docs',
      stepIdx: 2
    },
    DOCS_REVIEW: {
      label: 'Kontrola dokumentace v portálu',
      badge: 'badge-info',
      ownerRole: 'phys_auditor',
      bpmn: 'Activity_0uqh5bm / Gateway_DocsComplete',
      stepIdx: 3
    },
    DOCS_SUPPLEMENT_REQUESTED: {
      label: 'Vyžádáno doplnění dokumentace',
      badge: 'badge-warn',
      ownerRole: 'customer',
      bpmn: 'Activity_187tjk5 → Catch_Docs',
      stepIdx: 2
    },
    SCHEDULING_INSPECTION: {
      label: 'Sestavení harmonogramu inspekce',
      badge: 'badge-info',
      ownerRole: 'lead_auditor',
      bpmn: 'Activity_1keyd7d',
      stepIdx: 4
    },
    ONSITE_INSPECTION: {
      label: 'Probíhá on-site inspekce',
      badge: 'badge-purple',
      ownerRole: 'lead_auditor',
      bpmn: 'Gateway_Fork → Gateway_Join',
      stepIdx: 5
    },
    QUALITY_REVIEW: {
      label: 'Výstupní kontrola kvality',
      badge: 'badge-info',
      ownerRole: 'manager',
      bpmn: 'Activity_1kq0ns7 / Gateway_1xd9mdi',
      stepIdx: 6
    },
    RETURNED_FOR_CORRECTION: {
      label: 'Vráceno k dopracování',
      badge: 'badge-warn',
      ownerRole: 'lead_auditor',
      bpmn: 'Activity_1meigyi → Activity_0gia24k',
      stepIdx: 4
    },
    COMPILING_REPORT: {
      label: 'Kompletace finální zprávy',
      badge: 'badge-info',
      ownerRole: 'manager',
      bpmn: 'Activity_1rlo1nl',
      stepIdx: 6
    },
    CLOSED: {
      label: 'Audit úspěšně předán a uzavřen',
      badge: 'badge-success',
      ownerRole: null,
      bpmn: 'Event_1b06kfx',
      stepIdx: 7
    },
    CANCELLED_CAPACITY: {
      label: 'Audit zrušen (nevybrán termín)',
      badge: 'badge-danger',
      ownerRole: null,
      bpmn: 'End_Rejected',
      stepIdx: -1
    },
    CANCELLED_DOCS: {
      label: 'Audit zrušen (nedodání dokumentace)',
      badge: 'badge-danger',
      ownerRole: null,
      bpmn: 'Event_1scnq0c',
      stepIdx: -1
    },
    CANCELLED_CRITICAL: {
      label: 'Audit zrušen (kritická chyba na místě)',
      badge: 'badge-danger',
      ownerRole: null,
      bpmn: 'Event_0ri7zis',
      stepIdx: -1
    }
  };

  const DEFAULT_RISK_BOOK = [
    {
      id: 'r1',
      kod_rizika: 'RIZ-01',
      oblast: 'Směrnice',
      nazev: 'Neaktuální kniha návštěv / drobná formální odchylka',
      popis_kriterii: 'Evidence návštěv existuje, ale chybí podpis ostrahy u jednoho záznamu nebo datum revize směrnice.',
      defaultP: 2,
      defaultD: 3,
      hardCritical: false,
      doporucena_naprava: 'Okamžité poučení směny a doplnění záznamu na místě.'
    },
    {
      id: 'r2',
      kod_rizika: 'RIZ-02',
      oblast: 'Perimetr',
      nazev: 'Poškozené těsnění / neuzavřená vedlejší branka perimetru',
      popis_kriterii: 'Lokální narušení mechanické zábrany v nízkorizikové zóně bez přímého vstupu do chráněné zóny.',
      defaultP: 3,
      defaultD: 4,
      hardCritical: false,
      doporucena_naprava: 'Uzamčení branky, zápis písemné dohody o opravě do 48 h a pořízení fotodokumentace.'
    },
    {
      id: 'r3',
      kod_rizika: 'RIZ-03',
      oblast: 'Zabezpečovací systémy',
      nazev: 'Slepý úhel kamery u nakládací rampy',
      popis_kriterii: 'Kamera částečně zakryta překážkou, prostor lze dočasně pokrýt fyzickou pochůzkou ostrahy.',
      defaultP: 3,
      defaultD: 5,
      hardCritical: false,
      doporucena_naprava: 'Zavedení okamžitého kompenzačního opatření (pochůzka / odstranění překážky) na místě.'
    },
    {
      id: 'r4',
      kod_rizika: 'RIZ-04',
      oblast: 'Perimetr',
      nazev: 'Zásadní neshoda půdorysu se skutečným stavem objektu',
      popis_kriterii: 'Objekt má nezdokumentované přístupy do kritické zóny, které znemožňují validní provedení auditu.',
      defaultP: 4,
      defaultD: 5,
      hardCritical: true,
      doporucena_naprava: 'Nelze vyřešit na místě – okamžité zrušení auditu a aktualizace projektové dokumentace.'
    },
    {
      id: 'r5',
      kod_rizika: 'RIZ-05',
      oblast: 'Zabezpečovací systémy',
      nazev: 'Úplný výpadek EZS / nemožnost otestovat hlavní zabezpečovací systém',
      popis_kriterii: 'Ústředna EZS je nefunkční nebo odpojena od PCO a brání ověření základní bezpečnosti objektu.',
      defaultP: 5,
      defaultD: 5,
      hardCritical: true,
      doporucena_naprava: 'Kritická neodstranitelná chyba – okamžité přerušení a zrušení auditu (Event_0ri7zis).'
    }
  ];

  // --- DMN ENGINE (FR-09, FR-10) ---
  function evaluateRiskDMN(probability, impact, hardCritical = false) {
    const p = Math.min(5, Math.max(1, Number(probability) || 1));
    const d = Math.min(5, Math.max(1, Number(impact) || 1));
    const score = p * d;

    if (hardCritical || score >= 20) {
      return {
        rule: 'R4',
        score,
        severity: 'Kritická',
        sevClass: 'sev-critical',
        resolvable: 'no',
        resolvableLabel: 'Ne (kritická neodstranitelná chyba)',
        recommendation: 'Okamžité ukončení zakázky jako zrušené (Gateway_0ko9z71 = Ne → Event_0ri7zis).'
      };
    }
    if (score >= 13) {
      return {
        rule: 'R3',
        score,
        severity: 'Vysoká',
        sevClass: 'sev-high',
        resolvable: 'conditional',
        resolvableLabel: 'Podmíněně (nutné okamžité kompenzační opatření)',
        recommendation: 'Pokud klient zavede okamžité kompenzační opatření, zaevidujte nápravu na místě; jinak audit zrušte.'
      };
    }
    if (score >= 7) {
      return {
        rule: 'R2',
        score,
        severity: 'Střední',
        sevClass: 'sev-medium',
        resolvable: 'yes',
        resolvableLabel: 'Ano (vyžaduje písemnou dohodu o nápravě)',
        recommendation: 'Zaevidovat nález, dohodnout nápravu na místě (Activity_0xrjigo) a doložit fotodokumentací.'
      };
    }
    return {
      rule: 'R1',
      score,
      severity: 'Nízká',
      sevClass: 'sev-low',
      resolvable: 'yes',
      resolvableLabel: 'Ano (běžná provozní odchylka)',
      recommendation: 'Zaevidovat nález a dohodnout nápravu na místě bez přerušení inspekce (Activity_0xrjigo).'
    };
  }

  // --- HELPER: SAMPLE FIELD PHOTO SVG DATA URI ---
  function createSamplePhotoDataUrl(label, color = '#1e3a8a') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
      <rect width="320" height="180" fill="${color}" />
      <rect x="16" y="16" width="288" height="148" fill="none" stroke="#93c5fd" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="160" y="82" fill="#ffffff" font-family="Segoe UI, Arial" font-size="15" font-weight="bold" text-anchor="middle">${escapeXml(label)}</text>
      <text x="160" y="110" fill="#cbd5e1" font-family="Consolas, monospace" font-size="11" text-anchor="middle">Terénní fotodokumentace • ${formatShortDate(new Date())}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function escapeXml(str) {
    return String(str).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nowIso() {
    return new Date().toLocaleString('cs-CZ', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }

  function formatShortDate(d) {
    return d.toISOString().slice(0, 10);
  }

  function randomToken() {
    return 'PORTAL-' + Math.random().toString(36).slice(2, 8).toUpperCase() + '-' + Date.now().toString(36).slice(-4).toUpperCase();
  }

  // --- INITIAL DEMO DATA ---
  function createDefaultState() {
    return {
      activeRole: 'manager',
      activeView: 'orders',
      selectedOrderId: 'ord-101',
      offlineMode: false,
      offlineQueue: [],
      nextOrderSeq: 103,
      riskBook: structuredClone(DEFAULT_RISK_BOOK),
      orders: [
        {
          id: 'ord-101',
          cislo_zakazky: 'AUD-2026-101',
          typ_spusteni: 'Objednávka klienta (Start_Order)',
          pozadovany_termin: '2026-12-18',
          rozsah_auditu: 'Standardní (1 den – perimetr, směrnice, EZS)',
          stav: 'DOCS_REVIEW',
          datum_vytvoreni: '07.12.2026 09:15:00',
          kapacity_dostupne: true,
          capacityCheckMs: 42,
          klient: {
            nazev_firmy: 'Alfa Logistika s.r.o.',
            ico: '27894512',
            kontaktni_osoba: 'Ing. Eva Novotná',
            email: 'novotna@alfa-logistika-demo.cz',
            pristupovy_token_portalu: 'PORTAL-ALFA92-8X1K'
          },
          team: { lead: 'Ing. Marek Dvořák', phys: 'Bc. Jana Králová' },
          slots: [],
          dokumentace: [
            {
              id: 'doc-1',
              nazev_souboru: 'Pudorys_sklad_A.pdf',
              typ_dokumentu: 'Půdorysy objektu a perimetru',
              stav_schvaleni: 'Nahráno',
              komentar_auditora: '',
              nahrano_dne: '07.12.2026 10:05:12'
            },
            {
              id: 'doc-2',
              nazev_souboru: 'Bezpecnostni_smernice_2026.pdf',
              typ_dokumentu: 'Bezpečnostní směrnice a řád objektu',
              stav_schvaleni: 'Nahráno',
              komentar_auditora: '',
              nahrano_dne: '07.12.2026 10:06:04'
            },
            {
              id: 'doc-3',
              nazev_souboru: 'Revize_EZS_2026.pdf',
              typ_dokumentu: 'Dokumentace EZS / kamerového systému',
              stav_schvaleni: 'Nahráno',
              komentar_auditora: '',
              nahrano_dne: '07.12.2026 10:07:30'
            }
          ],
          supplementNote: '',
          harmonogram: null,
          inspekce: createEmptyInspection(),
          zjisteni: [],
          fotodokumentace: [],
          nedostatkyManazera: [],
          vystupniZprava: null,
          auditLog: [
            { ts: '07.12.2026 09:15:00', role: 'Systém', stav: 'Nová zakázka', msg: 'Založena zakázka AUD-2026-101 z objednávky klienta.', bpmn: 'Start_Order', level: 'info' },
            { ts: '07.12.2026 09:15:00', role: 'Systém', stav: 'Ověření kapacit', msg: 'Automatické ověření kapacit (42 ms < 2 s): kapacity_dostupne = Ano.', bpmn: 'Activity_0l2kt8m / Gateway_Capacity', level: 'success' },
            { ts: '07.12.2026 09:15:01', role: 'Systém', stav: 'Tým přiřazen', msg: 'Přiřazen tým: Ing. Marek Dvořák (Vedoucí), Bc. Jana Králová (Fyz. bezp.). Odeslán unikátní odkaz do klientského portálu.', bpmn: 'Activity_1sx8s6m → Activity_0dsl2t0', level: 'info' },
            { ts: '07.12.2026 10:07:30', role: 'Zákazník (Portál)', stav: 'Kontrola dokumentace v portálu', msg: 'Klient nahrál 3 povinné dokumenty do klientského portálu.', bpmn: 'Catch_Docs', level: 'info' }
          ]
        },
        {
          id: 'ord-102',
          cislo_zakazky: 'AUD-2026-102',
          typ_spusteni: 'Periodická kontrola (Start_Timer)',
          pozadovany_termin: '2026-12-15',
          rozsah_auditu: 'Rozšířený (2 dny – objekt + datacentrum)',
          stav: 'WAITING_SLOT_SELECTION',
          datum_vytvoreni: '07.12.2026 09:40:00',
          kapacity_dostupne: false,
          capacityCheckMs: 58,
          klient: {
            nazev_firmy: 'Beta Datacentrum a.s.',
            ico: '45129876',
            kontaktni_osoba: 'Mgr. Pavel Horák',
            email: 'horak@beta-dc-demo.cz',
            pristupovy_token_portalu: null
          },
          team: null,
          slots: [
            { id: 'slot-1', datum_od: '2026-12-21', datum_do: '2026-12-22', stav: 'Nabídnuto' },
            { id: 'slot-2', datum_od: '2027-01-05', datum_do: '2027-01-06', stav: 'Nabídnuto' },
            { id: 'slot-3', datum_od: '2027-01-12', datum_do: '2027-01-13', stav: 'Nabídnuto' }
          ],
          dokumentace: [],
          supplementNote: '',
          harmonogram: null,
          inspekce: createEmptyInspection(),
          zjisteni: [],
          fotodokumentace: [],
          nedostatkyManazera: [],
          vystupniZprava: null,
          auditLog: [
            { ts: '07.12.2026 09:40:00', role: 'Systém', stav: 'Nová zakázka', msg: 'Automatické založení periodické kontroly AUD-2026-102.', bpmn: 'Start_Timer', level: 'info' },
            { ts: '07.12.2026 09:40:00', role: 'Systém', stav: 'Ověření kapacit', msg: 'Termín 2026-12-15 je plně obsazen (58 ms): kapacity_dostupne = Ne.', bpmn: 'Activity_0l2kt8m / Gateway_Capacity', level: 'warn' },
            { ts: '07.12.2026 09:40:01', role: 'Systém', stav: 'Čeká na výběr náhradního termínu', msg: 'Vygenerovány 3 volné sloty v rezervačním systému a odeslána nabídka klientovi (spuštěn časovač expirace).', bpmn: 'Activity_18tq86g', level: 'info' }
          ]
        }
      ]
    };
  }

  function createEmptyInspection() {
    return {
      branchA_smernice: false,
      branchB_perimetr: false,
      branchB_systemy: false,
      branchB_foto: false
    };
  }

  // --- STATE LOAD / SAVE ---
  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.riskBook)) {
          return parsed;
        }
      }
    } catch (_) { /* ignore */ }
    return createDefaultState();
  }

  function saveState(syncLabel = null) {
    if (state.offlineMode && syncLabel) {
      state.offlineQueue.push({ ts: nowIso(), label: syncLabel });
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) { /* ignore */ }
    updateOfflineBadge();
  }

  function updateOfflineBadge() {
    const badge = document.getElementById('syncQueueBadge');
    const toggle = document.getElementById('offlineToggle');
    if (toggle) toggle.checked = !!state.offlineMode;
    if (!badge) return;
    if (state.offlineQueue.length > 0) {
      badge.textContent = `${state.offlineQueue.length} v offline cache`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function showToast(msg, type = 'info') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function appendLog(order, role, stav, msg, bpmn, level = 'info') {
    order.auditLog.unshift({
      ts: nowIso(),
      role,
      stav,
      msg,
      bpmn,
      level
    });
  }

  function getSelectedOrder() {
    return state.orders.find(o => o.id === state.selectedOrderId) || null;
  }

  // --- PROCESS ENGINE TRANSITIONS ---
  function createOrder({ triggerType, clientName, ico, contact, email, scope, requestedDate }) {
    const t0 = performance.now();
    const seq = state.nextOrderSeq++;
    const id = `ord-${seq}`;
    const cislo = `AUD-2026-${seq}`;
    const hasCapacity = !BUSY_DATES.includes(requestedDate);
    const elapsedMs = Math.max(12, Math.round(performance.now() - t0 + 18));

    const order = {
      id,
      cislo_zakazky: cislo,
      typ_spusteni: triggerType,
      pozadovany_termin: requestedDate,
      rozsah_auditu: scope,
      stav: 'WAITING_CLIENT_DOCS',
      datum_vytvoreni: nowIso(),
      kapacity_dostupne: hasCapacity,
      capacityCheckMs: elapsedMs,
      klient: {
        nazev_firmy: clientName,
        ico,
        kontaktni_osoba: contact,
        email,
        pristupovy_token_portalu: null
      },
      team: null,
      slots: [],
      dokumentace: [],
      supplementNote: '',
      harmonogram: null,
      inspekce: createEmptyInspection(),
      zjisteni: [],
      fotodokumentace: [],
      nedostatkyManazera: [],
      vystupniZprava: null,
      auditLog: []
    };

    const startBpmn = triggerType.includes('Start_Timer') ? 'Start_Timer' : 'Start_Order';
    appendLog(order, 'Systém', 'Nová zakázka', `Založena zakázka ${cislo} (${triggerType}).`, startBpmn, 'info');

    if (hasCapacity) {
      appendLog(order, 'Systém', 'Ověření kapacit', `Kapacity pro termín ${requestedDate} ověřeny za ${elapsedMs} ms (< 2 s, NFR-04): kapacity_dostupne = Ano.`, 'Activity_0l2kt8m / Gateway_Capacity', 'success');
      assignTeamAndRequestDocs(order);
    } else {
      order.stav = 'WAITING_SLOT_SELECTION';
      order.slots = generateAlternativeSlots(requestedDate, scope);
      appendLog(order, 'Systém', 'Ověření kapacit', `Termín ${requestedDate} je obsazen (${elapsedMs} ms): kapacity_dostupne = Ne.`, 'Activity_0l2kt8m / Gateway_Capacity', 'warn');
      appendLog(order, 'Systém', 'Čeká na výběr náhradního termínu', `Vygenerovány ${order.slots.length} volné sloty v rezervačním systému a odeslána nabídka klientovi.`, 'Activity_18tq86g', 'info');
    }

    state.orders.unshift(order);
    state.selectedOrderId = order.id;
    saveState(`Založena zakázka ${cislo}`);
    return order;
  }

  function generateAlternativeSlots(baseDate, scope) {
    const days = scope.includes('3 dny') ? 2 : scope.includes('2 dny') ? 1 : 0;
    const candidates = ['2026-12-21', '2027-01-05', '2027-01-12'];
    return candidates.map((startStr, idx) => {
      const dt = new Date(startStr + 'T00:00:00');
      dt.setDate(dt.getDate() + days);
      return {
        id: `slot-${Date.now()}-${idx}`,
        datum_od: startStr,
        datum_do: dt.toISOString().slice(0, 10),
        stav: 'Nabídnuto'
      };
    });
  }

  function assignTeamAndRequestDocs(order) {
    const team = AVAILABLE_TEAMS[order.cislo_zakazky.charCodeAt(order.cislo_zakazky.length - 1) % AVAILABLE_TEAMS.length];
    order.team = { ...team };
    order.klient.pristupovy_token_portalu = randomToken();
    order.stav = 'WAITING_CLIENT_DOCS';
    appendLog(order, 'Systém', 'Tým přiřazen', `Automaticky alokován tým: ${team.lead} (Vedoucí auditor), ${team.phys} (Auditor fyz. bezpečnosti).`, 'Activity_1sx8s6m', 'success');
    appendLog(order, 'Systém', 'Čeká na dokumentaci klienta', `Vygenerován jednorázový přístupový odkaz (${order.klient.pristupovy_token_portalu}) a odeslána výzva klientovi (NFR-01).`, 'Activity_0dsl2t0', 'info');
  }

  // --- SCENARIO GENERATORS ---
  function spawnScenario(type) {
    if (type === 'happy') {
      const ord = createOrder({
        triggerType: 'Objednávka klienta (Start_Order)',
        clientName: 'Delta Průmyslový park s.r.o.',
        ico: '33445566',
        contact: 'Ing. Karel Malý',
        email: 'maly@delta-park-demo.cz',
        scope: 'Standardní (1 den – perimetr, směrnice, EZS)',
        requestedDate: '2026-12-18'
      });
      state.activeRole = 'customer';
      state.activeView = 'orders';
      saveState();
      renderAll();
      showToast(`Vytvořen scénář Happy Path (${ord.cislo_zakazky}). Pokračujte jako Zákazník nahráním dokumentace.`, 'success');
    } else if (type === 'no_capacity') {
      const ord = createOrder({
        triggerType: 'Objednávka klienta (Start_Order)',
        clientName: 'Epsilon Sklady a.s.',
        ico: '99887766',
        contact: 'Bc. Hana Černá',
        email: 'cerna@epsilon-demo.cz',
        scope: 'Rozšířený (2 dny – objekt + datacentrum)',
        requestedDate: '2026-12-15'
      });
      state.activeRole = 'customer';
      state.activeView = 'orders';
      saveState();
      renderAll();
      showToast(`Vytvořen scénář bez kapacit (${ord.cislo_zakazky}). Zákazník může vybrat slot nebo nechat nabídku vypršet.`, 'warn');
    } else if (type === 'onsite_dmn') {
      const ord = createOrder({
        triggerType: 'Objednávka klienta (Start_Order)',
        clientName: 'Zeta Laboratoře s.r.o.',
        ico: '55667788',
        contact: 'RNDr. Milan Kříž',
        email: 'kriz@zeta-lab-demo.cz',
        scope: 'Standardní (1 den – perimetr, směrnice, EZS)',
        requestedDate: '2026-12-22'
      });
      ord.dokumentace = REQUIRED_DOC_TYPES.map((t, i) => ({
        id: `doc-auto-${i}`,
        nazev_souboru: `Podklad_${i + 1}.pdf`,
        typ_dokumentu: t,
        stav_schvaleni: 'Schváleno',
        komentar_auditora: 'Kompletní a ověřeno',
        nahrano_dne: nowIso()
      }));
      ord.harmonogram = {
        datum_inspekce: '2026-12-22',
        cas_zahajeni: '08:30',
        plan_kontrol: 'Paralelní kontrola směrnic + perimetru, test EZS a pořízení fotodokumentace.'
      };
      ord.stav = 'ONSITE_INSPECTION';
      appendLog(ord, 'Zákazník (Portál)', 'Kontrola dokumentace v portálu', 'Klient nahrál kompletní dokumentaci.', 'Catch_Docs', 'info');
      appendLog(ord, 'Auditor fyzické bezpečnosti', 'Sestavení harmonogramu inspekce', 'Dokumentace schválena jako úplná a pravdivá.', 'Activity_0uqh5bm / Gateway_DocsComplete', 'success');
      appendLog(ord, 'Vedoucí auditor', 'Probíhá on-site inspekce', 'Sestaven harmonogram a zahájena paralelní on-site inspekce.', 'Activity_1keyd7d → Gateway_Fork', 'info');
      state.activeRole = 'lead_auditor';
      state.activeView = 'orders';
      saveState();
      renderAll();
      showToast(`Zakázka ${ord.cislo_zakazky} je připravena v on-site inspekci pro test DMN hranic a kritické chyby.`, 'info');
    } else if (type === 'manager_return') {
      const ord = createOrder({
        triggerType: 'Periodická kontrola (Start_Timer)',
        clientName: 'Omega Distribuce s.r.o.',
        ico: '77441122',
        contact: 'Ing. Lukáš Jelínek',
        email: 'jelinek@omega-demo.cz',
        scope: 'Standardní (1 den – perimetr, směrnice, EZS)',
        requestedDate: '2026-12-23'
      });
      ord.dokumentace = REQUIRED_DOC_TYPES.map((t, i) => ({
        id: `doc-mr-${i}`,
        nazev_souboru: `Dokument_${i + 1}.pdf`,
        typ_dokumentu: t,
        stav_schvaleni: 'Schváleno',
        komentar_auditora: 'OK',
        nahrano_dne: nowIso()
      }));
      ord.harmonogram = {
        datum_inspekce: '2026-12-23',
        cas_zahajeni: '09:00',
        plan_kontrol: 'Standardní kontrola perimetru, EZS a dokumentace.'
      };
      ord.inspekce = { branchA_smernice: true, branchB_perimetr: true, branchB_systemy: true, branchB_foto: true };
      ord.zjisteni = [
        {
          id: 'f-mr-1',
          oblast_kontroly: 'Perimetr a zábrany',
          kod_rizika: 'RIZ-02',
          popis: 'Neuzavřená boční branka u zásobovacího dvora.',
          je_odchylka: true,
          pravdepodobnost: 3,
          dopad: 4,
          skore: 12,
          zavaznost: 'Střední',
          resitelne_na_miste: true,
          dohoda_o_naprave: 'Branka ihned uzamčena, oprava zámku do 48 hodin.'
        }
      ];
      ord.fotodokumentace = [
        {
          id: 'ph-mr-1',
          popis: 'Boční branka po provizorním uzamčení',
          oblast: 'Perimetr a zábrany',
          porizeno_dne: nowIso(),
          url_fotografie: createSamplePhotoDataUrl('Boční branka – perimetr', '#0f766e')
        }
      ];
      ord.stav = 'QUALITY_REVIEW';
      appendLog(ord, 'Vedoucí auditor', 'Výstupní kontrola kvality', 'Ukončena on-site inspekce, zjištění a fotodokumentace automaticky agregovány k výstupní kontrole (FR-12).', 'Gateway_Join → Activity_0wnath3', 'success');
      state.activeRole = 'manager';
      state.activeView = 'orders';
      saveState();
      renderAll();
      showToast(`Zakázka ${ord.cislo_zakazky} je připravena u Bezpečnostního manažera k revizi (AC-05 / AC-06).`, 'info');
    }
  }

  // --- RENDERING ---
  function renderAll() {
    updateOfflineBadge();
    renderRolePills();
    renderViewTabs();
    renderOrderList();
    renderOrderDetail();
    renderRiskBook();
    renderTraceability();
  }

  function renderRolePills() {
    const counts = { manager: 0, phys_auditor: 0, lead_auditor: 0, customer: 0 };
    state.orders.forEach(o => {
      const meta = STATE_META[o.stav];
      if (meta && meta.ownerRole) counts[meta.ownerRole]++;
    });

    document.querySelectorAll('#roleSwitcher .role-pill').forEach(btn => {
      const role = btn.dataset.role;
      btn.classList.toggle('active', role === state.activeRole);
      const countEl = document.getElementById(`count-${role}`);
      if (countEl) countEl.textContent = counts[role];
    });
  }

  function renderViewTabs() {
    document.querySelectorAll('.view-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.view === state.activeView);
    });
    document.querySelectorAll('.view-section').forEach(sec => {
      sec.classList.toggle('active', sec.id === `view-${state.activeView}`);
    });
  }

  function renderOrderList() {
    const listEl = document.getElementById('orderList');
    const filter = document.getElementById('statusFilter').value;

    const filtered = state.orders.filter(o => {
      if (filter === 'closed') return o.stav === 'CLOSED';
      if (filter === 'cancelled') return o.stav.startsWith('CANCELLED_');
      if (filter === 'active') return o.stav !== 'CLOSED' && !o.stav.startsWith('CANCELLED_');
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = '<p class="muted">Žádné zakázky neodpovídají filtru.</p>';
      return;
    }

    listEl.innerHTML = filtered.map(o => {
      const meta = STATE_META[o.stav];
      const needsMyAction = meta.ownerRole === state.activeRole;
      return `
        <div class="order-item ${o.id === state.selectedOrderId ? 'selected' : ''}" data-select-order="${o.id}">
          <div class="order-item-top">
            <span class="order-code">${needsMyAction ? '<span class="action-needed-dot" title="Čeká na vaši roli"></span>' : ''}${escapeHtml(o.cislo_zakazky)}</span>
            <span class="badge ${meta.badge}">${escapeHtml(meta.label)}</span>
          </div>
          <div class="order-client">${escapeHtml(o.klient.nazev_firmy)}</div>
          <div class="order-meta">
            <span>Termín: ${escapeHtml(o.pozadovany_termin)}</span>
            <span>${meta.ownerRole ? 'Na tahu: ' + ROLE_LABELS[meta.ownerRole].split(' ')[0] : 'Ukončeno'}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderStepper(order) {
    const meta = STATE_META[order.stav];
    const isCancelled = order.stav.startsWith('CANCELLED_');
    const steps = [
      { idx: 1, title: '1. Kapacity', sub: 'FR-01–03' },
      { idx: 2, title: '2. Portál', sub: 'FR-04–05' },
      { idx: 3, title: '3. Kontrola', sub: 'FR-06' },
      { idx: 4, title: '4. Harmonogram', sub: 'FR-07' },
      { idx: 5, title: '5. On-site', sub: 'FR-08–11' },
      { idx: 6, title: '6. Revize & PDF', sub: 'FR-12–14' },
      { idx: 7, title: '7. Uzavřeno', sub: 'End Event' }
    ];

    return `
      <div class="stepper" aria-label="Stav průchodu TO-BE procesem">
        ${steps.map(s => {
          let cls = '';
          if (isCancelled) {
            cls = s.idx === 7 ? 'error' : '';
          } else if (meta.stepIdx > s.idx || order.stav === 'CLOSED') {
            cls = 'done';
          } else if (meta.stepIdx === s.idx) {
            cls = 'current';
          }
          return `<div class="step-node ${cls}"><strong>${s.title}</strong><span>${s.sub}</span></div>`;
        }).join('')}
      </div>
    `;
  }

  function renderOrderDetail() {
    const panel = document.getElementById('orderDetailPanel');
    const order = getSelectedOrder();
    if (!order) {
      panel.innerHTML = `<div class="empty-state card"><h3>Vyberte zakázku vlevo</h3><p class="muted">Nebo založte novou zakázku tlačítkem "+ Nová zakázka".</p></div>`;
      return;
    }

    const meta = STATE_META[order.stav];

    panel.innerHTML = `
      <div class="card">
        <div class="detail-header">
          <div>
            <h2>${escapeHtml(order.cislo_zakazky)} – ${escapeHtml(order.klient.nazev_firmy)}</h2>
            <p class="muted">Spuštění: ${escapeHtml(order.typ_spusteni)} &bull; Aktivní prvek BPMN: <code>${escapeHtml(meta.bpmn)}</code></p>
          </div>
          <span class="badge ${meta.badge}" style="font-size:12.5px; padding:5px 12px;">${escapeHtml(meta.label)}</span>
        </div>

        ${renderStepper(order)}

        <div class="meta-grid">
          <div class="meta-box">
            <div class="meta-label">Klient &amp; kontakt</div>
            <div class="meta-value">${escapeHtml(order.klient.kontaktni_osoba)} (IČO: ${escapeHtml(order.klient.ico)})</div>
            <div class="muted">${escapeHtml(order.klient.email)}</div>
          </div>
          <div class="meta-box">
            <div class="meta-label">Rozsah &amp; termín</div>
            <div class="meta-value">${escapeHtml(order.pozadovany_termin)}</div>
            <div class="muted">${escapeHtml(order.rozsah_auditu)}</div>
          </div>
          <div class="meta-box">
            <div class="meta-label">Auditorský tým (FR-04)</div>
            <div class="meta-value">${order.team ? escapeHtml(order.team.lead) : 'Zatím nepřiřazen'}</div>
            <div class="muted">${order.team ? 'Fyz. bezp.: ' + escapeHtml(order.team.phys) : 'Čeká na potvrzení termínu'}</div>
          </div>
          <div class="meta-box">
            <div class="meta-label">Token portálu (NFR-01)</div>
            <div class="meta-value">${order.klient.pristupovy_token_portalu ? `<code>${escapeHtml(order.klient.pristupovy_token_portalu)}</code>` : 'Zatím nevygenerován'}</div>
            <div class="muted">Ověření kapacit: ${order.capacityCheckMs} ms (NFR-04)</div>
          </div>
        </div>

        ${renderActionSection(order)}
        ${renderOrderArtifacts(order)}

        <div class="mt-lg">
          <h3>Neměnný auditní log změn stavů <span class="trace-tag">NFR-05</span></h3>
          <div class="audit-log-list">
            ${order.auditLog.map(e => `
              <div class="audit-log-entry log-${e.level || 'info'}">
                <div class="audit-log-top">
                  <span><strong>${escapeHtml(e.role)}</strong> &rarr; ${escapeHtml(e.stav)}</span>
                  <span><code>${escapeHtml(e.bpmn)}</code> &bull; ${escapeHtml(e.ts)}</span>
                </div>
                <div>${escapeHtml(e.msg)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    bindDynamicDetailEvents(order);
  }

  function renderRoleMismatch(requiredRole, taskName, order) {
    return `
      <div class="role-mismatch-banner">
        <div>
          <strong>Na řadě je role: ${ROLE_LABELS[requiredRole]}</strong><br />
          <span>Aktuální krok procesu: ${escapeHtml(taskName)}</span>
        </div>
        <button class="btn btn-primary btn-sm" data-switch-role="${requiredRole}">Přepnout na roli ${ROLE_LABELS[requiredRole]}</button>
      </div>
    `;
  }

  function renderActionSection(order) {
    const role = state.activeRole;

    // 1. WAITING_SLOT_SELECTION (UC-04, FR-03, AC-01)
    if (order.stav === 'WAITING_SLOT_SELECTION') {
      if (role !== 'customer') {
        return renderRoleMismatch('customer', 'Výběr náhradního termínu v rezervačním systému (UC-04)', order);
      }
      return `
        <div class="task-panel warn-panel">
          <div class="task-panel-header">
            <h3>Rezervační systém – výběr náhradního termínu <span class="trace-tag">FR-03</span> <span class="trace-tag">UC-04</span> <span class="trace-tag">AC-01</span></h3>
          </div>
          <p>Požadovaný termín <strong>${escapeHtml(order.pozadovany_termin)}</strong> neměl volné kapacity. Vyberte si prosím některý z volných slotů:</p>
          <div class="slot-grid">
            ${order.slots.map(s => `
              <div class="slot-card">
                <strong>${escapeHtml(s.datum_od)} – ${escapeHtml(s.datum_do)}</strong>
                <span class="muted">Stav: ${escapeHtml(s.stav)}</span>
                <button class="btn btn-primary btn-sm" data-choose-slot="${s.id}">Potvrdit tento termín</button>
              </div>
            `).join('')}
          </div>
          <div class="mt-sm">
            <button class="btn btn-danger btn-sm" id="btnExpireSlots">Simulovat nevybrání termínu / vypršení platnosti (Alt. A &rarr; End_Rejected)</button>
          </div>
        </div>
      `;
    }

    // 2. WAITING_RESERVED_DATE (Event_0f7zuaw)
    if (order.stav === 'WAITING_RESERVED_DATE') {
      if (role !== 'manager') {
        return renderRoleMismatch('manager', 'Čekání na rezervovaný termín a přiřazení týmu (Event_0f7zuaw)', order);
      }
      return `
        <div class="task-panel">
          <div class="task-panel-header">
            <h3>Časovač: Vyčkat na rezervovaný termín <span class="trace-tag">FR-04</span> <span class="trace-tag">Event_0f7zuaw</span></h3>
          </div>
          <p>Klient potvrdil náhradní termín <strong>${escapeHtml(order.pozadovany_termin)}</strong>. V TO-BE modelu proces čeká na časovou událost <code>Event_0f7zuaw</code> a poté automaticky přiřadí tým a vyzve k nahrání dokumentace.</p>
          <button class="btn btn-primary" id="btnAdvanceReservedDate">Simulovat nastání rezervovaného termínu &rarr; Přiřadit tým a otevřít portál</button>
        </div>
      `;
    }

    // 3. WAITING_CLIENT_DOCS or DOCS_SUPPLEMENT_REQUESTED (FR-05, FR-06, UC-01)
    if (order.stav === 'WAITING_CLIENT_DOCS' || order.stav === 'DOCS_SUPPLEMENT_REQUESTED') {
      const isSupplement = order.stav === 'DOCS_SUPPLEMENT_REQUESTED';
      if (role === 'phys_auditor') {
        return `
          <div class="task-panel warn-panel">
            <div class="task-panel-header">
              <h3>Čekání na podklady klienta v portálu <span class="trace-tag">UC-01 Alt. B</span> <span class="trace-tag">Event_1scnq0c</span></h3>
            </div>
            <p>Klient zatím ${isSupplement ? 'nedoplnil vyžádané podklady' : 'nenahrál vstupní dokumentaci'}. Pokud klient nedodá dokumentaci v termínu, můžete zakázku stornovat:</p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn btn-danger btn-sm" id="btnCancelNoDocs">Stornovat zakázku pro nedodání dokumentace (Event_1scnq0c)</button>
              <button class="btn btn-secondary btn-sm" data-switch-role="customer">Přepnout na Zákazníka a nahrát soubory</button>
            </div>
          </div>
        `;
      }
      if (role !== 'customer') {
        return renderRoleMismatch('customer', 'Nahrání dokumentace do klientského portálu (FR-05)', order);
      }
      return `
        <div class="task-panel ${isSupplement ? 'warn-panel' : ''}">
          <div class="task-panel-header">
            <h3>Klientský portál – ${isSupplement ? 'Doplnění dokumentace' : 'Nahrání povinné dokumentace'} <span class="trace-tag">FR-05</span> <span class="trace-tag">NFR-01</span> <span class="trace-tag">AC-02</span></h3>
          </div>
          ${isSupplement ? `<p class="sev-badge sev-medium" style="margin-bottom:10px;">Výzva auditora k doplnění: ${escapeHtml(order.supplementNote)}</p>` : ''}
          <p class="muted">Zabezpečený jednorázový odkaz aktivní: <code>https://portal.auditflow.demo/${escapeHtml(order.klient.pristupovy_token_portalu)}</code></p>
          <form id="formUploadDocs" class="form-grid mt-sm">
            <div class="form-row-2">
              <div class="form-group">
                <label for="docTypeSelect">Typ dokumentu</label>
                <select id="docTypeSelect">
                  ${REQUIRED_DOC_TYPES.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')}
                  <option value="Doplňující příloha">Doplňující příloha</option>
                </select>
              </div>
              <div class="form-group">
                <label for="docFileName">Název souboru</label>
                <input type="text" id="docFileName" value="Pudorys_objektu_v1.pdf" required />
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="submit" class="btn btn-secondary btn-sm">+ Přidat jednotlivý soubor</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnUploadAllSample">Nahrát všechny 3 povinné přílohy (rychlá simulace)</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnSubmitDocsToAuditor" ${order.dokumentace.length === 0 ? 'disabled' : ''}>Odeslat dokumentaci ke kontrole auditorovi (Catch_Docs)</button>
            </div>
          </form>
        </div>
      `;
    }

    // 4. DOCS_REVIEW (FR-06, UC-01, AC-02)
    if (order.stav === 'DOCS_REVIEW') {
      if (role !== 'phys_auditor') {
        return renderRoleMismatch('phys_auditor', 'Prověřit úplnost a pravdivost dokumentace v portálu (UC-01)', order);
      }
      return `
        <div class="task-panel">
          <div class="task-panel-header">
            <h3>Prověření úplnosti a pravdivosti dokumentace v portálu <span class="trace-tag">FR-06</span> <span class="trace-tag">UC-01</span> <span class="trace-tag">AC-02</span></h3>
          </div>
          <p>Zkontrolujte nahrané podklady klienta (celkem <strong>${order.dokumentace.length}</strong> soubory/ů) a rozhodněte na bráně <code>Gateway_DocsComplete</code>:</p>
          <div class="form-group mt-sm">
            <label for="auditorDocComment">Komentář / konkrétní výzva k doplnění (povinné při vrácení)</label>
            <input type="text" id="auditorDocComment" placeholder="např. Chybí aktuální revizní zpráva EZS nebo půdorys 2. NP" />
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
            <button class="btn btn-success" id="btnApproveDocs">Ano – Schválit dokumentaci (&rarr; Harmonogram inspekce)</button>
            <button class="btn btn-warn" id="btnRequestSupplement">Ne – Vyzvat klienta k doplnění (Activity_187tjk5)</button>
            <button class="btn btn-danger" id="btnCancelNoDocs">Stornovat zakázku (nedodání / nepravdivé podklady, Event_1scnq0c)</button>
          </div>
        </div>
      `;
    }

    // 5. RETURNED_FOR_CORRECTION (FR-13, AC-05)
    if (order.stav === 'RETURNED_FOR_CORRECTION') {
      if (role !== 'lead_auditor') {
        return renderRoleMismatch('lead_auditor', 'Posoudit nedostatky od manažera a určit opravy (Activity_0gia24k)', order);
      }
      const lastDef = order.nedostatkyManazera[order.nedostatkyManazera.length - 1];
      return `
        <div class="task-panel warn-panel">
          <div class="task-panel-header">
            <h3>Posouzení nedostatků a určení potřebných oprav <span class="trace-tag">FR-13</span> <span class="trace-tag">AC-05</span> <span class="trace-tag">Activity_0gia24k</span></h3>
          </div>
          <p><strong>Dokument s nedostatky auditu od manažera:</strong> ${escapeHtml(lastDef ? lastDef.popis : 'Chybí podklady')}</p>
          <div class="form-group mt-sm">
            <label for="repairPlanInput">Plán oprav a doplnění před úpravou harmonogramu</label>
            <textarea id="repairPlanInput" rows="2" placeholder="např. Doplnění chybějící fotodokumentace perimetru a opakovaný test záložního zdroje EZS."></textarea>
          </div>
          <button class="btn btn-primary mt-sm" id="btnConfirmCorrections">Potvrdit plán oprav &rarr; Upravit harmonogram inspekce (Activity_1keyd7d)</button>
        </div>
      `;
    }

    // 6. SCHEDULING_INSPECTION (FR-07)
    if (order.stav === 'SCHEDULING_INSPECTION') {
      if (role !== 'lead_auditor') {
        return renderRoleMismatch('lead_auditor', 'Sestavit harmonogram inspekce (Activity_1keyd7d)', order);
      }
      return `
        <div class="task-panel">
          <div class="task-panel-header">
            <h3>Sestavení harmonogramu on-site inspekce <span class="trace-tag">FR-07</span> <span class="trace-tag">Activity_1keyd7d</span></h3>
          </div>
          <form id="formSchedule" class="form-grid">
            <div class="form-row-2">
              <div class="form-group">
                <label for="schedDate">Datum inspekce</label>
                <input type="date" id="schedDate" value="${escapeHtml(order.harmonogram ? order.harmonogram.datum_inspekce : order.pozadovany_termin)}" required />
              </div>
              <div class="form-group">
                <label for="schedTime">Čas zahájení</label>
                <input type="time" id="schedTime" value="${escapeHtml(order.harmonogram ? order.harmonogram.cas_zahajeni : '08:30')}" required />
              </div>
            </div>
            <div class="form-group">
              <label for="schedPlan">Plán kontrol (paralelní větve)</label>
              <textarea id="schedPlan" rows="2" required>${escapeHtml(order.harmonogram ? order.harmonogram.plan_kontrol : '08:30 Úvodní schůzka; 09:00 Paralelní kontrola směrnic a perimetru; 11:00 Test zabezpečovacích systémů a fotodokumentace.')}</textarea>
            </div>
            <div>
              <button type="submit" class="btn btn-primary">Uložit harmonogram a zahájit paralelní on-site inspekci (Gateway_Fork)</button>
            </div>
          </form>
        </div>
      `;
    }

    // 7. ONSITE_INSPECTION (FR-08, FR-09, FR-10, FR-11, FR-12, UC-02, AC-03, AC-04)
    if (order.stav === 'ONSITE_INSPECTION') {
      if (role !== 'lead_auditor') {
        return renderRoleMismatch('lead_auditor', 'Provedení paralelní on-site inspekce a řešení odchylek (UC-02)', order);
      }
      const ins = order.inspekce;
      const allDone = ins.branchA_smernice && ins.branchB_perimetr && ins.branchB_systemy && ins.branchB_foto;
      return `
        <div class="task-panel">
          <div class="task-panel-header">
            <h3>Terénní on-site inspekce (paralelní větve) <span class="trace-tag">FR-08–12</span> <span class="trace-tag">UC-02</span> <span class="trace-tag">AC-03</span></h3>
            ${state.offlineMode ? '<span class="badge badge-warn">Offline ukládání aktivní (NFR-03)</span>' : '<span class="badge badge-success">Online synchronizace</span>'}
          </div>
          <p class="muted">Paralelní běh (<code>Gateway_Fork</code> &rarr; <code>Gateway_Join</code>): obě větve musí být dokončeny před agregací zjištění. Odchylku lze zaznamenat a vyhodnotit dle DMN Příručky rizik kdykoli během kontroly.</p>

          <div class="parallel-grid">
            <div class="branch-card">
              <h4>Větev A: Směrnice <span class="badge ${ins.branchA_smernice ? 'badge-success' : 'badge-neutral'}">${ins.branchA_smernice ? 'Hotovo' : 'Probíhá'}</span></h4>
              <div class="check-step ${ins.branchA_smernice ? 'completed' : ''}">
                <div class="check-step-top">
                  <div><strong>Kontrolovat dodržování směrnic</strong><br/><span class="muted"><code>Activity_0aoawn5</code></span></div>
                  <button class="btn ${ins.branchA_smernice ? 'btn-secondary' : 'btn-success'} btn-sm" data-toggle-step="branchA_smernice">
                    ${ins.branchA_smernice ? 'Dokončeno ✓' : 'Označit jako splněné'}
                  </button>
                </div>
              </div>
            </div>

            <div class="branch-card">
              <h4>Větev B: Fyzický objekt &amp; systémy <span class="badge ${ins.branchB_perimetr && ins.branchB_systemy && ins.branchB_foto ? 'badge-success' : 'badge-neutral'}">${ins.branchB_perimetr && ins.branchB_systemy && ins.branchB_foto ? 'Hotovo' : 'Probíhá'}</span></h4>
              <div class="check-step ${ins.branchB_perimetr ? 'completed' : ''}">
                <div class="check-step-top">
                  <div><strong>1. Zkontrolovat perimetr a zábrany</strong><br/><span class="muted"><code>Activity_10zxtj5</code></span></div>
                  <button class="btn ${ins.branchB_perimetr ? 'btn-secondary' : 'btn-success'} btn-sm" data-toggle-step="branchB_perimetr">
                    ${ins.branchB_perimetr ? 'Dokončeno ✓' : 'Splněno'}
                  </button>
                </div>
              </div>
              <div class="check-step ${ins.branchB_systemy ? 'completed' : ''}">
                <div class="check-step-top">
                  <div><strong>2. Otestovat zabezpečovací systémy</strong><br/><span class="muted"><code>Activity_1fdbk1i</code></span></div>
                  <button class="btn ${ins.branchB_systemy ? 'btn-secondary' : 'btn-success'} btn-sm" data-toggle-step="branchB_systemy" ${!ins.branchB_perimetr ? 'disabled title="Nejprve zkontrolujte perimetr"' : ''}>
                    ${ins.branchB_systemy ? 'Dokončeno ✓' : 'Splněno'}
                  </button>
                </div>
              </div>
              <div class="check-step ${ins.branchB_foto ? 'completed' : ''}">
                <div class="check-step-top">
                  <div><strong>3. Pořídit fotodokumentaci</strong><br/><span class="muted"><code>Activity_0edzldu</code> (FR-11)</span></div>
                  <button class="btn ${ins.branchB_foto ? 'btn-secondary' : 'btn-success'} btn-sm" data-toggle-step="branchB_foto" ${!ins.branchB_systemy ? 'disabled title="Nejprve otestujte zabezpečovací systémy"' : ''}>
                    ${ins.branchB_foto ? 'Dokončeno ✓' : 'Splněno'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- EVIDENCE ODCHYLKY + DMN -->
          <div class="card mt-md" style="background:#fff;">
            <h4>Evidence odchylky &amp; posouzení závažnosti dle DMN Příručky rizik <span class="trace-tag">FR-09</span> <span class="trace-tag">FR-10</span> <span class="trace-tag">AC-03</span></h4>
            <form id="formAddFinding" class="form-grid mt-sm">
              <div class="form-row-2">
                <div class="form-group">
                  <label for="findArea">Oblast kontroly (zdroj odchylky)</label>
                  <select id="findArea">
                    <option value="Dodržování směrnic">Dodržování směrnic (Event_0qwh15d)</option>
                    <option value="Perimetr a zábrany">Perimetr a zábrany (Event_1iiae2k)</option>
                    <option value="Zabezpečovací systémy">Zabezpečovací systémy (Event_0040xhm)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="findRiskPreset">Položka ze Standardizované příručky rizik</label>
                  <select id="findRiskPreset">
                    <option value="">-- Vlastní posouzení (ruční P &times; D) --</option>
                    ${state.riskBook.map(r => `<option value="${r.id}">${escapeHtml(r.kod_rizika)} – ${escapeHtml(r.nazev)} (P=${r.defaultP}, D=${r.defaultD}${r.hardCritical ? ', KRITICKÁ' : ''})</option>`).join('')}
                  </select>
                </div>
              </div>
              <div class="form-row-3">
                <div class="form-group">
                  <label for="findProb">Pravděpodobnost (1–5)</label>
                  <input type="number" id="findProb" min="1" max="5" value="3" required />
                </div>
                <div class="form-group">
                  <label for="findImpact">Dopad (1–5)</label>
                  <input type="number" id="findImpact" min="1" max="5" value="4" required />
                </div>
                <div class="form-group">
                  <label>Tvrdý příznak kritičnosti</label>
                  <label class="checkbox-inline" style="margin-top:6px;">
                    <input type="checkbox" id="findHardCritical" />
                    <span>Neodstranitelná chyba</span>
                  </label>
                </div>
              </div>
              <div id="dmnLivePreview" class="dmn-result-box"></div>
              <div class="form-group">
                <label for="findDesc">Popis zjištěné odchylky</label>
                <input type="text" id="findDesc" placeholder="např. Neuzamčená vedlejší branka perimetru v zóně B" required />
              </div>
              <div class="form-group" id="remedyGroup">
                <label for="findRemedy">Dohoda o nápravě na místě / okamžité kompenzační opatření (<code>Activity_0xrjigo</code>)</label>
                <input type="text" id="findRemedy" placeholder="např. Okamžité uzamčení + oprava zámku do 48 h" />
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="submit" id="btnSaveFinding" class="btn btn-primary btn-sm">Zaevidovat nález a dohodnout nápravu na místě</button>
                <button type="button" id="btnAbortCritical" class="btn btn-danger btn-sm hidden">Ukončit audit – kritická neodstranitelná chyba (Event_0ri7zis)</button>
              </div>
            </form>
          </div>

          <!-- FOTODOKUMENTACE -->
          <div class="card mt-md" style="background:#fff;">
            <h4>Pořízení fotodokumentace <span class="trace-tag">FR-11</span> <span class="trace-tag">Activity_0edzldu</span></h4>
            <div class="form-row-2 mt-sm">
              <div class="form-group">
                <label for="photoCaption">Popis fotografie / kontrolovaného prvku</label>
                <input type="text" id="photoCaption" value="Stav vstupního perimetru a čtečky karet" />
              </div>
              <div class="form-group">
                <label for="photoFileInput">Nahrát vlastní snímek (volitelně)</label>
                <input type="file" id="photoFileInput" accept="image/*" />
              </div>
            </div>
            <div style="display:flex; gap:8px; margin-top:8px; flex-wrap:wrap;">
              <button type="button" id="btnAddSamplePhoto" class="btn btn-secondary btn-sm">+ Pořídit ukázkovou fotografii z terénu</button>
            </div>
          </div>

          <div class="mt-md" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <span class="muted">${allDone ? 'Všechny paralelní kontroly jsou dokončeny (Gateway_Join připraven).' : 'Dokončete všechny kroky ve větvi A i B pro uzavření inspekce.'}</span>
            <button class="btn btn-success" id="btnFinishInspection" ${!allDone ? 'disabled' : ''}>Ukončit inspekci a agregovat zjištění pro manažera (FR-12 / AC-04)</button>
          </div>
        </div>
      `;
    }

    // 8. QUALITY_REVIEW (FR-13, UC-03, AC-05)
    if (order.stav === 'QUALITY_REVIEW') {
      if (role !== 'manager') {
        return renderRoleMismatch('manager', 'Výstupní posouzení kvality a kompletnosti dokumentace (UC-03)', order);
      }
      return `
        <div class="task-panel">
          <div class="task-panel-header">
            <h3>Výstupní kontrola kvality a kompletnosti podkladů <span class="trace-tag">FR-13</span> <span class="trace-tag">UC-03</span> <span class="trace-tag">AC-05</span></h3>
          </div>
          <p>Níže v detailu zakázky vidíte agregovaný souhrn zjištění (<strong>${order.zjisteni.length}</strong>) a fotodokumentace (<strong>${order.fotodokumentace.length}</strong>). Rozhodněte na bráně <code>Gateway_1xd9mdi</code>:</p>
          <div class="form-group mt-sm">
            <label for="managerDefectsText">Sepsání nedostatků auditu (vyžadováno pouze při vrácení k dopracování – <code>Activity_1meigyi</code>)</label>
            <textarea id="managerDefectsText" rows="2" placeholder="např. Chybí fotodokumentace testu záložního napájení EZS a podpis dohody o nápravě."></textarea>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
            <button class="btn btn-success" id="btnQualityApprove">Ano – Podklady jsou kompletní (&rarr; Kompletace zprávy)</button>
            <button class="btn btn-warn" id="btnQualityReturn">Ne – Sepsat nedostatky a vrátit Vedoucímu auditorovi (AC-05)</button>
          </div>
        </div>
      `;
    }

    // 9. COMPILING_REPORT (FR-14, AC-06)
    if (order.stav === 'COMPILING_REPORT') {
      if (role !== 'manager') {
        return renderRoleMismatch('manager', 'Kompletace finální zprávy a uzavření auditu (FR-14 / AC-06)', order);
      }
      return `
        <div class="task-panel success-panel">
          <div class="task-panel-header">
            <h3>Kompletace finální zprávy z auditu <span class="trace-tag">FR-14</span> <span class="trace-tag">AC-06</span> <span class="trace-tag">Activity_1rlo1nl</span></h3>
          </div>
          <div class="form-group">
            <label for="finalSummaryInput">Závěrečné hodnocení Bezpečnostního manažera</label>
            <textarea id="finalSummaryInput" rows="2">Objekt splňuje požadavky fyzické bezpečnosti; případné dílčí provozní odchylky byly projednány a mají stanovenou nápravu na místě.</textarea>
          </div>
          <button class="btn btn-success mt-sm" id="btnGenerateFinalReport">Vygenerovat finální zprávu (PDF), zpřístupnit klientovi a uzavřít zakázku</button>
        </div>
      `;
    }

    // 10. CLOSED (Event_1b06kfx)
    if (order.stav === 'CLOSED') {
      return `
        <div class="task-panel success-panel">
          <div class="task-panel-header">
            <h3>Audit úspěšně předán a uzavřen <span class="trace-tag">FR-14</span> <span class="trace-tag">AC-06</span> <span class="trace-tag">Event_1b06kfx</span></h3>
          </div>
          <p>Finální zpráva z auditu byla vygenerována dne <strong>${escapeHtml(order.vystupniZprava?.vytvoreno_dne || '')}</strong> a zpřístupněna klientovi v klientském portálu.</p>
          <button class="btn btn-primary" id="btnOpenReportModal">Otevřít / Stáhnout finální zprávu (PDF)</button>
        </div>
      `;
    }

    // 11. CANCELLED
    return `
      <div class="task-panel danger-panel">
        <div class="task-panel-header">
          <h3>Zakázka byla ukončena jako zrušená <span class="trace-tag">${escapeHtml(STATE_META[order.stav].bpmn)}</span></h3>
        </div>
        <p>Proces skončil výjimečnou koncovou událostí: <strong>${escapeHtml(STATE_META[order.stav].label)}</strong>. Podrobnosti jsou zachyceny v neměnném auditním logu níže.</p>
      </div>
    `;
  }

  function renderOrderArtifacts(order) {
    let html = '';

    // Dokumentace klienta
    if (order.dokumentace.length > 0) {
      html += `
        <div class="mt-md">
          <h3>Dokumentace klienta v portálu (entita <code>DokumentaceKlienta</code>)</h3>
          <table class="data-table">
            <thead>
              <tr><th>Soubor</th><th>Typ dokumentu</th><th>Nahráno</th><th>Stav</th><th>Komentář</th></tr>
            </thead>
            <tbody>
              ${order.dokumentace.map(d => `
                <tr>
                  <td><strong>${escapeHtml(d.nazev_souboru)}</strong></td>
                  <td>${escapeHtml(d.typ_dokumentu)}</td>
                  <td>${escapeHtml(d.nahrano_dne)}</td>
                  <td><span class="badge ${d.stav_schvaleni === 'Schváleno' ? 'badge-success' : d.stav_schvaleni === 'K doplnění' ? 'badge-warn' : 'badge-info'}">${escapeHtml(d.stav_schvaleni)}</span></td>
                  <td>${escapeHtml(d.komentar_auditora || '–')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    // Harmonogram
    if (order.harmonogram) {
      html += `
        <div class="mt-md">
          <h3>Harmonogram inspekce (entita <code>HarmonogramInspekce</code>)</h3>
          <div class="meta-box mt-sm">
            <strong>${escapeHtml(order.harmonogram.datum_inspekce)} od ${escapeHtml(order.harmonogram.cas_zahajeni)}</strong> &ndash; ${escapeHtml(order.harmonogram.plan_kontrol)}
          </div>
        </div>
      `;
    }

    // Zjištění z inspekce
    if (order.zjisteni.length > 0) {
      html += `
        <div class="mt-md">
          <h3>Agregovaná zjištění a odchylky z inspekce (entita <code>ZjisteniInspekce</code>) <span class="trace-tag">FR-12</span></h3>
          <table class="data-table">
            <thead>
              <tr><th>Oblast</th><th>Kód / Skóre DMN</th><th>Závažnost</th><th>Popis odchylky</th><th>Dohoda o nápravě</th></tr>
            </thead>
            <tbody>
              ${order.zjisteni.map(f => {
                const cls = f.zavaznost === 'Kritická' ? 'sev-critical' : f.zavaznost === 'Vysoká' ? 'sev-high' : f.zavaznost === 'Střední' ? 'sev-medium' : 'sev-low';
                return `
                  <tr>
                    <td>${escapeHtml(f.oblast_kontroly)}</td>
                    <td><code>${escapeHtml(f.kod_rizika || 'Vlastní')}</code> (P=${f.pravdepodobnost}&times;D=${f.dopad} = <strong>${f.skore}</strong>)</td>
                    <td><span class="sev-badge ${cls}">${escapeHtml(f.zavaznost)}</span></td>
                    <td>${escapeHtml(f.popis)}</td>
                    <td>${escapeHtml(f.dohoda_o_naprave || 'Nelze vyřešit na místě')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    // Fotodokumentace
    if (order.fotodokumentace.length > 0) {
      html += `
        <div class="mt-md">
          <h3>Fotodokumentace (entita <code>Fotodokumentace</code>) <span class="trace-tag">FR-11</span></h3>
          <div class="photo-grid">
            ${order.fotodokumentace.map(p => `
              <div class="photo-card">
                <img src="${p.url_fotografie}" alt="${escapeHtml(p.popis)}" />
                <div class="photo-card-caption">
                  <strong>${escapeHtml(p.popis)}</strong><br/>
                  <span class="muted">${escapeHtml(p.porizeno_dne)}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // Nedostatky od manažera
    if (order.nedostatkyManazera.length > 0) {
      html += `
        <div class="mt-md">
          <h3>Dokument s nedostatky auditu (<code>DataObjectReference_0wl5vvr</code>)</h3>
          ${order.nedostatkyManazera.map((n, idx) => `
            <div class="meta-box mt-sm" style="border-color:#fcd34d; background:#fffbeb;">
              <strong>Revize #${idx + 1} (${escapeHtml(n.ts)}):</strong> ${escapeHtml(n.popis)}
              ${n.planOprav ? `<br/><span class="muted"><strong>Plán oprav Vedoucího auditora:</strong> ${escapeHtml(n.planOprav)}</span>` : ''}
            </div>
          `).join('')}
        </div>
      `;
    }

    return html;
  }

  function bindDynamicDetailEvents(order) {
    // Quick role switch buttons inside detail
    document.querySelectorAll('[data-switch-role]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeRole = btn.dataset.switchRole;
        saveState();
        renderAll();
      });
    });

    // Slot selection (UC-04)
    document.querySelectorAll('[data-choose-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const slot = order.slots.find(s => s.id === btn.dataset.chooseSlot);
        if (!slot) return;
        order.slots.forEach(s => { s.stav = s.id === slot.id ? 'Potvrzeno klientem' : 'Uvolněno'; });
        order.pozadovany_termin = slot.datum_od;
        order.stav = 'WAITING_RESERVED_DATE';
        appendLog(order, ROLE_LABELS.customer, STATE_META.WAITING_RESERVED_DATE.label, `Klient vybral náhradní termín ${slot.datum_od} – ${slot.datum_do}. Kapacita blokována.`, 'Event_0i7zn8y → Gateway_0wic1i2 (Ano)', 'success');
        saveState(`Vybrán slot ${slot.datum_od}`);
        renderAll();
        showToast(`Náhradní termín ${slot.datum_od} potvrzen.`, 'success');
      });
    });

    // Slot expiration (UC-04 Alt. A)
    const btnExpire = document.getElementById('btnExpireSlots');
    if (btnExpire) {
      btnExpire.addEventListener('click', () => {
        order.slots.forEach(s => { s.stav = 'Expirováno'; });
        order.stav = 'CANCELLED_CAPACITY';
        appendLog(order, 'Systém', STATE_META.CANCELLED_CAPACITY.label, 'Klient nevybral náhradní termín v platnosti nabídky. Zakázka zrušena.', 'Gateway_0wic1i2 (Ne) → End_Rejected', 'danger');
        saveState('Expirace nabídky termínů');
        renderAll();
        showToast('Zakázka byla zrušena z důvodu nevybrání náhradního termínu.', 'danger');
      });
    }

    // Advance reserved date timer (Event_0f7zuaw)
    const btnAdvance = document.getElementById('btnAdvanceReservedDate');
    if (btnAdvance) {
      btnAdvance.addEventListener('click', () => {
        assignTeamAndRequestDocs(order);
        saveState('Příchod rezervovaného termínu');
        renderAll();
        showToast('Tým přiřazen a klientovi odeslán odkaz do portálu.', 'success');
      });
    }

    // Upload single doc
    const formDocs = document.getElementById('formUploadDocs');
    if (formDocs) {
      formDocs.addEventListener('submit', e => {
        e.preventDefault();
        const type = document.getElementById('docTypeSelect').value;
        const name = document.getElementById('docFileName').value.trim();
        if (!name) return;
        order.dokumentace.push({
          id: 'doc-' + Date.now(),
          nazev_souboru: name,
          typ_dokumentu: type,
          stav_schvaleni: 'Nahráno',
          komentar_auditora: '',
          nahrano_dne: nowIso()
        });
        saveState(`Nahrán dokument ${name}`);
        renderAll();
        showToast(`Soubor ${name} přidán do portálu.`, 'info');
      });
    }

    // Upload all 3 sample docs
    const btnAllSample = document.getElementById('btnUploadAllSample');
    if (btnAllSample) {
      btnAllSample.addEventListener('click', () => {
        REQUIRED_DOC_TYPES.forEach((t, i) => {
          if (!order.dokumentace.some(d => d.typ_dokumentu === t && d.stav_schvaleni !== 'K doplnění')) {
            order.dokumentace.push({
              id: `doc-${Date.now()}-${i}`,
              nazev_souboru: `Povinna_priloha_${i + 1}.pdf`,
              typ_dokumentu: t,
              stav_schvaleni: 'Nahráno',
              komentar_auditora: '',
              nahrano_dne: nowIso()
            });
          }
        });
        saveState('Nahrány 3 povinné přílohy');
        renderAll();
        showToast('Všechny 3 povinné dokumenty připraveny k odeslání.', 'success');
      });
    }

    // Submit docs to auditor
    const btnSubmitDocs = document.getElementById('btnSubmitDocsToAuditor');
    if (btnSubmitDocs) {
      btnSubmitDocs.addEventListener('click', () => {
        order.stav = 'DOCS_REVIEW';
        appendLog(order, ROLE_LABELS.customer, STATE_META.DOCS_REVIEW.label, `Klient odeslal ${order.dokumentace.length} dokumentů ke kontrole v portálu.`, 'Catch_Docs → Activity_0uqh5bm', 'info');
        saveState('Odeslání dokumentace');
        renderAll();
        showToast('Dokumentace odeslána Auditorovi fyzické bezpečnosti.', 'success');
      });
    }

    // Approve docs (UC-01)
    const btnApproveDocs = document.getElementById('btnApproveDocs');
    if (btnApproveDocs) {
      btnApproveDocs.addEventListener('click', () => {
        const comment = (document.getElementById('auditorDocComment')?.value || '').trim();
        order.dokumentace.forEach(d => {
          d.stav_schvaleni = 'Schváleno';
          if (comment) d.komentar_auditora = comment;
        });
        order.stav = 'SCHEDULING_INSPECTION';
        appendLog(order, ROLE_LABELS.phys_auditor, STATE_META.SCHEDULING_INSPECTION.label, `Dokumentace schválena jako úplná a pravdivá.${comment ? ' Poznámka: ' + comment : ''}`, 'Gateway_DocsComplete (Ano) → Activity_1keyd7d', 'success');
        saveState('Schválení dokumentace');
        renderAll();
        showToast('Dokumentace schválena. Na řadě je Vedoucí auditor (harmonogram).', 'success');
      });
    }

    // Request supplement (UC-01 Alt. A)
    const btnReqSupp = document.getElementById('btnRequestSupplement');
    if (btnReqSupp) {
      btnReqSupp.addEventListener('click', () => {
        const comment = (document.getElementById('auditorDocComment')?.value || '').trim();
        if (!comment) {
          showToast('Zadejte prosím konkrétní výzvu k doplnění pro klienta.', 'warn');
          return;
        }
        order.supplementNote = comment;
        order.dokumentace.forEach(d => {
          if (d.stav_schvaleni !== 'Schváleno') {
            d.stav_schvaleni = 'K doplnění';
            d.komentar_auditora = comment;
          }
        });
        order.stav = 'DOCS_SUPPLEMENT_REQUESTED';
        appendLog(order, ROLE_LABELS.phys_auditor, STATE_META.DOCS_SUPPLEMENT_REQUESTED.label, `Odeslána přímá výzva v portálu k doplnění: "${comment}".`, 'Gateway_DocsComplete (Ne) → Activity_187tjk5', 'warn');
        saveState('Výzva k doplnění dokumentace');
        renderAll();
        showToast('Výzva k doplnění byla odeslána klientovi.', 'warn');
      });
    }

    // Cancel no docs (UC-01 Alt. B)
    const btnCancelDocs = document.getElementById('btnCancelNoDocs');
    if (btnCancelDocs) {
      btnCancelDocs.addEventListener('click', () => {
        order.stav = 'CANCELLED_DOCS';
        appendLog(order, ROLE_LABELS.phys_auditor, STATE_META.CANCELLED_DOCS.label, 'Audit zrušen z důvodu nedodání nebo nepravdivosti klientské dokumentace.', 'Event_0z9z4fb → Event_1scnq0c', 'danger');
        saveState('Zrušení pro nedodání dokumentace');
        renderAll();
        showToast('Zakázka byla zrušena (nedodání dokumentace).', 'danger');
      });
    }

    // Confirm corrections after manager return (Activity_0gia24k)
    const btnCorr = document.getElementById('btnConfirmCorrections');
    if (btnCorr) {
      btnCorr.addEventListener('click', () => {
        const plan = (document.getElementById('repairPlanInput')?.value || '').trim() || 'Doplnění chybějících zjištění a fotografií v rámci doplňkové inspekce.';
        if (order.nedostatkyManazera.length > 0) {
          order.nedostatkyManazera[order.nedostatkyManazera.length - 1].planOprav = plan;
        }
        order.stav = 'SCHEDULING_INSPECTION';
        order.inspekce = createEmptyInspection();
        appendLog(order, ROLE_LABELS.lead_auditor, STATE_META.SCHEDULING_INSPECTION.label, `Posouzeny nedostatky od manažera a určen plán oprav: "${plan}".`, 'Activity_0gia24k → Activity_1keyd7d', 'info');
        saveState('Určen plán oprav');
        renderAll();
        showToast('Plán oprav uložen. Upravte harmonogram inspekce.', 'info');
      });
    }

    // Save schedule (FR-07)
    const formSchedule = document.getElementById('formSchedule');
    if (formSchedule) {
      formSchedule.addEventListener('submit', e => {
        e.preventDefault();
        order.harmonogram = {
          datum_inspekce: document.getElementById('schedDate').value,
          cas_zahajeni: document.getElementById('schedTime').value,
          plan_kontrol: document.getElementById('schedPlan').value.trim()
        };
        order.stav = 'ONSITE_INSPECTION';
        appendLog(order, ROLE_LABELS.lead_auditor, STATE_META.ONSITE_INSPECTION.label, `Sestaven harmonogram na ${order.harmonogram.datum_inspekce} v ${order.harmonogram.cas_zahajeni}. Zahájena paralelní inspekce.`, 'Activity_1keyd7d → Gateway_Fork', 'success');
        saveState('Harmonogram sestaven');
        renderAll();
        showToast('Paralelní on-site inspekce zahájena.', 'success');
      });
    }

    // Parallel inspection step toggles
    document.querySelectorAll('[data-toggle-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.toggleStep;
        order.inspekce[key] = !order.inspekce[key];
        const names = {
          branchA_smernice: ['Kontrolovat dodržování směrnic', 'Activity_0aoawn5'],
          branchB_perimetr: ['Zkontrolovat perimetr a zábrany', 'Activity_10zxtj5'],
          branchB_systemy: ['Otestovat zabezpečovací systémy', 'Activity_1fdbk1i'],
          branchB_foto: ['Pořídit fotodokumentaci', 'Activity_0edzldu']
        };
        const [label, bpmn] = names[key];
        appendLog(order, ROLE_LABELS.lead_auditor, STATE_META.ONSITE_INSPECTION.label, `Krok "${label}" označen jako ${order.inspekce[key] ? 'dokončený' : 'rozpracovaný'}.`, bpmn, 'info');
        saveState(`Krok inspekce: ${label}`);
        renderAll();
      });
    });

    // DMN live calculation in on-site inspection
    const findPreset = document.getElementById('findRiskPreset');
    const findProb = document.getElementById('findProb');
    const findImpact = document.getElementById('findImpact');
    const findHard = document.getElementById('findHardCritical');
    const findDesc = document.getElementById('findDesc');
    const findRemedy = document.getElementById('findRemedy');
    const dmnPreview = document.getElementById('dmnLivePreview');
    const btnSaveFinding = document.getElementById('btnSaveFinding');
    const btnAbortCritical = document.getElementById('btnAbortCritical');

    function updateDmnPreview() {
      if (!dmnPreview) return;
      const res = evaluateRiskDMN(findProb.value, findImpact.value, findHard.checked);
      dmnPreview.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span><strong>DMN výsledek (${res.rule}):</strong> Skóre <code>S = ${findProb.value} &times; ${findImpact.value} = ${res.score}</code></span>
          <span class="sev-badge ${res.sevClass}">${res.severity}</span>
        </div>
        <div class="mt-sm"><strong>Řešitelné na místě (<code>Gateway_0ko9z71</code>):</strong> ${res.resolvableLabel}</div>
        <div class="muted">${res.recommendation}</div>
      `;

      if (res.resolvable === 'no') {
        btnSaveFinding.classList.add('hidden');
        btnAbortCritical.classList.remove('hidden');
      } else if (res.resolvable === 'conditional') {
        btnSaveFinding.classList.remove('hidden');
        btnAbortCritical.classList.remove('hidden');
        btnSaveFinding.textContent = 'Zaevidovat nález s okamžitým kompenzačním opatřením';
      } else {
        btnSaveFinding.classList.remove('hidden');
        btnAbortCritical.classList.add('hidden');
        btnSaveFinding.textContent = 'Zaevidovat nález a dohodnout nápravu na místě';
      }
    }

    if (findPreset) {
      findPreset.addEventListener('change', () => {
        const item = state.riskBook.find(r => r.id === findPreset.value);
        if (item) {
          findProb.value = item.defaultP;
          findImpact.value = item.defaultD;
          findHard.checked = !!item.hardCritical;
          if (!findDesc.value.trim()) findDesc.value = item.nazev;
          findRemedy.value = item.doporucena_naprava;
        }
        updateDmnPreview();
      });
      findProb.addEventListener('input', updateDmnPreview);
      findImpact.addEventListener('input', updateDmnPreview);
      findHard.addEventListener('change', updateDmnPreview);
      updateDmnPreview();
    }

    // Submit resolvable finding (Activity_0xrjigo)
    const formAddFinding = document.getElementById('formAddFinding');
    if (formAddFinding) {
      formAddFinding.addEventListener('submit', e => {
        e.preventDefault();
        const res = evaluateRiskDMN(findProb.value, findImpact.value, findHard.checked);
        if (res.resolvable === 'no') {
          showToast('Kritickou neodstranitelnou chybu nelze vyřešit na místě – ukončete audit červeným tlačítkem.', 'danger');
          return;
        }
        const remedy = findRemedy.value.trim();
        if ((res.resolvable === 'conditional' || res.rule === 'R2') && !remedy) {
          showToast('Pro střední/vysokou závažnost zadejte dohodu o nápravě nebo okamžité kompenzační opatření.', 'warn');
          return;
        }
        const preset = state.riskBook.find(r => r.id === findPreset.value);
        order.zjisteni.push({
          id: 'find-' + Date.now(),
          oblast_kontroly: document.getElementById('findArea').value,
          kod_rizika: preset ? preset.kod_rizika : 'Vlastní',
          popis: findDesc.value.trim(),
          je_odchylka: true,
          pravdepodobnost: Number(findProb.value),
          dopad: Number(findImpact.value),
          skore: res.score,
          zavaznost: res.severity,
          resitelne_na_miste: true,
          dohoda_o_naprave: remedy || 'Vyřešeno operativně na místě.'
        });
        appendLog(order, ROLE_LABELS.lead_auditor, STATE_META.ONSITE_INSPECTION.label, `Zaevidována odchylka (${res.severity}, S=${res.score}, ${res.rule}): "${findDesc.value.trim()}". Dohoda o nápravě: "${remedy || 'Operativně na místě'}".`, 'Activity_13lyc1y → Gateway_0ko9z71 (Ano) → Activity_0xrjigo', 'warn');
        saveState('Zaevidována odchylka na místě');
        renderAll();
        showToast(`Odchylka (${res.severity}, S=${res.score}) zaevidována, inspekce pokračuje.`, 'success');
      });
    }

    // Abort audit due to critical error (AC-03 / Event_0ri7zis)
    if (btnAbortCritical) {
      btnAbortCritical.addEventListener('click', () => {
        const res = evaluateRiskDMN(findProb.value, findImpact.value, findHard.checked);
        const preset = state.riskBook.find(r => r.id === findPreset.value);
        const desc = findDesc.value.trim() || (preset ? preset.nazev : 'Kritická neodstranitelná chyba zjištěna při inspekci');
        order.zjisteni.push({
          id: 'find-crit-' + Date.now(),
          oblast_kontroly: document.getElementById('findArea').value,
          kod_rizika: preset ? preset.kod_rizika : 'KRIT',
          popis: desc,
          je_odchylka: true,
          pravdepodobnost: Number(findProb.value),
          dopad: Number(findImpact.value),
          skore: res.score,
          zavaznost: 'Kritická',
          resitelne_na_miste: false,
          dohoda_o_naprave: 'Nelze vyřešit na místě – audit zrušen.'
        });
        order.stav = 'CANCELLED_CRITICAL';
        appendLog(order, ROLE_LABELS.lead_auditor, STATE_META.CANCELLED_CRITICAL.label, `Kritická neodstranitelná chyba (S=${res.score}, ${res.rule}): "${desc}". Zakázka jedním krokem ukončena jako zrušená.`, 'Gateway_0ko9z71 (Ne) → Event_0ri7zis', 'danger');
        saveState('Kritická chyba – audit zrušen');
        renderAll();
        showToast('Audit byl okamžitě zrušen z důvodu kritické neodstranitelné chyby (Event_0ri7zis).', 'danger');
      });
    }

    // Add photo (FR-11)
    const btnSamplePhoto = document.getElementById('btnAddSamplePhoto');
    const photoFileInput = document.getElementById('photoFileInput');
    if (btnSamplePhoto) {
      btnSamplePhoto.addEventListener('click', () => {
        const caption = (document.getElementById('photoCaption')?.value || '').trim() || 'Kontrolní snímek z terénu';
        const colors = ['#1e3a8a', '#0f766e', '#374151', '#7c2d12'];
        const color = colors[order.fotodokumentace.length % colors.length];
        order.fotodokumentace.push({
          id: 'ph-' + Date.now(),
          popis: caption,
          porizeno_dne: nowIso(),
          url_fotografie: createSamplePhotoDataUrl(caption.slice(0, 32), color)
        });
        appendLog(order, ROLE_LABELS.lead_auditor, STATE_META.ONSITE_INSPECTION.label, `Pořízena fotodokumentace: "${caption}".`, 'Activity_0edzldu', 'info');
        saveState('Přidána fotodokumentace');
        renderAll();
        showToast('Fotodokumentace uložena.', 'info');
      });
    }
    if (photoFileInput) {
      photoFileInput.addEventListener('change', () => {
        const file = photoFileInput.files && photoFileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const caption = (document.getElementById('photoCaption')?.value || '').trim() || file.name;
          order.fotodokumentace.push({
            id: 'ph-' + Date.now(),
            popis: caption,
            porizeno_dne: nowIso(),
            url_fotografie: reader.result
          });
          appendLog(order, ROLE_LABELS.lead_auditor, STATE_META.ONSITE_INSPECTION.label, `Nahrána fotografie ze zařízení: "${caption}".`, 'Activity_0edzldu', 'info');
          saveState('Nahrána fotografie');
          renderAll();
          showToast('Fotografie ze zařízení uložena.', 'success');
        };
        reader.readAsDataURL(file);
      });
    }

    // Finish on-site inspection (FR-12 / AC-04)
    const btnFinishIns = document.getElementById('btnFinishInspection');
    if (btnFinishIns) {
      btnFinishIns.addEventListener('click', () => {
        order.stav = 'QUALITY_REVIEW';
        appendLog(order, 'Systém', STATE_META.QUALITY_REVIEW.label, `Paralelní inspekce dokončena. Automaticky agregováno ${order.zjisteni.length} zjištění a ${order.fotodokumentace.length} fotografií do podkladu pro Bezpečnostního manažera.`, 'Gateway_Join → Activity_0wnath3 → Activity_1kq0ns7', 'success');
        saveState('Ukončena on-site inspekce');
        renderAll();
        showToast('Zjištění agregována a předána Bezpečnostnímu manažerovi k výstupní kontrole.', 'success');
      });
    }

    // Manager quality review (FR-13 / AC-05)
    const btnQualApprove = document.getElementById('btnQualityApprove');
    if (btnQualApprove) {
      btnQualApprove.addEventListener('click', () => {
        order.stav = 'COMPILING_REPORT';
        appendLog(order, ROLE_LABELS.manager, STATE_META.COMPILING_REPORT.label, 'Podklady z inspekce schváleny jako dostatečné a kompletní.', 'Activity_1kq0ns7 → Gateway_1xd9mdi (Ano)', 'success');
        saveState('Schválena kvalita podkladů');
        renderAll();
        showToast('Podklady schváleny. Můžete vygenerovat finální zprávu.', 'success');
      });
    }
    const btnQualReturn = document.getElementById('btnQualityReturn');
    if (btnQualReturn) {
      btnQualReturn.addEventListener('click', () => {
        const text = (document.getElementById('managerDefectsText')?.value || '').trim();
        if (!text) {
          showToast('Sepište prosím konkrétní nedostatky auditu před vrácením.', 'warn');
          return;
        }
        order.nedostatkyManazera.push({ ts: nowIso(), popis: text, planOprav: '' });
        order.stav = 'RETURNED_FOR_CORRECTION';
        appendLog(order, ROLE_LABELS.manager, STATE_META.RETURNED_FOR_CORRECTION.label, `Podklady označeny jako nekompletní. Sepsán Dokument s nedostatky auditu: "${text}".`, 'Gateway_1xd9mdi (Ne) → Activity_1meigyi', 'warn');
        saveState('Vráceno k dopracování');
        renderAll();
        showToast('Zakázka vrácena Vedoucímu auditorovi k dopracování (AC-05).', 'warn');
      });
    }

    // Generate Final Report (FR-14 / AC-06)
    const btnGenReport = document.getElementById('btnGenerateFinalReport');
    if (btnGenReport) {
      btnGenReport.addEventListener('click', () => {
        const summary = (document.getElementById('finalSummaryInput')?.value || '').trim();
        order.vystupniZprava = {
          id: 'rep-' + Date.now(),
          typ: 'Finální zpráva z auditu (PDF)',
          zaver: summary,
          vytvoreno_dne: nowIso()
        };
        order.stav = 'CLOSED';
        appendLog(order, ROLE_LABELS.manager, STATE_META.CLOSED.label, 'Finální zpráva z auditu vygenerována, zpřístupněna klientovi v portálu a zakázka uzavřena.', 'Activity_1rlo1nl → Event_1b06kfx', 'success');
        saveState('Vygenerována finální zpráva');
        renderAll();
        openFinalReportModal(order);
        showToast('Finální zpráva vygenerována a zakázka uzavřena (AC-06).', 'success');
      });
    }

    const btnOpenRep = document.getElementById('btnOpenReportModal');
    if (btnOpenRep) {
      btnOpenRep.addEventListener('click', () => openFinalReportModal(order));
    }
  }

  function openFinalReportModal(order) {
    const body = document.getElementById('finalReportBody');
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; border-bottom:2px solid #0f172a; padding-bottom:10px;">
        <div>
          <h2 style="margin:0;">FINÁLNÍ ZPRÁVA Z BEZPEČNOSTNÍHO AUDITU</h2>
          <p class="muted">Číslo zakázky: <strong>${escapeHtml(order.cislo_zakazky)}</strong> &bull; Vystaveno: ${escapeHtml(order.vystupniZprava?.vytvoreno_dne || nowIso())}</p>
        </div>
        <div style="text-align:right; font-size:12px;">
          <strong>Auditorská agentura</strong><br/>
          AuditFlow TO-BE Prototyp
        </div>
      </div>

      <h3>1. Identifikace klienta a zakázky</h3>
      <p>
        <strong>Klient:</strong> ${escapeHtml(order.klient.nazev_firmy)} (IČO: ${escapeHtml(order.klient.ico)})<br/>
        <strong>Kontaktní osoba:</strong> ${escapeHtml(order.klient.kontaktni_osoba)} (${escapeHtml(order.klient.email)})<br/>
        <strong>Rozsah auditu:</strong> ${escapeHtml(order.rozsah_auditu)}<br/>
        <strong>Termín inspekce:</strong> ${escapeHtml(order.harmonogram ? order.harmonogram.datum_inspekce : order.pozadovany_termin)}<br/>
        <strong>Auditorský tým:</strong> ${order.team ? `${escapeHtml(order.team.lead)}, ${escapeHtml(order.team.phys)}` : '–'}
      </p>

      <h3>2. Prověřená vstupní dokumentace klienta</h3>
      <ul>
        ${order.dokumentace.map(d => `<li><strong>${escapeHtml(d.nazev_souboru)}</strong> (${escapeHtml(d.typ_dokumentu)}) – ${escapeHtml(d.stav_schvaleni)}</li>`).join('') || '<li>Bez záznamů</li>'}
      </ul>

      <h3>3. Souhrn zjištění z on-site inspekce</h3>
      ${order.zjisteni.length === 0
        ? '<p>Při inspekci směrnic, perimetru a zabezpečovacích systémů nebyly shledány žádné odchylky.</p>'
        : `<table class="data-table">
            <thead><tr><th>Oblast</th><th>Závažnost (DMN)</th><th>Popis</th><th>Dohoda o nápravě</th></tr></thead>
            <tbody>
              ${order.zjisteni.map(f => `<tr><td>${escapeHtml(f.oblast_kontroly)}</td><td>${escapeHtml(f.zavaznost)} (S=${f.skore})</td><td>${escapeHtml(f.popis)}</td><td>${escapeHtml(f.dohoda_o_naprave)}</td></tr>`).join('')}
            </tbody>
          </table>`}

      <h3>4. Pořízená fotodokumentace</h3>
      ${order.fotodokumentace.length === 0
        ? '<p>Nebyla přiložena žádná fotodokumentace.</p>'
        : `<div class="photo-grid">${order.fotodokumentace.map(p => `<div class="photo-card"><img src="${p.url_fotografie}" alt=""/><div class="photo-card-caption">${escapeHtml(p.popis)}</div></div>`).join('')}</div>`}

      <h3>5. Závěrečné stanovisko Bezpečnostního manažera</h3>
      <p>${escapeHtml(order.vystupniZprava?.zaver || '')}</p>
    `;
    document.getElementById('modalFinalReport').classList.remove('hidden');
  }

  // --- RISK BOOK (NFR-06) ---
  function renderRiskBook() {
    const wrap = document.getElementById('riskBookTableWrap');
    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Kód</th>
            <th>Oblast</th>
            <th>Název rizika &amp; kritéria</th>
            <th>Výchozí DMN</th>
            <th>Doporučená náprava</th>
            <th>Akce</th>
          </tr>
        </thead>
        <tbody>
          ${state.riskBook.map(r => {
            const res = evaluateRiskDMN(r.defaultP, r.defaultD, r.hardCritical);
            return `
              <tr>
                <td><code>${escapeHtml(r.kod_rizika)}</code></td>
                <td>${escapeHtml(r.oblast)}</td>
                <td><strong>${escapeHtml(r.nazev)}</strong><br/><span class="muted">${escapeHtml(r.popis_kriterii)}</span></td>
                <td>
                  <span class="sev-badge ${res.sevClass}">${res.severity}</span><br/>
                  <span class="muted">P=${r.defaultP} &times; D=${r.defaultD} = ${res.score}${r.hardCritical ? ' (Vždy krit.)' : ''}</span>
                </td>
                <td>${escapeHtml(r.doporucena_naprava)}</td>
                <td>
                  <button class="btn btn-secondary btn-sm" data-edit-risk="${r.id}">Upravit</button>
                  <button class="btn btn-ghost btn-sm" data-del-risk="${r.id}" style="color:var(--danger);">Smazat</button>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;

    wrap.querySelectorAll('[data-edit-risk]').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = state.riskBook.find(x => x.id === btn.dataset.editRisk);
        if (!r) return;
        document.getElementById('riskEditId').value = r.id;
        document.getElementById('riskCode').value = r.kod_rizika;
        document.getElementById('riskArea').value = r.oblast;
        document.getElementById('riskName').value = r.nazev;
        document.getElementById('riskCriteria').value = r.popis_kriterii;
        document.getElementById('riskDefaultP').value = r.defaultP;
        document.getElementById('riskDefaultD').value = r.defaultD;
        document.getElementById('riskHardCritical').checked = !!r.hardCritical;
        document.getElementById('riskRemedy').value = r.doporucena_naprava;
        document.getElementById('modalRiskRule').classList.remove('hidden');
      });
    });

    wrap.querySelectorAll('[data-del-risk]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.riskBook = state.riskBook.filter(x => x.id !== btn.dataset.delRisk);
        saveState();
        renderRiskBook();
        showToast('Položka odstraněna z příručky rizik.', 'info');
      });
    });
  }

  // --- TRACEABILITY MATRIX ---
  function renderTraceability() {
    const rows = [
      ['FR-01', 'Start_Order, Start_Timer', 'Bezpečnostní manažer / Systém', 'Modal "+ Nová zakázka" s výběrem typu spuštění', 'Pokryto'],
      ['FR-02', 'Activity_0l2kt8m, Gateway_Capacity', 'Systém', 'Automatické ověření rozsahu a kapacit kalendáře + měření doby (< 2 s, NFR-04)', 'Pokryto'],
      ['FR-03 / AC-01', 'Activity_18tq86g, Event_0i7zn8y, Gateway_0wic1i2', 'Zákazník (UC-04)', 'Nabídka volných slotů, výběr náhradního termínu nebo expirace (End_Rejected)', 'Pokryto'],
      ['FR-04', 'Activity_1sx8s6m', 'Systém', 'Automatická alokace Vedoucího auditora a Auditora fyz. bezpečnosti', 'Pokryto'],
      ['FR-05 / NFR-01', 'Activity_0dsl2t0, Catch_Docs', 'Zákazník', 'Jednorázový přístupový token portálu + nahrání povinné dokumentace', 'Pokryto'],
      ['FR-06 / AC-02', 'Activity_0uqh5bm, Gateway_DocsComplete, Activity_187tjk5', 'Auditor fyz. bezpečnosti (UC-01)', 'Schválení dokumentace, výzva k doplnění nebo storno (Event_1scnq0c)', 'Pokryto'],
      ['FR-07', 'Activity_1keyd7d', 'Vedoucí auditor', 'Formulář harmonogramu inspekce před zahájením paralelního běhu', 'Pokryto'],
      ['FR-08 / NFR-02', 'Gateway_Fork, Activity_0aoawn5, Activity_10zxtj5, Activity_1fdbk1i', 'Vedoucí auditor (UC-02)', 'Responzivní paralelní kontrolní formulář (větev směrnic + větev perimetr/EZS)', 'Pokryto'],
      ['FR-09 / NFR-06', 'Activity_13lyc1y, DataObjectReference_0wteqr0', 'Vedoucí auditor / Manažer', 'DMN Příručka rizik (P×D, hranice S=6/12/13/20) s administrací bez zásahu do kódu', 'Pokryto'],
      ['FR-10 / AC-03', 'Gateway_0ko9z71, Activity_0xrjigo, Event_0ri7zis', 'Vedoucí auditor', 'Dohoda o nápravě na místě nebo jedním klikem zrušení auditu u kritické chyby', 'Pokryto'],
      ['FR-11', 'Activity_0edzldu', 'Vedoucí auditor', 'Nahrání vlastní fotky nebo rychlý terénní snímek přiřazený k zakázce', 'Pokryto'],
      ['FR-12 / AC-04', 'Gateway_Join, Activity_0wnath3', 'Systém / Vedoucí auditor', 'Automatická agregace zjištění a fotografií pro výstupní kontrolu manažera', 'Pokryto'],
      ['FR-13 / AC-05', 'Activity_1kq0ns7, Gateway_1xd9mdi, Activity_1meigyi, Activity_0gia24k', 'Bezpečnostní manažer / Vedoucí (UC-03)', 'Výstupní kontrola, sepsání nedostatků a návrat k úpravě harmonogramu', 'Pokryto'],
      ['FR-14 / AC-06', 'Activity_1rlo1nl, Event_1b06kfx', 'Bezpečnostní manažer / Zákazník', 'Vygenerování finální zprávy (náhled + tisk do PDF), zpřístupnění a uzavření', 'Pokryto'],
      ['NFR-03 / NFR-05', 'Průřezově napříč procesem', 'Všechny role', 'Přepínač Offline režimu s lokální mezipamětí + neměnný časový auditní log', 'Pokryto']
    ];

    document.getElementById('traceabilityContent').innerHTML = `
      <table class="data-table mt-sm">
        <thead>
          <tr><th>Požadavek Ú5</th><th>Prvky TO-BE (BPMN ID)</th><th>Role</th><th>Implementace v prototypu</th><th>Stav</th></tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td><strong>${r[0]}</strong></td>
              <td><code>${r[1]}</code></td>
              <td>${r[2]}</td>
              <td>${r[3]}</td>
              <td><span class="badge badge-success">${r[4]}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // --- GLOBAL EVENT BINDINGS ---
  function initEvents() {
    // Role switcher
    document.getElementById('roleSwitcher').addEventListener('click', e => {
      const btn = e.target.closest('.role-pill');
      if (!btn) return;
      state.activeRole = btn.dataset.role;
      saveState();
      renderAll();
    });

    // View tabs
    document.querySelectorAll('.view-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        state.activeView = tab.dataset.view;
        saveState();
        renderAll();
      });
    });

    // Order selection
    document.getElementById('orderList').addEventListener('click', e => {
      const item = e.target.closest('[data-select-order]');
      if (!item) return;
      state.selectedOrderId = item.dataset.selectOrder;
      saveState();
      renderAll();
    });

    // Filter
    document.getElementById('statusFilter').addEventListener('change', renderOrderList);

    // Offline toggle (NFR-03)
    document.getElementById('offlineToggle').addEventListener('change', e => {
      state.offlineMode = e.target.checked;
      if (!state.offlineMode && state.offlineQueue.length > 0) {
        const count = state.offlineQueue.length;
        state.offlineQueue = [];
        showToast(`Synchronizováno ${count} offline záznamů z mezipaměti (NFR-03).`, 'success');
      } else if (state.offlineMode) {
        showToast('Offline režim zapnut – terénní změny se ukládají do lokální mezipaměti.', 'warn');
      }
      saveState();
      renderOrderDetail();
    });

    // Reset demo
    document.getElementById('btnResetDemo').addEventListener('click', () => {
      state = createDefaultState();
      saveState();
      renderAll();
      showToast('Výchozí testovací zakázky a příručka rizik byly obnoveny.', 'info');
    });

    // New order modal
    document.getElementById('btnOpenNewOrder').addEventListener('click', () => {
      document.getElementById('modalNewOrder').classList.remove('hidden');
    });

    document.getElementById('formNewOrder').addEventListener('submit', e => {
      e.preventDefault();
      const ord = createOrder({
        triggerType: document.getElementById('newTriggerType').value,
        clientName: document.getElementById('newClientName').value.trim(),
        ico: document.getElementById('newClientIco').value.trim(),
        contact: document.getElementById('newClientContact').value.trim(),
        email: document.getElementById('newClientEmail').value.trim(),
        scope: document.getElementById('newAuditScope').value,
        requestedDate: document.getElementById('newRequestedDate').value
      });
      document.getElementById('modalNewOrder').classList.add('hidden');
      e.target.reset();
      document.getElementById('newRequestedDate').value = '2026-12-18';
      renderAll();
      showToast(
        ord.kapacity_dostupne
          ? `Zakázka ${ord.cislo_zakazky} založena – kapacity dostupné, tým přiřazen.`
          : `Zakázka ${ord.cislo_zakazky} založena – termín obsazen, klientovi nabídnuty volné sloty.`,
        ord.kapacity_dostupne ? 'success' : 'warn'
      );
    });

    // Risk book modal (NFR-06)
    document.getElementById('btnAddRiskRule').addEventListener('click', () => {
      document.getElementById('formRiskRule').reset();
      document.getElementById('riskEditId').value = '';
      document.getElementById('modalRiskRule').classList.remove('hidden');
    });

    document.getElementById('formRiskRule').addEventListener('submit', e => {
      e.preventDefault();
      const editId = document.getElementById('riskEditId').value;
      const item = {
        id: editId || ('r-' + Date.now()),
        kod_rizika: document.getElementById('riskCode').value.trim(),
        oblast: document.getElementById('riskArea').value,
        nazev: document.getElementById('riskName').value.trim(),
        popis_kriterii: document.getElementById('riskCriteria').value.trim(),
        defaultP: Number(document.getElementById('riskDefaultP').value),
        defaultD: Number(document.getElementById('riskDefaultD').value),
        hardCritical: document.getElementById('riskHardCritical').checked,
        doporucena_naprava: document.getElementById('riskRemedy').value.trim()
      };
      if (editId) {
        const idx = state.riskBook.findIndex(x => x.id === editId);
        if (idx >= 0) state.riskBook[idx] = item;
      } else {
        state.riskBook.push(item);
      }
      document.getElementById('modalRiskRule').classList.add('hidden');
      saveState();
      renderAll();
      showToast(`Položka ${item.kod_rizika} uložena do příručky rizik.`, 'success');
    });

    // Scenario buttons
    document.querySelectorAll('[data-scenario]').forEach(btn => {
      btn.addEventListener('click', () => spawnScenario(btn.dataset.scenario));
    });

    // Print final report
    document.getElementById('btnPrintReport').addEventListener('click', () => window.print());

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.closeModal).classList.add('hidden');
      });
    });
  }

  // Expose helper for automated verification tests
  window.__auditflow = {
    evaluateRiskDMN,
    getState: () => state,
    spawnScenario
  };

  initEvents();
  renderAll();
})();
