/* Account, exchange, and session updates for Gizbit Network. */
(function () {
  const ARCHIVE_SHOW = "gizbit-show-archived";
  const RECEIPT_KEY = "gizbit-receipt-no";
  let showArchived = localStorage.getItem(ARCHIVE_SHOW) === "1";
  let archiveMode = false;
  let exchangeSignFilter = "any";
  let compareOtherId = "";
  let viewingExchangeId = "";
  let calendarMonth = new Date();
  let copyAmount = "";
  let statementPane = "period";
  let guestFoldReady = false;

  function mountKindPicker(root, value, onPick) {
    if (!root || typeof mountPicker !== "function") return;
    mountPicker(root, [
      { value: "guest", label: "Guest" },
      { value: "regular", label: "Regular" },
    ], value === "regular" ? "regular" : "guest", onPick);
  }

  function paintPassRules() {
    const password = String($("acc-pass")?.value || "");
    const rules = {
      length: password.length >= 8,
      digit: /\d/.test(password),
      short: password.length > 0 && password.length < 20,
    };
    $("pass-rules")?.querySelectorAll("[data-rule]").forEach((row) => {
      row.classList.toggle("is-met", Boolean(rules[row.dataset.rule]));
    });
  }

  function mountTextSizePicker() {
    const select = $("set-text-size");
    if (!select || $("set-text-size-pick")) return;
    const root = document.createElement("div");
    root.id = "set-text-size-pick";
    root.className = "picker";
    select.hidden = true;
    select.after(root);
    const paint = () => mountPicker(root, [
      { value: "normal", label: "Normal" },
      { value: "large", label: "Large" },
      { value: "xlarge", label: "Extra large" },
    ], select.value || "normal", (value) => {
      select.value = value;
      select.dispatchEvent(new Event("change"));
    });
    paint();
  }

  function bindStatementSlider() {
    const slider = $("statement-range-slider");
    if (!slider || slider.dataset.bound) return;
    slider.dataset.bound = "1";
    slider.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", () => {
        statementPane = button.dataset.pane === "all" ? "all" : "period";
        paintStatementChoice();
      });
    });
  }

  function paintStatementChoice() {
    const slider = $("statement-range-slider");
    if (slider) {
      slider.dataset.pane = statementPane;
      slider.querySelectorAll("button").forEach((button) => {
        button.setAttribute("aria-selected", button.dataset.pane === statementPane ? "true" : "false");
      });
    }
    if ($("statement-period-fields")) $("statement-period-fields").hidden = statementPane === "all";
    if (statementPane === "all" && typeof window.setStatementRange === "function") window.setStatementRange("", "");
    else if (typeof applyStatementRange === "function") applyStatementRange();
    if (typeof paintStatementPage === "function") paintStatementPage();
  }

  function passwordProblem(password) {
    const text = String(password || "");
    if (text.length < 8) return "Use at least 8 characters.";
    if (text.length >= 20) return "Use fewer than 20 characters.";
    if (!/\d/.test(text)) return "Include a number.";
    return "";
  }

  function cleanPlace(value) {
    return String(value || "").trim().slice(0, 40);
  }

  function cleanPhotos(value) {
    return (Array.isArray(value) ? value : []).filter((src) => /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(src || "")) && String(src).length < 90000).slice(0, 8);
  }

  function nextAccountNo() {
    let max = 1000;
    state.accounts.forEach((account) => {
      const n = Number(account.no);
      if (Number.isFinite(n) && n > max) max = n;
    });
    return max + 1;
  }

  function nextReceipt() {
    const n = Math.max(1, Number(localStorage.getItem(RECEIPT_KEY) || "1") || 1);
    localStorage.setItem(RECEIPT_KEY, String(n + 1));
    return n;
  }

  function stampReceipt(item) {
    if (!item || item.receipt) return;
    if (!item.status || item.status === "pending" || item.status === "denied") return;
    item.receipt = nextReceipt();
  }
  void nextReceipt;

  function noteNeeded(amount, fromId, toId, memo) {
    const floor = moneyText(state.settings.noteAmount, false) || "0";
    if (!floor || floor === "0") return false;
    if (BigInt(amount || "0") <= BigInt(floor)) return false;
    const gov = state.settings.taxAccountId;
    const casino = state.settings.gamingAccountId;
    const text = String(memo || "");
    if (text === "Casino cash in" || text === "Chips" || text === "Casino cash out") return false;
    if (fromId && (fromId === gov || fromId === casino)) return false;
    if (toId && (toId === gov || toId === casino)) return false;
    return true;
  }

  function knownPlaces() {
    const places = [];
    const add = (place) => {
      const text = cleanPlace(place);
      if (text && !places.includes(text)) places.push(text);
    };
    add(state.settings.defaultPlace);
    sessions.forEach((item) => add(item.place));
    if (sessionLive) add(sessionLive.place);
    return places;
  }

  function sessionRecord(id) {
    return sessionById(id);
  }

  function restoreSessionExtras(record, raw) {
    if (!record || !raw) return record;
    record.place = cleanPlace(raw.place);
    record.photos = cleanPhotos(raw.photos);
    record.late = cleanIdList(raw.late, 40);
    record.leftEarly = cleanIdList(raw.leftEarly, 40);
    return record;
  }

  const baseSanitize = sanitize;
  sanitize = function (account) {
    const clean = baseSanitize(account);
    if (!clean) return null;
    const no = Number(account.no);
    if (Number.isFinite(no) && no > 0) clean.no = Math.round(no);
    clean.kind = account.kind === "guest" ? "guest" : "regular";
    if (account.archived) clean.archived = true;
    const login = Number(account.lastLogin);
    if (Number.isFinite(login) && login > 0) clean.lastLogin = login;
    if (account.mustChange) clean.mustChange = true;
    const high = signedMoney(account.balHigh);
    const low = signedMoney(account.balLow);
    clean.balHigh = high == null ? clean.bal : high;
    clean.balLow = low == null ? clean.bal : low;
    if (BigInt(clean.bal) > BigInt(clean.balHigh)) clean.balHigh = clean.bal;
    if (BigInt(clean.bal) < BigInt(clean.balLow)) clean.balLow = clean.bal;
    return clean;
  };

  function extraSettings(value) {
    return {
      noteAmount: moneyText(value?.noteAmount, false) || "0",
      defaultPlace: cleanPlace(value?.defaultPlace),
      streaksOn: value?.streaksOn !== false,
      signScoreMin: (() => {
        const n = Math.round(Number(value?.signScoreMin));
        return Number.isFinite(n) ? Math.max(40, Math.min(100, n)) : 70;
      })(),
    };
  }
  const baseNormalize = normalizeSettings;
  normalizeSettings = function (value) {
    return { ...baseNormalize(value), ...extraSettings(value) };
  };
  const baseDefault = defaultSettings;
  defaultSettings = function () {
    return { ...baseDefault(), ...extraSettings({}) };
  };
  state.settings = normalizeSettings(state.settings);
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE) || "");
    if (stored && Array.isArray(stored.accounts)) {
      state.accounts = state.accounts.map((account) => {
        const raw = stored.accounts.find((item) => item && item.id === account.id) || account;
        return sanitize({ ...account, ...raw, ph: account.ph, pw: account.pw || raw.pw }) || account;
      });
    }
    if (stored && stored.settings) state.settings = normalizeSettings(stored.settings);
  } catch { /* Keep the accounts already loaded. */ }

  const baseLoadSession = loadSession;
  loadSession = function () {
    const live = baseLoadSession();
    if (!live) return null;
    try {
      restoreSessionExtras(live, JSON.parse(localStorage.getItem(SESSION) || "null"));
    } catch { /* The live session still opens. */ }
    return live;
  };
  if (sessionLive) {
    try { restoreSessionExtras(sessionLive, JSON.parse(localStorage.getItem(SESSION) || "null")); } catch { /* Keep the open session. */ }
  }
  sessions.forEach((item) => restoreSessionExtras(item, item));

  const baseLedger = ledgerPayload;
  ledgerPayload = function (applied, answered) {
    const payload = baseLedger(applied, answered);
    payload.accounts = state.accounts.map((account) => {
      const row = (payload.accounts || []).find((item) => item.id === account.id) || {
        id: account.id, name: account.name, type: account.type, bal: account.bal, ph: account.ph,
      };
      row.mustChange = account.mustChange === true;
      row.kind = account.kind === "guest" ? "guest" : "regular";
      row.no = account.no || 0;
      if (account.archived) row.archived = true;
      return row;
    });
    payload.settings = state.settings;
    payload.signScoreMin = signScoreFloor();
    payload.signs = {};
    state.accounts.forEach((account) => {
      const samples = usual[account.id] && Array.isArray(usual[account.id].samples) ? usual[account.id].samples.slice(-5) : [];
      if (samples.length) payload.signs[account.id] = samples;
    });
    payload.requests = (payload.requests || []).map((row) => {
      const item = requests.find((entry) => entry.id === row.id);
      if (!item) return row;
      if (item.signScore != null) row.signScore = item.signScore;
      if (item.counter) row.counter = item.counter;
      if (item.counterStatus) row.counterStatus = item.counterStatus;
      return row;
    });
    return payload;
  };

  function signScoreFloor() {
    const n = Math.round(Number(state.settings.signScoreMin));
    if (!Number.isFinite(n)) return 70;
    return Math.max(40, Math.min(100, n));
  }

  const baseSave = saveAccounts;
  saveAccounts = function () {
    state.accounts.forEach((account) => {
      if (!account.no) account.no = nextAccountNo();
      if (account.kind !== "guest") account.kind = "regular";
      const bal = signedMoney(account.bal) || "0";
      if (account.balHigh == null || BigInt(bal) > BigInt(account.balHigh)) account.balHigh = bal;
      if (account.balLow == null || BigInt(bal) < BigInt(account.balLow)) account.balLow = bal;
    });
    baseSave();
  };

  billLoans = function () {};
  loans.splice(0, loans.length);
  contracts.splice(0, contracts.length);
  try {
    localStorage.setItem(LOANS, "[]");
    localStorage.setItem(CONTRACTS, "[]");
  } catch { /* Storage may be blocked. */ }

  function ensureAccounts() {
    let changed = false;
    state.accounts.forEach((account) => {
      const clean = sanitize(account);
      if (!clean) return;
      if (!account.no) { account.no = nextAccountNo(); changed = true; }
      if (account.kind !== "guest" && account.kind !== "regular") { account.kind = "regular"; changed = true; }
      if (account.balHigh == null) { account.balHigh = account.bal; changed = true; }
      if (account.balLow == null) { account.balLow = account.bal; changed = true; }
    });
    if (changed) saveAccounts();
  }

  function expirePending() {
    const limit = Date.now() - 3 * 24 * 60 * 60 * 1000;
    let changed = false;
    requests.forEach((item) => {
      if (item.status !== "pending") return;
      if (Number(item.ts) > limit) return;
      item.status = "denied";
      item.applied = "";
      changed = true;
      publishReject(item.id, "This exchange expired after 3 days.");
    });
    if (changed) saveRequests();
  }

  let casinoCashInk = [];

  function mountCasinoCashIn() {
    if (!$("casino-cash-page")) {
      const page = document.createElement("section");
      page.id = "casino-cash-page";
      page.className = "side-page";
      page.setAttribute("aria-hidden", "true");
      page.innerHTML = `<div class="archive-head"><button type="button" id="casino-cash-back" class="side-back">Back</button><h1>Cash in</h1></div><div class="archive-body"><div class="field"><span>Account</span><div id="casino-cash-account" class="picker" data-value=""></div></div><label class="field"><span>Amount</span><input id="casino-cash-amount" inputmode="numeric" autocomplete="off" placeholder="Type an amount" /></label><p id="casino-cash-terms" class="quiet"></p><label class="agree"><input id="casino-cash-agree" type="checkbox" /> <span>I agree to the terms and conditions</span></label><div class="sign-block"><div class="sign-head"><p class="field"><span>Signature of the account cashing in</span></p><button type="button" id="casino-cash-clear" class="pad-clear" aria-label="Clear signature">×</button></div><canvas id="casino-cash-sign" class="sign-view"></canvas></div><p id="casino-cash-error" class="error" role="status"></p><button type="button" id="casino-cash-go" class="btn">Cash in</button></div>`;
      document.querySelector(".app")?.append(page);
      $("casino-cash-back").addEventListener("click", () => {
        setSide("casino-cash-page", false);
        paintFabs();
      });
      $("casino-cash-clear").addEventListener("click", () => {
        casinoCashInk.splice(0, casinoCashInk.length);
        drawSignature($("casino-cash-sign"), casinoCashInk);
      });
      $("casino-cash-go").addEventListener("click", runCasinoCashIn);
      bindSignPad($("casino-cash-sign"), casinoCashInk, () => drawSignature($("casino-cash-sign"), casinoCashInk));
    }
    const button = $("casino-add");
    if (button && !button.dataset.bound) {
      button.dataset.bound = "1";
      button.addEventListener("click", openCasinoCashIn);
    }
  }

  function openCasinoCashIn() {
    casinoCashInk.splice(0, casinoCashInk.length);
    if ($("casino-cash-amount")) $("casino-cash-amount").value = "";
    if ($("casino-cash-agree")) $("casino-cash-agree").checked = false;
    if ($("casino-cash-error")) $("casino-cash-error").textContent = "";
    if ($("casino-cash-terms")) $("casino-cash-terms").textContent = state.settings.gameTerms || "";
    const root = $("casino-cash-account");
    if (root && typeof mountPicker === "function") {
      const choices = [{ value: "", label: "Choose an account" }];
      state.accounts.filter((account) => !account.archived && !account.closed).forEach((account) => {
        choices.push({ value: account.id, label: account.name });
      });
      mountPicker(root, choices, "");
    }
    setSide("casino-cash-page", true);
    paintFabs();
    const pad = $("casino-cash-sign");
    if (pad) requestAnimationFrame(() => drawSignature(pad, casinoCashInk));
  }

  function runCasinoCashIn() {
    const error = $("casino-cash-error");
    if (error) error.textContent = "";
    const account = state.accounts.find((item) => item.id === ($("casino-cash-account")?.dataset.value || ""));
    const amount = parseAmount($("casino-cash-amount")?.value || "");
    const sink = state.accounts.find((item) => item.id === state.settings.gamingAccountId);
    if (!account) {
      if (error) error.textContent = "Choose an account.";
      return;
    }
    if (account.closed || (state.settings.frozenAccounts || []).includes(account.id)) {
      if (error) error.textContent = account.closed ? "That account is closed." : "That account is frozen.";
      return;
    }
    if (!sink) {
      if (error) error.textContent = "Choose the gaming account in Settings.";
      return;
    }
    if (sink.id === account.id) {
      if (error) error.textContent = "Choose a different account for gaming cash.";
      return;
    }
    if (amount == null) {
      if (error) error.textContent = "Enter a whole number of gizbits.";
      return;
    }
    if (BigInt(account.bal) < BigInt(amount)) {
      if (error) error.textContent = "Not enough gizbits.";
      return;
    }
    if (!$("casino-cash-agree")?.checked) {
      if (error) error.textContent = "Agree to the terms first.";
      return;
    }
    const sign = cleanSign(casinoCashInk);
    if (!sign.length) {
      if (error) error.textContent = "The account cashing in must sign.";
      return;
    }
    const id = uid();
    plays.unshift({
      id,
      accountId: account.id,
      name: account.name,
      amount,
      cashOut: "",
      status: "review",
      sign,
      session: typeof currentSessionLabel === "function" ? currentSessionLabel() : "",
      ts: Date.now(),
    });
    plays.splice(40);
    savePlays();
    disburseChips(id);
    setSide("casino-cash-page", false);
    paintFabs();
  }

  function mountUi() {
    const trash = $("account-trash");
    if (trash) {
      trash.setAttribute("aria-label", "Archive accounts");
      trash.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16v3H4zM6 10h12v9H6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 14h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
      trash.replaceWith(trash.cloneNode(true));
      const archiveBtn = $("account-trash");
      let holdTimer = 0;
      let held = false;
      const startHold = () => {
        held = false;
        holdTimer = window.setTimeout(() => {
          held = true;
          showArchived = !showArchived;
          localStorage.setItem(ARCHIVE_SHOW, showArchived ? "1" : "0");
          renderRows();
          toast(showArchived ? "Archived accounts are showing." : "Archived accounts are hidden.");
        }, 550);
      };
      const endHold = () => window.clearTimeout(holdTimer);
      archiveBtn.addEventListener("pointerdown", startHold);
      archiveBtn.addEventListener("pointerup", endHold);
      archiveBtn.addEventListener("pointercancel", endHold);
      archiveBtn.addEventListener("pointerleave", endHold);
      archiveBtn.addEventListener("click", (event) => {
        if (held) {
          event.preventDefault();
          held = false;
          return;
        }
        archiveMode = !archiveMode;
        showAccountTrash = false;
        renderRows();
      });
    }
    mountKindPicker($("acc-kind"), "guest");
    $("acc-pass")?.addEventListener("input", paintPassRules);
    paintPassRules();
    const passLine = document.querySelector("#pass-sheet .pass-line");
    if (passLine && !$("pass-force")) {
      const force = document.createElement("button");
      force.type = "button";
      force.id = "pass-force";
      force.className = "icon-btn pass-force";
      force.setAttribute("aria-label", "Ask them to change this password next time they log in");
      force.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20l4.5-1.2L19 8.3 15.7 5 5.2 15.5 4 20z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M18 3l.6 1.6L20 5l-1.4.5L18 7l-.6-1.5L16 5l1.4-.4zM21 8l.4 1 1 .3-1 .4-.4 1-.4-1-1-.4 1-.3z" fill="currentColor"/></svg>`;
      passLine.append(force);
      force.addEventListener("click", () => {
        const account = state.accounts.find((item) => item.id === passEditId);
        if (!account) return;
        account.mustChange = true;
        saveAccounts();
        publishLedger([]).catch(() => {});
        toast("They must change this password the next time they log in.");
      });
    }
    const tools = $("account-tools");
    if (tools && !$("account-card-print")) {
      tools.innerHTML = `
        <button type="button" id="account-card-print" class="icon-btn account-tool-btn" aria-label="Print account card"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 8V4h10v4M7 16H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6H7z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>
        <button type="button" id="account-start-exchange" class="icon-btn account-tool-btn" aria-label="Start exchange"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 7h10M14 4l3 3-3 3M17 17H7M10 14l-3 3 3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <button type="button" id="account-day-statement" class="icon-btn account-tool-btn" aria-label="Statement for today"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M14 3v5h5M9 13h6M9 17h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>`;
      [$("account-view-pass"), $("account-view-transfers")].forEach((button) => {
        if (button) {
          button.hidden = false;
          tools.append(button);
        }
      });
      $("account-card-print").addEventListener("click", printAccountCard);
      $("account-start-exchange").addEventListener("click", () => {
        openNetworkExchange();
        if ($("network-from")) $("network-from").dataset.value = viewingAccountId;
        paintNetworkExchange();
      });
      $("account-day-statement").addEventListener("click", () => {
        const today = new Date();
        const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
        statementPane = "period";
        if (typeof window.setStatementRange === "function") window.setStatementRange(iso, iso);
        openAccountStatement();
        if ($("statement-from")) $("statement-from").value = showDay(iso);
        if ($("statement-to")) $("statement-to").value = showDay(iso);
        paintStatementChoice();
      });
    }
    const exchangeBody = $("network-exchange")?.querySelector(".archive-body");
    if (exchangeBody && !$("network-note")) {
      const field = document.createElement("label");
      field.className = "field";
      field.innerHTML = `<span>Note</span><input id="network-note" maxlength="40" autocomplete="off" placeholder="Required above the note amount" />`;
      $("network-amount")?.closest("label")?.after(field);
    }
    const taxes = $("set-taxes")?.querySelector(".archive-body");
    if (taxes && !$("note-amount")) {
      taxes.insertAdjacentHTML("beforeend", `
        <label class="field"><span>Note required above (₲)</span><input id="note-amount" inputmode="numeric" autocomplete="off" placeholder="0 turns this off" /></label>
        <label class="field"><span>Default session place</span><input id="default-place" maxlength="40" autocomplete="off" /></label>
        <label class="hide-auto"><input id="streaks-on" type="checkbox" /> Show attendance streaks</label>
        <button type="button" id="limits-save" class="btn">Save these settings</button>`);
      $("limits-save").addEventListener("click", () => {
        state.settings.noteAmount = moneyText($("note-amount").value, false) || "0";
        state.settings.defaultPlace = cleanPlace($("default-place").value);
        state.settings.streaksOn = $("streaks-on").checked;
        saveAccounts();
        applyDefaultPlaces();
        publishLedger([]).catch(() => {});
        toast("Settings saved");
      });
    }
    const startBtn = $("attend-start");
    if (startBtn && !startBtn.dataset.placeBound) {
      const fresh = startBtn.cloneNode(true);
      startBtn.replaceWith(fresh);
      fresh.dataset.placeBound = "1";
      fresh.addEventListener("click", startSession);
    }
    const attend = $("session-attend")?.querySelector(".attend-body");
    if (attend && !$("session-place")) {
      const field = document.createElement("label");
      field.className = "field";
      field.innerHTML = `<span>Place</span><input id="session-place" list="session-places" maxlength="40" autocomplete="off" /><datalist id="session-places"></datalist>`;
      $("attend-rows")?.before(field);
    }
    const sessionHead = $("sessions")?.querySelector(".head-tools");
    if (sessionHead && !$("session-calendar-go")) {
      const cal = document.createElement("button");
      cal.type = "button";
      cal.id = "session-calendar-go";
      cal.className = "icon-btn head-filter";
      cal.setAttribute("aria-label", "Session calendar");
      cal.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 3v4M16 3v4M4 10h16" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
      sessionHead.prepend(cal);
      cal.addEventListener("click", openCalendar);
    }
    const sessionBody = $("session-view")?.querySelector(".archive-body");
    if (sessionBody && !$("session-extra")) {
      const extra = document.createElement("div");
      extra.id = "session-extra";
      extra.className = "session-extra";
      $("session-exchanges-go")?.before(extra);
    }
    if (!$("exchange-detail")) {
      const page = document.createElement("section");
      page.id = "exchange-detail";
      page.className = "side-page";
      page.setAttribute("aria-hidden", "true");
      page.innerHTML = `<div class="archive-head"><button type="button" id="exchange-detail-back" class="side-back">Back</button><h1>Exchange</h1></div><div class="archive-body" id="exchange-detail-body"></div>`;
      document.querySelector(".app")?.append(page);
      $("exchange-detail-back").addEventListener("click", () => setSide("exchange-detail", false));
    }
    bindStatementSlider();
    mountTextSizePicker();
    mountCasinoCashIn();
    if (!$("session-calendar")) {
      const page = document.createElement("section");
      page.id = "session-calendar";
      page.className = "side-page";
      page.setAttribute("aria-hidden", "true");
      page.innerHTML = `<div class="archive-head"><button type="button" id="calendar-back" class="side-back">Back</button><h1>Sessions</h1></div><div class="archive-body" id="calendar-body"></div>`;
      document.querySelector(".app")?.append(page);
      $("calendar-back").addEventListener("click", () => setSide("session-calendar", false));
    }
    if (!$("account-card-print-sheet")) {
      const sheet = document.createElement("article");
      sheet.id = "account-card-print-sheet";
      sheet.hidden = true;
      document.body.append(sheet);
    }
  }

  function paintAccountLists() {
    const body = $("rows");
    if (!body) return;
    const guests = [];
    const archived = [];
    [...body.querySelectorAll(".swipe")].forEach((swipe) => {
      const id = swipe.querySelector(".acct-name")?.dataset.accountId || "";
      const account = state.accounts.find((item) => item.id === id);
      if (!account) return;
      swipe.dataset.accountId = account.id;
      if (account.archived && !showArchived) {
        swipe.remove();
        return;
      }
      if (account.archived) {
        swipe.classList.add("is-archived");
        const short = swipe.querySelector(".bal-short");
        const full = swipe.querySelector(".bal-full");
        if (short) short.textContent = "";
        if (full) full.hidden = true;
        if (!swipe.querySelector(".unarchive")) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "unarchive";
          button.setAttribute("aria-label", `Unarchive ${account.name}`);
          button.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 7h16v3H4zM6 10h12v9H6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 18V12M9 15l3-3 3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            account.archived = false;
            saveAccounts();
            renderRows();
            publishLedger([]).catch(() => {});
          });
          swipe.querySelector(".acct")?.append(button);
        }
      }
      if (archiveMode && !account.archived) {
        const actions = swipe.querySelector(".swipe-actions");
        if (actions) {
          actions.replaceChildren();
          const button = document.createElement("button");
          button.type = "button";
          button.className = "swipe-trash";
          button.setAttribute("aria-label", `Archive ${account.name}`);
          button.innerHTML = $("account-trash")?.innerHTML || "Archive";
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            account.archived = true;
            saveAccounts();
            renderRows();
            publishLedger([]).catch(() => {});
          });
          actions.append(button);
        }
        swipe.querySelector(".acct")?.classList.add("is-open");
      }
      if (state.settings.streaksOn !== false) {
        const streak = attendanceStreak(account.id);
        if (streak > 0 && !swipe.querySelector(".streak-flame")) {
          const flame = document.createElement("span");
          flame.className = "streak-flame";
          flame.title = `${streak} session streak`;
          flame.textContent = String(streak);
          swipe.querySelector(".acct-name")?.append(flame);
        }
      }
      if (archiveMode) {
        swipe.querySelector(".acct")?.addEventListener("click", (event) => {
          event.stopImmediatePropagation();
        }, true);
      }
      const type = swipe.querySelector(".acct-type");
      if (type && account.no && !type.textContent.includes(`No. ${account.no}`)) {
        type.textContent = `No. ${account.no} · ${type.textContent}`;
      }
      if (account.archived) archived.push(swipe);
      else if (account.kind === "guest") guests.push(swipe);
    });
    let fold = $("guest-fold");
    if (!fold) {
      fold = document.createElement("details");
      fold.id = "guest-fold";
      fold.className = "guest-fold";
      fold.open = true;
      fold.innerHTML = `<summary>Guests</summary><div id="guest-rows"></div>`;
      body.after(fold);
      bindGuestFold(fold);
    }
    bindGuestFold(fold);
    if (!guestFoldReady) {
      fold.open = true;
      guestFoldReady = true;
    }
    const guestBox = $("guest-rows");
    guestBox.replaceChildren();
    guests.forEach((swipe) => guestBox.append(swipe));
    fold.hidden = guests.length === 0;
    let archiveFold = $("archived-fold");
    if (!archiveFold) {
      archiveFold = document.createElement("details");
      archiveFold.id = "archived-fold";
      archiveFold.className = "archived-fold";
      archiveFold.open = true;
      archiveFold.innerHTML = `<summary>Archived</summary><div id="archived-rows"></div>`;
      fold.after(archiveFold);
    }
    const archiveBox = $("archived-rows");
    archiveBox.replaceChildren();
    archived.forEach((swipe) => archiveBox.append(swipe));
    archiveFold.hidden = archived.length === 0;
    const trash = $("account-trash");
    if (trash) {
      trash.classList.toggle("is-on", archiveMode);
      trash.setAttribute("aria-pressed", archiveMode ? "true" : "false");
    }
    $("balances")?.classList.toggle("show-account-trash", archiveMode);
  }

  function attendanceStreak(accountId) {
    const rows = sessions.slice().sort((a, b) => Number(b.started) - Number(a.started));
    let streak = 0;
    for (const row of rows) {
      if ((row.present || []).includes(accountId)) streak += 1;
      else break;
    }
    if (sessionLive && (sessionLive.present || []).includes(accountId)) streak += 1;
    else if (sessionLive) streak = 0;
    return streak;
  }

  const basePaintName = paintAccountName;
  paintAccountName = function (node, account, query, showFlags) {
    basePaintName(node, account, query, showFlags);
    if (node && account) node.dataset.accountId = account.id;
  };

  const baseRows = renderRows;
  renderRows = function () {
    baseRows();
    paintAccountLists();
  };

  const baseFill = fillAccountPage;
  fillAccountPage = function (id) {
    baseFill(id);
    const account = state.accounts.find((item) => item.id === id);
    if (!account) return;
    paintAccountTitle(account);
    const facts = $("account-page-facts");
    if (!facts) return;
    const kept = [...facts.querySelectorAll("tr")].map((row) => [
      row.querySelector("th")?.textContent?.replace(/:$/, "") || "",
      row.querySelector("td")?.textContent || "",
    ]).filter((pair) => pair[0] && pair[0] !== "Opened" && pair[0] !== "Birthday" && pair[0] !== "Flags" && pair[0] !== "Account number" && pair[0] !== "Kind" && pair[0] !== "Account kind" && pair[0] !== "Last login" && pair[0] !== "Highest balance" && pair[0] !== "Lowest balance" && pair[0] !== "Account Opened");
    const rows = [
      ["Account number", String(account.no || "—")],
      ["Account Opened", accountOpenedText(account)],
      ["Account kind", account.kind === "guest" ? "Guest" : "Regular"],
      ["Birthday", account.birth ? sessionDateLong(new Date(`${account.birth}T00:00:00`).getTime()) : "—"],
      ["Last login", account.lastLogin ? `${sessionDateLong(account.lastLogin)} ${sessionClockTime(account.lastLogin)}` : "-"],
      ["Highest balance", `${formatAmount(account.balHigh || account.bal)} ₲`],
      ["Lowest balance", `${formatAmount(account.balLow || account.bal)} ₲`],
      ...kept,
    ];
    fillFacts(facts, rows);
    facts.querySelectorAll("tr").forEach((row) => {
      const label = row.querySelector("th")?.textContent?.replace(/:$/, "") || "";
      if (label !== "Account kind" && label !== "Birthday") return;
      row.classList.add("is-edit");
      row.addEventListener("click", () => editAccountFact(account, label, row));
    });
  };

  function paintAccountTitle(account) {
    const title = $("account-page-title");
    if (!title || title.querySelector(".account-name-input")) return;
    title.replaceChildren();
    title.append(document.createTextNode(account.name));
    const pencil = document.createElement("button");
    pencil.type = "button";
    pencil.className = "account-name-edit";
    pencil.setAttribute("aria-label", "Edit account name");
    pencil.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20l4.5-1.2L19 8.3 15.7 5 5.2 15.5 4 20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
    pencil.addEventListener("click", () => startNameEdit(account));
    title.append(pencil);
    if (isBirthdayToday(account)) title.insertAdjacentHTML("beforeend", cakeMarkup());
    accountFlagKinds(account).forEach((kind) => title.insertAdjacentHTML("beforeend", flagMarkup(kind)));
  }

  function startNameEdit(account) {
    const title = $("account-page-title");
    if (!title) return;
    const input = document.createElement("input");
    input.className = "account-name-input";
    input.maxLength = 40;
    input.value = account.name;
    input.setAttribute("aria-label", "Account name");
    title.replaceChildren(input);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    const save = () => {
      const name = input.value.trim().slice(0, 40);
      if (name && name !== account.name) {
        account.name = name;
        saveAccounts();
        publishLedger([]).catch(() => {});
        renderRows();
      }
      fillAccountPage(account.id);
    };
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") input.blur();
    });
    input.addEventListener("blur", save, { once: true });
  }

  function editAccountFact(account, label, row) {
    const cell = row.querySelector("td");
    if (!cell || cell.querySelector("input, .picker")) return;
    if (label === "Birthday") {
      const input = document.createElement("input");
      input.value = account.birth ? showDay(account.birth) : "";
      input.placeholder = "DD/MM/YYYY";
      input.inputMode = "numeric";
      cell.replaceChildren(input);
      input.focus();
      input.addEventListener("blur", () => {
        if ($("account-birth")) $("account-birth").value = input.value;
        saveAccountBirth();
      }, { once: true });
      return;
    }
    const root = document.createElement("div");
    root.className = "picker";
    cell.replaceChildren(root);
    mountKindPicker(root, account.kind === "guest" ? "guest" : "regular", (value) => {
      account.kind = value === "regular" ? "regular" : "guest";
      saveAccounts();
      renderRows();
      publishLedger([]).catch(() => {});
      fillAccountPage(account.id);
    });
    root.querySelector(".picker-btn")?.click();
  }

  const baseFilter = passesExchangeFilter;
  passesExchangeFilter = function (item) {
    if (!baseFilter(item)) return false;
    const signed = cleanSign(item.sign).length > 0;
    if (exchangeSignFilter === "yes" && !signed) return false;
    if (exchangeSignFilter === "no" && signed) return false;
    return true;
  };

  const baseCard = exchangeCard;
  exchangeCard = function (item) {
    const node = baseCard(item);
    const row = node.querySelector(".log-row");
    if (row && item && item.id) {
      row.dataset.requestId = item.id;
      row.addEventListener("click", (event) => {
        if (event.target.closest("button")) return;
        openExchangeDetail(item.id);
      });
    }
    return node;
  };

  const baseActivity = renderActivity;
  renderActivity = function () {
    expirePending();
    baseActivity();
  };

  const baseRequests = renderRequests;
  renderRequests = function () {
    expirePending();
    baseRequests();
    const list = $("request-list");
    if (!list) return;
    const rows = [...list.children];
    rows.sort((a, b) => {
      const left = Date.parse(a.querySelector("time")?.dateTime || "") || 0;
      const right = Date.parse(b.querySelector("time")?.dateTime || "") || 0;
      return left - right;
    });
    rows.forEach((row) => list.append(row));
  };

  function openExchangeDetail(id) {
    const item = requests.find((row) => row.id === id);
    const body = $("exchange-detail-body");
    if (!item || !body) return;
    viewingExchangeId = id;
    stampReceipt(item);
    const auto = isAutomatedExchange(item) || item.op === "interest" || String(item.memo || "").includes("tax") || String(item.memo || "").includes("Casino");
    body.innerHTML = `
      <table class="facts-table">
        <tr><th>Receipt</th><td>${item.receipt || "—"}</td></tr>
        <tr><th>When</th><td>${sessionDateLong(item.ts)} ${sessionClockTime(item.ts)}</td></tr>
        <tr><th>From</th><td>${item.name || ""}</td></tr>
        <tr><th>To</th><td>${item.toName || "—"}</td></tr>
        <tr><th>Amount</th><td>${formatAmount(item.applied || item.amount)} ₲</td></tr>
        <tr><th>Note</th><td>${exchangeMemo(item)}</td></tr>
        <tr><th>Status</th><td>${item.refunded ? "Refunded" : item.status === "done" || item.status === "sent" ? "Approved" : item.status}</td></tr>
      </table>
      <button type="button" class="btn" id="receipt-share">Share receipt</button>
      <button type="button" class="btn ghost" id="receipt-copy">Copy amount</button>
      ${!auto && !item.refunded && item.status !== "denied" ? `<button type="button" class="btn" id="receipt-refund">Refund</button>` : ""}`;
    $("receipt-share").addEventListener("click", () => shareReceipt(item));
    $("receipt-copy").addEventListener("click", () => {
      copyAmount = String(item.applied || item.amount || "");
      openNetworkExchange();
      if ($("network-amount")) $("network-amount").value = formatFull(copyAmount);
      toast("Amount copied into a new exchange.");
    });
    $("receipt-refund")?.addEventListener("click", () => refundExchange(item));
    setSide("exchange-detail", true);
  }

  function refundExchange(item) {
    if (!item || item.refunded || isAutomatedExchange(item)) return;
    const amount = BigInt(item.applied || item.amount || "0");
    if (amount <= 0n) return;
    const from = state.accounts.find((row) => row.id === item.accountId);
    const to = item.toId ? state.accounts.find((row) => row.id === item.toId) : null;
    if (isTransfer(item) && from && to) {
      to.bal = (BigInt(to.bal) - amount).toString();
      from.bal = (BigInt(from.bal) + amount).toString();
    } else if (item.op === "withdraw" && from) {
      from.bal = (BigInt(from.bal) + amount).toString();
    } else if (item.op === "deposit" && from) {
      from.bal = (BigInt(from.bal) - amount).toString();
    } else return;
    item.refunded = true;
    saveAccounts();
    saveRequests();
    logActivity(`Refunded ${formatAmount(amount.toString())} ₲ for ${item.name}.`);
    render();
    publishLedger([]).catch(() => {});
    openExchangeDetail(item.id);
    toast("Refunded. A balance can go below zero.");
  }

  async function shareReceipt(item) {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = "#1f4d76";
    ctx.font = "28px sans-serif";
    ctx.fillText("Gizbit receipt", 32, 56);
    ctx.fillStyle = "#16324a";
    ctx.font = "22px sans-serif";
    const lines = [
      `Receipt ${item.receipt || ""}`,
      `${sessionDateLong(item.ts)} ${sessionClockTime(item.ts)}`,
      `${item.name || ""}${item.toName ? " to " + item.toName : ""}`,
      `${formatAmount(item.applied || item.amount)} gizbits`,
      exchangeMemo(item),
    ];
    lines.forEach((line, index) => ctx.fillText(line, 32, 120 + index * 42));
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    const file = new File([blob], `receipt-${item.receipt || "gizbit"}.png`, { type: "image/png" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Gizbit receipt" });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
  }

  function cardText(value) {
    return String(value || "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function bindGuestFold(fold) {
    if (!fold || fold.dataset.bound) return;
    fold.dataset.bound = "1";
    const summary = fold.querySelector("summary");
    summary?.addEventListener("click", (event) => {
      event.preventDefault();
      const box = $("guest-rows");
      if (!box || fold.dataset.animating) return;
      fold.dataset.animating = "1";
      const close = () => {
        box.style.height = `${box.scrollHeight}px`;
        box.style.opacity = "1";
        requestAnimationFrame(() => {
          box.style.height = "0px";
          box.style.opacity = "0";
        });
        window.setTimeout(() => {
          fold.open = false;
          box.style.height = "";
          box.style.opacity = "";
          delete fold.dataset.animating;
        }, 280);
      };
      const open = () => {
        fold.open = true;
        box.style.height = "0px";
        box.style.opacity = "0";
        requestAnimationFrame(() => {
          box.style.height = `${box.scrollHeight}px`;
          box.style.opacity = "1";
        });
        window.setTimeout(() => {
          box.style.height = "";
          box.style.opacity = "";
          delete fold.dataset.animating;
        }, 280);
      };
      if (fold.open) close();
      else open();
    });
  }

  function printAccountCard() {
    const account = state.accounts.find((item) => item.id === viewingAccountId);
    const sheet = $("account-card-print-sheet");
    if (!account || !sheet) return;
    const pw = String(account.pw || "");
    const masked = pw ? `${pw.slice(0, 2)}${"*".repeat(Math.max(0, pw.length - 2))}` : "Not saved";
    const initials = String(account.name || "?").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "?";
    sheet.hidden = false;
    sheet.innerHTML = `
      <article class="account-card">
        <div class="account-card-top">
          <p class="account-card-brand">Gizbit</p>
          <p class="account-card-kind">${account.kind === "guest" ? "Guest" : "Regular"} account</p>
        </div>
        <div class="account-card-main">
          ${account.photo ? `<img class="account-card-photo" src="${account.photo}" alt="" />` : `<span class="account-card-initials">${cardText(initials)}</span>`}
          <div>
            <h1>${cardText(account.name)}</h1>
            <p class="account-card-no">Account ${cardText(account.no || "—")}</p>
          </div>
        </div>
        <div class="account-card-meta">
          <p><span>Birthday</span><strong>${account.birth ? cardText(showDay(account.birth)) : "Not set"}</strong></p>
          <p><span>Opened</span><strong>${cardText(accountOpenedText(account))}</strong></p>
          <p><span>Password</span><strong>${cardText(masked)}</strong></p>
        </div>
      </article>`;
    document.body.classList.add("print-card");
    window.setTimeout(() => window.print(), 80);
  }

  window.addEventListener("afterprint", () => {
    document.body.classList.remove("print-card");
    const sheet = $("account-card-print-sheet");
    if (sheet) sheet.hidden = true;
  });

  function openCompare() {
    const pick = $("compare-pick");
    if (!pick) return;
    pick.replaceChildren();
    state.accounts.filter((account) => account.id !== viewingAccountId && !account.archived).forEach((account) => {
      const option = document.createElement("option");
      option.value = account.id;
      option.textContent = account.name;
      pick.append(option);
    });
    compareOtherId = pick.value;
    paintCompare();
    setSide("account-compare-page", true);
  }

  function paintCompare() {
    const left = state.accounts.find((item) => item.id === viewingAccountId);
    const right = state.accounts.find((item) => item.id === compareOtherId);
    const body = $("compare-body");
    if (!left || !right || !body) return;
    body.innerHTML = `<table class="facts-table">
      <tr><th></th><th>${left.name}</th><th>${right.name}</th></tr>
      <tr><th>Balance</th><td>${formatAmount(left.bal)} ₲</td><td>${formatAmount(right.bal)} ₲</td></tr>
      <tr><th>Highest</th><td>${formatAmount(left.balHigh || left.bal)} ₲</td><td>${formatAmount(right.balHigh || right.bal)} ₲</td></tr>
      <tr><th>Lowest</th><td>${formatAmount(left.balLow || left.bal)} ₲</td><td>${formatAmount(right.balLow || right.bal)} ₲</td></tr>
      <tr><th>Account number</th><td>${left.no || ""}</td><td>${right.no || ""}</td></tr>
    </table>`;
  }

  const baseStart = startSession;
  startSession = function () {
    const place = cleanPlace($("session-place")?.value || state.settings.defaultPlace);
    if (!place) {
      toast("Set the session place first.");
      return;
    }
    baseStart();
    if (sessionLive) {
      sessionLive.place = place;
      sessionLive.photos = [];
      sessionLive.late = [];
      sessionLive.leftEarly = [];
      saveSession();
    }
  };

  const baseAttend = openAttendance;
  openAttendance = function () {
    baseAttend();
    const input = $("session-place");
    const list = $("session-places");
    if (list) {
      list.replaceChildren();
      knownPlaces().forEach((place) => {
        const option = document.createElement("option");
        option.value = place;
        list.append(option);
      });
    }
    if (input && !input.value) input.value = state.settings.defaultPlace || knownPlaces()[0] || "";
  };

  const baseFacts = fillSessionFacts;
  fillSessionFacts = function (record) {
    baseFacts(record);
    const extra = $("session-extra");
    if (!extra || !record) return;
    const moves = sessionExchanges(record).filter((item) => item.status !== "denied");
    let biggest = null;
    const counts = {};
    moves.forEach((item) => {
      const amount = BigInt(item.applied || item.amount || "0");
      if (!biggest || amount > BigInt(biggest.applied || biggest.amount || "0")) biggest = item;
      counts[item.accountId] = (counts[item.accountId] || 0) + 1;
      if (item.toId) counts[item.toId] = (counts[item.toId] || 0) + 1;
    });
    const activeId = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const active = state.accounts.find((item) => item.id === activeId);
    const prev = sessions.filter((item) => item.id !== record.id && Number(item.started) < Number(record.started)).sort((a, b) => Number(b.started) - Number(a.started))[0];
    extra.innerHTML = `
      <p>Place: ${record.place || state.settings.defaultPlace || "Not set"}</p>
      <label class="field"><span>Session photos</span><input id="session-photo-add" type="file" accept="image/*" /></label>
      <div id="session-photos" class="session-photos"></div>
      <button type="button" class="btn ghost" id="session-compare">Compare with the session before</button>
      <button type="button" class="btn ghost" id="session-report">Share or print session report</button>
      <div id="session-compare-body"></div>`;
    const panels = $("session-view")?.querySelector(".attend-panels");
    $("session-stat-panels")?.remove();
    if (panels) {
      const box = document.createElement("div");
      box.id = "session-stat-panels";
      box.innerHTML = `
        <div class="session-stat-panel"><span>Biggest exchange</span><strong>${biggest ? `${biggest.name} · ${formatAmount(biggest.applied || biggest.amount)} ₲` : "None"}</strong></div>
        <div class="session-stat-panel"><span>Most active account</span><strong>${active ? active.name : "None"}</strong></div>`;
      panels.before(box);
    }
    const photos = $("session-photos");
    const storedSession = () => (sessionLive && sessionLive.id === record.id ? sessionLive : sessions.find((item) => item.id === record.id)) || record;
    (record.photos || []).forEach((src, index) => {
      const wrap = document.createElement("div");
      wrap.className = "session-photo";
      const img = document.createElement("img");
      img.src = src;
      img.alt = "Session photo";
      const trash = document.createElement("button");
      trash.type = "button";
      trash.className = "session-photo-trash";
      trash.setAttribute("aria-label", "Remove photo");
      trash.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 12h6l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
      trash.addEventListener("click", () => {
        const stored = storedSession();
        stored.photos = (stored.photos || []).filter((_, at) => at !== index);
        record.photos = stored.photos;
        if (sessionLive && sessionLive.id === record.id) saveSession();
        else saveSessions();
        fillSessionFacts(record);
      });
      wrap.append(img, trash);
      photos?.append(wrap);
    });
    $("session-photo-add")?.addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const scale = Math.min(1, 480 / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          const stored = storedSession();
          stored.photos = cleanPhotos([...(stored.photos || []), canvas.toDataURL("image/jpeg", 0.7)]);
          record.photos = stored.photos;
          if (sessionLive && sessionLive.id === record.id) saveSession();
          else saveSessions();
          fillSessionFacts(record);
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });
    $("session-compare")?.addEventListener("click", () => {
      const box = $("session-compare-body");
      if (!box) return;
      if (!prev) {
        box.textContent = "There is no earlier session.";
        return;
      }
      box.innerHTML = `<table class="facts-table">
        <tr><th></th><th>This session</th><th>Session before</th></tr>
        <tr><th>Place</th><td>${record.place || "—"}</td><td>${prev.place || "—"}</td></tr>
        <tr><th>Present</th><td>${(record.present || []).length}</td><td>${(prev.present || []).length}</td></tr>
        <tr><th>Duration</th><td>${sessionDurationText(record)}</td><td>${sessionDurationText(prev)}</td></tr>
      </table>`;
    });
    $("session-report")?.addEventListener("click", () => shareSessionReport(record, biggest, active));
  };

  async function shareSessionReport(record, biggest, active) {
    const text = [
      `Session ${sessionNumber(record.id)}`,
      `Place: ${record.place || "Not set"}`,
      `Date: ${sessionDateLong(record.started)}`,
      `Present: ${(record.present || []).length}`,
      `Biggest exchange: ${biggest ? formatAmount(biggest.applied || biggest.amount) + " ₲" : "None"}`,
      `Most active: ${active ? active.name : "None"}`,
    ].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: "Session report", text });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    window.print();
  }

  function openCalendar() {
    paintCalendar();
    setSide("session-calendar", true);
  }

  function paintCalendar() {
    const body = $("calendar-body");
    if (!body) return;
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const first = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const label = calendarMonth.toLocaleString("en-GB", { month: "long", year: "numeric" });
    body.innerHTML = `<div class="cal-nav"><button type="button" id="cal-prev">Previous</button><strong>${label}</strong><button type="button" id="cal-next">Next</button></div><div class="cal-grid" id="cal-grid"></div>`;
    const grid = $("cal-grid");
    for (let i = 0; i < first; i += 1) grid.append(document.createElement("span"));
    for (let day = 1; day <= days; day += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.textContent = String(day);
      const hit = [sessionLive, ...sessions].find((item) => {
        if (!item) return false;
        const date = new Date(item.started);
        return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day;
      });
      if (hit) {
        cell.classList.add("has-session");
        cell.addEventListener("click", () => openSessionView(hit.id));
      }
      grid.append(cell);
    }
    $("cal-prev").addEventListener("click", () => {
      calendarMonth = new Date(year, month - 1, 1);
      paintCalendar();
    });
    $("cal-next").addEventListener("click", () => {
      calendarMonth = new Date(year, month + 1, 1);
      paintCalendar();
    });
  }

  const baseApplyRange = applyStatementRange;
  applyStatementRange = function () {
    if (statementPane === "all") {
      if (typeof window.setStatementRange === "function") window.setStatementRange("", "");
      return;
    }
    baseApplyRange();
  };

  const baseOpenStatement = openAccountStatement;
  openAccountStatement = function () {
    if (statementPane !== "period" && statementPane !== "all") statementPane = "period";
    baseOpenStatement();
    paintStatementChoice();
  };

  const baseStatementPaint = paintStatementPage;
  paintStatementPage = function () {
    baseStatementPaint();
    const account = state.accounts.find((item) => item.id === viewingAccountId);
    const body = $("statement-page-body");
    if (!account || !body) return;
    const fileName = `${account.name.replace(/\s+/g, "-")}-statement.pdf`;
    body.innerHTML = `<div class="statement-file"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M14 3v5h5" fill="none" stroke="currentColor" stroke-width="1.8"/><text x="8" y="18" font-size="6" font-weight="700">PDF</text></svg><span>${fileName}</span></div>`;
  };

  const baseOpenSheet = openSheet;
  openSheet = function () {
    baseOpenSheet();
    if ($("acc-pass")) $("acc-pass").value = "";
    paintPassRules();
    mountKindPicker($("acc-kind"), "guest");
  };

  function applyDefaultPlaces() {
    const place = cleanPlace(state.settings.defaultPlace);
    if (!place) return;
    let changed = false;
    sessions.forEach((record) => {
      if (!cleanPlace(record.place)) {
        record.place = place;
        changed = true;
      }
    });
    if (sessionLive && !cleanPlace(sessionLive.place)) {
      sessionLive.place = place;
      saveSession();
    }
    if (changed) saveSessions();
  }

  const baseFillSettings = fillSettings;
  fillSettings = function () {
    baseFillSettings();
    if ($("note-amount") && document.activeElement !== $("note-amount")) $("note-amount").value = state.settings.noteAmount === "0" ? "" : formatFull(state.settings.noteAmount);
    if ($("default-place") && document.activeElement !== $("default-place")) $("default-place").value = state.settings.defaultPlace || "";
    if ($("streaks-on")) $("streaks-on").checked = state.settings.streaksOn !== false;
  };

  void passwordProblem;

  const baseNetworkExchange = runNetworkExchange;
  runNetworkExchange = function () {
    const fromId = $("network-from")?.dataset.value || "";
    const toId = networkExchangeOp === "transfer" ? ($("network-to")?.dataset.value || "") : "";
    const amount = parseAmount($("network-amount")?.value || "");
    const note = String($("network-note")?.value || "").trim();
    if (amount && noteNeeded(amount, fromId, toId, "")) {
      if (!note) {
        if ($("network-exchange-error")) $("network-exchange-error").textContent = "Add a note for this amount.";
        return;
      }
    }
    const before = requests[0] && requests[0].id;
    baseNetworkExchange();
    const item = requests[0];
    if (item && item.id !== before) {
      if (note) item.memo = note.slice(0, 40);
      stampReceipt(item);
      saveRequests();
      renderActivity();
    }
  };

  const baseTakeRequest = takeRequest;
  takeRequest = function (req) {
    const amount = parseAmount(req && req.amount);
    if (amount && noteNeeded(amount, req.accountId, "", "") && !String(req.memo || "").trim()) {
      if (!req.id || !remember(req.id)) return false;
      publishReject(req.id, "Add a note for this amount.");
      return false;
    }
    const ok = baseTakeRequest(req);
    if (ok && requests[0] && req.memo) {
      requests[0].memo = String(req.memo).slice(0, 40);
      saveRequests();
    }
    return ok;
  };

  const baseTakeTransfer = takeTransfer;
  takeTransfer = function (body) {
    const amount = parseAmount(body && body.amount);
    if (amount && noteNeeded(amount, body.fromId, body.toId, "") && !String(body.memo || "").trim()) {
      if (!body.id || !remember(body.id)) return false;
      publishReject(body.id, "Add a note for this amount.");
      return false;
    }
    const ok = baseTakeTransfer(body);
    if (ok && requests[0]) {
      if (body.memo) requests[0].memo = String(body.memo).slice(0, 40);
      stampReceipt(requests[0]);
      saveRequests();
    }
    return ok;
  };

  const baseTakeTx = takeTx;
  takeTx = function (tx) {
    const id = baseTakeTx(tx);
    if (id && requests[0]) {
      stampReceipt(requests[0]);
      saveRequests();
    }
    return id;
  };

  ensureAccounts();
  mountUi();
  applyDefaultPlaces();
  expirePending();
  render();
  setInterval(() => {
    expirePending();
  }, 60000);
  void sessionRecord;
})();

/* Counter offers, signature scores, and phone photo capture. */
(function () {
  function scoreWord(score) {
    const n = Number(score);
    if (n >= 95) return "Exact";
    if (n >= 90) return "Precise";
    if (n >= 80) return "Close";
    if (n >= 70) return "Weak";
    if (n >= 60) return "Poor";
    return "Mismatch";
  }

  function scoreFloor() {
    const n = Math.round(Number(state.settings.signScoreMin));
    return Number.isFinite(n) ? Math.max(40, Math.min(100, n)) : 70;
  }

  function asStrokes(value) {
    if (!Array.isArray(value) || !value.length) return [];
    if (typeof value[0] === "number") return [value];
    return value;
  }

  function signPoints(strokes) {
    const points = [];
    cleanSign(asStrokes(strokes)).forEach((stroke) => {
      for (let i = 0; i + 1 < stroke.length; i += 2) points.push([stroke[i], stroke[i + 1]]);
    });
    return points;
  }

  function resample(points, count) {
    if (points.length < 2) return [];
    const lengths = [0];
    for (let i = 1; i < points.length; i += 1) {
      lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    const total = lengths[lengths.length - 1] || 1;
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const target = (total * i) / (count - 1);
      let at = 1;
      while (at < lengths.length - 1 && lengths[at] < target) at += 1;
      const span = lengths[at] - lengths[at - 1] || 1;
      const t = (target - lengths[at - 1]) / span;
      out.push([
        points[at - 1][0] + (points[at][0] - points[at - 1][0]) * t,
        points[at - 1][1] + (points[at][1] - points[at - 1][1]) * t,
      ]);
    }
    return out;
  }

  function normalSign(strokes) {
    const points = signPoints(strokes);
    if (points.length < 2) return [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    points.forEach(([x, y]) => {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    });
    const span = Math.max(1, maxX - minX, maxY - minY);
    return resample(points.map(([x, y]) => [(x - minX) / span, (y - minY) / span]), 36);
  }

  function compareSigns(left, right) {
    const a = normalSign(left);
    const b = normalSign(right);
    if (a.length !== b.length || !a.length) return 0;
    let sum = 0;
    for (let i = 0; i < a.length; i += 1) sum += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]);
    const dist = sum / a.length;
    return Math.max(0, Math.min(100, Math.round(100 * (1 - dist / 0.42))));
  }

  function scoreSignature(accountId, sign, skipId) {
    const bag = usual[accountId];
    const samples = bag && Array.isArray(bag.samples) ? bag.samples : [];
    const ids = bag && Array.isArray(bag.ids) ? bag.ids : [];
    const recent = [];
    for (let i = samples.length - 1; i >= 0 && recent.length < 5; i -= 1) {
      if (skipId && ids[i] === skipId) continue;
      recent.push(samples[i]);
    }
    if (!recent.length || !cleanSign(asStrokes(sign)).length) return null;
    const total = recent.reduce((sum, sample) => sum + compareSigns(sign, sample), 0);
    return Math.round(total / recent.length);
  }

  function applyScore(item, sign) {
    if (!item) return null;
    const score = scoreSignature(item.accountId, sign || item.sign, item.id);
    if (score == null) return null;
    item.signScore = score;
    if (score < scoreFloor()) reportSignature(item.accountId);
    return score;
  }

  const baseRequest = takeRequest;
  takeRequest = function (req) {
    const ok = baseRequest(req);
    if (ok && requests[0] && requests[0].id === req.id) {
      applyScore(requests[0], req.sign);
      saveRequests();
      publishLedger([]).catch(() => {});
    }
    return ok;
  };

  const baseTransfer = takeTransfer;
  takeTransfer = function (body) {
    const score = body ? scoreSignature(body.fromId, body.sign) : null;
    if (score != null && score < scoreFloor()) {
      if (!body || !body.id || !remember(body.id)) return false;
      const from = state.accounts.find((item) => item.id === body.fromId);
      const to = state.accounts.find((item) => item.id === body.toId);
      const amount = parseAmount(body.amount);
      if (!from || !to || from.id === to.id || amount == null || body.ph !== from.ph) {
        publishReject(body.id, from ? "The password did not match." : "That account was removed.");
        return false;
      }
      const noteFloor = moneyText(state.settings.noteAmount, false) || "0";
      const gov = state.settings.taxAccountId;
      const casino = state.settings.gamingAccountId;
      const noteExempt = from.id === gov || from.id === casino || to.id === gov || to.id === casino;
      if (noteFloor !== "0" && BigInt(amount) > BigInt(noteFloor) && !noteExempt && !String(body.memo || "").trim()) {
        publishReject(body.id, "Add a note for this amount.");
        return false;
      }
      requests.unshift({
        id: body.id,
        accountId: from.id,
        name: from.name,
        op: "transfer",
        amount,
        status: "pending",
        applied: "",
        toId: to.id,
        toName: to.name,
        ts: Date.now(),
        sign: cleanSign(body.sign),
        signScore: score,
        memo: String(body.memo || "").slice(0, 40),
      });
      requests.splice(80);
      saveRequests();
      reportSignature(from.id);
      logActivity(`${from.name} transfer needs review because the signature score is ${score}.`);
      render();
      notifyPending(requests[0]);
      publishLedger([]).catch(() => {});
      return true;
    }
    const ok = baseTransfer(body);
    if (ok && requests[0] && body && requests[0].id === body.id && score != null) {
      requests[0].signScore = score;
      saveRequests();
      publishLedger([]).catch(() => {});
    }
    return ok;
  };

  function approvePendingTransfer(item) {
    const from = state.accounts.find((row) => row.id === item.accountId);
    const to = state.accounts.find((row) => row.id === item.toId);
    const amount = BigInt(item.amount || "0");
    if (!from || !to || amount <= 0n) return false;
    const available = BigInt(from.bal);
    const paid = available < amount ? available : amount;
    if (paid > 0n) {
      from.bal = (available - paid).toString();
      to.bal = (BigInt(to.bal) + paid).toString();
    }
    item.applied = paid.toString();
    item.status = paid < amount ? "pending-debt" : "sent";
    saveAccounts();
    saveRequests();
    publishDecision(item);
    publishLedger([]).catch(() => {});
    render();
    return true;
  }

  const baseDecision = openDecision;
  openDecision = function (id) {
    const item = requests.find((entry) => entry.id === id && entry.status === "pending");
    if (item && item.op === "transfer") {
      decisionId = id;
      $("decision-title").textContent = "Transfer";
      $("decision-text").textContent = `${item.name} wants to transfer ${formatAmount(item.amount)} ₲ to ${item.toName || "another account"}. Signature score ${item.signScore == null ? "not scored" : item.signScore}.`;
      $("decision-error").textContent = "";
      $("part-wrap").hidden = true;
      $("part-go").hidden = true;
      const actions = $("decision-actions");
      actions.replaceChildren();
      const approve = document.createElement("button");
      approve.type = "button";
      approve.className = "btn green";
      approve.textContent = "Approve transfer";
      approve.addEventListener("click", () => {
        approvePendingTransfer(item);
        closeDecision();
      });
      const deny = document.createElement("button");
      deny.type = "button";
      deny.className = "btn red";
      deny.textContent = "Deny";
      deny.addEventListener("click", () => decide("denied"));
      actions.append(approve, deny);
      $("decision").hidden = false;
      paintCounterBox(item);
      return;
    }
    baseDecision(id);
    if (item) paintCounterBox(item);
  };

  function paintCounterBox(item) {
    let box = $("counter-box");
    if (!box) {
      box = document.createElement("div");
      box.id = "counter-box";
      box.innerHTML = `<label class="field"><span>Counter amount</span><input id="counter-amount" inputmode="numeric" autocomplete="off" /></label><button type="button" id="counter-send" class="btn ghost">Send counter offer</button><p id="counter-note" class="quiet"></p>`;
      $("decision-actions")?.after(box);
      $("counter-send").addEventListener("click", sendCounter);
    }
    $("counter-amount").value = item.counter ? formatFull(item.counter) : "";
    $("counter-note").textContent = item.counterStatus === "waiting"
      ? `Waiting for ${item.name} to answer the counter of ${formatAmount(item.counter)} ₲.`
      : item.counterStatus === "accepted"
        ? `Counter accepted. The amount is now ${formatAmount(item.amount)} ₲.`
        : item.counterStatus === "declined"
          ? "The counter offer was declined."
          : "";
  }

  function sendCounter() {
    const item = requests.find((entry) => entry.id === decisionId && entry.status === "pending");
    const amount = parseAmount($("counter-amount")?.value || "");
    if (!item || amount == null) {
      if ($("decision-error")) $("decision-error").textContent = "Enter a counter amount.";
      return;
    }
    item.counter = amount;
    item.counterStatus = "waiting";
    saveRequests();
    publish(`Counter offer for ${item.name}`, { v: 1, kind: "counter", id: item.id, amount, accountId: item.accountId, ts: Date.now() }).catch(() => {});
    publishLedger([]).catch(() => {});
    paintCounterBox(item);
    toast("Counter offer sent.");
  }

  window.takeCounterReply = function (body) {
    const item = requests.find((entry) => entry.id === body?.id && entry.status === "pending");
    const account = item && state.accounts.find((entry) => entry.id === item.accountId);
    if (!item || !body || !account || body.ph !== account.ph || body.accountId !== account.id) return;
    if (body.accept) {
      const amount = parseAmount(body.amount || item.counter);
      if (amount) item.amount = amount;
      item.counterStatus = "accepted";
    } else item.counterStatus = "declined";
    saveRequests();
    renderRequests();
    publishLedger([]).catch(() => {});
  };

  window.takeAccountPhoto = function (body) {
    const account = state.accounts.find((item) => item.id === body?.accountId);
    const photo = cleanAccountPhoto(body?.photo);
    if (!account || body.ph !== account.ph || !photo) {
      if (body?.id) publishReject(body.id, "That picture could not be saved.");
      return;
    }
    account.photo = photo;
    saveAccounts();
    publishLedger([]).catch(() => {});
    render();
  };

  const baseAskPhoto = askAccountPhoto;
  askAccountPhoto = function (accountId) {
    const account = state.accounts.find((item) => item.id === accountId);
    if (!account || isGovernmentAccount(account)) return;
    photoAccountId = accountId;
    let sheet = $("photo-choice");
    if (!sheet) {
      sheet = document.createElement("div");
      sheet.id = "photo-choice";
      sheet.className = "sheet";
      sheet.innerHTML = `<div class="sheet-card"><h2>Account photo</h2><button type="button" id="photo-take" class="btn">Take photo</button><button type="button" id="photo-choose" class="btn ghost">Choose photo</button><button type="button" id="photo-choice-cancel" class="btn ghost">Cancel</button></div>`;
      document.body.append(sheet);
      $("photo-take").addEventListener("click", () => {
        sheet.hidden = true;
        $("account-photo-camera")?.click();
      });
      $("photo-choose").addEventListener("click", () => {
        sheet.hidden = true;
        $("account-photo-file")?.click();
      });
      $("photo-choice-cancel").addEventListener("click", () => { sheet.hidden = true; });
    }
    sheet.hidden = false;
    void baseAskPhoto;
  };

  function paintScoreLine(canvas, accountId, strokes) {
    if (!canvas) return;
    let line = canvas.parentElement?.querySelector(".sign-score");
    if (!line) {
      line = document.createElement("p");
      line.className = "sign-score quiet";
      canvas.after(line);
    }
    const score = scoreSignature(accountId, strokes);
    line.textContent = score == null ? "Signature score: not enough earlier signatures yet." : `Signature score: ${score} · ${scoreWord(score)}`;
  }

  const signCanvas = $("network-sign");
  if (signCanvas) {
    const tick = () => {
      const fromId = $("network-from")?.dataset.value || "";
      paintScoreLine(signCanvas, fromId, typeof networkExchangeInk !== "undefined" ? networkExchangeInk : []);
    };
    signCanvas.addEventListener("pointerup", tick);
    signCanvas.addEventListener("pointercancel", tick);
  }

  const baseShow = showSignature;
  showSignature = function (item, fromExchanges) {
    baseShow(item, fromExchanges);
    const canvas = $("sign-view");
    if (!canvas || !item) return;
    let line = $("sign-score-view");
    if (!line) {
      line = document.createElement("p");
      line.id = "sign-score-view";
      line.className = "sign-score quiet";
      canvas.after(line);
    }
    const score = item.signScore != null ? item.signScore : scoreSignature(item.accountId, item.sign, item.id);
    line.textContent = score == null ? "Signature score: not enough earlier signatures yet." : `Signature score: ${score} · ${scoreWord(score)}`;
  };

  const taxes = $("set-taxes")?.querySelector(".archive-body");
  if (taxes && !$("sign-score-min")) {
    taxes.insertAdjacentHTML("beforeend", `<label class="field"><span>Signature score needed</span><input id="sign-score-min" type="range" min="40" max="100" step="1" /><span id="sign-score-word" class="quiet"></span></label>`);
    const paint = () => {
      const value = Number($("sign-score-min").value) || 70;
      $("sign-score-word").textContent = `${value} = ${scoreWord(value)}`;
    };
    $("sign-score-min").addEventListener("input", paint);
    $("sign-score-min").addEventListener("change", () => {
      state.settings.signScoreMin = Math.max(40, Math.min(100, Math.round(Number($("sign-score-min").value) || 70)));
      saveAccounts();
      publishLedger([]).catch(() => {});
      paint();
    });
  }

  const baseFill = fillSettings;
  fillSettings = function () {
    baseFill();
    if ($("sign-score-min")) {
      $("sign-score-min").value = String(scoreFloor());
      $("sign-score-word").textContent = `${scoreFloor()} = ${scoreWord(scoreFloor())}`;
    }
  };
})();

