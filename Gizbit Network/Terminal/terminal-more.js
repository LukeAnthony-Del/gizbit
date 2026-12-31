/* Terminal extras: settings, favourites, history, and sounds. */
(function () {
  const PREFS = "gizbit-terminal-prefs";
  const FAV_PEOPLE = "gizbit-terminal-fav-send";
  const FAV_AMOUNT = "gizbit-terminal-fav-amount";
  const CALC_HIST = "gizbit-terminal-calc-hist";
  const TILES = "gizbit-terminal-tiles";

  function prefs() {
    try {
      const data = JSON.parse(localStorage.getItem(PREFS) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch {
      return {};
    }
  }

  function savePrefs(patch) {
    const next = { ...prefs(), ...patch };
    localStorage.setItem(PREFS, JSON.stringify(next));
    applyLook();
  }

  function readList(key) {
    try {
      const data = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function applyLook() {
    const data = prefs();
    const scale = Math.max(1, Math.min(1.7, Number(data.textScale) || 1));
    document.documentElement.style.setProperty("--text-scale", String(scale));
    document.body.classList.toggle("buttons-big", data.bigButtons === true);
  }

  function tone(freq, start, dur) {
    try {
      const data = prefs();
      if (data.sound === false) return;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + dur);
    } catch { /* A blocked audio context stays quiet. */ }
  }

  window.playReject = function () {
    tone(320, 0, 0.18);
    tone(240, 0.2, 0.22);
    tone(160, 0.44, 0.4);
    if (typeof buzz === "function") buzz(40);
  };

  const baseFinish = finishExchange;
  finishExchange = function (id, status) {
    const waiting = id && id === pendingExchangeId;
    baseFinish(id, status);
    if (waiting && status && status !== "pending" && status !== "denied") {
      if (typeof buzz === "function") buzz(80);
    }
  };

  const basePaint = paintAccount;
  paintAccount = function () {
    basePaint();
    applyLook();
    const account = currentAccount();
    const balance = $("balance");
    if (balance && account) {
      const digits = String(account.bal || "").replace(/\D/g, "");
      balance.classList.toggle("is-lucky", digits.startsWith("777") || String(balance.textContent || "").replace(/\D/g, "").startsWith("777"));
    }
    paintSessionSpend();
    paintTileOrder();
  };

  function paintSessionSpend() {
    const account = currentAccount();
    let line = $("session-spend");
    if (!line) {
      line = document.createElement("p");
      line.id = "session-spend";
      line.className = "quiet";
      $("balance-full")?.after(line);
    }
    if (!account) {
      line.textContent = "";
      return;
    }
    const start = Number(ledger?.sessionStarted) || 0;
    if (!ledger?.sessionLive || !start) {
      line.hidden = true;
      return;
    }
    line.hidden = false;
    const spent = (ledger.requests || []).filter((item) => {
      if (Number(item.ts) < start) return false;
      if (item.status === "denied" || item.status === "pending") return false;
      if (item.op === "withdraw" && item.accountId === account.id) return true;
      if ((item.op === "transfer" || item.op === "send") && item.accountId === account.id) return true;
      return false;
    }).reduce((sum, item) => sum + BigInt(item.applied || item.amount || "0"), 0n);
    line.textContent = `Spent this session: ${formatAmount(spent.toString())} ₲`;
  }

  function usualAmounts() {
    const account = currentAccount();
    const counts = {};
    (ledger?.requests || []).forEach((item) => {
      if (!account || item.accountId !== account.id) return;
      const amount = String(item.amount || "");
      if (!/^\d+$/.test(amount)) return;
      counts[amount] = (counts[amount] || 0) + 1;
    });
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 3);
  }

  function addUsual(box, allowed) {
    if (!box) return;
    const fav = localStorage.getItem(FAV_AMOUNT) || "";
    const amounts = [];
    if (fav) amounts.push(fav);
    usualAmounts().forEach((amount) => {
      if (!amounts.includes(amount)) amounts.push(amount);
    });
    amounts.forEach((amount) => {
      if (allowed && !allowed(amount)) return;
      if ([...box.querySelectorAll("button")].some((button) => button.dataset.amount === amount)) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn line";
      button.dataset.amount = amount;
      button.textContent = `${formatAmount(amount)} · usual`;
      button.addEventListener("click", () => {
        if (box.id === "send-presets") {
          sendAmount = amount;
          renderSendPresets();
          revealSend();
        } else {
          chosenAmount = amount;
          if ($("other-amount")) $("other-amount").value = "";
          renderPresets();
          revealSteps();
        }
      });
      box.prepend(button);
    });
    box.hidden = box.childElementCount === 0;
  }

  const basePresets = renderPresets;
  renderPresets = function () {
    basePresets();
    addUsual($("presets"), (amount) => typeof amountAllowed === "function" ? amountAllowed(amount) : true);
  };

  const baseSendPresets = renderSendPresets;
  renderSendPresets = function () {
    baseSendPresets();
    addUsual($("send-presets"), (amount) => typeof sendAmountAllowed === "function" ? sendAmountAllowed(amount) : true);
  };

  function paintFavourites() {
    const select = $("send-account");
    if (!select) return;
    let box = $("fav-sends");
    if (!box) {
      box = document.createElement("div");
      box.id = "fav-sends";
      box.className = "recent-sends";
      ($("recent-sends") || select.closest(".field"))?.after(box);
    }
    const favs = readList(FAV_PEOPLE);
    box.replaceChildren();
    favs.forEach((id) => {
      const person = (ledger?.accounts || []).find((item) => item.id === id);
      if (!person) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn ghost";
      button.textContent = `★ ${person.name}`;
      button.addEventListener("click", () => {
        sendAccountId = person.id;
        select.value = person.id;
        revealSend();
      });
      box.append(button);
    });
    let star = $("fav-person");
    if (!star) {
      star = document.createElement("button");
      star.type = "button";
      star.id = "fav-person";
      star.className = "btn ghost";
      star.textContent = "Favourite this person";
      box.after(star);
      star.addEventListener("click", () => {
        if (!sendAccountId) return;
        const next = readList(FAV_PEOPLE).filter((id) => id !== sendAccountId);
        next.unshift(sendAccountId);
        localStorage.setItem(FAV_PEOPLE, JSON.stringify(next.slice(0, 8)));
        paintFavourites();
      });
    }
    let pin = $("pin-amount");
    if (!pin && $("send-presets")) {
      pin = document.createElement("button");
      pin.type = "button";
      pin.id = "pin-amount";
      pin.className = "btn ghost";
      pin.textContent = "Pin this amount";
      $("send-presets").after(pin);
      pin.addEventListener("click", () => {
        if (!sendAmount) return;
        localStorage.setItem(FAV_AMOUNT, sendAmount);
        toast("Amount pinned");
        renderSendPresets();
      });
    }
  }

  const baseSendAccounts = renderSendAccounts;
  renderSendAccounts = function () {
    baseSendAccounts();
    paintFavourites();
  };

  function paintGovExtras() {
    const account = currentAccount();
    const taxes = $("gov-taxes-panel");
    if (taxes && !$("past-tax-head")) {
      const head = document.createElement("h2");
      head.id = "past-tax-head";
      head.textContent = "Past tax returns";
      $("gov-tax-list")?.before(head);
    }
    let ordersBox = $("gov-orders-panel");
    if (!ordersBox && taxes) {
      ordersBox = document.createElement("div");
      ordersBox.id = "gov-orders-panel";
      taxes.after(ordersBox);
    }
    if (ordersBox && account) {
      const rows = (ledger?.orders || []).filter((item) => item.accountId === account.id);
      ordersBox.innerHTML = `<h2>Your judicial orders</h2>`;
      if (!rows.length) ordersBox.innerHTML += `<p class="quiet">No judicial orders for this account.</p>`;
      rows.forEach((item) => {
        const line = document.createElement("p");
        const due = BigInt(item.fine || "0") - BigInt(item.paidFine || "0");
        line.textContent = `${(item.charges || []).join(", ") || "Order"} · fine ${formatAmount(item.fine || "0")} ₲ · unpaid ${formatAmount((due > 0n ? due : 0n).toString())} ₲ · refusal fine ${formatAmount(item.refusalFine || "0")} ₲`;
        ordersBox.append(line);
      });
    }
  }

  const baseGov = renderTaxDash;
  renderTaxDash = function () {
    baseGov();
    paintGovExtras();
  };

  function paintCalcHistory() {
    const pane = $("calc-pane");
    if (!pane) return;
    let box = $("calc-history");
    if (!box) {
      box = document.createElement("div");
      box.id = "calc-history";
      pane.append(box);
    }
    const rows = readList(CALC_HIST);
    box.innerHTML = `<h2>Calculator history</h2>`;
    if (!rows.length) box.innerHTML += `<p class="quiet">Conversions show up here.</p>`;
    rows.forEach((item) => {
      const line = document.createElement("p");
      line.className = "quiet";
      line.textContent = `${item.euro || "0"} EUR = ${item.giz || "0"} ₲`;
      box.append(line);
    });
  }

  function rememberCalc() {
    const euro = $("euro-input")?.value || "";
    const giz = $("giz-input")?.value || "";
    if (!euro && !giz) return;
    const rows = readList(CALC_HIST);
    const last = rows[0];
    if (last && last.euro === euro && last.giz === giz) return;
    rows.unshift({ euro, giz, ts: Date.now() });
    localStorage.setItem(CALC_HIST, JSON.stringify(rows.slice(0, 20)));
    paintCalcHistory();
  }

  ["euro-input", "giz-input"].forEach((id) => {
    $(id)?.addEventListener("change", rememberCalc);
    $(id)?.addEventListener("blur", rememberCalc);
  });

  function paintSignatures() {
    const pane = $("prefs-pane");
    if (!pane) return;
    let box = $("past-signs");
    if (!box) {
      box = document.createElement("div");
      box.id = "past-signs";
      pane.append(box);
    }
    const signs = typeof loadSigns === "function" ? loadSigns() : {};
    const ids = Object.keys(signs);
    box.innerHTML = `<h2>Past signatures</h2>`;
    if (!ids.length) box.innerHTML += `<p class="quiet">Signatures you make on this terminal show up here.</p>`;
    ids.slice(0, 12).forEach((id) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn ghost";
      button.textContent = "Show signature";
      button.addEventListener("click", () => showSavedSignature(signs[id]));
      box.append(button);
    });
  }

  function tileOrder() {
    const saved = readList(TILES);
    const fallback = ["open-calc", "open-board", "open-gov", "open-game"];
    const order = saved.filter((id) => fallback.includes(id));
    fallback.forEach((id) => {
      if (!order.includes(id)) order.push(id);
    });
    return order;
  }

  function paintTileOrder() {
    const row = document.querySelector(".app-row");
    if (!row) return;
    tileOrder().forEach((id) => {
      const tile = $(id);
      if (tile) row.append(tile);
    });
  }

  function mountSettings() {
    const pane = $("prefs-pane");
    if (!pane || $("more-prefs")) return;
    const box = document.createElement("div");
    box.id = "more-prefs";
    const data = prefs();
    box.innerHTML = `
      <label class="field"><span>Terminal name</span><input id="pref-terminal-name" maxlength="40" autocomplete="off" /></label>
      <label class="field"><span><input id="pref-big-buttons" type="checkbox" /> Bigger buttons</span></label>
      <label class="field"><span>Text size</span><input id="pref-text-scale" type="range" min="100" max="170" step="5" /></label>
      <label class="field"><span>Auto log out</span><input id="pref-idle" type="range" min="30" max="180" step="15" /><span id="pref-idle-word" class="quiet"></span></label>
      <p class="quiet">Home tiles</p>
      <div id="tile-order" class="tile-move"></div>`;
    pane.append(box);
    $("pref-terminal-name").value = localStorage.getItem("gizbit-terminal-name") || "";
    $("pref-big-buttons").checked = data.bigButtons === true;
    $("pref-text-scale").value = String(Math.round((Number(data.textScale) || 1) * 100));
    $("pref-idle").value = String(data.idleSec || 120);
    const paintIdle = () => {
      $("pref-idle-word").textContent = `${$("pref-idle").value} seconds`;
    };
    paintIdle();
    const paintTiles = () => {
      const host = $("tile-order");
      host.replaceChildren();
      tileOrder().forEach((id, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn ghost";
        button.textContent = $(id)?.getAttribute("aria-label") || id;
        button.addEventListener("click", () => {
          const order = tileOrder();
          if (index === 0) return;
          const swap = order[index - 1];
          order[index - 1] = order[index];
          order[index] = swap;
          localStorage.setItem(TILES, JSON.stringify(order));
          paintTileOrder();
          paintTiles();
        });
        host.append(button);
      });
    };
    paintTiles();
    box.addEventListener("change", () => {
      localStorage.setItem("gizbit-terminal-name", $("pref-terminal-name").value.trim().slice(0, 40));
      savePrefs({
        bigButtons: $("pref-big-buttons").checked,
        textScale: Number($("pref-text-scale").value) / 100,
        idleSec: Number($("pref-idle").value) || 120,
      });
      paintIdle();
    });
    $("pref-text-scale").addEventListener("input", () => {
      savePrefs({ textScale: Number($("pref-text-scale").value) / 100 });
    });
    $("pref-idle").addEventListener("input", paintIdle);
  }

  function paintHomeCancel() {
    const wait = $("exchange-wait");
    if (!wait) return;
    let button = $("home-exchange-cancel");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.id = "home-exchange-cancel";
      button.className = "btn ghost";
      button.textContent = "Cancel exchange";
      wait.append(button);
      button.addEventListener("click", () => $("exchange-cancel")?.click());
    }
    button.hidden = !pendingExchangeId;
  }

  const baseWait = paintExchangeWait;
  paintExchangeWait = function () {
    baseWait();
    paintHomeCancel();
  };

  const basePrefsOpen = typeof openPrefs === "function" ? null : null;
  void basePrefsOpen;

  mountSettings();
  applyLook();
  paintCalcHistory();
  paintSignatures();
  paintTileOrder();
  if ($("inbox-pane")) $("inbox-pane").hidden = true;
  window.addEventListener("gizbit-ledger", () => {
    if (sessionPh) paintAccount();
    paintGovExtras();
  });
  $("open-prefs")?.addEventListener("click", () => {
    mountSettings();
    paintSignatures();
  });
  $("term-prefs")?.addEventListener("change", () => {
    window.setTimeout(applyLook, 0);
  });
})();
