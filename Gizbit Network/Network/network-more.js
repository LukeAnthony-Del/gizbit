/* Later Network tools: terms popup, chip calculator, day casino tax, government pages. */
(function () {
  const BACK_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function chipSettings(value) {
    const fallback = [
      { id: "a", name: String(value?.chipAName || "White").trim().slice(0, 20) || "White", value: moneyText(value?.chipAValue, false) || "1000000000" },
      { id: "b", name: String(value?.chipBName || "Red").trim().slice(0, 20) || "Red", value: moneyText(value?.chipBValue, false) || "5000000000" },
    ];
    const source = Array.isArray(value?.chips) && value.chips.length ? value.chips : fallback;
    const chips = source.map((chip, index) => {
      const amount = moneyText(chip?.value, false) || "1000000000";
      return {
        id: String(chip?.id || `chip-${index + 1}`).slice(0, 24),
        name: String(chip?.name || `Chip ${index + 1}`).trim().slice(0, 20) || `Chip ${index + 1}`,
        value: amount === "0" ? "1000000000" : amount,
      };
    }).slice(0, 12);
    return {
      chips,
      chipAName: chips[0]?.name || "White",
      chipAValue: chips[0]?.value || "1000000000",
      chipBName: chips[1]?.name || "Red",
      chipBValue: chips[1]?.value || "5000000000",
    };
  }

  function chipChoices() {
    return (state.settings.chips || []).map((chip) => ({
      value: chip.id,
      label: `${chip.name} · ${formatAmount(chip.value)} ₲`,
    }));
  }

  function chipById(id) {
    return (state.settings.chips || []).find((chip) => chip.id === id) || state.settings.chips?.[0] || { id: "a", name: "White", value: "1000000000" };
  }

  const baseNormalize = normalizeSettings;
  normalizeSettings = function (value) {
    return { ...baseNormalize(value), ...chipSettings(value) };
  };
  state.settings = normalizeSettings(state.settings);

  function paintBackArrows() {
    document.querySelectorAll(".side-back, .archive-back").forEach((button) => {
      if (button.querySelector("svg")) return;
      button.insertAdjacentHTML("afterbegin", BACK_SVG);
    });
  }

  function ensureTermsSheet() {
    if ($("terms-popup")) return;
    const sheet = document.createElement("div");
    sheet.id = "terms-popup";
    sheet.className = "terms-sheet";
    sheet.hidden = true;
    sheet.innerHTML = `<div class="sheet-card"><h2>Terms and conditions</h2><p id="terms-popup-body" class="quiet"></p><button type="button" id="terms-popup-close" class="btn">Close</button></div>`;
    document.body.append(sheet);
    $("terms-popup-close").addEventListener("click", () => { sheet.hidden = true; });
    sheet.addEventListener("click", (event) => {
      if (event.target === sheet) sheet.hidden = true;
    });
  }

  function openTerms(text) {
    ensureTermsSheet();
    $("terms-popup-body").textContent = text || "No terms have been written yet.";
    $("terms-popup").hidden = false;
  }

  function bindTerms() {
    $("network-terms-open")?.addEventListener("click", (event) => {
      event.preventDefault();
      const transfer = typeof networkExchangeOp === "undefined" || networkExchangeOp === "transfer";
      openTerms(transfer ? (state.settings.transferTerms || "") : (state.settings.terms || ""));
    });
    $("casino-cash-terms-open")?.addEventListener("click", (event) => {
      event.preventDefault();
      openTerms(state.settings.gameTerms || "");
    });
  }

  function page(id, title, bodyId) {
    if ($(id)) return;
    const section = document.createElement("section");
    section.id = id;
    section.className = "side-page";
    section.setAttribute("aria-hidden", "true");
    section.innerHTML = `<div class="archive-head"><button type="button" id="${id}-back" class="side-back">${BACK_SVG}Back</button><h1>${title}</h1></div><div class="archive-body" id="${bodyId}"></div>`;
    document.querySelector(".app")?.append(section);
    $(`${id}-back`).addEventListener("click", () => {
      setSide(id, false);
      paintFabs();
    });
  }

  function fileCasinoDayTax(day, quiet) {
    const casino = state.accounts.find((item) => item.id === state.settings.gamingAccountId);
    if (!casino) {
      if (!quiet) toast("Choose the gaming account in Settings.");
      return;
    }
    const id = `casino-day-${day}-casino-tax`;
    if (taxes.some((item) => item.id === id)) return;
    const played = plays.filter((play) => isoDay(play.ts || Date.now()) === day);
    if (!played.length) return;
    const rows = played.filter((play) => play.status === "out");
    const revenue = rows.reduce((sum, play) => sum + floorBillion(play.amount || "0"), 0n);
    const expenses = rows.map((play) => ({
      name: `Cash out ${play.name || ""}`.trim().slice(0, 40),
      note: play.cashOut || "0",
      amount: floorBillion(play.cashOut || "0").toString(),
    })).filter((row) => BigInt(row.amount) > 0n);
    const lines = [{ name: "Casino takings", qty: "1", revenue: (revenue > 0n ? revenue : 0n).toString() }];
    if (revenue <= 0n) lines[0].revenue = "0";
    const rates = {
      vat: "0",
      low: state.settings.profitLow,
      high: state.settings.profitHigh,
      threshold: state.settings.profitThreshold,
    };
    let totals;
    try {
      totals = taxTotals(lines, rates, expenses);
    } catch {
      toast("Today's casino return could not be worked out.");
      return;
    }
    const item = {
      id,
      accountId: casino.id,
      owner: casinoAccountName(),
      business: casinoAccountName(),
      session: currentSessionLabel(),
      sheet: String(taxes.length + 1),
      vatRate: "0",
      lowRate: rates.low,
      highRate: rates.high,
      threshold: rates.threshold,
      lines,
      expenses,
      totals,
      status: "review",
      sign: [],
      ts: Date.now(),
    };
    taxes.unshift(item);
    saveTaxes();
    const problem = payTax(item, totals, true);
    if (problem) {
      logActivity(`Casino day tax was filed but not paid. ${problem}`);
      renderGovernment();
      return;
    }
    logActivity(`${casinoAccountName()} filed the casino tax return for ${day} for ${formatAmount(totals.invoice)} ₲.`);
    if (!quiet) toast("The casino return for that day is filed.");
    render();
  }

  function fileMissedCasinoDays() {
    const days = new Set();
    plays.forEach((play) => {
      const day = isoDay(play.ts || Date.now());
      if (day && day < isoDay(Date.now())) days.add(day);
    });
    [...days].sort().forEach((day) => fileCasinoDayTax(day, true));
  }

  function scheduleMidnightTax() {
    const next = new Date();
    next.setHours(24, 0, 5, 0);
    window.setTimeout(() => {
      fileMissedCasinoDays();
      scheduleMidnightTax();
    }, Math.max(1000, next.getTime() - Date.now()));
  }

  function paintForecast() {
    const body = $("fund-forecast-body");
    if (!body) return;
    const sources = fundSources();
    const revenue = sources.reduce((sum, item) => sum + item.amount, 0n);
    const sessionsCount = Math.max(1, sessions.length + (sessionLive ? 1 : 0));
    const perSession = revenue / BigInt(sessionsCount);
    const spent = spendTotal();
    const spendPer = spent / BigInt(sessionsCount);
    const left = fundsLeft();
    body.innerHTML = `
      <p class="quiet">This forecast uses government revenue so far, split across the sessions on this phone.</p>
      <table class="facts-table">
        <tr><th>Funds now</th><td>${formatFunds(left)} ₲</td></tr>
        <tr><th>Revenue so far</th><td>${formatAmount(revenue.toString())} ₲</td></tr>
        <tr><th>Average revenue a session</th><td>${formatAmount(perSession.toString())} ₲</td></tr>
        <tr><th>Average spend a session</th><td>${formatAmount(spendPer.toString())} ₲</td></tr>
        <tr><th>After 1 more session</th><td>${formatFunds(left + perSession - spendPer)} ₲</td></tr>
        <tr><th>After 4 more sessions</th><td>${formatFunds(left + (perSession - spendPer) * 4n)} ₲</td></tr>
      </table>
      ${sources.map((item) => `<p>${item.label}: ${formatAmount(item.amount.toString())} ₲</p>`).join("")}`;
  }

  function paintUnpaidFines() {
    const body = $("unpaid-fines-body");
    if (!body) return;
    const rows = orders.filter((item) => {
      const fine = BigInt(item.fine || "0");
      const paid = BigInt(item.paidFine || "0");
      return fine > paid;
    });
    if (!rows.length) {
      body.innerHTML = `<p class="empty">No unpaid fines.</p>`;
      return;
    }
    body.replaceChildren();
    rows.forEach((item) => {
      const due = BigInt(item.fine || "0") - BigInt(item.paidFine || "0");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn";
      button.textContent = `${item.accountName} · ${formatAmount(due.toString())} ₲ unpaid`;
      button.addEventListener("click", () => openOrder(item.id));
      body.append(button);
    });
  }

  function paintChipCalc() {
    const result = $("chip-result");
    if (!result) return;
    const pane = $("chip-calc-slider")?.dataset.pane || "amount";
    if (pane === "chips") {
      let total = 0n;
      let any = false;
      $("chip-cash-rows")?.querySelectorAll(".chip-row").forEach((row) => {
        const chip = chipById(row.querySelector(".picker")?.dataset.value || "");
        const count = Math.max(0, Math.round(Number(row.querySelector("input")?.value || "0")));
        if (!count) return;
        any = true;
        total += BigInt(chip.value) * BigInt(count);
      });
      result.textContent = any ? `Cash out ${formatAmount(total.toString())} ₲.` : "Enter how many chips of each colour.";
      return;
    }
    if (pane === "swap") {
      const from = chipById($("chip-from")?.dataset.value || "");
      const to = chipById($("chip-to")?.dataset.value || "");
      const count = Math.max(0, Math.round(Number($("chip-swap-count")?.value || "0")));
      if (!count) {
        result.textContent = "Enter how many chips to change.";
        return;
      }
      const worth = BigInt(from.value) * BigInt(count);
      const give = BigInt(to.value) > 0n ? worth / BigInt(to.value) : 0n;
      const left = BigInt(to.value) > 0n ? worth % BigInt(to.value) : worth;
      result.textContent = `Give ${give} ${to.name} chip${give === 1n ? "" : "s"}` + (left > 0n ? `. ${formatAmount(left.toString())} ₲ is left over.` : ".");
      return;
    }
    const amount = moneyText($("chip-amount")?.value || "", false);
    const chip = chipById($("chip-need")?.dataset.value || "");
    if (!amount) {
      result.textContent = "Enter the amount to cash in.";
      return;
    }
    const value = BigInt(chip.value);
    const need = value > 0n ? (BigInt(amount) + value - 1n) / value : 0n;
    const covered = need * value;
    const change = covered - BigInt(amount);
    result.textContent = `Give ${need} ${chip.name} chip${need === 1n ? "" : "s"}` + (change > 0n ? `. Change is ${formatAmount(change.toString())} ₲.` : ".");
  }

  function addChipCashRow() {
    const box = $("chip-cash-rows");
    if (!box) return;
    const row = document.createElement("div");
    row.className = "chip-row";
    const pick = document.createElement("div");
    pick.className = "picker";
    pick.dataset.value = state.settings.chips?.[0]?.id || "a";
    const count = document.createElement("input");
    count.inputMode = "numeric";
    count.autocomplete = "off";
    count.placeholder = "How many";
    row.append(pick, count);
    box.append(row);
    if (typeof mountPicker === "function") mountPicker(pick, chipChoices(), pick.dataset.value, paintChipCalc);
    count.addEventListener("input", paintChipCalc);
  }

  function mountChipCalc() {
    const body = $("chip-calc-body");
    if (!body) return;
    body.innerHTML = `
      <div id="chip-calc-slider" class="exchange-switch chip-calc-switch" role="tablist" aria-label="Chip calculator" data-pane="amount">
        <span class="exchange-switch-pill" aria-hidden="true"></span>
        <button type="button" role="tab" data-pane="amount" aria-selected="true">Amount-chip</button>
        <button type="button" role="tab" data-pane="swap" aria-selected="false">Chip-Chip</button>
        <button type="button" role="tab" data-pane="chips" aria-selected="false">Chip-Amount</button>
      </div>
      <div id="chip-pane-amount">
        <label class="field"><span>Amount (₲)</span><input id="chip-amount" inputmode="numeric" autocomplete="off" placeholder="Enter an amount" /></label>
        <div class="field"><span>Chip</span><div id="chip-need" class="picker" data-value=""></div></div>
      </div>
      <div id="chip-pane-swap" hidden>
        <div class="field"><span>Chip to change</span><div id="chip-from" class="picker" data-value=""></div></div>
        <label class="field"><span>How many</span><input id="chip-swap-count" inputmode="numeric" autocomplete="off" /></label>
        <div class="field"><span>Chip to give</span><div id="chip-to" class="picker" data-value=""></div></div>
      </div>
      <div id="chip-pane-cash" hidden>
        <div id="chip-cash-rows"></div>
        <button type="button" id="chip-cash-add" class="btn ghost">Add</button>
      </div>
      <p id="chip-result" class="quiet"></p>`;
    const showPane = (pane) => {
      $("chip-calc-slider").dataset.pane = pane;
      $("chip-calc-slider").querySelectorAll("button").forEach((button) => button.setAttribute("aria-selected", button.dataset.pane === pane ? "true" : "false"));
      $("chip-pane-amount").hidden = pane !== "amount";
      $("chip-pane-swap").hidden = pane !== "swap";
      $("chip-pane-cash").hidden = pane !== "chips";
      paintChipCalc();
    };
    $("chip-calc-slider").querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", () => showPane(button.dataset.pane));
    });
    $("chip-amount").addEventListener("input", paintChipCalc);
    $("chip-swap-count").addEventListener("input", paintChipCalc);
    $("chip-cash-add").addEventListener("click", addChipCashRow);
    const first = state.settings.chips?.[0]?.id || "a";
    const second = state.settings.chips?.[1]?.id || first;
    if (typeof mountPicker === "function") {
      mountPicker($("chip-need"), chipChoices(), first, paintChipCalc);
      mountPicker($("chip-from"), chipChoices(), first, paintChipCalc);
      mountPicker($("chip-to"), chipChoices(), second, paintChipCalc);
    }
    addChipCashRow();
    showPane("amount");
  }

  function assignAssetToGovernment() {
    const item = assets.find((row) => row.id === assetDetailId);
    const gov = state.accounts.find((row) => row.id === state.settings.taxAccountId);
    if (!item || item.claimed) return;
    if (!gov) {
      toast("Set the government account in Settings.");
      return;
    }
    item.claimed = true;
    item.owner = gov.name;
    item.ownerId = gov.id;
    item.paid = "0";
    saveAssets();
    publishAssets();
    openAssetDetail(item.id);
    renderGovernment();
    toast(`${gov.name} now owns this asset.`);
  }

  function mountChipSettings() {
    const taxes = $("set-taxes")?.querySelector(".archive-body");
    if (!taxes || $("chip-settings")) return;
    taxes.insertAdjacentHTML("beforeend", `<div id="chip-settings"></div><button type="button" id="chip-add" class="btn ghost">Add chip</button><button type="button" id="chip-settings-save" class="btn">Save chip denominations</button>`);
    $("chip-add").addEventListener("click", () => {
      const chips = [...(state.settings.chips || [])];
      chips.push({ id: `chip-${Date.now()}`, name: `Chip ${chips.length + 1}`, value: "1000000000" });
      state.settings = normalizeSettings({ ...state.settings, chips });
      fillChipSettings(true);
    });
    $("chip-settings-save").addEventListener("click", () => {
      const chips = [...$("chip-settings").querySelectorAll(".chip-setting")].map((row, index) => ({
        id: row.dataset.id || `chip-${index + 1}`,
        name: row.querySelector("[data-chip-name]").value,
        value: row.querySelector("[data-chip-value]").value,
      }));
      state.settings = normalizeSettings({ ...state.settings, chips });
      saveAccounts();
      toast("Chip denominations saved");
    });
  }

  function fillChipSettings(force) {
    const box = $("chip-settings");
    if (!box) return;
    if (!force && box.contains(document.activeElement)) return;
    box.replaceChildren();
    (state.settings.chips || []).forEach((chip) => {
      const row = document.createElement("div");
      row.className = "chip-setting";
      row.dataset.id = chip.id;
      row.innerHTML = `<label class="field"><span>Chip name</span><input data-chip-name maxlength="20" autocomplete="off" /></label><label class="field"><span>Chip amount (₲)</span><input data-chip-value inputmode="numeric" autocomplete="off" /></label>`;
      row.querySelector("[data-chip-name]").value = chip.name;
      row.querySelector("[data-chip-value]").value = formatFull(chip.value);
      box.append(row);
    });
  }

  page("unpaid-fines", "Unpaid fines", "unpaid-fines-body");
  page("chip-calc", "Chip calculator", "chip-calc-body");
  page("tax-new", "New tax return", "tax-new-body");

  $("unpaid-fines-go")?.addEventListener("click", () => {
    paintUnpaidFines();
    setSide("unpaid-fines", true);
  });
  $("asset-gov-go")?.addEventListener("click", assignAssetToGovernment);
  $("casino-calc")?.addEventListener("click", () => {
    mountChipCalc();
    setSide("chip-calc", true);
    paintFabs();
  });

  const taxDraft = { lines: [], expenses: [] };

  function paintTaxDraft() {
    const lines = $("tax-new-lines");
    const expenses = $("tax-new-expenses");
    if (lines) {
      lines.innerHTML = taxDraft.lines.length
        ? taxDraft.lines.map((line) => `<p>${line.name} · ${line.qty} · ${formatAmount(line.revenue)} ₲</p>`).join("")
        : `<p class="quiet">No products yet.</p>`;
    }
    if (expenses) {
      expenses.innerHTML = taxDraft.expenses.length
        ? taxDraft.expenses.map((line) => `<p>${line.name} · ${formatAmount(line.amount)} ₲</p>`).join("")
        : `<p class="quiet">No expenses yet.</p>`;
    }
    const account = state.accounts.find((item) => item.id === ($("tax-new-account")?.dataset.value || ""));
    if ($("tax-new-owner")) $("tax-new-owner").value = account ? account.name : "";
  }

  function openNetworkTaxForm() {
    taxDraft.lines = [];
    taxDraft.expenses = [];
    const body = $("tax-new-body");
    if (!body) return;
    body.innerHTML = `
      <div class="field"><span>Account</span><div id="tax-new-account" class="picker" data-value=""></div></div>
      <label class="field"><span>Business name</span><input id="tax-new-business" maxlength="60" autocomplete="off" /></label>
      <label class="field"><span>Business owner's full name</span><input id="tax-new-owner" readonly /></label>
      <label class="field"><span>Session number</span><input id="tax-new-session" readonly /></label>
      <label class="field"><span>Invoice number</span><input id="tax-new-sheet" readonly /></label>
      <label class="field"><span>Product name</span><input id="tax-new-product" maxlength="40" autocomplete="off" /></label>
      <label class="field"><span>Quantity sold</span><input id="tax-new-qty" inputmode="numeric" autocomplete="off" /></label>
      <label class="field"><span>Gross amount</span><input id="tax-new-revenue" inputmode="numeric" autocomplete="off" /></label>
      <button type="button" id="tax-new-add-line" class="btn ghost">Add product</button>
      <div id="tax-new-lines"></div>
      <label class="field"><span>Expense name</span><input id="tax-new-expense" maxlength="40" autocomplete="off" /></label>
      <label class="field"><span>Description of expense</span><input id="tax-new-note" maxlength="120" autocomplete="off" /></label>
      <label class="field"><span>Expense amount</span><input id="tax-new-spend" inputmode="numeric" autocomplete="off" /></label>
      <button type="button" id="tax-new-add-expense" class="btn ghost">Add expense</button>
      <div id="tax-new-expenses"></div>
      <p id="tax-new-msg" class="error" role="status"></p>
      <button type="button" id="tax-new-file" class="btn">File for review</button>`;
    $("tax-new-session").value = currentSessionLabel();
    $("tax-new-sheet").value = String(taxes.length + 1);
    const accounts = state.accounts.filter((account) => !account.closed && !account.archived).map((account) => ({ value: account.id, label: account.name }));
    if (typeof mountPicker === "function") mountPicker($("tax-new-account"), accounts, accounts[0]?.value || "", paintTaxDraft);
    $("tax-new-add-line").addEventListener("click", () => {
      const name = $("tax-new-product").value.trim().slice(0, 40);
      const qty = String(Math.max(0, Math.round(Number($("tax-new-qty").value || "0"))));
      const revenue = moneyText($("tax-new-revenue").value, false);
      if (!name || !revenue) {
        $("tax-new-msg").textContent = "Enter the product name and gross amount.";
        return;
      }
      taxDraft.lines.push({ name, qty: qty === "0" ? "1" : qty, revenue });
      $("tax-new-product").value = "";
      $("tax-new-qty").value = "";
      $("tax-new-revenue").value = "";
      $("tax-new-msg").textContent = "";
      paintTaxDraft();
    });
    $("tax-new-add-expense").addEventListener("click", () => {
      const name = $("tax-new-expense").value.trim().slice(0, 40);
      const note = $("tax-new-note").value.trim().slice(0, 120);
      const amount = moneyText($("tax-new-spend").value, false);
      if (!name || !amount) {
        $("tax-new-msg").textContent = "Enter the expense name and amount.";
        return;
      }
      taxDraft.expenses.push({ name, note, amount });
      $("tax-new-expense").value = "";
      $("tax-new-note").value = "";
      $("tax-new-spend").value = "";
      $("tax-new-msg").textContent = "";
      paintTaxDraft();
    });
    $("tax-new-file").addEventListener("click", () => {
      const account = state.accounts.find((item) => item.id === ($("tax-new-account")?.dataset.value || ""));
      const business = $("tax-new-business").value.trim().slice(0, 60);
      if (!account) {
        $("tax-new-msg").textContent = "Choose the account.";
        return;
      }
      if (!business || !taxDraft.lines.length) {
        $("tax-new-msg").textContent = "Enter the business and at least one product.";
        return;
      }
      const rates = {
        vat: state.settings.vatRate || "0",
        low: state.settings.profitLow,
        high: state.settings.profitHigh,
        threshold: state.settings.profitThreshold,
      };
      let totals;
      try {
        totals = taxTotals(taxDraft.lines, rates, taxDraft.expenses);
      } catch {
        $("tax-new-msg").textContent = "That tax return could not be worked out.";
        return;
      }
      const item = {
        id: `network-tax-${Date.now()}`,
        accountId: account.id,
        owner: account.name,
        business,
        session: currentSessionLabel(),
        sheet: String(taxes.length + 1),
        vatRate: rates.vat,
        lowRate: rates.low,
        highRate: rates.high,
        threshold: rates.threshold,
        lines: taxDraft.lines.slice(),
        expenses: taxDraft.expenses.slice(),
        totals,
        status: "review",
        sign: [],
        ts: Date.now(),
      };
      taxes.unshift(item);
      saveTaxes();
      logActivity(`${business} filed a tax return for review.`);
      setSide("tax-new", false);
      startTaxReview(item.id);
      paintFabs();
    });
    paintTaxDraft();
    setSide("tax-new", true);
    paintFabs();
  }

  $("tax-add")?.addEventListener("click", openNetworkTaxForm);

  const baseFabs = paintFabs;
  paintFabs = function () {
    baseFabs();
    const taxAdd = $("tax-add");
    if (!taxAdd) return;
    const govOn = Boolean($("government")?.classList.contains("is-active"));
    const sideOpen = Boolean(document.querySelector(".side-page.is-open, .archive.is-open"));
    taxAdd.hidden = !govOn || govPane !== "taxes" || sideOpen;
  };

  const baseFill = fillSettings;
  fillSettings = function () {
    baseFill();
    mountChipSettings();
    fillChipSettings();
  };

  const baseOrder = openOrder;
  openOrder = function (id) {
    baseOrder(id);
    const item = orders.find((entry) => entry.id === id);
    const table = $("order-view-table");
    if (!item || !table || !item.refusalFine) return;
    table.append(factsRow("Fine if they refuse jail", `${formatAmount(item.refusalFine)} ₲`));
  };

  const BUTTON_MARKS = [
    [/backup|install|download|export|compress/i, "M12 4v10M8 10l4 4 4-4M5 19h14"],
    [/refresh/i, "M4 12a8 8 0 0 1 13.5-5.8M20 12a8 8 0 0 1-13.5 5.8M17 4v4h-4M7 20v-4h4"],
    [/alert|notif/i, "M6 16h12l-1.2-2.2V10a4.8 4.8 0 0 0-9.6 0v3.8L6 16zM10 18a2 2 0 0 0 4 0"],
    [/account|selection|present|absent/i, "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c.6-3 2.6-4.5 5-4.5S12.4 16 13 19M13 19c.5-2.4 2.2-4 4.5-4 2.2 0 3.8 1.4 4.5 4"],
    [/\b(save|file|confirm|agree|approve|done|ok)\b/i, "M5 12l4 4 10-10"],
    [/delete|remove|bin|clear|recycle/i, "M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13"],
    [/\b(add|new|create)\b|attach|list asset/i, "M12 5v14M5 12h14"],
    [/\b(back|close|cancel)\b/i, "M15 5 L8 12 L15 19"],
    [/print|statement/i, "M7 8V4h10v4M7 16H5v-6h14v6h-2M7 14h10v6H7z"],
    [/share/i, "M12 3v12M8 7l4-4 4 4M5 13v6h14v-6"],
    [/copy/i, "M8 8h11v11H8zM6 16H5V5h9v1"],
    [/view|open|show/i, "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"],
    [/edit|change|signature|preset/i, "M4 20l4.5-1.2L19 8.3 15.7 5 5.2 15.5 4 20z"],
    [/refund|undo/i, "M9 7H5v4M5 11a7 7 0 1 0 2-5"],
    [/lock|unlock/i, "M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z"],
    [/tax|return|terms/i, "M6 4h9l3 3v13H6z"],
    [/chip|calc/i, "M7 4h10v16H7zM9 8h6M9 12h2M13 12h2M9 16h2M13 16h2"],
    [/pay|cash|amount|money|given/i, "M4 8h16v10H4zM8 12h8"],
    [/display|sound|volume/i, "M4 8h10M4 16h16M14 8a2 2 0 1 0 0.1 0M10 16a2 2 0 1 0 0.1 0"],
    [/start|next/i, "M8 5l10 7-10 7z"],
    [/end|deny|stop/i, "M7 7h10v10H7z"],
    [/transfer|swap/i, "M7 8h11M15 5l3 3-3 3M17 16H6M9 13l-3 3 3 3"],
    [/fine|theft|fraud|assault|trespass|damage|breach|offence|minutes|crime|order/i, "M12 3v18M5 8h14M7 8l-3 6h6L7 8zm10 0-3 6h6l-3-6z"],
    [/picture|photo|image/i, "M4 7h16v12H4zM8 11a1.5 1.5 0 1 0 0.1 0M4 16l4-4 3 3 3-3 6 4"],
    [/connection|pair/i, "M8 12h8M7 8a4 4 0 0 0 0 8M17 8a4 4 0 0 1 0 8"],
  ];

  function buttonMark(label) {
    const found = BUTTON_MARKS.find(([pattern]) => pattern.test(label));
    const path = found ? found[1] : "M5 12h10M12 8l4 4-4 4";
    return `<svg class="btn-mark" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function paintButtonMarks() {
    document.querySelectorAll(".exchange-switch .btn-mark, .tax-switch .btn-mark, .asset-switch .btn-mark, [role='tablist'] .btn-mark, .picker-btn .btn-mark, .picker-item .btn-mark, .terms-link .btn-mark, .toast-undo .btn-mark, .spend-row .btn-mark, .tax-fold-main .btn-mark, .game-open .btn-mark, #casino-undo .btn-mark").forEach((mark) => mark.remove());
    const buttons = document.querySelectorAll("button");
    buttons.forEach((button) => {
      if (button.dataset.marked === "1" && button.querySelector(".btn-mark")) return;
      if (button.classList.contains("fab") || button.classList.contains("picker-btn") || button.classList.contains("picker-item") || button.classList.contains("terms-link") || button.classList.contains("gov-figure") || button.classList.contains("resort-figure") || button.classList.contains("search-clear") || button.classList.contains("icon-btn") || button.classList.contains("account-photo") || button.classList.contains("account-photo-edit") || button.classList.contains("session-pen") || button.classList.contains("toast-undo") || button.classList.contains("spend-row") || button.classList.contains("tax-fold-main") || button.classList.contains("game-open") || button.classList.contains("attend-panel") || button.closest(".exchange-switch, .tax-switch, .asset-switch, .attend-switch, [role='tablist']")) return;
      if (button.querySelector(".btn-mark")) {
        button.dataset.marked = "1";
        return;
      }
      const settingsRow = button.classList.contains("settings-row");
      if (!settingsRow && button.querySelector("svg, img, .doc-icon, .exchange-tab-icon, .pl-mark, .gov-mark")) return;
      const label = (button.textContent || "").replace(/\s+/g, " ").trim();
      if (!label || label.length < 2 || /^[\d\s.,₲+-]+$/.test(label)) return;
      if (/^undo\b/i.test(label)) return;
      const mark = buttonMark(label);
      if (settingsRow) {
        const span = button.querySelector("span");
        if (span) span.insertAdjacentHTML("afterbegin", mark);
        else button.insertAdjacentHTML("afterbegin", mark);
        button.dataset.marked = "1";
        return;
      }
      button.insertAdjacentHTML("afterbegin", mark);
      button.dataset.marked = "1";
    });
  }

  bindTerms();
  mountChipSettings();
  paintBackArrows();
  paintButtonMarks();
  fileMissedCasinoDays();
  scheduleMidnightTax();
  let markQueued = false;
  new MutationObserver((records) => {
    const onlyMarks = records.every((record) => [...record.addedNodes, ...record.removedNodes].every((node) => node.nodeType !== 1 || node.classList?.contains("btn-mark") || node.classList?.contains("back-arrow")));
    if (onlyMarks || markQueued) return;
    markQueued = true;
    requestAnimationFrame(() => {
      markQueued = false;
      paintBackArrows();
      paintButtonMarks();
    });
  }).observe(document.body, { childList: true, subtree: true });
  paintFabs();
  if (typeof restorePlace === "function") restorePlace();
})();
