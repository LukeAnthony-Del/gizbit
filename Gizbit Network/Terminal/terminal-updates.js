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
