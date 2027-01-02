/* Terminal extras: settings, favourites, history, and sounds. */
(function () {
  const PREFS = "gizbit-terminal-prefs";
  const TILES = "gizbit-terminal-tiles";

  function prefs() {
    if (typeof window.terminalAccountPrefs === "function") return window.terminalAccountPrefs();
    try {
      const data = JSON.parse(localStorage.getItem(PREFS) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch {
      return {};
    }
  }

  function savePrefs(patch) {
    if (typeof window.terminalSaveAccountPrefs === "function") window.terminalSaveAccountPrefs(patch);
    else localStorage.setItem(PREFS, JSON.stringify({ ...prefs(), ...patch }));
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
    if (!sessionPh) {
      document.body.classList.remove("text-large", "text-xlarge", "high-contrast", "reduce-motion", "buttons-big");
      document.documentElement.style.setProperty("--text-scale", "1");
      return;
    }
    const data = prefs();
    const size = data.textSize === "xlarge" ? "xlarge" : data.textSize === "large" || data.large === true ? "large" : "normal";
    document.body.classList.toggle("text-large", size === "large");
    document.body.classList.toggle("text-xlarge", size === "xlarge");
    document.documentElement.style.setProperty("--text-scale", size === "xlarge" ? "1.55" : size === "large" ? "1.22" : "1");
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
    const to = sendAccountId;
    const counts = {};
    if (!account || !to) return [];
    (ledger?.requests || []).forEach((item) => {
      if (item.accountId !== account.id) return;
      if (item.op !== "transfer" && item.op !== "send") return;
      if (item.toId !== to && item.toAccountId !== to && item.destId !== to) return;
      const amount = String(item.amount || "");
      if (!/^\d+$/.test(amount)) return;
      counts[amount] = (counts[amount] || 0) + 1;
    });
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 2);
  }

  function addUsual(box, allowed) {
    if (!box) return;
    usualAmounts().forEach((amount) => {
      if (allowed && !allowed(amount)) return;
      if ([...box.querySelectorAll("button")].some((button) => button.dataset.amount === amount && /usual/.test(button.textContent))) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn line";
      button.dataset.amount = amount;
      button.textContent = `${formatAmount(amount)} · usual`;
      button.addEventListener("click", () => {
        sendAmount = amount;
        if ($("send-amount")) $("send-amount").value = formatTyping(amount);
        renderSendPresets();
        revealSend();
      });
      box.prepend(button);
    });
    box.hidden = box.childElementCount === 0;
  }

  const baseSendPresets = renderSendPresets;
  renderSendPresets = function () {
    baseSendPresets();
    addUsual($("send-presets"), (amount) => typeof sendAmountAllowed === "function" ? sendAmountAllowed(amount) : true);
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

  function tileOrder() {
    const saved = Array.isArray(prefs().tiles) ? prefs().tiles : readList(TILES);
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
      <label class="tick"><input id="pref-big-buttons" type="checkbox" /><span>Bigger buttons</span></label>
      <p class="quiet">Appearance</p>
      <div class="type-slider color-slider" id="color-slider" data-color="system">
        <span class="type-knob" aria-hidden="true"></span>
        <button type="button" data-color="light">Light</button>
        <button type="button" data-color="dark">Dark</button>
        <button type="button" data-color="system">System</button>
      </div>
      <p class="quiet">Text size</p>
      <div class="type-slider size-slider" id="text-slider" data-size="normal">
        <span class="type-knob" aria-hidden="true"></span>
        <button type="button" data-size="normal">Normal</button>
        <button type="button" data-size="large">Large</button>
        <button type="button" data-size="xlarge">Extra large</button>
      </div>
      <p class="quiet">Auto log out</p>
      <div class="type-slider idle-slider" id="idle-slider" data-idle="120">
        <span class="type-knob" aria-hidden="true"></span>
        <button type="button" data-idle="30">30 sec</button>
        <button type="button" data-idle="60">1 min</button>
        <button type="button" data-idle="90">1 min 30</button>
        <button type="button" data-idle="120">2 min</button>
      </div>`;
    pane.append(box);
    $("pref-big-buttons").checked = data.bigButtons === true;
    paintColorSlider(typeof terminalColorMode === "function" ? terminalColorMode() : "system");
    paintSizeSlider(data.textSize === "xlarge" ? "xlarge" : data.textSize === "large" || data.large === true ? "large" : "normal");
    paintIdleSlider([30, 60, 90, 120].includes(Number(data.idleSec)) ? Number(data.idleSec) : 120);
    box.querySelectorAll("#color-slider button").forEach((button) => {
      button.addEventListener("click", () => {
        if (typeof applyTerminalColor === "function") applyTerminalColor(button.dataset.color);
        paintColorSlider(button.dataset.color);
      });
    });
    box.querySelectorAll("#text-slider button").forEach((button) => {
      button.addEventListener("click", () => {
        savePrefs({ textSize: button.dataset.size, large: false });
        paintSizeSlider(button.dataset.size);
      });
    });
    box.querySelectorAll("#idle-slider button").forEach((button) => {
      button.addEventListener("click", () => {
        savePrefs({ idleSec: Number(button.dataset.idle) });
        paintIdleSlider(Number(button.dataset.idle));
        if (typeof bumpIdle === "function") bumpIdle();
      });
    });
    $("pref-big-buttons").addEventListener("change", () => {
      savePrefs({ bigButtons: $("pref-big-buttons").checked });
    });
  }

  function paintColorSlider(mode) {
    const slider = $("color-slider");
    if (slider) slider.dataset.color = mode === "light" || mode === "dark" ? mode : "system";
  }

  function paintSizeSlider(size) {
    const slider = $("text-slider");
    if (slider) slider.dataset.size = size;
  }

  function paintIdleSlider(seconds) {
    const slider = $("idle-slider");
    if (slider) slider.dataset.idle = String(seconds);
  }

  function bindTileDrag() {
    const row = document.querySelector(".app-row");
    if (!row || row.dataset.dragReady) return;
    row.dataset.dragReady = "1";
    let dragId = "";
    let startX = 0;
    let startY = 0;
    let moved = false;
    row.addEventListener("pointerdown", (event) => {
      const tile = event.target.closest(".app-tile");
      if (!tile) return;
      dragId = tile.id;
      startX = event.clientX;
      startY = event.clientY;
      moved = false;
      tile.setPointerCapture?.(event.pointerId);
    });
    row.addEventListener("pointermove", (event) => {
      if (!dragId) return;
      if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) < 12) return;
      moved = true;
      const over = document.elementFromPoint(event.clientX, event.clientY)?.closest(".app-tile");
      if (!over || over.id === dragId) return;
      const order = tileOrder();
      const from = order.indexOf(dragId);
      const to = order.indexOf(over.id);
      if (from < 0 || to < 0) return;
      order.splice(from, 1);
      order.splice(to, 0, dragId);
      savePrefs({ tiles: order });
      paintTileOrder();
    });
    const stop = (event) => {
      if (moved) {
        event.preventDefault();
        const tile = $(dragId);
        tile?.addEventListener("click", (click) => {
          click.preventDefault();
          click.stopImmediatePropagation();
        }, { capture: true, once: true });
      }
      dragId = "";
      moved = false;
    };
    row.addEventListener("pointerup", stop);
    row.addEventListener("pointercancel", stop);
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

  const BUTTON_MARKS = [
    [/setting/i, "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM4 12h2m12 0h2M12 4v2m0 12v2"],
    [/log ?out|login/i, "M10 7V5h9v14h-9v-2M4 12h10M11 8l4 4-4 4"],
    [/password|lock/i, "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z"],
    [/save|birthday/i, "M5 12.5 9.5 17 19 7"],
    [/exchange|transfer|deposit|withdraw/i, "M7 7h10M14 4l3 3-3 3M17 17H7M10 14l-3 3 3 3"],
    [/activity|history/i, "M12 7v5l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z"],
    [/help|staff/i, "M12 17h.01M9.1 9a3 3 0 1 1 4.7 2.5c-.8.5-1.3 1-1.3 2"],
    [/play|cash|game/i, "M8 6.5v11l9-5.5z"],
    [/copy|clear/i, "M8 8h10v12H8zM6 16H5V4h11v1"],
    [/back|cancel/i, "M15 6 9 12l6 6"],
    [/send|message/i, "M4 12 20 5l-6 14-2-6z"],
    [/tax|gov|return/i, "M4 20h16M6 20V9l6-4 6 4v11"],
  ];

  function buttonMark(label) {
    const found = BUTTON_MARKS.find(([pattern]) => pattern.test(label));
    const path = found ? found[1] : "M5 12h10M12 8l4 4-4 4";
    return `<svg class="btn-mark" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function paintButtonMarks() {
    document.querySelectorAll("[role='tablist'] .btn-mark, .terms-link .btn-mark, .type-slider .btn-mark, .account-menu .btn-mark, .kiosk-btn .btn-mark").forEach((mark) => mark.remove());
    document.querySelectorAll("button").forEach((button) => {
      if (button.classList.contains("terms-link") || button.classList.contains("peek") || button.classList.contains("pad-clear") || button.classList.contains("app-tile") || button.classList.contains("account-menu-btn") || button.classList.contains("account-menu-item") || button.classList.contains("kiosk-btn") || button.closest(".type-slider, [role='tablist'], .account-menu, .gov-tabs, .game-tabs")) return;
      if (button.querySelector(".btn-mark")) return;
      if (button.querySelector("svg, img")) return;
      const label = (button.textContent || "").replace(/\s+/g, " ").trim();
      if (!label || label.length < 2 || /^[\d\s.,₲€*+-]+$/.test(label)) return;
      if (/^undo\b/i.test(label) || button.classList.contains("toast-undo")) return;
      button.insertAdjacentHTML("afterbegin", buttonMark(label));
    });
  }

  mountSettings();
  applyLook();
  paintTileOrder();
  bindTileDrag();
  paintButtonMarks();
  if ($("inbox-pane")) $("inbox-pane").hidden = true;
  window.addEventListener("gizbit-ledger", () => {
    if (sessionPh) paintAccount();
    paintGovExtras();
  });
  $("open-prefs")?.addEventListener("click", () => {
    const pane = $("prefs-pane");
    if (pane) {
      pane.scrollTop = 0;
      document.documentElement.style.zoom = "";
    }
    $("more-prefs")?.remove();
    mountSettings();
    applyLook();
    paintButtonMarks();
  });
  $("term-prefs")?.addEventListener("change", () => {
    window.setTimeout(applyLook, 0);
  });
  let markQueued = false;
  new MutationObserver((records) => {
    const onlyMarks = records.every((record) => [...record.addedNodes, ...record.removedNodes].every((node) => node.nodeType !== 1 || node.classList?.contains("btn-mark")));
    if (onlyMarks || markQueued) return;
    markQueued = true;
    requestAnimationFrame(() => {
      markQueued = false;
      paintButtonMarks();
    });
  }).observe(document.body, { childList: true, subtree: true });
})();
