/* Later Network tools: terms popup, chip calculator, day casino tax, government pages. */
(function () {
  const BACK_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function chipSettings(value) {
    const a = moneyText(value?.chipAValue, false) || "1000000000";
    const b = moneyText(value?.chipBValue, false) || "5000000000";
    return {
      chipAName: String(value?.chipAName || "White").trim().slice(0, 20) || "White",
      chipAValue: a === "0" ? "1000000000" : a,
      chipBName: String(value?.chipBName || "Red").trim().slice(0, 20) || "Red",
      chipBValue: b === "0" ? "5000000000" : b,
    };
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

  function fileCasinoDayTax() {
    const casino = state.accounts.find((item) => item.id === state.settings.gamingAccountId);
    if (!casino) {
      toast("Choose the gaming account in Settings.");
      return;
    }
    const day = isoDay(Date.now());
    const id = `casino-day-${day}-casino-tax`;
    if (taxes.some((item) => item.id === id)) {
      openTaxSheet(id);
      return;
    }
    const rows = plays.filter((play) => play.status === "out" && isoDay(play.ts || Date.now()) === day);
    if (!rows.length) {
      toast("No cash outs today to file.");
      return;
    }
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
    logActivity(`${casinoAccountName()} filed today's tax return for ${formatAmount(totals.invoice)} ₲.`);
    toast("Today's casino return is filed.");
    render();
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
    const body = $("chip-calc-body");
    if (!body) return;
    const picked = $("chip-denom")?.dataset.value || "a";
    const amount = moneyText($("chip-amount")?.value || "", false);
    const result = $("chip-result");
    if (!result) return;
    if (!amount) {
      result.textContent = "Enter an amount.";
      return;
    }
    const give = picked === "b"
      ? { name: state.settings.chipBName, value: BigInt(state.settings.chipBValue) }
      : { name: state.settings.chipAName, value: BigInt(state.settings.chipAValue) };
    const other = picked === "b"
      ? { name: state.settings.chipAName, value: BigInt(state.settings.chipAValue) }
      : { name: state.settings.chipBName, value: BigInt(state.settings.chipBValue) };
    const total = BigInt(amount);
    const giveCount = give.value > 0n ? total / give.value : 0n;
    const rest = give.value > 0n ? total % give.value : total;
    const otherCount = other.value > 0n ? rest / other.value : 0n;
    const leftover = other.value > 0n ? rest % other.value : rest;
    result.textContent = `Give ${giveCount} ${give.name} chip${giveCount === 1n ? "" : "s"}` +
      (otherCount > 0n ? ` and ${otherCount} ${other.name} chip${otherCount === 1n ? "" : "s"}` : "") +
      (leftover > 0n ? `. ${formatAmount(leftover.toString())} ₲ is left over.` : ".");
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
    if (!taxes || $("chip-a-value")) return;
    taxes.insertAdjacentHTML("beforeend", `
      <label class="field"><span>First chip name</span><input id="chip-a-name" maxlength="20" autocomplete="off" /></label>
      <label class="field"><span>First chip value (₲)</span><input id="chip-a-value" inputmode="numeric" autocomplete="off" /></label>
      <label class="field"><span>Second chip name</span><input id="chip-b-name" maxlength="20" autocomplete="off" /></label>
      <label class="field"><span>Second chip value (₲)</span><input id="chip-b-value" inputmode="numeric" autocomplete="off" /></label>
      <button type="button" id="chip-settings-save" class="btn">Save chip denominations</button>`);
    $("chip-settings-save").addEventListener("click", () => {
      state.settings = normalizeSettings({
        ...state.settings,
        chipAName: $("chip-a-name").value,
        chipAValue: $("chip-a-value").value,
        chipBName: $("chip-b-name").value,
        chipBValue: $("chip-b-value").value,
      });
      saveAccounts();
      toast("Chip denominations saved");
    });
  }

  function fillChipSettings() {
    if ($("chip-a-name") && document.activeElement !== $("chip-a-name")) $("chip-a-name").value = state.settings.chipAName || "White";
    if ($("chip-a-value") && document.activeElement !== $("chip-a-value")) $("chip-a-value").value = formatFull(state.settings.chipAValue || "1000000000");
    if ($("chip-b-name") && document.activeElement !== $("chip-b-name")) $("chip-b-name").value = state.settings.chipBName || "Red";
    if ($("chip-b-value") && document.activeElement !== $("chip-b-value")) $("chip-b-value").value = formatFull(state.settings.chipBValue || "5000000000");
  }

  page("fund-forecast", "Fund forecast", "fund-forecast-body");
  page("unpaid-fines", "Unpaid fines", "unpaid-fines-body");
  page("chip-calc", "Chip calculator", "chip-calc-body");
  if ($("chip-calc-body") && !$("chip-amount")) {
    $("chip-calc-body").innerHTML = `
      <div class="field"><span>Chip to give</span><div id="chip-denom" class="picker" data-value="a"></div></div>
      <label class="field"><span>Amount (₲)</span><input id="chip-amount" inputmode="numeric" autocomplete="off" placeholder="Type an amount" /></label>
      <p id="chip-result" class="quiet">Choose a chip and enter the amount.</p>`;
  }

  $("fund-forecast-go")?.addEventListener("click", () => {
    paintForecast();
    setSide("fund-forecast", true);
  });
  $("unpaid-fines-go")?.addEventListener("click", () => {
    paintUnpaidFines();
    setSide("unpaid-fines", true);
  });
  $("asset-gov-go")?.addEventListener("click", assignAssetToGovernment);
  $("casino-calc")?.addEventListener("click", () => {
    const root = $("chip-denom");
    if (root && typeof mountPicker === "function") {
      mountPicker(root, [
        { value: "a", label: `${state.settings.chipAName} · ${formatAmount(state.settings.chipAValue)} ₲` },
        { value: "b", label: `${state.settings.chipBName} · ${formatAmount(state.settings.chipBValue)} ₲` },
      ], root.dataset.value || "a", paintChipCalc);
    }
    if ($("chip-amount")) $("chip-amount").value = "";
    paintChipCalc();
    setSide("chip-calc", true);
    paintFabs();
  });
  $("chip-amount")?.addEventListener("input", paintChipCalc);

  const resort = $("resort")?.querySelector(".archive-body") || $("resort");
  if (resort && !$("casino-day-tax")) {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "casino-day-tax";
    button.className = "btn";
    button.textContent = "File today's casino return";
    resort.append(button);
    button.addEventListener("click", fileCasinoDayTax);
  }

  const baseEnd = endSessionAt;
  endSessionAt = function (endedAt) {
    const hadPlays = plays.some((play) => play.status === "out" && isoDay(play.ts || Date.now()) === isoDay(Date.now()));
    baseEnd(endedAt);
    if (hadPlays) fileCasinoDayTax();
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

  bindTerms();
  mountChipSettings();
  paintBackArrows();
  new MutationObserver(paintBackArrows).observe(document.body, { childList: true, subtree: true });
  paintFabs();
})();
