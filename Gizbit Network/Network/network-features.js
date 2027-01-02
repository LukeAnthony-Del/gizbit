/* Extra Network tools. Loaded after network.js. */
(function () {
  const BIN_KEY = "gizbit-recycle";
  const RECEIPT_KEY = "gizbit-receipt";
  const CASE_KEY = "gizbit-case";
  const SORT_KEY = "gizbit-account-sort";
  const UNLOCK_KEY = "gizbit-pass-unlocked";
  const TAX_WINDOW = 15 * 60 * 1000;
  let recycleBin = loadBin();
  let undoItem = null;
  let undoTimer = 0;
  let balancesUnlocked = sessionStorage.getItem(UNLOCK_KEY) === "1";
  let spendReceipt = "";
  let statementFrom = "";
  let statementTo = "";

  function loadBin() {
    try {
      const data = JSON.parse(localStorage.getItem(BIN_KEY) || "[]");
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function saveBin() {
    localStorage.setItem(BIN_KEY, JSON.stringify(recycleBin.slice(0, 200)));
  }

  function extraSettings(value) {
    const ids = (list) => (Array.isArray(list) ? list : []).filter((id) => typeof id === "string" && /^[\w-]{8,}$/.test(id)).slice(0, 40);
    const volume = Math.max(0, Math.min(100, Math.round(Number(value?.soundVolume))));
    const size = ["normal", "large", "xlarge"].includes(value?.textSize) ? value.textSize : "normal";
    const penalty = moneyText(value?.lateTaxPenalty, false) || "0";
    return {
      frozenAccounts: ids(value?.frozenAccounts),
      passcodeOn: value?.passcodeOn === true,
      passcodeHash: typeof value?.passcodeHash === "string" && /^[0-9a-f]{64}$/.test(value.passcodeHash) ? value.passcodeHash : "",
      soundOn: value?.soundOn !== false,
      soundVolume: Number.isFinite(volume) ? volume : 100,
      vibrationOn: value?.vibrationOn !== false,
      textSize: size,
      colorMode: ["light", "dark", "system"].includes(value?.colorMode) ? value.colorMode : "system",
      clock24: value?.clock24 === true,
      publishMode: value?.publishMode === true,
      lateTaxPenalty: penalty,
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

  const baseLoadSession = loadSession;
  loadSession = function () {
    const live = baseLoadSession();
    if (!live) return null;
    try {
      const data = JSON.parse(localStorage.getItem(SESSION) || "null");
      const asked = Number(data && data.taxAskedAt);
      if (Number.isFinite(asked) && asked > 0) live.taxAskedAt = asked;
    } catch {
      /* The live session still opens without the tax request time. */
    }
    return live;
  };
  if (sessionLive) {
    try {
      const data = JSON.parse(localStorage.getItem(SESSION) || "null");
      const asked = Number(data && data.taxAskedAt);
      if (Number.isFinite(asked) && asked > 0) sessionLive.taxAskedAt = asked;
    } catch {
      /* Keep the session that is already open. */
    }
  }

  const baseSanitize = sanitize;
  sanitize = function (account) {
    const clean = baseSanitize(account);
    if (!clean) return null;
    if (account.closed) {
      clean.closed = true;
      const closedAt = Number(account.closedAt);
      if (Number.isFinite(closedAt) && closedAt > 0) clean.closedAt = closedAt;
    }
    return clean;
  };
  state.accounts = state.accounts.map((account) => {
    const raw = (() => {
      try {
        const data = JSON.parse(localStorage.getItem(STORAGE) || "");
        return (data.accounts || []).find((item) => item && item.id === account.id) || account;
      } catch {
        return account;
      }
    })();
    return sanitize({ ...account, ...raw, ph: account.ph, pw: account.pw || raw.pw }) || account;
  });

  const baseCleanOrder = cleanOrder;
  cleanOrder = function (item) {
    const clean = baseCleanOrder(item);
    if (!clean) return null;
    const caseNo = String(item.caseNo || "").trim().slice(0, 16);
    if (caseNo) clean.caseNo = caseNo;
    const served = Math.max(0, Math.round(Number(item.servedMinutes) || 0));
    clean.servedMinutes = served;
    (item.charges || []).forEach((row, index) => {
      if (!clean.charges[index]) return;
      const chargeCase = String(row.caseNo || "").trim().slice(0, 16);
      if (chargeCase) clean.charges[index].caseNo = chargeCase;
      clean.charges[index].servedMinutes = Math.max(0, Math.round(Number(row.servedMinutes) || 0));
    });
    return clean;
  };
  for (let index = orders.length - 1; index >= 0; index -= 1) {
    const raw = loadList(ORDERS).find((item) => item && item.id === orders[index].id) || orders[index];
    const clean = cleanOrder(raw);
    if (clean) orders[index] = clean;
  }

  const baseCleanSpend = cleanSpend;
  cleanSpend = function (item) {
    const clean = baseCleanSpend(item);
    if (!clean) return null;
    const photo = cleanOrderPhoto(item.receipt);
    if (photo) clean.receipt = photo;
    return clean;
  };
  spends.forEach((item, index) => {
    const raw = loadList(SPENDS).find((row) => row && row.id === item.id) || item;
    const clean = cleanSpend(raw);
    if (clean) spends[index] = clean;
  });

  function liveAccounts() {
    return state.accounts.filter((account) => !account.closed);
  }

  function accountFrozen(id) {
    return (state.settings.frozenAccounts || []).includes(id);
  }

  function nextNumber(key) {
    const current = Math.max(0, Math.round(Number(localStorage.getItem(key) || "0")));
    const next = current + 1;
    localStorage.setItem(key, String(next));
    return next;
  }

  function stampReceipts() {
    let changed = false;
    const missing = requests.filter((item) => item && !item.receipt).sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));
    missing.forEach((item) => {
      item.receipt = nextNumber(RECEIPT_KEY);
      changed = true;
    });
    if (changed) saveRequests();
  }

  function stampCases() {
    let changed = false;
    orders.slice().sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0)).forEach((item) => {
      if (!item.caseNo) {
        item.caseNo = `GZ-${String(nextNumber(CASE_KEY)).padStart(4, "0")}`;
        changed = true;
      }
      (item.charges || []).forEach((row, index) => {
        if (!row.caseNo) {
          row.caseNo = `${item.caseNo}-${index + 1}`;
          changed = true;
        }
        if (row.servedMinutes == null) row.servedMinutes = 0;
      });
      if (item.servedMinutes == null) item.servedMinutes = 0;
    });
    if (changed) saveOrders();
  }

  function stampSoldDates() {
    let changed = false;
    assets.forEach((asset) => {
      if (!asset || !asset.claimed || asset.soldAt) return;
      const buy = assetBuys.find((item) => item.assetId === asset.id && item.status === "done");
      asset.soldAt = Number(buy && buy.ts) || Number(asset.ts) || Date.now();
      changed = true;
    });
    if (changed) saveAssets();
  }

  function stash(kind, label, payload, closed) {
    const row = { id: uid(), kind, label, deletedAt: Date.now(), payload };
    recycleBin.unshift(row);
    saveBin();
    offerUndo(row, closed);
    return row;
  }

  function offerUndo(row, closed) {
    undoItem = row;
    clearTimeout(undoTimer);
    const node = $("toast");
    if (!node) return;
    node.hidden = false;
    node.style.display = "flex";
    node.replaceChildren();
    const text = document.createElement("span");
    text.textContent = closed ? `${row.label} closed.` : `${row.label} deleted.`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "toast-undo";
    button.textContent = "Undo";
    button.addEventListener("click", () => restoreBin(row.id));
    node.append(text, button);
    undoTimer = window.setTimeout(() => {
      undoItem = null;
      node.hidden = true;
      node.style.display = "";
      node.replaceChildren();
    }, 6000);
  }

  function restoreBin(id) {
    const index = recycleBin.findIndex((item) => item.id === id);
    if (index < 0) return;
    const row = recycleBin[index];
    const payload = row.payload || {};
    if (row.kind === "account" && payload.account) {
      const existing = state.accounts.find((item) => item.id === payload.account.id);
      if (existing) {
        existing.closed = false;
        delete existing.closedAt;
      } else state.accounts.push(payload.account);
      saveAccounts();
    } else if (row.kind === "exchange" && payload.item) {
      if (!requests.some((item) => item.id === payload.item.id)) requests.unshift(payload.item);
      saveRequests();
    } else if (row.kind === "session" && payload.item) {
      if (payload.live) {
        sessionLive = payload.item;
        saveSession();
      } else if (!sessions.some((item) => item.id === payload.item.id)) sessions.unshift(payload.item);
      saveSessions();
    } else if (row.kind === "tax" && payload.item) {
      if (!taxes.some((item) => item.id === payload.item.id)) taxes.unshift(payload.item);
      saveTaxes();
    } else if (row.kind === "asset" && payload.item) {
      if (!assets.some((item) => item.id === payload.item.id)) assets.unshift(payload.item);
      saveAssets();
      publishAssets();
    } else if (row.kind === "spend" && payload.item) {
      if (!spends.some((item) => item.id === payload.item.id)) spends.unshift(payload.item);
      saveSpends();
    } else if (row.kind === "order" && payload.item) {
      if (!orders.some((item) => item.id === payload.item.id)) orders.unshift(payload.item);
      saveOrders();
    } else if (row.kind === "play" && payload.item) {
      if (!plays.some((item) => item.id === payload.item.id)) plays.unshift(payload.item);
      savePlays();
    } else if (row.kind === "law" && payload.item) {
      if (!laws.some((item) => item.id === payload.item.id)) laws.push(payload.item);
      saveLaws();
    } else if (row.kind === "note" && payload.item) {
      if (!notes.some((item) => item.id === payload.item.id)) notes.unshift(payload.item);
      saveNotes();
    }
    recycleBin.splice(index, 1);
    saveBin();
    undoItem = null;
    clearTimeout(undoTimer);
    const node = $("toast");
    if (node) {
      node.hidden = true;
      node.style.display = "";
    }
    render();
    publishLedger([]).catch(() => {});
    toast("Restored");
    paintBin();
  }

  function forgetBin(id) {
    recycleBin = recycleBin.filter((item) => item.id !== id);
    saveBin();
    paintBin();
  }

  const baseBuzz = buzz;
  buzz = function (ms) {
    if (state.settings.vibrationOn === false) return;
    baseBuzz(ms);
  };

  const basePlayPing = playPing;
  playPing = function () {
    if (state.settings.soundOn === false) return;
    basePlayPing();
  };

  const basePlayClip = playClip;
  playClip = function (id, options) {
    if (state.settings.soundOn === false) return;
    basePlayClip(id, options);
    const audio = $(id);
    if (audio) audio.volume = Math.max(0, Math.min(1, (Number(state.settings.soundVolume) || 0) / 100));
  };

  const baseClock = sessionClockTime;
  sessionClockTime = function (ts) {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hour12: state.settings.clock24 !== true,
    }).format(ts);
  };

  const baseWhen = formatWhen;
  formatWhen = function (ts) {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: state.settings.clock24 !== true,
    }).format(ts);
  };

  const baseSkip = skippedAttendance;
  skippedAttendance = function (id) {
    const account = state.accounts.find((item) => item.id === id);
    if (account && (account.closed || isClosedAccount(account))) return true;
    return baseSkip(id);
  };

  const baseTakeRequest = takeRequest;
  takeRequest = function (req) {
    const account = state.accounts.find((item) => item.id === req?.accountId);
    if (account && account.closed) {
      if (req && req.id) remember(req.id);
      publishReject(req.id, "That account is closed.");
      return false;
    }
    if (account && accountFrozen(account.id)) {
      if (req && req.id) remember(req.id);
      publishReject(req.id, "That account is frozen.");
      return false;
    }
    const ok = baseTakeRequest(req);
    if (ok && requests[0] && !requests[0].receipt) {
      requests[0].receipt = nextNumber(RECEIPT_KEY);
      saveRequests();
      renderRequests();
    }
    return ok;
  };

  const baseTakeTransfer = takeTransfer;
  takeTransfer = function (body) {
    const from = state.accounts.find((item) => item.id === body?.fromId);
    const to = state.accounts.find((item) => item.id === body?.toId);
    if ((from && from.closed) || (to && to.closed)) {
      if (body && body.id) remember(body.id);
      publishReject(body.id, "That account is closed.");
      return false;
    }
    if ((from && accountFrozen(from.id)) || (to && accountFrozen(to.id))) {
      if (body && body.id) remember(body.id);
      publishReject(body.id, "That account is frozen.");
      return false;
    }
    const ok = baseTakeTransfer(body);
    if (ok) {
      const row = requests.find((item) => item.id === body.id);
      if (row && !row.receipt) {
        row.receipt = nextNumber(RECEIPT_KEY);
        saveRequests();
      }
    }
    return ok;
  };

  const baseDecide = decide;
  decide = function (status, appliedAmount) {
    const item = requests.find((entry) => entry.id === decisionId && entry.status === "pending");
    if (item && status !== "denied" && accountFrozen(item.accountId)) {
      const error = $("decision-error");
      if (error) error.textContent = "That account is frozen.";
      return;
    }
    baseDecide(status, appliedAmount);
  };

  function closeAccount(id) {
    const account = state.accounts.find((item) => item.id === id);
    if (!account || account.closed) return;
    if (isClosedAccount(account)) {
      toast("The government and casino accounts stay open.");
      return;
    }
    account.closed = true;
    account.closedAt = Date.now();
    stash("account", account.name, { account: { ...account, closed: false } }, true);
    saveAccounts();
    logActivity(`Closed ${account.name}. History stays.`);
    render();
    publishLedger([]).catch(() => {});
  }

  deleteAccount = function (id) {
    closeAccount(id);
  };
  confirmDelete = function () {
    const id = pendingDelete;
    closeConfirm();
    if (id) closeAccount(id);
  };
  askDelete = function (id) {
    const account = state.accounts.find((item) => item.id === id);
    if (!account) return;
    pendingDelete = id;
    $("confirm-text").textContent = `Close ${account.name}? The account leaves both phones. Its history stays.`;
    $("confirm").hidden = false;
  };

  const baseDeleteLog = deleteLog;
  deleteLog = function (id) {
    const item = requests.find((row) => row.id === id);
    if (item) stash("exchange", item.name || "Exchange", { item: { ...item } });
    baseDeleteLog(id);
  };

  const baseDeleteSession = deleteSession;
  deleteSession = function (id) {
    const live = sessionLive && sessionLive.id === id ? { ...sessionLive } : null;
    const item = live || sessions.find((row) => row.id === id);
    if (item) stash("session", `Session ${sessionNumber(id)}`, { item: { ...item }, live: Boolean(live) });
    baseDeleteSession(id);
  };

  const baseDeleteTax = deleteTax;
  deleteTax = function (id) {
    const item = taxes.find((row) => row.id === id);
    if (item) stash("tax", item.business || "Tax return", { item: { ...item } });
    baseDeleteTax(id);
  };

  const baseDeleteAsset = deleteAsset;
  deleteAsset = function (id) {
    const item = assets.find((row) => row.id === id);
    if (item) stash("asset", item.name || "Asset", { item: { ...item } });
    baseDeleteAsset(id);
  };

  const baseDeleteSpend = deleteSpend;
  deleteSpend = function (id) {
    const item = spends.find((row) => row.id === id);
    if (item) stash("spend", item.name || "Expense", { item: { ...item } });
    baseDeleteSpend(id);
  };

  const baseDeleteOrder = deleteOrder;
  deleteOrder = function (id) {
    const item = orders.find((row) => row.id === id);
    if (item) stash("order", item.caseNo || item.accountName || "Charge", { item: JSON.parse(JSON.stringify(item)) });
    baseDeleteOrder(id);
  };

  const baseDeletePlay = deletePlay;
  deletePlay = function (id) {
    const item = plays.find((row) => row.id === id);
    if (item) stash("play", item.name || "Play", { item: { ...item } });
    baseDeletePlay(id);
  };

  const baseDeleteLaw = deleteLaw;
  deleteLaw = function (id) {
    const item = laws.find((row) => row.id === id);
    if (item) stash("law", item.name || "Crime", { item: JSON.parse(JSON.stringify(item)) });
    baseDeleteLaw(id);
  };

  const baseDeleteNote = deleteNote;
  deleteNote = function (id) {
    const item = notes.find((row) => row && row.id === id);
    if (item) stash("note", "Message", { item: JSON.parse(JSON.stringify(item)) });
    baseDeleteNote(id);
  };

  const baseRows = renderRows;
  renderRows = function () {
    const held = state.accounts;
    const closed = held.filter((account) => account.closed);
    state.accounts = held.filter((account) => !account.closed);
    try {
      baseRows();
    } finally {
      state.accounts = state.accounts.concat(closed);
    }
    paintSort();
    paintHiddenBalances();
  };

  const baseBank = paintBankTotal;
  paintBankTotal = function () {
    const held = state.accounts;
    state.accounts = held.filter((account) => !account.closed);
    try {
      baseBank();
    } finally {
      state.accounts = held;
    }
  };

  const baseMove = move;
  move = function (op) {
    const account = state.accounts.find((item) => item.id === $("move-account")?.value);
    if (account && account.closed) {
      if ($("move-error")) $("move-error").textContent = "That account is closed.";
      return;
    }
    if (account && accountFrozen(account.id)) {
      if ($("move-error")) $("move-error").textContent = "That account is frozen.";
      return;
    }
    baseMove(op);
  };

  const baseAccounts = renderAccounts;
  renderAccounts = function () {
    const held = state.accounts;
    state.accounts = held.filter((account) => !account.closed);
    baseAccounts();
    state.accounts = held;
  };

  const baseFillLocks = fillLockRows;
  fillLockRows = function () {
    const held = state.accounts;
    state.accounts = held.filter((account) => !account.closed);
    try {
      baseFillLocks();
    } finally {
      state.accounts = held;
    }
    if ((state.settings.frozenAccounts || []).length) {
      state.settings.frozenAccounts = [];
      saveAccounts();
    }
  };

  function paintFreezeButtons() {
    const box = $("lock-rows");
    if (!box) return;
    const frozen = new Set(state.settings.frozenAccounts || []);
    const accounts = liveAccounts().slice().sort((a, b) => a.name.localeCompare(b.name)).filter((item) => !isClosedAccount(item));
    [...box.children].forEach((row, index) => {
      row.querySelectorAll(".icon-freeze").forEach((node) => node.remove());
      const account = accounts[index];
      if (!account) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "icon-lock icon-freeze";
      const on = frozen.has(account.id);
      button.classList.toggle("is-locked", on);
      button.setAttribute("aria-label", on ? `Unfreeze ${account.name}` : `Freeze ${account.name}`);
      button.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3v18M5 7l14 10M19 7 5 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
      button.addEventListener("click", () => setAccountFreeze(account.id, !on));
      row.append(button);
    });
  }


  function setAccountFreeze(id, on) {
    const next = new Set(state.settings.frozenAccounts || []);
    if (on) next.add(id);
    else next.delete(id);
    state.settings.frozenAccounts = [...next];
    saveAccounts();
    fillLockRows();
    publishLedger([]).catch(() => {});
    toast(on ? "Account frozen" : "Account unfrozen");
  }

  const baseCard = exchangeCard;
  exchangeCard = function (item) {
    const node = baseCard(item);
    const time = node.querySelector("time");
    if (time && item.receipt) time.textContent = `${sessionClockTime(item.ts)} · No. ${item.receipt}`;
    return node;
  };

  const baseRequests = renderRequests;
  renderRequests = function () {
    stampReceipts();
    baseRequests();
    const list = $("request-list");
    if (!list) return;
    [...list.children].forEach((li) => {
      const time = li.querySelector("time");
      if (!time) return;
      const stamp = Date.parse(time.dateTime);
      const item = requests.find((row) => Number(row.ts) === stamp) || assetBuys.find((row) => Number(row.ts) === stamp);
      if (item && item.receipt) time.textContent = `${sessionClockTime(item.ts)} · No. ${item.receipt}`;
      if (li.classList.contains("is-pending") || li.classList.contains("is-debt")) {
        let wait = li.querySelector(".wait-age");
        if (!wait) {
          wait = document.createElement("span");
          wait.className = "wait-age";
          li.append(wait);
        }
        wait.textContent = `Waiting ${listedAge(stamp || Date.now())}`;
      }
    });
  };

  const baseStatementLines = accountStatementLines;
  accountStatementLines = function (account) {
    return baseStatementLines(account).filter((item) => inStatementRange(item.ts));
  };

  function inStatementRange(ts) {
    const time = Number(ts) || 0;
    if (statementFrom) {
      const start = new Date(`${statementFrom}T00:00:00`).getTime();
      if (time < start) return false;
    }
    if (statementTo) {
      const end = new Date(`${statementTo}T23:59:59`).getTime();
      if (time > end) return false;
    }
    return true;
  }

  const baseFillStatement = fillAccountStatement;
  fillAccountStatement = function (account) {
    baseFillStatement(account);
    const box = $("account-statement");
    const when = box && box.querySelector(".exchange-print-when");
    if (when && (statementFrom || statementTo)) {
      const fromLabel = statementFrom && typeof showDay === "function" ? showDay(statementFrom) : (statementFrom || "Start");
      const toLabel = statementTo && typeof showDay === "function" ? showDay(statementTo) : (statementTo || "today");
      when.textContent = `${fromLabel} to ${toLabel} · ${when.textContent}`;
    }
  };

  function statementPdf(text) {
    const lines = String(text || "").split("\n").slice(0, 48).map((line) => line.replace(/[^\x20-\x7E]/g, " ").replace(/[\\()]/g, " ").slice(0, 90));
    const content = ["BT", "/F1 11 Tf", "48 780 Td", ...lines.map((line, index) => `${index ? "0 -16 Td " : ""}(${line}) Tj`), "ET"].join("\n");
    const objects = [
      "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
      "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
      "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
      `4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj\n`,
      "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((object) => {
      offsets.push(pdf.length);
      pdf += object;
    });
    const xref = pdf.length;
    pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return pdf;
  }

  async function shareStatement() {
    const account = state.accounts.find((item) => item.id === viewingAccountId);
    if (!account) return;
    fillAccountStatement(account);
    const lines = accountStatementLines(account).slice().sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
    const text = [
      `${account.name} statement`,
      statementFrom || statementTo ? `From ${statementFrom && typeof showDay === "function" ? showDay(statementFrom) : (statementFrom || "the start")} to ${statementTo && typeof showDay === "function" ? showDay(statementTo) : (statementTo || "today")}` : "All exchanges",
      `Balance: ${formatFull(account.bal)} GZBT`,
      "",
      ...lines.map((item) => `${sessionDateLong(item.ts)} ${sessionClockTime(item.ts)}  ${statementKind(item)}  ${formatFull(item.amount)} GZBT  ${exchangeMemo(item) || ""}`),
    ].join("\n");
    const file = new File([statementPdf(text)], `${account.name.replace(/\s+/g, "-")}-statement.pdf`, { type: "application/pdf" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `${account.name} statement`, text: `${account.name} statement` });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: `${account.name} statement`, text });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
    toast("Statement saved. Share the file on WhatsApp.");
  }

  const baseTakeTax = takeTax;
  takeTax = function (body) {
    const ok = baseTakeTax(body);
    if (!ok) return ok;
    const item = taxes.find((row) => row.id === body.id);
    if (!item || !sessionLive || !sessionLive.taxAskedAt) return ok;
    if (Date.now() <= Number(sessionLive.taxAskedAt) + TAX_WINDOW) return ok;
    const penalty = BigInt(state.settings.lateTaxPenalty || "0");
    if (penalty <= 0n) {
      item.late = true;
      saveTaxes();
      return ok;
    }
    const invoice = BigInt(item.totals?.invoice || "0") + penalty;
    item.totals = { ...(item.totals || {}), latePenalty: penalty.toString(), invoice: invoice.toString() };
    item.late = true;
    saveTaxes();
    logActivity(`${item.owner} filed a late tax return. Late penalty ${formatAmount(penalty.toString())} ₲.`);
    return ok;
  };

  const baseOpenSpend = openSpend;
  openSpend = function (id) {
    baseOpenSpend(id);
    const item = spends.find((entry) => entry.id === id);
    const body = $("spend-view") && $("spend-view").querySelector(".archive-body");
    if (!body) return;
    let photo = $("spend-view-receipt");
    if (!photo) {
      photo = document.createElement("img");
      photo.id = "spend-view-receipt";
      photo.className = "spend-receipt";
      photo.alt = "Receipt";
      body.append(photo);
    }
    if (item && item.receipt) {
      photo.src = item.receipt;
      photo.hidden = false;
    } else photo.hidden = true;
  };

  const baseConfirmSpend = confirmSpend;
  confirmSpend = function () {
    const editId = spendEditId;
    const before = spends[0] && spends[0].id;
    baseConfirmSpend();
    const item = editId ? spends.find((row) => row.id === editId) : (spends[0] && spends[0].id !== before ? spends[0] : null);
    if (spendReceipt && item) {
      item.receipt = spendReceipt;
      saveSpends();
    }
    spendReceipt = "";
    const preview = $("spend-receipt-preview");
    if (preview) preview.hidden = true;
  };

  const baseConfirmSalary = confirmSalarySpend;
  confirmSalarySpend = function (error, sign) {
    const before = spends[0] && spends[0].id;
    baseConfirmSalary(error, sign);
    if (spendReceipt && spends[0] && spends[0].id !== before) {
      spends[0].receipt = spendReceipt;
      saveSpends();
    }
  };

  const baseConfirmOrder = confirmOrder;
  confirmOrder = function () {
    const before = new Set(orders.map((item) => item.id));
    baseConfirmOrder();
    stampCases();
    orders.forEach((item) => {
      if (!before.has(item.id) && item.servedMinutes == null) item.servedMinutes = 0;
    });
    saveOrders();
  };

  const baseOpenOrder = openOrder;
  openOrder = function (id) {
    stampCases();
    baseOpenOrder(id);
    const item = orders.find((entry) => entry.id === id);
    const table = $("order-view-table");
    const body = $("order-view") && $("order-view").querySelector(".archive-body");
    if (!item || !table || !body) return;
    const sentence = Number(item.minutes) || 0;
    const served = Math.max(0, Math.round(Number(item.servedMinutes) || 0));
    const left = Math.max(0, sentence - served);
    table.append(factsRow("Case number", item.caseNo || "—"));
    (item.charges || []).forEach((row) => {
      table.append(factsRow(row.caseNo || "Charge", `${row.name} · served ${formatServed(row.servedMinutes || 0)} of ${formatServed(row.minutes || 0)}`));
    });
    table.append(factsRow("Time served so far", formatServed(served)));
    table.append(factsRow("Time remaining", formatServed(left)));
    table.append(factsRow("Sentence", left <= 0 && sentence > 0 ? "Served" : sentence > 0 ? "Still to serve" : "No jail time"));
    let form = $("order-served-form");
    if (!form) {
      form = document.createElement("div");
      form.id = "order-served-form";
      form.className = "order-served-form";
      form.innerHTML = `<label class="field"><span>Record time served (minutes)</span><input id="order-served-input" inputmode="numeric" autocomplete="off" /></label><button type="button" id="order-served-save" class="btn">Save time served</button><button type="button" id="order-print" class="btn ghost">Print this order</button>`;
      body.append(form);
      form.querySelector("#order-served-save").addEventListener("click", () => {
        const current = orders.find((entry) => entry.id === orderOpenId);
        if (!current) return;
        const raw = String($("order-served-input").value || "").replace(/\D/g, "");
        current.servedMinutes = Math.max(0, Math.round(Number(raw) || 0));
        saveOrders();
        publishLedger([]).catch(() => {});
        openOrder(current.id);
        toast("Time served saved");
      });
      form.querySelector("#order-print").addEventListener("click", () => printOneOrder(orderOpenId));
    }
    if ($("order-served-input")) $("order-served-input").value = String(served);
  };

  function printOneOrder(id) {
    const item = orders.find((entry) => entry.id === id);
    if (!item) return;
    const box = ensurePrintBox("order-print-sheet");
    box.replaceChildren();
    const title = document.createElement("h1");
    title.textContent = `Judicial order ${item.caseNo || ""}`.trim();
    box.append(title);
    const table = document.createElement("table");
    [
      ["Account", item.accountName],
      ["Case", item.caseNo || "—"],
      ["Charges", (item.charges || []).map((row) => `${row.caseNo || ""} ${row.name}`.trim()).join(", ")],
      ["Fine", `${formatAmount(item.fine)} ₲`],
      ["Sentence", formatServed(item.minutes)],
      ["Time served", formatServed(item.servedMinutes || 0)],
      ["Time remaining", formatServed(Math.max(0, (Number(item.minutes) || 0) - (Number(item.servedMinutes) || 0)))],
      ["Date", sessionDateLong(item.ts)],
    ].forEach(([label, value]) => table.append(factsRow(label, value)));
    box.append(table);
    document.body.classList.add("print-order");
    window.print();
  }

  function printLawBook() {
    const box = ensurePrintBox("order-print-sheet");
    box.replaceChildren();
    const title = document.createElement("h1");
    title.textContent = "The Judicial Order";
    box.append(title);
    const penalty = document.createElement("p");
    penalty.textContent = `Late tax penalty: ${formatAmount(state.settings.lateTaxPenalty || "0")} ₲`;
    box.append(penalty);
    laws.forEach((law) => {
      const block = document.createElement("section");
      const name = document.createElement("h2");
      name.textContent = law.name;
      const note = document.createElement("p");
      note.textContent = law.note || "";
      block.append(name, note);
      lawDegrees(law).forEach((degree) => {
        const line = document.createElement("p");
        line.textContent = `${degree.name}: fine ${formatAmount(degree.fine || "0")} ₲, time ${formatServed(degree.minutes || 0)}`;
        block.append(line);
      });
      box.append(block);
    });
    document.body.classList.add("print-order");
    window.print();
  }

  function ensurePrintBox(id) {
    let box = $(id);
    if (!box) {
      box = document.createElement("article");
      box.id = id;
      box.hidden = true;
      document.body.append(box);
    }
    box.hidden = false;
    return box;
  }

  const baseLedger = ledgerPayload;
  ledgerPayload = function (applied, answered) {
    const payload = baseLedger(applied, answered);
    payload.accounts = payload.accounts.filter((account) => {
      const live = state.accounts.find((item) => item.id === account.id);
      return !live || !live.closed;
    });
    payload.settings = state.settings;
    payload.taxAskedAt = sessionLive && sessionLive.taxAskedAt ? sessionLive.taxAskedAt : 0;
    payload.lateTaxPenalty = state.settings.lateTaxPenalty || "0";
    const fits = (body) => encode("Balances updated", body).length <= 3900;
    const orderRows = orders.slice(0, 12).map((item) => ({
      id: item.id,
      accountId: item.accountId,
      caseNo: item.caseNo || "",
      fine: item.fine || "0",
      paidFine: item.paidFine || "0",
      minutes: Number(item.minutes) || 0,
      servedMinutes: Number(item.servedMinutes) || 0,
    }));
    const taxRows = taxes.filter((item) => item.status !== "paid").slice(0, 8).map((item) => ({
      id: item.id,
      accountId: item.accountId,
      invoice: item.totals?.invoice || "0",
      status: item.status,
    }));
    const keptOrders = [];
    orderRows.forEach((row) => {
      if (fits({ ...payload, orders: keptOrders.concat([row]) })) keptOrders.push(row);
    });
    if (keptOrders.length) payload.orders = keptOrders;
    const keptTaxes = [];
    taxRows.forEach((row) => {
      if (fits({ ...payload, taxesDue: keptTaxes.concat([row]) })) keptTaxes.push(row);
    });
    if (keptTaxes.length) payload.taxesDue = keptTaxes;
    return payload;
  };

  const baseHandle = handleMessage;
  handleMessage = async function (data, bucket) {
    const text = await messageText(data);
    const body = decode(text);
    if (body && body.v === 1 && body.kind === "cancel") {
      noteCursor(data);
      takeCancel(body);
      return;
    }
    if (body && body.v === 1 && body.kind === "help") {
      noteCursor(data);
      takeHelp(body);
      return;
    }
    return baseHandle(data, bucket);
  };

  function takeCancel(body) {
    if (!body || !body.id || !remember(`cancel:${body.id}`)) return;
    const item = requests.find((row) => row.id === body.id && row.status === "pending");
    if (!item) {
      publish("Cancel refused", { v: 1, kind: "reject", id: body.id, reason: "Network already confirmed that exchange.", ts: Date.now() }).catch(() => {});
      return;
    }
    const account = state.accounts.find((row) => row.id === item.accountId);
    if (!account || body.ph !== account.ph) {
      publishReject(body.id, "The password did not match.");
      return;
    }
    item.status = "denied";
    item.applied = "";
    saveRequests();
    render();
    publishDecision(item);
    publishLedger([]).catch(() => {});
    logActivity(`${item.name} cancelled a pending ${item.op}.`);
    toast("Pending exchange cancelled");
  }

  let helpRingTimer = 0;
  let helpCall = null;

  function hideHelpBanner() {
    const node = $("incoming");
    if (!node || node.dataset.help !== "1") return;
    node.classList.remove("is-down");
    node.setAttribute("aria-hidden", "true");
    node.dataset.help = "";
    node.dataset.goto = "";
  }

  function stopHelpRing() {
    window.clearTimeout(helpRingTimer);
    helpRingTimer = 0;
    if (typeof stopRingtone === "function") stopRingtone();
    hideHelpBanner();
  }

  function takeHelp(body) {
    if (!body || !body.id || !remember(`help:${body.id}`)) return;
    const account = state.accounts.find((item) => item.id === body.accountId);
    const name = account ? account.name : "A Terminal";
    helpCall = { id: body.id, accountId: body.accountId || "", name };
    logActivity(`${name} asked staff for help.`);
    const node = $("incoming");
    if (node) {
      node.textContent = `${name} asked staff for help.`;
      node.dataset.goto = "help";
      node.dataset.help = "1";
      node.setAttribute("aria-hidden", "false");
      node.classList.add("is-down");
      clearTimeout(bannerTimer);
    }
    toast(`${name} asked staff for help`);
    if (typeof playRingtone === "function") playRingtone();
    window.clearTimeout(helpRingTimer);
    helpRingTimer = window.setTimeout(() => stopHelpRing(), 12000);
    publish("Help received", { v: 1, kind: "help-ack", id: body.id, ts: Date.now() }).catch(() => {});
  }

  window.takeHelp = takeHelp;
  window.answerHelpCall = function () {
    const call = helpCall;
    stopHelpRing();
    helpCall = null;
    if (!call) return;
    publish("Staff is coming", { v: 1, kind: "help-coming", id: call.id, accountId: call.accountId, ts: Date.now() }).catch(() => {});
  };

  const baseRender = render;
  render = function () {
    stampReceipts();
    stampCases();
    stampSoldDates();
    baseRender();
    paintChrome();
  };

  function currentSort() {
    const sort = localStorage.getItem(SORT_KEY) || "balance";
    return sort === "opened" || sort === "age" ? sort : "balance";
  }

  function paintSort() {
    const sort = currentSort();
    const slider = $("account-sort");
    if (!slider) return;
    slider.dataset.pane = sort;
    slider.querySelectorAll("button").forEach((button) => {
      button.setAttribute("aria-selected", button.dataset.pane === sort ? "true" : "false");
    });
  }

  function setAccountSort(id) {
    localStorage.setItem(SORT_KEY, id === "opened" || id === "age" ? id : "balance");
    paintSort();
    renderRows();
  }

  function closeAccountSort() {
    const sheet = $("account-sort-sheet");
    if (sheet) sheet.hidden = true;
    const filter = $("account-filter");
    if (filter) filter.setAttribute("aria-pressed", "false");
  }

  function paintHiddenBalances() {
    const hide = state.settings.passcodeOn && state.settings.passcodeHash && !balancesUnlocked;
    document.body.classList.toggle("balances-hidden", Boolean(hide));
    if (!hide) return;
    document.querySelectorAll("#rows .bal-short, #rows .bal-full, #bank-sum").forEach((node) => {
      node.dataset.real = node.textContent;
      node.textContent = "••••";
    });
  }

  function paintChrome() {
    if (typeof applyColorMode === "function") applyColorMode(state.settings.colorMode);
    document.body.classList.toggle("text-large", state.settings.textSize === "large");
    document.body.classList.toggle("text-xlarge", state.settings.textSize === "xlarge");
    document.body.classList.toggle("publish-mode", state.settings.publishMode === true);
    const refresh = $("repair-phone");
    if (refresh) refresh.hidden = state.settings.publishMode === true;
    const hint = $("install-hint");
    if (hint && state.settings.publishMode) hint.hidden = true;
    paintSessionWarn();
    paintTaxRequest();
    paintPassGate();
    paintDisplaySettings();
    paintBin();
    const lock = $("pass-lock");
    if (lock) lock.hidden = !(state.settings.passcodeOn && state.settings.passcodeHash && !balancesUnlocked);
  }

  function paintSessionWarn() {
    const page = $("sessions");
    if (!page) return;
    let note = $("session-next-day");
    if (!note) {
      note = document.createElement("p");
      note.id = "session-next-day";
      note.className = "session-next-day";
      page.querySelector("hr")?.after(note);
    }
    const started = sessionLive ? new Date(sessionLive.started) : null;
    const now = new Date();
    const overnight = Boolean(started && (started.getFullYear() !== now.getFullYear() || started.getMonth() !== now.getMonth() || started.getDate() !== now.getDate()));
    note.hidden = !overnight;
    note.textContent = overnight ? `Session ${sessionNumber(sessionLive.id)} is still open from ${sessionDateLong(sessionLive.started)}.` : "";
  }

  function paintTaxRequest() {
    const view = $("session-view");
    if (!view) return;
    let button = $("request-tax");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.id = "request-tax";
      button.className = "btn";
      button.textContent = "Request Tax Returns";
      button.addEventListener("click", requestTaxReturns);
      $("session-exchanges-go")?.after(button);
    }
    const live = Boolean(sessionLive && viewingSession === sessionLive.id);
    button.hidden = !live;
    button.disabled = Boolean(sessionLive && sessionLive.taxAskedAt);
    if (sessionLive && sessionLive.taxAskedAt) button.textContent = "Tax returns requested";
    else button.textContent = "Request Tax Returns";
  }

  function requestTaxReturns() {
    if (!sessionLive) return;
    sessionLive.taxAskedAt = Date.now();
    saveSession();
    publishLedger([]).catch(() => {});
    toast("Tax returns requested");
    paintTaxRequest();
  }

  function paintPassGate() {
    let gate = $("pass-lock");
    if (!gate) {
      gate = document.createElement("div");
      gate.id = "pass-lock";
      gate.className = "pass-lock";
      gate.hidden = true;
      gate.innerHTML = `<form id="pass-lock-form" class="sheet-card"><h2>Enter passcode</h2><label class="field"><span>Passcode</span><input id="pass-lock-input" type="password" inputmode="numeric" maxlength="12" autocomplete="off" /></label><p id="pass-lock-error" class="error" role="status"></p><button type="submit" class="btn">Unlock</button></form>`;
      document.body.append(gate);
      gate.querySelector("form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const typed = $("pass-lock-input").value;
        const hash = await hashPassword(typed);
        if (hash !== state.settings.passcodeHash) {
          $("pass-lock-error").textContent = "That passcode does not match.";
          return;
        }
        balancesUnlocked = true;
        sessionStorage.setItem(UNLOCK_KEY, "1");
        $("pass-lock-input").value = "";
        $("pass-lock-error").textContent = "";
        render();
      });
    }
  }

  function paintColorModePicker() {
    const select = $("set-color-mode");
    if (!select || typeof mountPicker !== "function") return;
    let root = $("set-color-mode-pick");
    if (!root) {
      root = document.createElement("div");
      root.id = "set-color-mode-pick";
      root.className = "picker";
      select.hidden = true;
      select.after(root);
    }
    const value = ["light", "dark", "system"].includes(select.value) ? select.value : "system";
    mountPicker(root, [
      { value: "light", label: "Light" },
      { value: "dark", label: "Dark" },
      { value: "system", label: "System" },
    ], value, (picked) => {
      select.value = picked;
      select.dispatchEvent(new Event("change"));
    });
  }

  function paintDisplaySettings() {
    const sound = $("set-sound");
    if (sound) sound.checked = state.settings.soundOn !== false;
    const volume = $("set-volume");
    if (volume && document.activeElement !== volume) volume.value = String(state.settings.soundVolume ?? 100);
    const vib = $("set-vibration");
    if (vib) vib.checked = state.settings.vibrationOn !== false;
    const size = $("set-text-size");
    if (size) size.value = state.settings.textSize || "normal";
    const color = $("set-color-mode");
    if (color) color.value = state.settings.colorMode || "system";
    paintColorModePicker();
    const clock = $("set-clock24");
    if (clock) clock.checked = state.settings.clock24 === true;
    const publish = $("set-publish");
    if (publish) publish.checked = state.settings.publishMode === true;
    const passOn = $("set-passcode-on");
    if (passOn) passOn.checked = state.settings.passcodeOn === true;
    const penalty = $("late-tax-penalty");
    if (penalty && document.activeElement !== penalty) penalty.value = state.settings.lateTaxPenalty && state.settings.lateTaxPenalty !== "0" ? formatFull(state.settings.lateTaxPenalty) : "";
  }

  function paintBin() {
    const list = $("recycle-list");
    const empty = $("recycle-empty");
    if (!list) return;
    list.replaceChildren();
    if (empty) empty.hidden = recycleBin.length > 0;
    recycleBin.forEach((row) => {
      const item = document.createElement("article");
      item.className = "recycle-row";
      const name = document.createElement("strong");
      name.textContent = row.label;
      const when = document.createElement("span");
      when.className = "recycle-when";
      when.textContent = `${row.kind} · ${formatWhen(row.deletedAt)}`;
      const tools = document.createElement("div");
      tools.className = "recycle-tools";
      const restore = document.createElement("button");
      restore.type = "button";
      restore.className = "btn slim";
      restore.textContent = "Restore";
      restore.addEventListener("click", () => restoreBin(row.id));
      const wipe = document.createElement("button");
      wipe.type = "button";
      wipe.className = "btn ghost slim";
      wipe.textContent = "Delete forever";
      wipe.addEventListener("click", () => forgetBin(row.id));
      tools.append(restore, wipe);
      item.append(name, when, tools);
      list.append(item);
    });
  }

  function saveDisplay() {
    state.settings.soundOn = $("set-sound") ? $("set-sound").checked : true;
    state.settings.soundVolume = $("set-volume") ? Math.max(0, Math.min(100, Number($("set-volume").value) || 0)) : 100;
    state.settings.vibrationOn = $("set-vibration") ? $("set-vibration").checked : true;
    state.settings.textSize = $("set-text-size") ? $("set-text-size").value : "normal";
    state.settings.colorMode = $("set-color-mode") && ["light", "dark", "system"].includes($("set-color-mode").value) ? $("set-color-mode").value : "system";
    state.settings.clock24 = $("set-clock24") ? $("set-clock24").checked : false;
    state.settings.publishMode = $("set-publish") ? $("set-publish").checked : false;
    state.settings.passcodeOn = $("set-passcode-on") ? $("set-passcode-on").checked : false;
    saveAccounts();
    render();
  }

  function mountUi() {
    if (!$("account-sort-sheet")) {
      const sheet = document.createElement("div");
      sheet.id = "account-sort-sheet";
      sheet.className = "sheet";
      sheet.hidden = true;
      sheet.innerHTML = `<div class="sheet-card" role="dialog" aria-labelledby="account-sort-title"><h2 id="account-sort-title">Sort accounts</h2><div id="account-sort" class="exchange-switch account-sort-switch" role="tablist" aria-label="Sort accounts" data-pane="balance"><span class="exchange-switch-pill" aria-hidden="true"></span><button type="button" role="tab" data-pane="balance" aria-selected="true">Balance</button><button type="button" role="tab" data-pane="opened" aria-selected="false">Opened</button><button type="button" role="tab" data-pane="age" aria-selected="false">Age</button></div><button type="button" id="account-sort-close" class="btn ghost">Close</button></div>`;
      document.body.append(sheet);
      sheet.addEventListener("click", (event) => {
        if (event.target === sheet) closeAccountSort();
      });
      $("account-sort-close").addEventListener("click", closeAccountSort);
    }
    if ($("account-sort") && !$("account-sort").dataset.bound) {
      $("account-sort").dataset.bound = "1";
      $("account-sort").querySelectorAll("button").forEach((button) => {
        button.addEventListener("click", () => {
          setAccountSort(button.dataset.pane);
        });
      });
      paintSort();
    }
    if ($("account-filter") && !$("account-filter").dataset.bound) {
      $("account-filter").dataset.bound = "1";
      $("account-filter").addEventListener("click", () => {
        const sheet = $("account-sort-sheet");
        if (!sheet) return;
        const open = sheet.hidden;
        sheet.hidden = !open;
        $("account-filter").setAttribute("aria-pressed", open ? "true" : "false");
        paintSort();
      });
    }

    window.setStatementRange = function (from, to) {
      statementFrom = from || "";
      statementTo = to || "";
    };
    window.shareStatement = shareStatement;

    const spendBody = $("spend-new") && $("spend-new").querySelector(".archive-body");
    if (spendBody && !$("spend-receipt")) {
      const wrap = document.createElement("div");
      wrap.className = "field";
      wrap.innerHTML = `<span>Receipt photo (optional)</span><input id="spend-receipt" type="file" accept="image/*" /><img id="spend-receipt-preview" class="spend-receipt" alt="Receipt preview" hidden />`;
      $("spend-error")?.before(wrap);
      wrap.querySelector("#spend-receipt").addEventListener("change", async (event) => {
        const file = event.target.files && event.target.files[0];
        spendReceipt = "";
        const preview = $("spend-receipt-preview");
        if (!file) {
          if (preview) preview.hidden = true;
          return;
        }
        try {
          spendReceipt = await compressOrderPhoto(file);
          if (preview) {
            preview.src = spendReceipt;
            preview.hidden = false;
          }
        } catch (err) {
          if ($("spend-error")) $("spend-error").textContent = err && err.message ? err.message : "That receipt could not be read.";
        }
      });
    }

    const lawBody = $("order-law") && $("order-law").querySelector(".archive-body");
    if (lawBody && !$("late-tax-penalty")) {
      const box = document.createElement("div");
      box.className = "late-tax-box";
      box.innerHTML = `<label class="field"><span>Late tax penalty</span><input id="late-tax-penalty" inputmode="numeric" autocomplete="off" placeholder="0" /></label><p class="quiet">Added to a tax bill filed after the 15 minute request. It cannot be charged as a new charge.</p><button type="button" id="law-print" class="btn">Print the Judicial Order</button>`;
      lawBody.prepend(box);
      box.querySelector("#late-tax-penalty").addEventListener("change", () => {
        const raw = String($("late-tax-penalty").value || "").replace(/\D/g, "");
        state.settings.lateTaxPenalty = raw ? (moneyText(raw, false) || "0") : "0";
        saveAccounts();
        publishLedger([]).catch(() => {});
        toast("Late tax penalty saved");
      });
      box.querySelector("#law-print").addEventListener("click", printLawBook);
    }

    const settings = $("settings") && $("settings").querySelector(".settings-list");
    if (settings && !$("open-display")) {
      const display = document.createElement("button");
      display.type = "button";
      display.id = "open-display";
      display.className = "settings-row";
      display.innerHTML = `<span>Display and sound</span>`;
      const bin = document.createElement("button");
      bin.type = "button";
      bin.id = "open-recycle";
      bin.className = "settings-row";
      bin.innerHTML = `<span>Recycle bin</span>`;
      settings.append(display, bin);
      display.addEventListener("click", () => openSetting("set-display"));
      bin.addEventListener("click", () => openSetting("set-recycle"));
    }

    if (!$("set-display")) {
      const page = document.createElement("section");
      page.id = "set-display";
      page.className = "side-page";
      page.setAttribute("aria-hidden", "true");
      page.innerHTML = `<div class="archive-head"><button type="button" id="display-back" class="side-back">Back</button></div><div class="archive-body"><h1>Display and sound</h1><label class="display-tick"><input id="set-passcode-on" type="checkbox" /><span>Network passcode</span></label><label class="field"><span>New passcode</span><input id="set-passcode" type="password" maxlength="12" autocomplete="off" /></label><button type="button" id="set-passcode-save" class="btn">Save passcode</button><label class="display-tick"><input id="set-sound" type="checkbox" /><span>Sound</span></label><label class="field"><span>Volume</span><input id="set-volume" type="range" min="0" max="100" /></label><label class="display-tick"><input id="set-vibration" type="checkbox" /><span>Vibration</span></label><label class="field"><span>Text size</span><select id="set-text-size"><option value="normal">Normal</option><option value="large">Large</option><option value="xlarge">Extra large</option></select></label><label class="field"><span>Appearance</span><select id="set-color-mode"><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></label><label class="display-tick"><input id="set-clock24" type="checkbox" /><span>24-hour clock</span></label><label class="display-tick"><input id="set-publish" type="checkbox" /><span>Publish mode</span></label><p class="quiet">Publish mode hides Refresh Files and the install hint.</p></div>`;
      (document.querySelector(".app") || document.body).append(page);
      $("display-back").addEventListener("click", () => setSide("set-display", false));
      ["set-sound", "set-vibration", "set-clock24", "set-publish", "set-passcode-on", "set-text-size", "set-color-mode"].forEach((id) => {
        $(id)?.addEventListener("change", saveDisplay);
      });
      paintColorModePicker();
      $("set-volume")?.addEventListener("input", saveDisplay);
      $("set-passcode-save")?.addEventListener("click", async () => {
        const typed = String($("set-passcode").value || "").trim();
        if (typed.length < 4) {
          toast("Use at least 4 characters.");
          return;
        }
        state.settings.passcodeHash = await hashPassword(typed);
        state.settings.passcodeOn = true;
        $("set-passcode").value = "";
        balancesUnlocked = false;
        sessionStorage.removeItem(UNLOCK_KEY);
        saveAccounts();
        render();
        toast("Passcode saved");
      });
    }

    if (!$("set-recycle")) {
      const page = document.createElement("section");
      page.id = "set-recycle";
      page.className = "side-page";
      page.setAttribute("aria-hidden", "true");
      page.innerHTML = `<div class="archive-head"><button type="button" id="recycle-back" class="side-back">Back</button></div><div class="archive-body"><h1>Recycle bin</h1><p id="recycle-empty" class="empty">Nothing deleted yet.</p><div id="recycle-list"></div></div>`;
      (document.querySelector(".app") || document.body).append(page);
      $("recycle-back").addEventListener("click", () => setSide("set-recycle", false));
    }

    const baseOpen = openSetting;
    openSetting = function (id) {
      if (id === "set-display" || id === "set-recycle") {
        ["set-presets", "set-taxes", "set-terms", "set-roles", "set-lock", "set-connections", "set-backups", "set-blocks", "set-display", "set-recycle"].forEach((name) => setSide(name, name === id));
        paintDisplaySettings();
        paintBin();
        return;
      }
      baseOpen(id);
    };
  }

  window.addEventListener("afterprint", () => {
    document.body.classList.remove("print-order");
    const box = $("order-print-sheet");
    if (box) box.hidden = true;
  });

  if ((state.settings.frozenAccounts || []).length) {
    state.settings.frozenAccounts = [];
    saveAccounts();
  }

  mountUi();
  stampReceipts();
  stampCases();
  stampSoldDates();
  render();
  setInterval(() => {
    if ($("request-list")) renderRequests();
  }, 30000);
})();
