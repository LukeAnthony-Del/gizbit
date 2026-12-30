/* Terminal updates that match the Network account and exchange rules. */
(function () {
  function passwordProblem(password) {
    const text = String(password || "");
    if (text.length < 8) return "Use at least 8 characters.";
    if (text.length >= 20) return "Use fewer than 20 characters.";
    if (!/\d/.test(text)) return "Include a number.";
    return "";
  }

  function noteFloor() {
    return moneyText(activeSettings().noteAmount, false) || "0";
  }

  function needsNote(amount, fromId, toId) {
    const floor = noteFloor();
    if (!floor || floor === "0" || !amount) return false;
    if (BigInt(amount) <= BigInt(floor)) return false;
    const settings = activeSettings();
    if (fromId && (fromId === settings.taxAccountId || fromId === settings.gamingAccountId)) return false;
    if (toId && (toId === settings.taxAccountId || toId === settings.gamingAccountId)) return false;
    return true;
  }

  const baseSanitize = sanitize;
  sanitize = function (account) {
    const clean = baseSanitize(account);
    if (!clean) return null;
    if (account.mustChange) clean.mustChange = true;
    return clean;
  };

  const baseNormalize = normalizeSettings;
  normalizeSettings = function (value) {
    const next = baseNormalize(value);
    next.noteAmount = moneyText(value?.noteAmount, false) || "0";
    next.taxAccountId = typeof value?.taxAccountId === "string" ? value.taxAccountId : "";
    next.gamingAccountId = typeof value?.gamingAccountId === "string" ? value.gamingAccountId : "";
    return next;
  };

  function mountNotes() {
    if (!$("exchange-note") && $("other-amount")) {
      const field = document.createElement("label");
      field.className = "field";
      field.innerHTML = `<span>Note</span><input id="exchange-note" maxlength="40" autocomplete="off" placeholder="Required above the note amount" />`;
      $("other-amount").closest("label")?.after(field);
    }
    if (!$("send-note") && $("send-amount")) {
      const field = document.createElement("label");
      field.className = "field";
      field.innerHTML = `<span>Note</span><input id="send-note" maxlength="40" autocomplete="off" placeholder="Required above the note amount" />`;
      $("send-amount").closest("label")?.after(field);
    }
    if (!$("force-pass")) {
      const sheet = document.createElement("div");
      sheet.id = "force-pass";
      sheet.className = "sheet";
      sheet.hidden = true;
      sheet.innerHTML = `<form class="sheet-card" id="force-pass-form"><h2>Change your password</h2><p>This account must use a new password before you continue.</p><label class="field"><span>New password</span><input id="force-pass-next" type="password" maxlength="19" autocomplete="off" /></label><p class="quiet">At least 8 characters, a number, and fewer than 20 characters.</p><p id="force-pass-error" class="error" role="status"></p><button type="submit" class="btn">Save password</button></form>`;
      document.body.append(sheet);
      $("force-pass-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const next = $("force-pass-next").value.trim();
        const problem = passwordProblem(next);
        const error = $("force-pass-error");
        if (problem) {
          error.textContent = problem;
          return;
        }
        const account = currentAccount();
        if (!account) return;
        const same = await hashPassword(next);
        if (same === sessionPh) {
          error.textContent = "Choose a different password.";
          return;
        }
        const oldPh = sessionPh;
        const nextPh = await hashPassword(next);
        try {
          await publish(`${account.name} changed their password`, {
            v: 1,
            kind: "password",
            id: uid(),
            accountId: account.id,
            ph: oldPh,
            next: nextPh,
            pw: next.slice(0, 100),
            ts: Date.now(),
          });
          sheet.hidden = true;
        } catch {
          error.textContent = "Couldn't reach the network. Try again.";
        }
      });
    }
  }

  function maybeForcePassword() {
    const account = currentAccount();
    const sheet = $("force-pass");
    if (!sheet) return;
    sheet.hidden = !(sessionPh && account && account.mustChange);
  }

  const baseLogin = login;
  login = async function (password) {
    await baseLogin(password);
    const account = currentAccount();
    if (sessionPh && account) {
      publish("Logged in", { v: 1, kind: "login", id: uid(), accountId: account.id, ph: sessionPh, ts: Date.now() }).catch(() => {});
      maybeForcePassword();
    }
  };

  const basePaint = paintAccount;
  paintAccount = function () {
    basePaint();
    maybeForcePassword();
  };

  const baseExchange = typeof sendExchange === "function" ? sendExchange : null;
  void baseExchange;

  const exchangeButton = $("exchange");
  if (exchangeButton) {
    exchangeButton.addEventListener("click", (event) => {
      const account = currentAccount();
      const typed = String($("other-amount")?.value || "").replace(/\D/g, "");
      const amount = chosenAmount || typed;
      const note = String($("exchange-note")?.value || "").trim();
      if (account && needsNote(amount, account.id, "") && !note) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if ($("move-msg")) $("move-msg").textContent = "Add a note for this amount.";
      }
    }, true);
  }
  $("send-go")?.addEventListener("click", (event) => {
    const from = currentAccount();
    const note = String($("send-note")?.value || "").trim();
    if (from && needsNote(sendAmount, from.id, sendAccountId) && !note) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if ($("send-msg")) $("send-msg").textContent = "Add a note for this amount.";
    }
  }, true);

  const basePublish = publish;
  publish = function (title, body) {
    if (body && body.kind === "request") body.memo = String($("exchange-note")?.value || "").trim().slice(0, 40);
    if (body && body.kind === "transfer") body.memo = String($("send-note")?.value || "").trim().slice(0, 40);
    return basePublish(title, body);
  };

  $("pass-form")?.addEventListener("submit", (event) => {
    if (passStep !== 2) return;
    const problem = passwordProblem($("pass-input")?.value || "");
    if (!problem) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if ($("pass-msg")) $("pass-msg").textContent = problem;
  }, true);

  try {
    const raw = JSON.parse(localStorage.getItem(LEDGER) || "null");
    if (ledger && raw && Array.isArray(raw.accounts)) {
      ledger.accounts = raw.accounts.map(sanitize).filter(Boolean);
      ledger.settings = normalizeSettings(raw.settings || ledger.settings);
    }
  } catch { /* The next ledger from Network restores these fields. */ }

  mountNotes();
})();

/* Signature score, counter offers, and a cropped account photo. */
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
    const n = Math.round(Number(ledger?.settings?.signScoreMin ?? ledger?.signScoreMin));
    return Number.isFinite(n) ? Math.max(40, Math.min(100, n)) : 70;
  }

  function cleanLocal(value) {
    if (!Array.isArray(value) || !value.length) return [];
    const strokes = typeof value[0] === "number" ? [value] : value;
    return strokes.filter((stroke) => Array.isArray(stroke) && stroke.length >= 2);
  }

  function signPoints(strokes) {
    const points = [];
    cleanLocal(strokes).forEach((stroke) => {
      for (let i = 0; i + 1 < stroke.length; i += 2) points.push([Number(stroke[i]) || 0, Number(stroke[i + 1]) || 0]);
    });
    return points;
  }

  function resample(points, count) {
    if (points.length < 2) return [];
    const lengths = [0];
    for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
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
    return Math.max(0, Math.min(100, Math.round(100 * (1 - (sum / a.length) / 0.42))));
  }

  function scoreNow(strokes) {
    const account = currentAccount();
    const samples = account && ledger?.signs ? ledger.signs[account.id] : null;
    if (!account || !Array.isArray(samples) || !samples.length || !cleanLocal(strokes).length) return null;
    const recent = samples.slice(-5);
    return Math.round(recent.reduce((sum, sample) => sum + compareSigns(strokes, sample), 0) / recent.length);
  }

  function paintScore(canvas, strokes) {
    if (!canvas) return;
    let line = canvas.parentElement?.querySelector(".sign-score");
    if (!line) {
      line = document.createElement("p");
      line.className = "sign-score";
      line.style.fontSize = "12px";
      canvas.after(line);
    }
    const score = scoreNow(strokes);
    const floor = scoreFloor();
    if (score == null) line.textContent = "Signature score: not enough earlier signatures yet.";
    else line.textContent = `Signature score: ${score} · ${scoreWord(score)}${score < floor ? " · Network will review this" : ""}`;
  }

  function watchPad(canvas, reader) {
    if (!canvas) return;
    const tick = () => paintScore(canvas, reader());
    canvas.addEventListener("pointerup", tick);
    canvas.addEventListener("pointercancel", tick);
  }
  watchPad($("sign"), () => pad.strokes());
  watchPad($("send-sign"), () => sendPad.strokes());

  function keepLedgerExtras() {
    try {
      const raw = JSON.parse(localStorage.getItem(LEDGER) || "null");
      if (!ledger || !raw) return;
      if (raw.signs && typeof raw.signs === "object") ledger.signs = raw.signs;
      if (raw.signScoreMin != null) ledger.signScoreMin = raw.signScoreMin;
    } catch { /* The next ledger restores the signature samples. */ }
  }
  keepLedgerExtras();

  const baseAccept = acceptLedger;
  acceptLedger = function (body) {
    baseAccept(body);
    if (ledger && body) {
      if (body.signs && typeof body.signs === "object") ledger.signs = body.signs;
      if (body.signScoreMin != null) ledger.signScoreMin = body.signScoreMin;
      try { localStorage.setItem(LEDGER, JSON.stringify(ledger)); } catch { /* The live ledger still has the samples. */ }
    }
    showCounter();
  };

  const baseActivity = acceptActivity;
  acceptActivity = function (body, forceReplace) {
    const previous = (ledger?.requests || []).map((item) => ({ ...item }));
    baseActivity(body, forceReplace);
    if (!ledger || !Array.isArray(ledger.requests)) return;
    ledger.requests = ledger.requests.map((row) => {
      const old = previous.find((item) => item.id === row.id);
      if (!old) return row;
      if (row.counter == null && old.counter != null) row.counter = old.counter;
      if (!row.counterStatus && old.counterStatus) row.counterStatus = old.counterStatus;
      if (row.signScore == null && old.signScore != null) row.signScore = old.signScore;
      return row;
    });
    try { localStorage.setItem(LEDGER, JSON.stringify(ledger)); } catch { /* History still shows on this visit. */ }
  };

  const baseHandle = handleMessage;
  handleMessage = async function (data) {
    await baseHandle(data);
    try {
      const text = await messageText(data);
      const body = decode(text);
      if (body && body.kind === "counter") showCounter(body);
    } catch { /* Other messages still use the normal handler. */ }
    showCounter();
  };

  function pendingCounter(body) {
    const rows = ledger?.requests || [];
    if (body && body.kind === "counter") return rows.find((item) => item.id === body.id) || { id: body.id, counter: body.amount, counterStatus: "waiting", name: currentAccount()?.name };
    return rows.find((item) => item.counterStatus === "waiting" && currentAccount() && item.accountId === currentAccount().id);
  }

  function showCounter(body) {
    const item = pendingCounter(body);
    let sheet = $("counter-sheet");
    if (!item || !sessionPh) {
      if (sheet) sheet.hidden = true;
      return;
    }
    if (!sheet) {
      sheet = document.createElement("div");
      sheet.id = "counter-sheet";
      sheet.className = "sheet";
      sheet.innerHTML = `<div class="sheet-card"><h2>Counter offer</h2><p id="counter-text"></p><button type="button" id="counter-yes" class="btn">Accept</button><button type="button" id="counter-no" class="btn ghost">Decline</button></div>`;
      document.body.append(sheet);
      $("counter-yes").addEventListener("click", () => answerCounter(true));
      $("counter-no").addEventListener("click", () => answerCounter(false));
    }
    sheet.dataset.id = item.id;
    sheet.dataset.amount = String(item.counter || body?.amount || "");
    $("counter-text").textContent = `Network offered ${formatAmount(sheet.dataset.amount)} ₲ for this exchange.`;
    sheet.hidden = false;
  }

  function answerCounter(accept) {
    const sheet = $("counter-sheet");
    const account = currentAccount();
    if (!sheet || !account) return;
    publish(accept ? "Counter accepted" : "Counter declined", {
      v: 1,
      kind: "counter-reply",
      id: sheet.dataset.id,
      accept,
      amount: sheet.dataset.amount,
      accountId: account.id,
      ph: sessionPh,
      ts: Date.now(),
    }).catch(() => {});
    sheet.hidden = true;
  }

  function mountPhoto() {
    if ($("account-photo-go") || !$("bank")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.id = "account-photo-go";
    button.className = "btn ghost";
    button.textContent = "Account photo";
    $("bank").prepend(button);
    const camera = document.createElement("input");
    camera.id = "terminal-photo-camera";
    camera.type = "file";
    camera.accept = "image/*";
    camera.capture = "user";
    camera.hidden = true;
    const picker = document.createElement("input");
    picker.id = "terminal-photo-file";
    picker.type = "file";
    picker.accept = "image/*";
    picker.hidden = true;
    document.body.append(camera, picker);
    button.addEventListener("click", () => {
      const sheet = document.createElement("div");
      sheet.className = "sheet";
      sheet.innerHTML = `<div class="sheet-card"><h2>Account photo</h2><button type="button" class="btn" data-photo="take">Take photo</button><button type="button" class="btn ghost" data-photo="choose">Choose photo</button><button type="button" class="btn ghost" data-photo="cancel">Cancel</button></div>`;
      document.body.append(sheet);
      sheet.addEventListener("click", (event) => {
        const choice = event.target?.dataset?.photo;
        if (!choice) return;
        sheet.remove();
        if (choice === "take") camera.click();
        if (choice === "choose") picker.click();
      });
    });
    const onFile = (input) => input.addEventListener("change", () => cropTerminalPhoto(input));
    onFile(camera);
    onFile(picker);
  }

  function cropTerminalPhoto(input) {
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => openTerminalCrop(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  function openTerminalCrop(img) {
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.innerHTML = `<div class="sheet-card"><h2>Move and zoom</h2><div id="terminal-crop-stage" style="position:relative;width:220px;height:220px;overflow:hidden;margin:8px auto;background:#173a5a"><img alt="" style="position:absolute;left:50%;top:50%;transform-origin:center center" /></div><label>Zoom <input id="terminal-crop-zoom" type="range" min="1" max="3" step="0.01" value="1" /></label><button type="button" class="btn" data-crop="save">Use picture</button><button type="button" class="btn ghost" data-crop="cancel">Cancel</button></div>`;
    document.body.append(sheet);
    const stage = sheet.querySelector("#terminal-crop-stage");
    const picture = stage.querySelector("img");
    picture.src = img.src;
    const state = { scale: 1, min: 1, x: 0, y: 0 };
    const fit = () => {
      state.min = Math.max(220 / img.width, 220 / img.height);
      state.scale = Math.max(state.min, state.scale);
      picture.style.width = `${img.width}px`;
      picture.style.height = `${img.height}px`;
      picture.style.transform = `translate(-50%, -50%) translate(${state.x}px, ${state.y}px) scale(${state.scale})`;
    };
    fit();
    sheet.querySelector("#terminal-crop-zoom").addEventListener("input", (event) => {
      state.scale = state.min * (Number(event.target.value) || 1);
      fit();
    });
    let drag = null;
    stage.addEventListener("pointerdown", (event) => {
      drag = { x: event.clientX, y: event.clientY, ox: state.x, oy: state.y };
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener("pointermove", (event) => {
      if (!drag) return;
      state.x = drag.ox + event.clientX - drag.x;
      state.y = drag.oy + event.clientY - drag.y;
      fit();
    });
    stage.addEventListener("pointerup", () => { drag = null; });
    sheet.addEventListener("click", async (event) => {
      const action = event.target?.dataset?.crop;
      if (action === "cancel") sheet.remove();
      if (action !== "save") return;
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      const view = 256 / 220;
      ctx.fillStyle = "#1f4d76";
      ctx.fillRect(0, 0, 256, 256);
      ctx.drawImage(img, (256 - img.width * state.scale * view) / 2 + state.x * view, (256 - img.height * state.scale * view) / 2 + state.y * view, img.width * state.scale * view, img.height * state.scale * view);
      let quality = 0.72;
      let photo = canvas.toDataURL("image/jpeg", quality);
      while (photo.length > 64000 && quality > 0.4) {
        quality -= 0.08;
        photo = canvas.toDataURL("image/jpeg", quality);
      }
      const account = currentAccount();
      sheet.remove();
      if (!account) return;
      try {
        await publish(`${account.name} updated a photo`, { v: 1, kind: "photo", id: uid(), accountId: account.id, ph: sessionPh, photo, ts: Date.now() });
      } catch {
        toast("Couldn't reach the network. Try again.");
      }
    });
  }

  mountPhoto();
  showCounter();
})();

