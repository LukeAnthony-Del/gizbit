/* Extra Terminal tools. Loaded after terminal.js. */
(function () {
  const PREFS = "gizbit-terminal-prefs";
  const RECENT = "gizbit-terminal-recent-send";
  const DRAFT = "gizbit-terminal-tax-draft";
  const TRIES = "gizbit-terminal-tries";
  const LOCK_MS = 30000;
  const MAX_TRIES = 5;
  let idleWarned = false;

  function readStore() {
    try {
      const data = JSON.parse(localStorage.getItem(PREFS) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch {
      return {};
    }
  }

  function accountIdNow() {
    const account = typeof currentAccount === "function" ? currentAccount() : null;
    return account?.id || "";
  }

  function prefs() {
    const store = readStore();
    const id = accountIdNow();
    if (id && store.byAccount && store.byAccount[id] && typeof store.byAccount[id] === "object") return store.byAccount[id];
    if (store.byAccount) return {};
    const flat = { ...store };
    delete flat.byAccount;
    return flat;
  }

  function savePrefs(next) {
    const store = readStore();
    const id = accountIdNow();
    const byAccount = store.byAccount && typeof store.byAccount === "object" ? { ...store.byAccount } : {};
    if (id) byAccount[id] = { ...prefs(), ...next };
    localStorage.setItem(PREFS, JSON.stringify({ byAccount }));
    paintPrefs();
  }

  function pref(name, fallback) {
    const data = prefs();
    return data[name] == null ? fallback : data[name];
  }

  window.terminalAccountPrefs = prefs;
  window.terminalSaveAccountPrefs = savePrefs;

  const baseNormalize = normalizeSettings;
  normalizeSettings = function (value) {
    const next = baseNormalize(value);
    next.frozenAccounts = cleanIdList(value?.frozenAccounts, 40);
    next.lateTaxPenalty = moneyText(value?.lateTaxPenalty, false) || "0";
    next.staffHelpOff = Array.isArray(value?.staffHelpOff)
      ? [...new Set(value.staffHelpOff.filter((id) => typeof id === "string" && /^[\w-]{8,}$/.test(id)))].slice(0, 40)
      : [];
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
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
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
      paintLockFinger();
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
    if (matched && typeof matchingLogin === "function" && !matchingLogin(hashes).length) {
      message.textContent = "This account cannot log in on Terminal.";
      return;
    }
    if (password.trim() && (ledger?.accounts || []).length && !matched) {
      const state = noteFail();
      if (state.until) message.textContent = "Too many tries. Wait 30 seconds.";
      else {
        const left = MAX_TRIES - state.fails;
        message.textContent = `That password does not match. ${left} ${left === 1 ? "try" : "tries"} left.`;
      }
      paintLockFinger();
    }
  };

  const basePaint = paintAccount;
  paintAccount = function () {
    basePaint();
    paintPrefs();
    const account = currentAccount();
    const wordsNode = ensure("balance-words", $("balance-full"));
    const euroNode = $("balance-euro");
    if (euroNode) euroNode.remove();
    if (!account) {
      if (wordsNode) wordsNode.textContent = "";
      return;
    }
    if (wordsNode) wordsNode.textContent = words(account.bal);
    paintHomeExtras();
    paintStaffHelp();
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
    $("home-duties")?.remove();
    const wait = $("exchange-wait");
    if (wait && pendingExchangeId) {
      wait.hidden = false;
      const text = $("exchange-wait-text");
      if (text) text.textContent = "Waiting on Network";
    }
  }

  function staffHelpBlocked() {
    const account = currentAccount();
    return Boolean(account && (activeSettings().staffHelpOff || []).includes(account.id));
  }

  function paintStaffHelp() {
    const help = $("staff-help");
    if (!help) return;
    const blocked = staffHelpBlocked();
    help.disabled = blocked;
    help.classList.toggle("is-blocked", blocked);
    help.setAttribute("aria-disabled", blocked ? "true" : "false");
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
    const rows = [...list.children];
    const groups = [];
    rows.forEach((row) => {
      const time = row.querySelector("time");
      const stamp = time ? (Date.parse(time.dateTime) || Date.now()) : Date.now();
      if (time) time.textContent = formatClock(stamp);
      const day = formatDate(stamp);
      const last = groups[groups.length - 1];
      if (!last || last.day !== day) groups.push({ day, rows: [row] });
      else last.rows.push(row);
    });
    list.replaceChildren();
    const query = ($("activity-search")?.value || "").trim();
    groups.forEach((group, index) => {
      const block = document.createElement("li");
      block.className = "day-group";
      if (!query && index > 0 && !historyOpenedDays.has(group.day)) block.classList.add("is-shut");
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "day-head";
      const label = document.createElement("span");
      label.textContent = group.day;
      toggle.append(label);
      toggle.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
      const fold = document.createElement("div");
      fold.className = "day-fold";
      const body = document.createElement("ul");
      body.className = "day-body history";
      if (!block.classList.contains("is-shut")) group.rows.forEach((row) => body.append(row));
      fold.append(body);
      toggle.addEventListener("click", () => {
        block.classList.toggle("is-shut");
        if (block.classList.contains("is-shut")) historyOpenedDays.delete(group.day);
        else {
          historyOpenedDays.add(group.day);
          if (!body.childElementCount) group.rows.forEach((row) => body.append(row));
        }
      });
      block.append(toggle, fold);
      list.append(block);
    });
  };

  const baseSendAccounts = renderSendAccounts;
  renderSendAccounts = function () {
    baseSendAccounts();
    $("recent-sends")?.remove();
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
    paintLoginLook();
    paintLockFinger();
    if ($("account-pick-page")) $("account-pick-page").hidden = true;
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
    const custom = named && named !== "Gizbit Terminal" ? named : "";
    node.textContent = custom;
    node.hidden = !custom;
  }

  function paintLoginLook() {
    document.body.classList.remove("text-large", "text-xlarge", "high-contrast", "reduce-motion", "buttons-big");
    document.documentElement.style.setProperty("--text-scale", "1");
  }

  function paintPrefs() {
    if (!sessionPh) {
      paintLoginLook();
      return;
    }
    const data = prefs();
    const size = data.textSize === "xlarge" ? "xlarge" : data.textSize === "large" || data.text === "large" || data.large === true ? "large" : "normal";
    document.body.classList.toggle("text-large", size === "large");
    document.body.classList.toggle("text-xlarge", size === "xlarge");
    document.body.classList.toggle("high-contrast", data.contrast === true);
    document.body.classList.toggle("reduce-motion", data.motion === true);
    document.documentElement.style.setProperty("--text-scale", size === "xlarge" ? "1.55" : size === "large" ? "1.22" : "1");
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
    paintLoginLook();
    paintLockFinger();
    bindLoginHold();
    bindStaffComing();
    const zoomPane = $("prefs-pane");
    if (zoomPane) {
      zoomPane.addEventListener("gesturestart", (event) => event.preventDefault());
      zoomPane.addEventListener("touchmove", (event) => {
        if (event.touches.length > 1) event.preventDefault();
      }, { passive: false });
    }

    if (!$("staff-help")) {
      const help = document.createElement("button");
      help.type = "button";
      help.id = "staff-help";
      help.className = "btn ghost home-btn";
      help.textContent = "Staff help";
      help.addEventListener("click", async () => {
        const account = currentAccount();
        if (!account || staffHelpBlocked()) return;
        try {
          await publish("Staff help", { v: 1, kind: "help", id: uid(), accountId: account.id, ph: sessionPh, ts: Date.now() });
          toast("Network has been told.");
        } catch {
          toast("Could not reach Network. Error N-OFF");
        }
      });
      $("open-activity")?.parentElement?.append(help);
      paintStaffHelp();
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
        <label class="tick"><input id="pref-contrast" type="checkbox" /><span>High contrast</span></label>
        <label class="tick"><input id="pref-sound" type="checkbox" /><span>Sound</span></label>
        <label class="tick"><input id="pref-vibration" type="checkbox" /><span>Vibration</span></label>
        <label class="tick"><input id="pref-motion" type="checkbox" /><span>Reduce motion</span></label>`;
      prefsPane.append(box);
      const data = prefs();
      $("pref-contrast").checked = data.contrast === true;
      $("pref-sound").checked = data.sound !== false;
      $("pref-vibration").checked = data.vibration !== false;
      $("pref-motion").checked = data.motion === true;
      box.addEventListener("change", () => {
        savePrefs({
          contrast: $("pref-contrast").checked,
          sound: $("pref-sound").checked,
          vibration: $("pref-vibration").checked,
          motion: $("pref-motion").checked,
        });
        if (sessionPh) paintAccount();
      });
    }

    const kiosk = $("settings");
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
          }).catch(() => toast("Could not refresh activity"));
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

  const FINGER = "gizbit-terminal-finger";
  let loginHeld = false;
  let loginHoldTimer = 0;

  function bytesToText(bytes) {
    let text = "";
    new Uint8Array(bytes).forEach((value) => { text += String.fromCharCode(value); });
    return btoa(text);
  }

  function textToBytes(text) {
    return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
  }

  async function askFingerprint() {
    if (!window.PublicKeyCredential || !navigator.credentials) throw new Error("This phone cannot use a fingerprint.");
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const saved = localStorage.getItem(FINGER);
    if (!saved) {
      const created = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: "Gizbit Terminal", id: location.hostname },
          user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "luke", displayName: "Luke" },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
          timeout: 60000,
        },
      });
      if (!created) throw new Error("The fingerprint did not match.");
      localStorage.setItem(FINGER, bytesToText(created.rawId));
      return;
    }
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: textToBytes(saved) }],
        userVerification: "required",
        timeout: 60000,
      },
    });
    if (!assertion) throw new Error("The fingerprint did not match.");
  }

  function paintLockFinger() {
    const button = $("login-finger");
    if (!button) return;
    button.hidden = !lockedOut();
  }

  function openAccountPick() {
    const page = $("account-pick-page");
    const list = $("account-pick-list");
    if (!page || !list) return;
    $("login").hidden = true;
    page.hidden = false;
    list.innerHTML = "";
    const accounts = (ledger?.accounts || []).filter((account) => account && !isClosedAccount(account));
    if (!accounts.length) {
      const empty = document.createElement("p");
      empty.className = "quiet";
      empty.textContent = "No accounts are ready to open.";
      list.append(empty);
      return;
    }
    accounts.forEach((account) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn";
      button.textContent = account.name || "Account";
      button.addEventListener("click", () => {
        if (accountIsLocked(account.id)) {
          toast("This account is locked.");
          return;
        }
        if (frozen(account.id)) {
          toast("This account is frozen.");
          return;
        }
        if (!enterAccount(account)) {
          toast("This account cannot log in on Terminal.");
          return;
        }
        clearFails();
        showCourtNotice();
        paintHomeExtras();
        paintPrefs();
      });
      list.append(button);
    });
  }

  function bindLoginHold() {
    const button = $("login-go");
    const form = $("login-form");
    if (!button || button.dataset.hold) return;
    button.dataset.hold = "1";
    const stopHold = () => {
      window.clearTimeout(loginHoldTimer);
      loginHoldTimer = 0;
    };
    button.addEventListener("pointerdown", () => {
      loginHeld = false;
      stopHold();
      loginHoldTimer = window.setTimeout(async () => {
        loginHoldTimer = 0;
        loginHeld = true;
        try {
          await askFingerprint();
          openAccountPick();
        } catch (error) {
          $("login-msg").textContent = error && error.message ? error.message : "The fingerprint did not match.";
        }
      }, 1500);
    });
    button.addEventListener("pointerup", stopHold);
    button.addEventListener("pointercancel", stopHold);
    button.addEventListener("pointerleave", stopHold);
    form?.addEventListener("submit", (event) => {
      if (!loginHeld) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      loginHeld = false;
    }, true);
    $("login-finger")?.addEventListener("click", async () => {
      try {
        await askFingerprint();
        clearFails();
        paintLockFinger();
        $("login-msg").textContent = "The lock is cleared.";
      } catch (error) {
        $("login-msg").textContent = error && error.message ? error.message : "The fingerprint did not match.";
      }
    });
    $("account-pick-back")?.addEventListener("click", () => showLogin());
  }

  function bindStaffComing() {
    $("staff-coming-ok")?.addEventListener("click", () => {
      if ($("staff-coming")) $("staff-coming").hidden = true;
    });
  }

  mount();
  paintCancel();
  $("open-prefs")?.addEventListener("click", () => {
    const data = prefs();
    if ($("pref-contrast")) $("pref-contrast").checked = data.contrast === true;
    if ($("pref-sound")) $("pref-sound").checked = data.sound !== false;
    if ($("pref-vibration")) $("pref-vibration").checked = data.vibration !== false;
    if ($("pref-motion")) $("pref-motion").checked = data.motion === true;
    paintPrefs();
  });
})();
