/* Extra Terminal tools. Loaded after terminal.js. */
(function () {
  const PREFS = "gizbit-terminal-prefs";
  const RECENT = "gizbit-terminal-recent-send";
  const DRAFT = "gizbit-terminal-tax-draft";
  const TRIES = "gizbit-terminal-tries";
  const LOCK_MS = 30000;
  const MAX_TRIES = 5;
  let idleWarned = false;

  function prefs() {
    try {
      const data = JSON.parse(localStorage.getItem(PREFS) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch {
      return {};
    }
  }

  function savePrefs(next) {
    localStorage.setItem(PREFS, JSON.stringify(next));
    paintPrefs();
  }

  function pref(name, fallback) {
    const data = prefs();
    return data[name] == null ? fallback : data[name];
  }

  const baseNormalize = normalizeSettings;
  normalizeSettings = function (value) {
    const next = baseNormalize(value);
    next.frozenAccounts = cleanIdList(value?.frozenAccounts, 40);
    next.lateTaxPenalty = moneyText(value?.lateTaxPenalty, false) || "0";
    next.hideEuro = value?.hideEuro === true;
    return next;
  };

  const baseSanitize = sanitize;
  sanitize = function (account) {
    const clean = baseSanitize(account);
    if (clean && account.closed) clean.closed = true;
    return clean;
  };

  const baseLoad = loadLedger;
  loadLedger = function () {
    const data = baseLoad();
    if (!data) return data;
    try {
      const raw = JSON.parse(localStorage.getItem(LEDGER) || "");
      data.taxAskedAt = Number(raw.taxAskedAt) || 0;
      data.lateTaxPenalty = raw.lateTaxPenalty || "0";
      data.orders = Array.isArray(raw.orders) ? raw.orders : [];
      data.taxesDue = Array.isArray(raw.taxesDue) ? raw.taxesDue : [];
      data.deviceName = raw.deviceName || data.deviceName || "";
    } catch {
      /* Keep the cleaned ledger. */
    }
    return data;
  };
  ledger = loadLedger();

  const baseAccept = acceptLedger;
  acceptLedger = function (body) {
    baseAccept(body);
    if (!ledger || !body) return;
    ledger.taxAskedAt = Number(body.taxAskedAt) || 0;
    ledger.lateTaxPenalty = body.lateTaxPenalty || "0";
    ledger.orders = Array.isArray(body.orders) ? body.orders : (ledger.orders || []);
    ledger.taxesDue = Array.isArray(body.taxesDue) ? body.taxesDue : (ledger.taxesDue || []);
    if (typeof body.deviceName === "string") ledger.deviceName = body.deviceName.slice(0, 40);
    saveLedger();
    if (sessionPh) paintHomeExtras();
    paintLoginName();
  };

  function frozen(id) {
    return (activeSettings().frozenAccounts || []).includes(id);
  }

  function showFrozenScreen() {
    showLogin();
    let screen = $("frozen-screen");
    if (!screen) {
      screen = document.createElement("section");
      screen.id = "frozen-screen";
      screen.className = "frozen-screen";
      screen.innerHTML = `<h1>This account is frozen</h1><p>Ask Network to unfreeze it before you log in again.</p><button type="button" id="frozen-back" class="btn">Back to login</button>`;
      document.body.append(screen);
      screen.querySelector("#frozen-back").addEventListener("click", () => {
        screen.hidden = true;
        showLogin();
      });
    }
    $("login").hidden = true;
    $("bank").hidden = true;
    screen.hidden = false;
  }

  function words(value) {
    let amount = 0n;
    try { amount = BigInt(signedMoney(value) || "0"); } catch { amount = 0n; }
    const neg = amount < 0n;
    if (neg) amount = -amount;
    const scales = [[10n ** 12n, "trillion"], [10n ** 9n, "billion"], [10n ** 6n, "million"], [10n ** 3n, "thousand"]];
    const parts = [];
    scales.forEach(([unit, label]) => {
      if (amount < unit) return;
      const count = amount / unit;
      amount -= count * unit;
      parts.push(`${count.toString()} ${label}`);
    });
    if (amount > 0n || !parts.length) parts.push(amount.toString());
    return `${neg ? "minus " : ""}${parts.join(" ")} gizbits`;
  }

  function euroOf(bal) {
    const rate = euroRate();
    if (rate <= 0n) return "0.00";
    const cents = (BigInt(bal || "0") * 100n) / rate;
    const whole = cents / 100n;
    const frac = (cents % 100n).toString().padStart(2, "0");
    return `${formatFull(whole)}.${frac}`;
  }

  const baseBuzz = buzz;
  buzz = function (ms) {
    if (pref("vibration", true) === false) return;
    baseBuzz(ms);
  };

  const baseClock = formatClock;
  formatClock = function (ts) {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hour12: pref("clock24", false) !== true,
    }).format(ts);
  };

  function lockState() {
    try {
      return JSON.parse(localStorage.getItem(TRIES) || "{}") || {};
    } catch {
      return {};
    }
  }

  function lockedOut() {
    const state = lockState();
    return Number(state.until) > Date.now();
  }

  function noteFail() {
    const state = lockState();
    const fails = (Number(state.fails) || 0) + 1;
    const next = { fails, until: fails >= MAX_TRIES ? Date.now() + LOCK_MS : 0 };
    localStorage.setItem(TRIES, JSON.stringify(next));
    return next;
  }

  function clearFails() {
    localStorage.removeItem(TRIES);
  }

  const baseLogin = login;
  login = async function (password) {
    const message = $("login-msg");
    if (lockedOut()) {
      const left = Math.max(1, Math.ceil((Number(lockState().until) - Date.now()) / 1000));
      message.textContent = `Too many tries. Wait ${left} seconds.`;
      return;
    }
    await baseLogin(password);
    if (sessionPh) {
      clearFails();
      const account = currentAccount();
      if (account && frozen(account.id)) {
        sessionPh = "";
        accountId = "";
        showFrozenScreen();
        return;
      }
      showCourtNotice();
      paintHomeExtras();
      return;
    }
    const hashes = await passwordHashes(password);
    const matched = matchingAny(hashes).length > 0;
    if (password.trim() && (ledger?.accounts || []).length && !matched) {
      const state = noteFail();
      if (state.until) message.textContent = "Too many tries. Wait 30 seconds.";
      else {
        const left = MAX_TRIES - state.fails;
        message.textContent = `That password does not match. ${left} ${left === 1 ? "try" : "tries"} left.`;
      }
    }
  };

  const basePaint = paintAccount;
  paintAccount = function () {
    basePaint();
    const account = currentAccount();
    const wordsNode = ensure("balance-words", $("balance-full"));
    const euroNode = ensure("balance-euro", wordsNode);
    if (!account) {
      if (wordsNode) wordsNode.textContent = "";
      if (euroNode) euroNode.textContent = "";
      return;
    }
    if (wordsNode) wordsNode.textContent = words(account.bal);
    if (euroNode) {
      const hide = pref("hideEuro", false) === true;
      euroNode.hidden = hide;
      euroNode.textContent = hide ? "" : `€${euroOf(account.bal)}`;
    }
    paintHomeExtras();
  };

  function ensure(id, after) {
    let node = $(id);
    if (node || !after) return node;
    node = document.createElement("p");
    node.id = id;
    node.className = "bal-extra";
    after.after(node);
    return node;
  }

  function paintHomeExtras() {
    const account = currentAccount();
    const box = ensureHomeBox();
    if (!box || !account) return;
    const unpaidTax = (ledger?.taxesDue || []).filter((item) => item.accountId === account.id)
      .reduce((sum, item) => sum + BigInt(item.invoice || "0"), 0n);
    const orders = (ledger?.orders || []).filter((item) => item.accountId === account.id);
    const unpaidFine = orders.reduce((sum, item) => {
      const fine = BigInt(item.fine || "0");
      const paid = BigInt(item.paidFine || "0");
      return sum + (fine > paid ? fine - paid : 0n);
    }, 0n);
    const jail = orders.reduce((sum, item) => sum + Math.max(0, (Number(item.minutes) || 0) - (Number(item.servedMinutes) || 0)), 0);
    box.replaceChildren();
    const rows = [
      ["Unpaid tax", `${formatAmount(unpaidTax.toString())} ₲`],
      ["Unpaid fines", `${formatAmount(unpaidFine.toString())} ₲`],
      ["Jail time left", jail ? `${jail} minute${jail === 1 ? "" : "s"}` : "None"],
    ];
    rows.forEach(([label, value]) => {
      const line = document.createElement("p");
      line.textContent = `${label}: ${value}`;
      box.append(line);
    });
    const wait = $("exchange-wait");
    if (wait && pendingExchangeId) {
      wait.hidden = false;
      const text = $("exchange-wait-text");
      if (text) text.textContent = "Waiting on Network";
    }
  }

  function ensureHomeBox() {
    let box = $("home-duties");
    if (box) return box;
    box = document.createElement("div");
    box.id = "home-duties";
    box.className = "home-duties";
    $("low-balance-warn")?.before(box);
    return box;
  }

  function showCourtNotice() {
    const account = currentAccount();
    if (!account) return;
    const orders = (ledger?.orders || []).filter((item) => item.accountId === account.id);
    const open = orders.filter((item) => (Number(item.minutes) || 0) > (Number(item.servedMinutes) || 0) || BigInt(item.fine || "0") > BigInt(item.paidFine || "0"));
    if (!open.length) return;
    let sheet = $("court-notice");
    if (!sheet) {
      sheet = document.createElement("div");
      sheet.id = "court-notice";
      sheet.className = "sheet";
      sheet.innerHTML = `<div class="sheet-card"><h2>Court order</h2><p id="court-notice-text"></p><button type="button" id="court-notice-ok" class="btn">OK</button></div>`;
      document.body.append(sheet);
      sheet.querySelector("#court-notice-ok").addEventListener("click", () => { sheet.hidden = true; });
    }
    const first = open[0];
    $("court-notice-text").textContent = `Case ${first.caseNo || "on file"} is still open for this account.`;
    sheet.hidden = false;
  }

  const baseHistory = renderHistory;
  renderHistory = function () {
    baseHistory();
    const list = $("history");
    if (!list) return;
    let lastDay = "";
    [...list.children].forEach((row) => {
      const time = row.querySelector("time");
      if (!time) return;
      const stamp = Date.parse(time.dateTime) || Date.now();
      const day = formatDate(stamp);
      time.textContent = formatClock(stamp);
      row.dataset.day = day;
      if (day !== lastDay) {
        const head = document.createElement("li");
        head.className = "history-day";
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "history-day-btn";
        toggle.textContent = day;
        toggle.addEventListener("click", () => {
          const shut = head.classList.toggle("is-shut");
          let next = head.nextElementSibling;
          while (next && !next.classList.contains("history-day")) {
            next.hidden = shut;
            next = next.nextElementSibling;
          }
        });
        head.append(toggle);
        row.before(head);
        lastDay = day;
      }
    });
  };

  const baseSendAccounts = renderSendAccounts;
  renderSendAccounts = function () {
    baseSendAccounts();
    const select = $("send-account");
    if (!select) return;
    let recent = [];
    try { recent = JSON.parse(localStorage.getItem(RECENT) || "[]"); } catch { recent = []; }
    let box = $("recent-sends");
    if (!box) {
      box = document.createElement("div");
      box.id = "recent-sends";
      box.className = "recent-sends";
      select.closest(".field")?.after(box);
    }
    box.replaceChildren();
    recent.slice(0, 5).forEach((id) => {
      const account = (ledger?.accounts || []).find((item) => item.id === id);
      if (!account) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn ghost slim";
      button.textContent = account.name;
      button.addEventListener("click", () => {
        sendAccountId = account.id;
        select.value = account.id;
        refreshAccountMenu(select);
        revealSend();
      });
      box.append(button);
    });
  };

  const baseSend = sendGizbits;
  sendGizbits = async function () {
    const to = sendAccountId;
    await baseSend();
    if (!to) return;
    let recent = [];
    try { recent = JSON.parse(localStorage.getItem(RECENT) || "[]"); } catch { recent = []; }
    recent = [to, ...recent.filter((id) => id !== to)].slice(0, 5);
    localStorage.setItem(RECENT, JSON.stringify(recent));
  };

  const baseExchange = exchange;
  exchange = async function () {
    const account = currentAccount();
    if (account && frozen(account.id)) {
      $("move-msg").textContent = "This account is frozen.";
      return;
    }
    await baseExchange();
    paintCancel();
  };

  function paintCancel() {
    let button = $("exchange-cancel");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.id = "exchange-cancel";
      button.className = "btn ghost";
      button.textContent = "Cancel exchange";
      $("exchange")?.after(button);
      button.addEventListener("click", cancelPending);
    }
    button.hidden = !pendingExchangeId;
  }

  async function cancelPending() {
    const id = pendingExchangeId || pendingSendId;
    const account = currentAccount();
    if (!id || !account) return;
    try {
      await publish("Cancel exchange", { v: 1, kind: "cancel", id, accountId: account.id, ph: sessionPh, ts: Date.now() });
      dropOutbox(id);
      dropPendingRequest(id);
      holdExchange("");
      holdSend("");
      toast("Exchange cancelled");
      resetExchange();
      resetSend();
      showHome();
      renderBank();
    } catch {
      $("move-msg").textContent = "Could not cancel. Network may already have it.";
    }
  }

  const baseBoard = renderBoard;
  renderBoard = function () {
    baseBoard();
    const query = ($("board-search")?.value || "").trim().toLowerCase();
    const account = currentAccount();
    document.querySelectorAll("#board-top .board-place, #board-rest li, #board-out li").forEach((node) => {
      const name = (node.textContent || "").toLowerCase();
      node.hidden = Boolean(query) && !name.includes(query);
      node.classList.toggle("is-me", Boolean(account && name.includes(String(account.name || "").toLowerCase())));
    });
  };

  const baseListed = renderListed;
  renderListed = function () {
    baseListed();
    const query = ($("asset-search")?.value || "").trim().toLowerCase();
    if (!query) return;
    document.querySelectorAll("#gov-assets-panel .asset-card, #gov-assets-panel article").forEach((node) => {
      node.hidden = !(node.textContent || "").toLowerCase().includes(query);
    });
  };

  const baseOpenTax = openTaxForm;
  openTaxForm = function () {
    const draft = loadDraft();
    baseOpenTax();
    if (draft && currentAccount() && draft.accountId === currentAccount().id) {
      taxLines = Array.isArray(draft.lines) ? draft.lines : [];
      taxExpenses = Array.isArray(draft.expenses) ? draft.expenses : [];
      if (draft.business) fillBusinesses(draft.business);
      renderTaxLines();
      renderTaxExpenses();
      paintTaxTotals();
      toast("Tax return resumed");
    }
    paintLateTax();
  };

  const baseCloseTax = closeTaxForm;
  closeTaxForm = function () {
    saveDraft();
    baseCloseTax();
  };

  function loadDraft() {
    try {
      return JSON.parse(localStorage.getItem(DRAFT) || "null");
    } catch {
      return null;
    }
  }

  function saveDraft() {
    const account = currentAccount();
    if (!account) return;
    const business = chosenBusiness();
    if (!business && !taxLines.length && !taxExpenses.length) return;
    localStorage.setItem(DRAFT, JSON.stringify({
      accountId: account.id,
      business,
      lines: taxLines,
      expenses: taxExpenses,
    }));
  }

  function paintLateTax() {
    const asked = Number(ledger?.taxAskedAt) || 0;
    let note = $("tax-late-note");
    if (!note) {
      note = document.createElement("p");
      note.id = "tax-late-note";
      note.className = "quiet";
      $("tax-invoice")?.closest(".tax-invoice-box")?.append(note);
    }
    if (!asked) {
      note.hidden = true;
      return;
    }
    const late = Date.now() > asked + 15 * 60 * 1000;
    const penalty = ledger?.lateTaxPenalty || activeSettings().lateTaxPenalty || "0";
    note.hidden = false;
    note.textContent = late
      ? `This return is late. A penalty of ${formatAmount(penalty)} ₲ will be added to the bill.`
      : "File this return before the request time runs out.";
  }

  const baseCommit = commitTax;
  commitTax = async function () {
    await baseCommit();
    localStorage.removeItem(DRAFT);
  };

  setInterval(() => {
    if (idleUntil && sessionPh && idleUntil - Date.now() <= 15000 && idleUntil > Date.now() && !idleWarned) {
      idleWarned = true;
      toast("You will be logged out soon.");
    }
    if (!idleUntil || Date.now() >= idleUntil) idleWarned = false;
  }, 1000);

  const baseShowLogin = showLogin;
  showLogin = function (keepKeyboard) {
    baseShowLogin(keepKeyboard);
    paintLoginName();
  };

  function paintLoginName() {
    let node = $("login-terminal-name");
    if (!node) {
      node = document.createElement("p");
      node.id = "login-terminal-name";
      node.className = "quiet";
      $("login")?.querySelector(".login-brand")?.append(node);
    }
    const named = localStorage.getItem("gizbit-terminal-name") || ledger?.deviceName || "";
    node.textContent = named || "Gizbit Terminal";
    node.hidden = false;
  }

  function paintPrefs() {
    const data = prefs();
    document.body.classList.toggle("text-large", data.text === "large" || data.large === true);
    document.body.classList.toggle("high-contrast", data.contrast === true);
    document.body.classList.toggle("reduce-motion", data.motion === true);
    document.documentElement.style.setProperty("--text-scale", data.text === "large" || data.large ? "1.18" : "1");
  }

  function hushFields() {
    document.querySelectorAll("input, textarea").forEach((field) => {
      field.setAttribute("autocomplete", "off");
      field.setAttribute("autocorrect", "off");
      field.setAttribute("spellcheck", "false");
      if (field.type === "password") {
        field.setAttribute("autocomplete", "new-password");
        field.setAttribute("data-lpignore", "true");
      }
    });
  }

  function groupAmountFields(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.inputMode !== "numeric") return;
    if (/birth|date|pin|code|phone|qty|hours|rate/i.test(input.id || "")) return;
    const caret = input.selectionStart == null ? input.value.length : input.selectionStart;
    const digitsBefore = input.value.slice(0, caret).replace(/\D/g, "").length;
    const shown = formatTyping(input.value);
    if (shown === input.value) return;
    input.value = shown;
    let pos = 0;
    let seen = 0;
    while (pos < shown.length && seen < digitsBefore) {
      if (/\d/.test(shown[pos])) seen += 1;
      pos += 1;
    }
    try { input.setSelectionRange(pos, pos); } catch { /* Some inputs cannot move the caret. */ }
  }

  function mount() {
    hushFields();
    document.addEventListener("input", groupAmountFields);
    paintPrefs();
    paintLoginName();

    const offline = $("offline-banner");
    if (offline && !$("offline-retry")) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.id = "offline-retry";
      retry.className = "btn slim";
      retry.textContent = "Retry";
      retry.addEventListener("click", () => {
        catchUp().catch(() => {});
        publishPing(true).catch(() => {});
      });
      offline.after(retry);
      const syncRetry = () => {
        retry.hidden = offline.hidden;
      };
      const baseLink = setLink;
      setLink = function (on) {
        baseLink(on);
        syncRetry();
        const code = $("error-code");
        if (code) {
          code.hidden = on;
          code.textContent = on ? "" : "Error N-OFF";
        }
      };
      syncRetry();
    }

    if (!$("error-code")) {
      const code = document.createElement("p");
      code.id = "error-code";
      code.className = "quiet";
      code.hidden = true;
      $("offline-banner")?.after(code);
    }

    if (!$("staff-help")) {
      const help = document.createElement("button");
      help.type = "button";
      help.id = "staff-help";
      help.className = "btn ghost home-btn";
      help.textContent = "Staff help";
      help.addEventListener("click", async () => {
        const account = currentAccount();
        if (!account) return;
        try {
          await publish("Staff help", { v: 1, kind: "help", id: uid(), accountId: account.id, ph: sessionPh, ts: Date.now() });
          toast("Network has been told.");
        } catch {
          toast("Could not reach Network. Error N-OFF");
        }
      });
      $("open-activity")?.parentElement?.append(help);
    }

    const board = $("board-pane");
    if (board && !$("board-search")) {
      const label = document.createElement("label");
      label.className = "field";
      label.innerHTML = `<span>Search</span><input id="board-search" type="search" placeholder="Search leaderboard" autocomplete="off" />`;
      board.querySelector("h1")?.after(label);
      label.querySelector("input").addEventListener("input", () => renderBoard());
    }

    const assets = $("gov-assets-panel");
    if (assets && !$("asset-search")) {
      const label = document.createElement("label");
      label.className = "field";
      label.innerHTML = `<span>Search assets</span><input id="asset-search" type="search" placeholder="Search assets" autocomplete="off" />`;
      assets.before(label);
      label.querySelector("input").addEventListener("input", () => renderListed());
    }

    const calc = $("calc-pane");
    if (calc && !$("calc-copy")) {
      const copy = document.createElement("button");
      copy.type = "button";
      copy.id = "calc-copy";
      copy.className = "btn";
      copy.textContent = "Copy result";
      const clear = document.createElement("button");
      clear.type = "button";
      clear.id = "calc-clear";
      clear.className = "btn ghost";
      clear.textContent = "Clear";
      calc.append(copy, clear);
      copy.addEventListener("click", async () => {
        const text = `${$("euro-input").value} EUR = ${$("giz-input").value} gizbits`;
        try {
          await navigator.clipboard.writeText(text);
          toast("Result copied");
        } catch {
          toast(text);
        }
      });
      clear.addEventListener("click", () => {
        localStorage.removeItem("gizbit-terminal-calc");
        $("euro-input").value = "";
        $("giz-input").value = "";
        saveCalculator();
      });
    }

    const baseResetCalc = resetCalculator;
    resetCalculator = function () {
      const saved = localStorage.getItem("gizbit-terminal-calc");
      baseResetCalc();
      if (!saved) return;
    };

    ["sign-block", "send-sign-block", "tax-sign-block"].forEach((id) => {
      const block = $(id);
      if (!block || block.querySelector(".sign-redo")) return;
      const redo = document.createElement("button");
      redo.type = "button";
      redo.className = "btn ghost slim sign-redo";
      redo.textContent = "Redo signature";
      redo.addEventListener("click", () => block.querySelector(".pad-clear")?.click());
      block.append(redo);
    });

    const prefsPane = $("prefs-pane");
    if (prefsPane && !$("term-prefs")) {
      const box = document.createElement("div");
      box.id = "term-prefs";
      box.innerHTML = `
        <label class="field"><span><input id="pref-large" type="checkbox" /> Large text</span></label>
        <label class="field"><span><input id="pref-contrast" type="checkbox" /> High contrast</span></label>
        <label class="field"><span><input id="pref-sound" type="checkbox" /> Sound</span></label>
        <label class="field"><span><input id="pref-vibration" type="checkbox" /> Vibration</span></label>
        <label class="field"><span><input id="pref-motion" type="checkbox" /> Reduce motion</span></label>
        <label class="field"><span><input id="pref-clock" type="checkbox" /> 24-hour clock</span></label>
        <label class="field"><span><input id="pref-euro" type="checkbox" /> Hide euro value</span></label>`;
      prefsPane.append(box);
      const data = prefs();
      $("pref-large").checked = data.large === true;
      $("pref-contrast").checked = data.contrast === true;
      $("pref-sound").checked = data.sound !== false;
      $("pref-vibration").checked = data.vibration !== false;
      $("pref-motion").checked = data.motion === true;
      $("pref-clock").checked = data.clock24 === true;
      $("pref-euro").checked = data.hideEuro === true;
      box.addEventListener("change", () => {
        savePrefs({
          large: $("pref-large").checked,
          contrast: $("pref-contrast").checked,
          sound: $("pref-sound").checked,
          vibration: $("pref-vibration").checked,
          motion: $("pref-motion").checked,
          clock24: $("pref-clock").checked,
          hideEuro: $("pref-euro").checked,
        });
        if (sessionPh) paintAccount();
      });
    }

    const kiosk = $("settings");
    if (kiosk && !$("kiosk-name")) {
      const label = document.createElement("label");
      label.className = "field";
      label.innerHTML = `<span>Terminal name</span><input id="kiosk-name" maxlength="40" autocomplete="off" />`;
      $("sync-phones")?.before(label);
      const input = label.querySelector("input");
      input.value = localStorage.getItem("gizbit-terminal-name") || "";
      input.addEventListener("change", () => {
        localStorage.setItem("gizbit-terminal-name", input.value.trim().slice(0, 40));
        paintLoginName();
      });
    }
    if (kiosk && !$("kiosk-sync-time")) {
      const line = document.createElement("p");
      line.id = "kiosk-sync-time";
      line.className = "quiet";
      $("sync-phones")?.after(line);
    }
    const baseOpenSettings = openSettings;
    openSettings = function () {
      baseOpenSettings();
      const line = $("kiosk-sync-time");
      if (line) line.textContent = ledger?.ts ? `Last successful sync: ${formatDate(ledger.ts)} ${formatClock(ledger.ts)}` : "Last successful sync: none yet";
    };

    const activity = $("activity-pane");
    if (activity) {
      let startY = 0;
      activity.addEventListener("touchstart", (event) => {
        startY = event.touches[0].clientY;
      }, { passive: true });
      activity.addEventListener("touchend", (event) => {
        const y = event.changedTouches[0].clientY;
        if (activity.scrollTop <= 0 && y - startY > 70) {
          catchUp().then(() => {
            renderHistory();
            toast("Activity refreshed");
          }).catch(() => toast("Network cannot be reached. Error N-OFF"));
        }
      });
    }

    const basePlay = typeof playSuccess === "function" ? playSuccess : null;
    if (basePlay) {
      playSuccess = function () {
        if (pref("sound", true) === false) return;
        basePlay();
      };
    }
  }

  mount();
  paintCancel();
})();
