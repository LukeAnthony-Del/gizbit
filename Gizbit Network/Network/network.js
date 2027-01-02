// Main bank. Keep TOPIC, encode, and decode identical in ../Terminal/terminal.js.
const TOPIC = "gizbit-net-m3p8k2w7q9n4";
const PAIR_KEY = "gizbit-pair-topic";
const NTFY = "https://ntfy.envs.net";
const STORAGE = "gizbit-accounts";
const ACTIVITY = "gizbit-activity";
const REQUESTS = "gizbit-requests";
const REQUEST_KEEP = 20000;
const HISTORY_RECENT = 80;
const HISTORY_DB = "gizbit-history";
const PASSNOTES = "gizbit-pass-notes";
const TAXES = "gizbit-taxes";
const USUAL = "gizbit-usual";
const SESSIONS = "gizbit-sessions";
const SESSION = "gizbit-session";
const SESSION_GONE = "gizbit-sessions-gone";
const INTEREST = "gizbit-interest";
const INTEREST_MS = 5 * 60 * 60 * 1000;
const NOTES = "gizbit-notes";
const LISTED = "gizbit-assets";
const ASSET_BUYS = "gizbit-asset-buys";
const PLAYS = "gizbit-gaming";
const SPENDS = "gizbit-spends";
const SPEND_CATS_KEY = "gizbit-spend-cats";
const LAWS = "gizbit-laws";
const LAW_BOOK = "gizbit-law-book";
const ORDERS = "gizbit-orders";
const DEFAULT_SPEND_CATS = [];
const SEEN_DEBTS = "gizbit-seen-debts";
const LOANS = "gizbit-loans";
const CONTRACTS = "gizbit-contracts";
const SEEN = "gizbit-seen";
const CURSOR = "gizbit-cursor";
const MIRROR = "gizbit-mirror";
const VAULT_DB = "gizbit-vault";
const VAULT_STORE = "snapshots";
const TERM_LOCK = "gizbit-term-lock";
const MAX = 10n ** 18n;
const BILLION = 1000000000n;
const MIRROR_KEYS = [
  STORAGE, ACTIVITY, REQUESTS, PASSNOTES, TAXES, USUAL, SESSIONS, SESSION, SESSION_GONE,
  INTEREST, NOTES, LISTED, ASSET_BUYS, PLAYS, SPENDS, SPEND_CATS_KEY, LAWS, LAW_BOOK, ORDERS, SEEN_DEBTS,
  LOANS, CONTRACTS, TERM_LOCK, SEEN, CURSOR, PAIR_KEY,
];
// The Firebase pair. It goes into backups, but "Delete everything" keeps it so the Terminal still hears the reset.
const CLOUD_PAIR = "gizbit-cloud-pair";
const CLOUD_CURSOR = "gizbit-cloud-cursor";
const CLOUD_DEVICE = "gizbit-cloud-device";
const BACKUP_KEYS = MIRROR_KEYS.concat([CLOUD_PAIR]);
const DEFAULT_PRESETS = ["100000000000", "250000000000", "500000000000", "750000000000", "1000000000000", "2000000000000"];
const DEFAULT_MIN = "50000000000";
const DEFAULT_EURO = "5000000000";
const DEFAULT_VAT = "20";
const DEFAULT_GAMING_TAX = "20";
const DEFAULT_PROFIT_LOW = "25";
const DEFAULT_PROFIT_HIGH = "40";
const DEFAULT_PROFIT_THRESHOLD = "8000000000000";
const TERMS_MAX = 20000;
const DEFAULT_TERMS = "An exchange is recorded on the main phone. You confirm the amount is correct and that the gizbits will be handed over as agreed.";
const DEFAULT_TRANSFER_TERMS = "A transfer is recorded on the main phone. You confirm the amount and the account that will receive the gizbits.";
const DEFAULT_GAME_TERMS = "A cash in is recorded on the main phone. You confirm the amount and that the gizbits will be handed to the casino.";
const DEFAULT_TAX_TERMS = "This tax return is filed with the National Gizbit Government centre. The amounts are correct and the VAT and profit tax are accepted.";
const DEFAULT_BANK_LIMIT = "30000000000000000";
// Versions start at 1.00.000. A small fix adds 0.00.001, a feature adds 0.01.000, and a large change adds 1.00.000.
const VERSION = "3.17.000";
const SESSION_WARN_MS = 6 * 60 * 60 * 1000;
const DEFAULT_LOAN_TERMS = "A loan is approved by the Gizbit Financial Group. You agree to the interest rate and the payments for the amount that is approved.";
const DEFAULT_LOAN_BANDS = [
  { min: "5000000000000", max: "10000000000000", rate: "16", count: "20" },
  { min: "10000000000000", max: "15000000000000", rate: "12", count: "40" },
  { min: "15000000000000", max: "20000000000000", rate: "10", count: "60" },
];

function accountsFromBag(bag) {
  if (!bag || typeof bag !== "object") return null;
  let raw = bag[STORAGE];
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch { return null; }
  }
  if (!raw || !Array.isArray(raw.accounts) || !raw.accounts.length) return null;
  return raw;
}

function collectBackupBag() {
  const bag = {
    v: 1,
    app: "gizbit-network",
    version: VERSION,
    savedAt: Date.now(),
  };
  BACKUP_KEYS.forEach((key) => {
    const value = localStorage.getItem(key);
    if (value != null) bag[key] = value;
  });
  return bag;
}

function writeBackupBag(bag) {
  if (!accountsFromBag(bag)) return false;
  BACKUP_KEYS.forEach((key) => {
    if (bag[key] == null) return;
    localStorage.setItem(key, typeof bag[key] === "string" ? bag[key] : JSON.stringify(bag[key]));
  });
  try {
    localStorage.setItem(MIRROR, JSON.stringify(bag));
  } catch {
    /* Primary keys already written. */
  }
  return true;
}

function usableAccounts(list) {
  if (!Array.isArray(list)) return [];
  return list.map(sanitize).filter(Boolean);
}

function storedUsableCount() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE) || "");
    return usableAccounts(data && data.accounts).length;
  } catch {
    return 0;
  }
}

function mirrorUsableCount() {
  try {
    const bag = JSON.parse(localStorage.getItem(MIRROR) || "");
    const raw = accountsFromBag(bag);
    return raw ? usableAccounts(raw.accounts).length : 0;
  } catch {
    return 0;
  }
}

function listMissing(raw) {
  // A saved empty list means the user cleared it. Only a missing key is restored.
  return raw == null || raw === "" || raw === "null";
}

function fillMissingLists(bag) {
  if (!bag || typeof bag !== "object") return false;
  let changed = false;
  BACKUP_KEYS.forEach((key) => {
    if (key === STORAGE || key === SESSION || key === LOANS || key === CONTRACTS) return;
    if (localStorage.getItem(key) != null) return;
    const saved = bag[key];
    if (saved == null || saved === "" || saved === "null") return;
    localStorage.setItem(key, typeof saved === "string" ? saved : JSON.stringify(saved));
    changed = true;
  });
  return changed;
}

function restoreFromMirror() {
  try {
    let primary = null;
    try {
      primary = JSON.parse(localStorage.getItem(STORAGE) || "");
    } catch {
      primary = null;
    }
    const raw = localStorage.getItem(MIRROR);
    const bag = raw ? JSON.parse(raw) : null;
    if (!usableAccounts(primary && primary.accounts).length && bag) writeBackupBag(bag);
    if (bag) fillMissingLists(bag);
  } catch {
    /* Keep whatever is already on this phone. */
  }
}

function openVault() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("no-idb"));
      return;
    }
    const req = indexedDB.open(VAULT_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VAULT_STORE)) db.createObjectStore(VAULT_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("idb-open"));
  });
}

function fullBackupBag() {
  const bag = collectBackupBag();
  bag.history = historyPayloadRows();
  return bag;
}

function saveVaultSnapshot(bag) {
  if (bag) return writeVaultSnapshot(bag);
  return readyHistory().then(() => loadAllHistorySigns()).then(() => writeVaultSnapshot(fullBackupBag()));
}

function writeVaultSnapshot(bag = collectBackupBag()) {
  if (!accountsFromBag(bag)) return Promise.resolve(false);
  return openVault().then((db) => new Promise((resolve) => {
    const tx = db.transaction(VAULT_STORE, "readwrite");
    tx.objectStore(VAULT_STORE).put(bag, "latest");
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      resolve(false);
    };
  })).catch(() => false);
}

function loadVaultSnapshot() {
  return openVault().then((db) => new Promise((resolve) => {
    const tx = db.transaction(VAULT_STORE, "readonly");
    const req = tx.objectStore(VAULT_STORE).get("latest");
    req.onsuccess = () => {
      db.close();
      resolve(req.result || null);
    };
    req.onerror = () => {
      db.close();
      resolve(null);
    };
  })).catch(() => null);
}

function clearVaultSnapshot() {
  return openVault().then((db) => new Promise((resolve) => {
    const tx = db.transaction(VAULT_STORE, "readwrite");
    tx.objectStore(VAULT_STORE).delete("latest");
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      resolve(false);
    };
  })).catch(() => false);
}

async function restoreFromVault() {
  try {
    let primary = null;
    try {
      primary = JSON.parse(localStorage.getItem(STORAGE) || "");
    } catch {
      primary = null;
    }
    if (usableAccounts(primary && primary.accounts).length) return false;
    const bag = await loadVaultSnapshot();
    if (!writeBackupBag(bag)) return false;
    if (Array.isArray(bag.history)) await restoreHistoryRows(bag.history);
    else if (bag[REQUESTS]) {
      try {
        const rows = typeof bag[REQUESTS] === "string" ? JSON.parse(bag[REQUESTS]) : bag[REQUESTS];
        await restoreHistoryRows(rows);
      } catch { /* The recent list is already restored. */ }
    }
    return true;
  } catch {
    return false;
  }
}

let allowEmptyAccounts = false;

function mirrorData() {
  try {
    const bag = collectBackupBag();
    if (!bag[STORAGE]) return;
    // An empty boot must not replace a mirror or vault that still holds the real accounts.
    if (!accountsFromBag(bag) && !allowEmptyAccounts && (mirrorUsableCount() || storedUsableCount())) return;
    try {
      const previous = JSON.parse(localStorage.getItem(MIRROR) || "null");
      if (previous && !allowEmptyAccounts) {
        BACKUP_KEYS.forEach((key) => {
          // A missing live session means it ended or was deleted. Do not put the old one back.
          if (key === SESSION || key === LOANS || key === CONTRACTS) return;
          if (bag[key] == null && previous[key] != null && previous[key] !== "") bag[key] = previous[key];
        });
      }
    } catch {
      /* The new mirror still gets written. */
    }
    localStorage.setItem(MIRROR, JSON.stringify(bag));
    saveVaultSnapshot();
    queueCloudArchive();
    queueCloudBank();
  } catch {
    /* Quota or private mode — primary keys still hold. */
  }
}

async function downloadBackupFile() {
  await readyHistory();
  await loadAllHistorySigns();
  const bag = fullBackupBag();
  if (!accountsFromBag(bag)) {
    toast("Nothing to back up yet.");
    return;
  }
  saveVaultSnapshot(bag);
  const blob = new Blob([JSON.stringify(bag)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement("a");
  link.href = url;
  link.download = `gizbit-network-backup-${stamp}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  localStorage.setItem("gizbit-last-backup", String(Date.now()));
  paintLastBackup();
  toast("Backup saved — keep that file somewhere safe");
}

function paintLastBackup() {
  const line = $("last-backup");
  if (!line) return;
  const ts = Number(localStorage.getItem("gizbit-last-backup") || "0");
  line.textContent = ts ? formatWhen(ts) : "None yet";
  paintBackupRemind();
}

async function importBackupFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const bag = JSON.parse(text);
    if (!accountsFromBag(bag)) {
      toast("That file has no accounts.");
      return;
    }
    const count = accountsFromBag(bag).accounts.length;
    const ok = window.confirm(`Restore ${count} account${count === 1 ? "" : "s"} from this backup? This replaces what is on this phone.`);
    if (!ok) return;
    if (!writeBackupBag(bag)) {
      toast("Could not restore that backup.");
      return;
    }
    if (Array.isArray(bag.history)) await restoreHistoryRows(bag.history);
    else if (bag[REQUESTS]) {
      try {
        const rows = typeof bag[REQUESTS] === "string" ? JSON.parse(bag[REQUESTS]) : bag[REQUESTS];
        await restoreHistoryRows(rows);
      } catch { /* Reload still reads the restored recent list. */ }
    }
    await saveVaultSnapshot(bag);
    toast("Backup restored — reloading");
    location.reload();
  } catch {
    toast("Could not read that backup file.");
  }
}

const ACCOUNT_PHOTO_EDGE = 256;
const ACCOUNT_PHOTO_CHARS = 64000;

restoreFromMirror();
loadVaultSnapshot().then((bag) => {
  if (!fillMissingLists(bag)) return;
  location.reload();
}).catch(() => {});
const state = loadState();
restorePasswords();
writePassVault();
if (!state.accounts.length) {
  restoreFromVault().then((restored) => {
    if (!restored) return;
    const next = loadState();
    if (!next.accounts.length) return;
    state.rev = next.rev;
    state.accounts = next.accounts;
    state.settings = next.settings;
    foldAccountPasswords().catch(() => {});
    try { render(); } catch { /* The later boot render will try again. */ }
  }).catch(() => {});
}
const activity = loadList(ACTIVITY);
const requests = loadList(REQUESTS);
const passNotes = loadList(PASSNOTES);
const taxes = loadList(TAXES);
const assets = loadList(LISTED);
const assetBuys = loadList(ASSET_BUYS);
const plays = loadList(PLAYS);
const spends = loadList(SPENDS).map((item) => cleanSpend(item)).filter(Boolean);
const MAX_SERVED_DAYS = 3650;
const MAX_SERVED_MINUTES = MAX_SERVED_DAYS * 1440;
const ORDER_PHOTO_MAX = 4;
const ORDER_PHOTO_EDGE = 960;
const ORDER_PHOTO_CHARS = 240000;
const OLD_STARTER_LAW_IDS = ["law-theft", "law-fraud", "law-signature", "law-tax", "law-peace"];
const DEFAULT_LAWS = [
  {
    id: "law-theft",
    name: "Theft",
    note: "The unlawful taking of another person's property without their permission, with the intention of permanently depriving them of it.",
    compensate: false,
    updated: 0,
    degrees: [
      { id: "law-theft-d2", name: "2nd Degree", note: "Stealing items valued below 2 trillion gizbits without the owner's permission.", fine: "3000000000000", minutes: 10 },
      { id: "law-theft-d1", name: "1st Degree", note: "Stealing property valued above 2 trillion gizbits or committing repeated acts of theft.", fine: "8000000000000", minutes: 20 },
    ],
  },
  {
    id: "law-fraud",
    name: "Fraud",
    note: "Deliberately deceiving another person or organisation to obtain money, property or another financial benefit dishonestly.",
    compensate: false,
    updated: 0,
    degrees: [
      { id: "law-fraud-d2", name: "2nd Degree", note: "Committing small-scale scams, making false claims or obtaining money through minor deception.", fine: "4000000000000", minutes: 15 },
      { id: "law-fraud-d1", name: "1st Degree", note: "Deliberately deceiving another person or organisation to obtain significant financial or material gain.", fine: "10000000000000", minutes: 25 },
    ],
  },
  {
    id: "law-tax-evasion",
    name: "Tax Evasion",
    note: "Deliberately concealing income, assets or financial information to avoid paying legally required taxes.",
    compensate: false,
    updated: 0,
    degrees: [
      { id: "law-tax-evasion-d2", name: "2nd Degree", note: "Deliberately underreporting income or providing inaccurate financial information to reduce tax liability.", fine: "5000000000000", minutes: 10 },
      { id: "law-tax-evasion-d1", name: "1st Degree", note: "Deliberately concealing substantial income or assets to avoid significant tax obligations.", fine: "12000000000000", minutes: 30 },
    ],
  },
  {
    id: "law-assault",
    name: "Assault",
    note: "Using unlawful physical force against another individual or intentionally causing them physical injury.",
    compensate: false,
    updated: 0,
    degrees: [
      { id: "law-assault-d3", name: "3rd Degree", note: "Committing minor physical violence against another individual.", fine: "3000000000000", minutes: 10 },
      { id: "law-assault-d2", name: "2nd Degree", note: "Physically assaulting another individual and causing bodily injury.", fine: "8000000000000", minutes: 25 },
      { id: "law-assault-d1", name: "1st Degree", note: "Committing a severe physical assault resulting in serious injury to another individual.", fine: "12000000000000", minutes: 40 },
    ],
  },
  {
    id: "law-trespass",
    name: "Trespassing",
    note: "Entering or remaining on property without lawful permission or authority, in circumstances where the conduct constitutes an offence.",
    compensate: false,
    updated: 0,
    degrees: [
      { id: "law-trespass-d3", name: "3rd Degree", note: "Entering privately owned property without authorisation where clearly visible signage indicates restricted access.", fine: "2000000000000", minutes: 10 },
      { id: "law-trespass-d2", name: "2nd Degree", note: "Trespassing while engaging in intimidating, threatening or harassing behaviour towards another individual.", fine: "5000000000000", minutes: 25 },
      { id: "law-trespass-d1", name: "1st Degree", note: "Committing serious trespass involving threats, intimidation or conduct that places another individual in fear.", fine: "10000000000000", minutes: 40 },
    ],
  },
  {
    id: "law-damage",
    name: "Criminal Damage",
    note: "Intentionally or recklessly damaging, destroying or defacing property belonging to another person or organisation.",
    compensate: false,
    updated: 0,
    degrees: [
      { id: "law-damage-d3", name: "3rd Degree", note: "Causing minor damage to another person's property, including minor vandalism or defacement.", fine: "3000000000000", minutes: 10 },
      { id: "law-damage-d2", name: "2nd Degree", note: "Causing significant damage to vehicles, buildings, commercial premises or other property.", fine: "8000000000000", minutes: 25 },
      { id: "law-damage-d1", name: "1st Degree", note: "Causing extensive destruction or substantial damage to another person's property or assets.", fine: "12000000000000", minutes: 40 },
    ],
  },
  {
    id: "law-court",
    name: "Breaching Court Orders",
    note: "Deliberately disobeying or failing to comply with a legally binding instruction or restriction issued by a court.",
    compensate: false,
    updated: 0,
    degrees: [
      { id: "law-court-d2", name: "2nd Degree", note: "Committing a minor breach of a legally binding court order without causing significant harm.", fine: "3000000000000", minutes: 10 },
      { id: "law-court-d1", name: "1st Degree", note: "Repeatedly or deliberately disobeying a court order, particularly where the breach causes harm or poses a serious risk.", fine: "10000000000000", minutes: 20 },
    ],
  },
  {
    id: "law-environment",
    name: "Environmental Offences",
    note: "Committing unlawful acts that damage, pollute or negatively affect the natural environment or public spaces.",
    compensate: false,
    updated: 0,
    degrees: [
      { id: "law-environment-d1", name: "1st Degree", note: "Committing minor environmental violations, including littering or improperly disposing of waste in public areas.", fine: "2000000000000", minutes: 0 },
    ],
  },
];
const laws = loadLaws();
const orders = loadOrders();
let govPane = "dash";
let orderBin = false;
let lawBin = false;
let lawEditId = "";
let lawOpenId = "";
let orderOpenId = "";
let orderEditId = "";
let orderChargeEdit = -1;
let orderCharges = [];
let orderPhotos = [];
let orderCompPays = [];
let lawDraftDegrees = [];
let spendBin = false;
let assetBin = false;
let assetPane = "all";
let assetEdit = false;
let presetBin = false;
let spendInk = [];
let spendOpenId = "";
let spendEditId = "";
let spendPane = "all";
let spendCats = loadSpendCats();
ensureSalaryCategory();
let exchangePane = "all";
let taxBin = false;
let assetDetailId = "";
let assetLukeInk = [];
let assetTransferFromInk = [];
let assetTransferToInk = [];
let assetBuyerInk = [];
let auctionAssetId = "";
let auctionPicks = new Set();
let auctionBids = [];
let auctionHigh = null;
let auctionEndsAt = 0;
let auctionTimer = 0;
let auctionWinner = null;
let auctionLukeInk = [];
let auctionBuyerInk = [];
const notes = loadList(NOTES);
const loans = loadList(LOANS);
const contracts = loadList(CONTRACTS);
const sessions = loadList(SESSIONS);
let sessionLive = loadSession();
dropGoneSessions();
if (sessionLive && (sessionGone(sessionLive.id) || sessions.some((item) => item.id === sessionLive.id))) {
  sessionLive = null;
  localStorage.removeItem(SESSION);
}
stampSessionNumbers();
let attendMarks = new Map();
let attendReasons = new Map();
let viewingSession = "";
let terminalLocked = localStorage.getItem(TERM_LOCK) === "1";
let taxPane = "income";
let hideAutoTaxes = false;
let taxSheetId = "";
let taxEditing = false;
let taxReviewStep = 0;
let reviewInk = [];
let reviewBackup = null;
let gamingBin = false;

function loadSpendCats() {
  try {
    const raw = JSON.parse(localStorage.getItem(SPEND_CATS_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.map((item) => String(item || "").trim().slice(0, 40)).filter(Boolean);
  } catch {
    return [];
  }
}

function saveSpendCats() {
  localStorage.setItem(SPEND_CATS_KEY, JSON.stringify(spendCats.slice(0, 24)));
}

function ensureSalaryCategory() {
  const rest = spendCats.filter((name) => name !== "Salary");
  const next = ["Salary", ...rest].slice(0, 24);
  const changed = next.join("\n") !== spendCats.join("\n");
  spendCats = next;
  if (changed) saveSpendCats();
}

function syncSpendCatsFromSpends() {
  spends.forEach((item) => {
    const cat = String(item?.category || "").trim().slice(0, 40);
    if (cat && !spendCats.includes(cat)) spendCats.push(cat);
  });
  ensureSalaryCategory();
}

function spendCategoryName(item) {
  const cat = String(item?.category || "").trim();
  if (cat) return cat;
  return "Uncategorised";
}

function loadSeenDebts() {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_DEBTS) || "[]");
    return Array.isArray(raw) ? raw.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

let seenDebts = new Set(loadSeenDebts());

function saveSeenDebts() {
  localStorage.setItem(SEEN_DEBTS, JSON.stringify([...seenDebts].slice(-80)));
}

function markDebtsSeen() {
  requests.filter((item) => item.status === "pending-debt").forEach((item) => {
    seenDebts.add(item.id);
    clearNotification(item.id);
  });
  saveSeenDebts();
  paintTabBadges();
  sweepNotifications();
}

function buzz(ms) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) || "");
    if (saved && saved.settings && saved.settings.vibrationOn === false) return;
  } catch {
    /* A missing setting still allows the usual buzz. */
  }
  const duration = Math.max(36, Number(ms) || 36);
  let shook = false;
  try {
    if (typeof navigator.vibrate === "function") shook = navigator.vibrate(duration) === true;
  } catch {
    shook = false;
  }
  if (shook) return;
  try {
    let tick = document.getElementById("haptic-tick");
    if (!tick) {
      tick = document.createElement("input");
      tick.type = "checkbox";
      tick.id = "haptic-tick";
      tick.setAttribute("switch", "");
      tick.setAttribute("aria-hidden", "true");
      tick.tabIndex = -1;
      tick.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-20px;bottom:0";
      document.body.appendChild(tick);
    }
    tick.click();
  } catch {
    /* Some phones only allow a short tap vibration. */
  }
}

function spendByCategory() {
  const map = new Map();
  spendCats.forEach((name) => map.set(name, 0n));
  spends.forEach((item) => {
    const key = spendCategoryName(item);
    map.set(key, (map.get(key) || 0n) + BigInt(item.amount || "0"));
  });
  return map;
}

function addSpendCategory(name) {
  const clean = String(name || "").trim().slice(0, 40);
  if (!clean || spendCats.includes(clean)) return clean;
  spendCats.push(clean);
  saveSpendCats();
  return clean;
}
let playOpenId = "";
let attendEdit = false;
let rosterEdit = false;
let sessionPlaceEdit = false;
let interest = loadInterest();
const seen = new Set(loadList(SEEN));
let source = null;
let streamOpen = false;
let lastStream = 0;
let lastAnnounce = 0;
let announced = false;
let lastSend = 0;
let lastHear = 0;
let linkBroken = false;
let connectedSince = 0;
let postChain = Promise.resolve();
let toastTimer = 0;

const $ = (id) => document.getElementById(id);

// Firebase link (network-link.js). It stays idle until the phones are paired; until then the old relay carries everything.
const cloud = (() => {
  try {
    if (typeof GizbitLink === "undefined") return null;
    return GizbitLink.setup({
      base: "",
      pairKey: CLOUD_PAIR,
      cursorKey: CLOUD_CURSOR,
      deviceKey: CLOUD_DEVICE,
      prune: true,
      onMessage: (data) => takeLive(data),
      onLedger: (text) => {
        // An empty main phone can take the last saved ledger back. A phone that still has accounts keeps its own.
        if (state.accounts.length) return;
        const body = decode(text);
        if (body && (body.kind === "ledger" || body.kind === "ledger-restore") && acceptLedgerRestore(body)) {
          recoverCloudHistory().then(() => publishActivity(true)).catch(() => {});
        }
      },
      onBank: (text, rev, ts) => {
        // A Network that already has accounts keeps its own saved bank. The shared copy is only for an empty phone.
        if (state.accounts.length) return;
        applyServerBank(text, rev, ts);
      },
      onLink: (on) => {
        if (!cloudOn()) return;
        streamOpen = on;
        if (on) {
          lastStream = Date.now();
          linkBroken = false;
          refreshCloudLedger();
        }
        paintLink();
      },
      onPaired: () => cloudPaired(),
    });
  } catch {
    return null;
  }
})();

function cloudOn() {
  return Boolean(cloud && cloud.paired());
}

function loadState() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE) || "");
    if (!data || !Array.isArray(data.accounts)) return { rev: 0, accounts: [], settings: defaultSettings() };
    return {
      rev: Number.isInteger(data.rev) ? data.rev : 0,
      accounts: data.accounts.map(sanitize).filter(Boolean),
      settings: normalizeSettings(data.settings),
    };
  } catch {
    return { rev: 0, accounts: [], settings: defaultSettings() };
  }
}

function defaultSettings() {
  return {
    presets: DEFAULT_PRESETS.slice(),
    terms: DEFAULT_TERMS,
    transferTerms: DEFAULT_TRANSFER_TERMS,
    gameTerms: DEFAULT_GAME_TERMS,
    minAmount: DEFAULT_MIN,
    maxAmount: "",
    euroRate: DEFAULT_EURO,
    vatRate: DEFAULT_VAT,
    profitLow: DEFAULT_PROFIT_LOW,
    profitHigh: DEFAULT_PROFIT_HIGH,
    profitThreshold: DEFAULT_PROFIT_THRESHOLD,
    taxTerms: DEFAULT_TAX_TERMS,
    taxAccountId: "",
    gamingAccountId: "",
    taxAccountSign: [],
    gamingAccountSign: [],
    gamingTax: DEFAULT_GAMING_TAX,
    casinoCut: "0",
    casinoCutAccountId: "",
    interestAccountId: "",
    loanAccountId: "",
    loanTerms: DEFAULT_LOAN_TERMS,
    loanBands: DEFAULT_LOAN_BANDS.map((band) => ({ ...band })),
    bankLimit: DEFAULT_BANK_LIMIT,
    lowFlag: "0",
    spendFlag: "0",
    skipInterest: [],
    boardSkip: [],
    skipAttend: [],
    staffHelpOff: [],
    dealerIds: [],
    defaultDealerId: "",
    lockedAccounts: [],
    signReports: [],
    blockedMessages: [],
    lockedDevices: [],
    kickedDevices: [],
    backupRemind: "5",
    frozenAccounts: [],
    passcodeOn: false,
    passcodeHash: "",
    soundOn: true,
    soundVolume: 100,
    vibrationOn: true,
    textSize: "normal",
    colorMode: "system",
    clock24: false,
    publishMode: false,
    lateTaxPenalty: "0",
    noteAmount: "0",
    defaultPlace: "",
    streaksOn: true,
    signScoreMin: 70,
    chips: [
      { id: "a", name: "White", value: "1000000000" },
      { id: "b", name: "Red", value: "5000000000" },
    ],
    chipAName: "White",
    chipAValue: "1000000000",
    chipBName: "Red",
    chipBValue: "5000000000",
  };
}

function percentText(value, fallback) {
  const raw = String(value ?? "").replace(/[,\s%]/g, "");
  if (!/^\d{1,3}$/.test(raw)) return fallback;
  const rate = BigInt(raw);
  if (rate > 100n) return fallback;
  return rate.toString();
}

function normalizeLoanBands(value) {
  const rows = Array.isArray(value) ? value : [];
  const clean = rows.slice(0, 8).map((row) => {
    const min = moneyText(row?.min, false);
    const max = moneyText(row?.max, false);
    const rate = percentText(row?.rate, "");
    const count = String(row?.count ?? "").replace(/\D/g, "");
    if (!min || !max || rate === "" || !count) return null;
    if (BigInt(count) < 1n || BigInt(count) > 500n || BigInt(max) < BigInt(min)) return null;
    return { min, max, rate, count: BigInt(count).toString() };
  }).filter(Boolean);
  return clean.length ? clean : DEFAULT_LOAN_BANDS.map((band) => ({ ...band }));
}

function normalizeSettings(value) {
  const presets = Array.isArray(value?.presets) ? value.presets.map((item) => moneyText(item)).filter(Boolean) : [];
  if (!presets.length) presets.push(DEFAULT_PRESETS[0]);
  const maxAmount = moneyText(value?.maxAmount, false);
  return {
    presets: presets.slice(0, 40),
    terms: String(value?.terms || DEFAULT_TERMS).slice(0, TERMS_MAX),
    transferTerms: String(value?.transferTerms || value?.terms || DEFAULT_TRANSFER_TERMS).slice(0, TERMS_MAX),
    gameTerms: String(value?.gameTerms || value?.terms || DEFAULT_GAME_TERMS).slice(0, TERMS_MAX),
    minAmount: moneyText(value?.minAmount, false) || DEFAULT_MIN,
    maxAmount: maxAmount && maxAmount !== "0" ? maxAmount : "",
    euroRate: moneyText(value?.euroRate, false) || DEFAULT_EURO,
    vatRate: percentText(value?.vatRate, DEFAULT_VAT),
    profitLow: percentText(value?.profitLow, DEFAULT_PROFIT_LOW),
    profitHigh: percentText(value?.profitHigh, DEFAULT_PROFIT_HIGH),
    profitThreshold: moneyText(value?.profitThreshold, false) || DEFAULT_PROFIT_THRESHOLD,
    taxTerms: String(value?.taxTerms || DEFAULT_TAX_TERMS).slice(0, TERMS_MAX),
    taxAccountId: typeof value?.taxAccountId === "string" && /^[\w-]{8,}$/.test(value.taxAccountId) ? value.taxAccountId : "",
    gamingAccountId: typeof value?.gamingAccountId === "string" && /^[\w-]{8,}$/.test(value.gamingAccountId) ? value.gamingAccountId : "",
    taxAccountSign: cleanSign(value?.taxAccountSign),
    gamingAccountSign: cleanSign(value?.gamingAccountSign),
    gamingTax: percentText(value?.gamingTax, DEFAULT_GAMING_TAX),
    casinoCut: percentText(value?.casinoCut, "0"),
    casinoCutAccountId: typeof value?.casinoCutAccountId === "string" && /^[\w-]{8,}$/.test(value.casinoCutAccountId) ? value.casinoCutAccountId : "",
    interestAccountId: typeof value?.interestAccountId === "string" && /^[\w-]{8,}$/.test(value.interestAccountId) ? value.interestAccountId : "",
    loanAccountId: typeof value?.loanAccountId === "string" && /^[\w-]{8,}$/.test(value.loanAccountId) ? value.loanAccountId : "",
    loanTerms: String(value?.loanTerms || DEFAULT_LOAN_TERMS).slice(0, TERMS_MAX),
    loanBands: normalizeLoanBands(value?.loanBands),
    bankLimit: moneyText(value?.bankLimit, false) || DEFAULT_BANK_LIMIT,
    lowFlag: moneyText(value?.lowFlag, false) || "0",
    spendFlag: moneyText(value?.spendFlag, false) || "0",
    skipInterest: Array.isArray(value?.skipInterest)
      ? [...new Set(value.skipInterest.filter((id) => typeof id === "string" && /^[\w-]{8,}$/.test(id)))].slice(0, 40)
      : [],
    boardSkip: cleanIdList(value?.boardSkip, 40),
    skipAttend: cleanIdList(value?.skipAttend, 40),
    staffHelpOff: cleanIdList(value?.staffHelpOff, 40),
    dealerIds: cleanIdList(value?.dealerIds, 40),
    defaultDealerId: typeof value?.defaultDealerId === "string" && /^[\w-]{8,}$/.test(value.defaultDealerId) ? value.defaultDealerId : "",
    lockedAccounts: cleanIdList(value?.lockedAccounts, 40),
    signReports: cleanIdList(value?.signReports, 40),
    blockedMessages: cleanIdList(value?.blockedMessages, 40),
    lockedDevices: cleanDeviceList(value?.lockedDevices),
    kickedDevices: cleanDeviceList(value?.kickedDevices),
    backupRemind: ["1", "5", "7", "30"].includes(String(value?.backupRemind || "")) ? String(value.backupRemind) : "5",
    frozenAccounts: cleanIdList(value?.frozenAccounts, 40),
    passcodeOn: value?.passcodeOn === true,
    passcodeHash: typeof value?.passcodeHash === "string" && /^[0-9a-f]{64}$/.test(value.passcodeHash) ? value.passcodeHash : "",
    soundOn: value?.soundOn !== false,
    soundVolume: (() => {
      const volume = Math.max(0, Math.min(100, Math.round(Number(value?.soundVolume))));
      return Number.isFinite(volume) ? volume : 100;
    })(),
    vibrationOn: value?.vibrationOn !== false,
    textSize: ["normal", "large", "xlarge"].includes(value?.textSize) ? value.textSize : "normal",
    colorMode: ["light", "dark", "system"].includes(value?.colorMode) ? value.colorMode : "system",
    clock24: value?.clock24 === true,
    publishMode: value?.publishMode === true,
    lateTaxPenalty: moneyText(value?.lateTaxPenalty, false) || "0",
    noteAmount: moneyText(value?.noteAmount, false) || "0",
    defaultPlace: String(value?.defaultPlace || "").trim().slice(0, 40),
    streaksOn: value?.streaksOn !== false,
    signScoreMin: (() => {
      const n = Math.round(Number(value?.signScoreMin));
      return Number.isFinite(n) ? Math.max(40, Math.min(100, n)) : 70;
    })(),
    ...savedChipSettings(value),
  };
}

function savedChipSettings(value) {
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

function cleanDeviceList(value) {
  const seen = new Set();
  const ids = [];
  (Array.isArray(value) ? value : []).forEach((id) => {
    if (typeof id !== "string" || !/^[a-z0-9]{16}$/.test(id) || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  });
  return ids.slice(0, 40);
}

function cleanIdList(value, limit) {
  const seen = new Set();
  const ids = [];
  (Array.isArray(value) ? value : []).forEach((id) => {
    if (typeof id !== "string" || !/^[\w-]{8,}$/.test(id) || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  });
  return ids.slice(0, limit);
}

function cleanReasons(value) {
  const reasons = {};
  if (!value || typeof value !== "object") return reasons;
  Object.keys(value).forEach((id) => {
    if (!/^[\w-]{8,}$/.test(id)) return;
    const text = String(value[id] || "").trim().slice(0, 80);
    if (text) reasons[id] = text;
  });
  return reasons;
}

function servedMinutes(item) {
  if (item && item.minutes != null && item.minutes !== "") {
    return Math.max(0, Math.min(MAX_SERVED_MINUTES, Math.round(Number(item.minutes) || 0)));
  }
  const days = Math.max(0, Math.min(MAX_SERVED_DAYS, Math.round(Number(item && item.days) || 0)));
  return days * 1440;
}

function lawCompensates(item) {
  if (item && typeof item.compensate === "boolean") return item.compensate;
  return (moneyText(item && item.compensation, false) || "0") !== "0";
}

function degreeName(index) {
  return `Degree ${index + 1}`;
}

function cleanDegree(row, index) {
  if (!row || typeof row !== "object") return null;
  return {
    id: typeof row.id === "string" && row.id ? row.id.slice(0, 40) : `degree-${index + 1}`,
    name: String(row.name || degreeName(index)).trim().slice(0, 40) || degreeName(index),
    note: String(row.note || "").trim().slice(0, 400),
    fine: moneyText(row.fine, false) || "0",
    minutes: servedMinutes(row),
  };
}

function lawDegrees(law) {
  return Array.isArray(law?.degrees) ? law.degrees : [];
}

function lawMaxFine(law) {
  return lawDegrees(law).reduce((max, row) => {
    const fine = BigInt(row.fine || "0");
    return fine > max ? fine : max;
  }, 0n).toString();
}

function lawMaxMinutes(law) {
  return lawDegrees(law).reduce((max, row) => Math.max(max, Number(row.minutes) || 0), 0);
}

function findLawDegree(law, degreeId) {
  const degrees = lawDegrees(law);
  return degrees.find((row) => row.id === degreeId) || degrees[0] || null;
}

function storedNeedsLawSave(list) {
  return Array.isArray(list) && list.some((item) => {
    if (!item || typeof item !== "object") return false;
    return !Array.isArray(item.degrees) || !item.degrees.length || item.days != null || item.fine != null || item.minutes != null || typeof item.compensate !== "boolean" || item.compensation != null;
  });
}

function storedUsesDays(list) {
  return Array.isArray(list) && list.some((item) => {
    if (!item || typeof item !== "object") return false;
    if (item.days != null || item.minutes == null) return true;
    return Array.isArray(item.charges) && item.charges.some((row) => row && (row.days != null || row.minutes == null));
  });
}

function cleanLaw(item) {
  if (!item || typeof item.id !== "string" || !item.id) return null;
  const name = String(item.name || "").trim().slice(0, 40);
  if (!name) return null;
  let degrees = Array.isArray(item.degrees) ? item.degrees.map((row, index) => cleanDegree(row, index)).filter(Boolean) : [];
  if (!degrees.length) {
    degrees = [cleanDegree({
      id: `${item.id.slice(0, 36)}-d1`,
      name: "Degree 1",
      note: item.note,
      fine: item.fine,
      minutes: item.minutes,
      days: item.days,
    }, 0)].filter(Boolean);
  }
  if (!degrees.length) return null;
  return {
    id: item.id.slice(0, 40),
    name,
    note: String(item.note || "").trim().slice(0, 400),
    compensate: lawCompensates(item),
    updated: Number(item.updated) || 0,
    degrees,
  };
}

function defaultLawBook() {
  return DEFAULT_LAWS.map((item) => cleanLaw(item)).filter(Boolean);
}

function defaultLawNames() {
  return DEFAULT_LAWS.map((item) => item.name);
}

function hasNewDefaultLaws(list) {
  const names = new Set((Array.isArray(list) ? list : []).map((item) => String(item && item.name || "")));
  return defaultLawNames().every((name) => names.has(name));
}

function oldOnlyStarter(item) {
  if (!item) return false;
  return ["law-signature", "law-tax", "law-peace"].includes(item.id)
    || ["False signature", "Unpaid tax", "Disturbing the peace"].includes(item.name);
}

function customLaws(list) {
  const defaultIds = new Set(DEFAULT_LAWS.map((item) => item.id));
  const defaultNames = new Set(defaultLawNames());
  return (Array.isArray(list) ? list : []).filter((item) => item && !(
    defaultIds.has(item.id) ||
    defaultNames.has(item.name) ||
    OLD_STARTER_LAW_IDS.includes(item.id) ||
    ["Theft", "Fraud", "False signature", "Unpaid tax", "Disturbing the peace"].includes(item.name)
  ));
}

function oldStarterLawBook(list) {
  if (!Array.isArray(list) || !list.length) return false;
  if (list.some(oldOnlyStarter)) return true;
  if (hasNewDefaultLaws(list)) return false;
  return list.some((item) => item && (
    OLD_STARTER_LAW_IDS.includes(item.id) ||
    ["Theft", "Fraud"].includes(item.name)
  ));
}

function installDefaultLawBook(list) {
  const cleaned = (Array.isArray(list) ? list : []).map(cleanLaw).filter(Boolean);
  if (hasNewDefaultLaws(cleaned) && !cleaned.some(oldOnlyStarter)) return cleaned;
  return defaultLawBook().concat(customLaws(cleaned)).slice(0, 80);
}

function upgradedLaws(list) {
  const cleaned = (Array.isArray(list) ? list : []).map(cleanLaw).filter(Boolean);
  if (!oldStarterLawBook(cleaned)) return cleaned;
  return installDefaultLawBook(cleaned);
}

function loadLaws() {
  const missing = localStorage.getItem(LAWS) == null;
  const raw = missing ? [] : loadList(LAWS);
  let cleaned = upgradedLaws(raw);
  const book = localStorage.getItem(LAW_BOOK);
  if (book !== "2" || oldStarterLawBook(raw) || oldStarterLawBook(cleaned) || (!cleaned.length && missing)) {
    cleaned = installDefaultLawBook(cleaned);
    try { localStorage.setItem(LAW_BOOK, "2"); } catch { /* The installed book still stays in memory. */ }
  }
  if (missing || book !== "2" || storedNeedsLawSave(raw) || oldStarterLawBook(raw) || JSON.stringify(cleaned) !== JSON.stringify(raw.map(cleanLaw).filter(Boolean))) {
    localStorage.setItem(LAWS, JSON.stringify(cleaned.slice(0, 80)));
  }
  return cleaned;
}

function cleanOrderPhoto(src) {
  const text = String(src || "");
  if (!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(text)) return "";
  if (text.length < 32 || text.length > ORDER_PHOTO_CHARS) return "";
  return text;
}

function cleanOrderPhotos(list) {
  return (Array.isArray(list) ? list : []).map(cleanOrderPhoto).filter(Boolean).slice(0, ORDER_PHOTO_MAX);
}

function cleanOrderPayout(row) {
  if (!row || typeof row !== "object") return null;
  const accountId = typeof row.accountId === "string" ? row.accountId : "";
  const accountName = String(row.accountName || "").trim().slice(0, 40);
  const amount = moneyText(row.amount, false);
  if (!accountId || !accountName || amount == null || amount === "0") return null;
  return { accountId, accountName, amount };
}

function cleanOrderPayouts(list) {
  return (Array.isArray(list) ? list : []).map(cleanOrderPayout).filter(Boolean).slice(0, 20);
}

function payoutTotal(list) {
  return cleanOrderPayouts(list).reduce((sum, row) => sum + BigInt(row.amount), 0n);
}

function cleanOrder(item) {
  if (!item || typeof item.id !== "string" || !/^[\w-]{8,}$/.test(item.id)) return null;
  const accountId = typeof item.accountId === "string" ? item.accountId : "";
  const accountName = String(item.accountName || "").trim().slice(0, 40);
  const charges = Array.isArray(item.charges) ? item.charges.map((row) => {
    const name = String(row?.name || "").trim().slice(0, 40);
    if (!name) return null;
    return {
      lawId: typeof row.lawId === "string" ? row.lawId.slice(0, 40) : "",
      degreeId: typeof row.degreeId === "string" ? row.degreeId.slice(0, 40) : "",
      name,
      degree: String(row.degree || "").trim().slice(0, 40),
      note: String(row.note || "").trim().slice(0, 400),
      fine: moneyText(row.fine, false) || "0",
      minutes: servedMinutes(row),
      compensation: moneyText(row.compensation, false) || "0",
      payouts: cleanOrderPayouts(row.payouts),
    };
  }).filter(Boolean) : [];
  charges.forEach((row) => {
    if (row.payouts.length) row.compensation = payoutTotal(row.payouts).toString();
  });
  if (!accountId || !accountName || !charges.length) return null;
  const fine = charges.reduce((sum, row) => sum + BigInt(row.fine || "0"), 0n).toString();
  const minutes = charges.reduce((sum, row) => sum + row.minutes, 0);
  const compensation = charges.reduce((sum, row) => sum + BigInt(row.compensation || "0"), 0n).toString();
  const clean = {
    id: item.id,
    accountId,
    accountName,
    note: String(item.note || "").trim().slice(0, 400),
    charges,
    fine,
    minutes,
    compensation,
    photos: cleanOrderPhotos(item.photos),
    ts: Number(item.ts) || Date.now(),
    session: String(item.session || "").replace(/\D/g, "").slice(0, 6) || "1",
  };
  if (item.paidFine != null) clean.paidFine = moneyText(item.paidFine, false) || "0";
  if (Array.isArray(item.payouts)) clean.payouts = cleanOrderPayouts(item.payouts);
  const refusal = moneyText(item.refusalFine, false);
  if (refusal && refusal !== "0") clean.refusalFine = refusal;
  if (item.refusedJail) clean.refusedJail = true;
  return clean;
}

function loadOrders() {
  const raw = loadList(ORDERS);
  const cleaned = raw.map(cleanOrder).filter(Boolean);
  if (storedUsesDays(raw)) localStorage.setItem(ORDERS, JSON.stringify(cleaned.slice(0, 80)));
  return cleaned;
}

function loadList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

const historySigns = new Map();
let historyReady = false;
let historyBoot = null;
let historySave = Promise.resolve();

function openHistoryDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("no-idb"));
      return;
    }
    const req = indexedDB.open(HISTORY_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("exchanges")) db.createObjectStore("exchanges", { keyPath: "id" });
      if (!db.objectStoreNames.contains("signatures")) db.createObjectStore("signatures", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("history-open"));
  });
}

function idbAll(db, store) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error || new Error("history-read"));
  });
}

function idbGet(db, store, id) {
  return new Promise((resolve) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
}

function exchangeSign(item) {
  if (!item) return [];
  const live = cleanSign(item.sign);
  if (live.length) return live;
  return cleanSign(historySigns.get(item.id));
}

function exchangeHasSign(item) {
  return Boolean(item && (item.hasSign || exchangeSign(item).length));
}

function rememberExchangeSign(item) {
  if (!item || typeof item.id !== "string") return;
  const sign = cleanSign(item.sign);
  if (sign.length) {
    historySigns.set(item.id, sign);
    item.hasSign = true;
  } else if (historySigns.has(item.id)) item.hasSign = true;
  delete item.sign;
}

function listRecord(item) {
  const row = { ...item };
  delete row.sign;
  if (exchangeHasSign(item)) row.hasSign = true;
  else delete row.hasSign;
  return row;
}

function historyPayloadRows() {
  return requests.slice(0, REQUEST_KEEP).map((item) => {
    const row = listRecord(item);
    const sign = exchangeSign(item);
    if (sign.length) row.sign = sign;
    return row;
  });
}

async function loadExchangeSign(id) {
  if (!id) return [];
  if (historySigns.has(id)) return cleanSign(historySigns.get(id));
  try {
    const db = await openHistoryDb();
    const row = await idbGet(db, "signatures", id);
    db.close();
    const sign = cleanSign(row && row.sign);
    if (sign.length) historySigns.set(id, sign);
    const item = requests.find((entry) => entry.id === id);
    if (item && sign.length) item.hasSign = true;
    return sign;
  } catch {
    return [];
  }
}

async function loadAllHistorySigns() {
  try {
    const db = await openHistoryDb();
    const rows = await idbAll(db, "signatures");
    db.close();
    rows.forEach((row) => {
      const sign = cleanSign(row && row.sign);
      if (row && row.id && sign.length) historySigns.set(row.id, sign);
    });
  } catch {
    /* Signs already in memory still print. */
  }
}

async function writeHistory() {
  const db = await openHistoryDb();
  const ids = new Set(requests.map((item) => item && item.id).filter(Boolean));
  await new Promise((resolve, reject) => {
    const tx = db.transaction(["exchanges", "signatures"], "readwrite");
    const exchanges = tx.objectStore("exchanges");
    const signatures = tx.objectStore("signatures");
    const keys = exchanges.getAllKeys();
    keys.onsuccess = () => {
      (keys.result || []).forEach((id) => {
        if (ids.has(id)) return;
        exchanges.delete(id);
        signatures.delete(id);
        historySigns.delete(id);
      });
      requests.forEach((item) => {
        if (!item || typeof item.id !== "string") return;
        exchanges.put(listRecord(item));
        const sign = exchangeSign(item);
        if (sign.length) signatures.put({ id: item.id, sign });
        else signatures.delete(item.id);
      });
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("history-write"));
    };
  });
}

function queueHistorySave() {
  if (!historyReady) return;
  historySave = historySave.then(() => writeHistory()).catch(() => {});
}

function readyHistory() {
  if (!historyBoot) historyBoot = loadHistory();
  return historyBoot;
}

async function loadHistory() {
  try {
    const db = await openHistoryDb();
    const stored = await idbAll(db, "exchanges");
    const signs = await idbAll(db, "signatures");
    db.close();
    signs.forEach((row) => {
      const sign = cleanSign(row && row.sign);
      if (row && row.id && sign.length) historySigns.set(row.id, sign);
    });
    const byId = new Map();
    stored.forEach((item) => {
      if (item && typeof item.id === "string") byId.set(item.id, item);
    });
    requests.forEach((item) => {
      if (!item || typeof item.id !== "string") return;
      rememberExchangeSign(item);
      byId.set(item.id, { ...(byId.get(item.id) || {}), ...listRecord(item) });
    });
    const merged = [...byId.values()].sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
    merged.forEach((item) => {
      if (historySigns.has(item.id) || item.hasSign) item.hasSign = true;
      delete item.sign;
    });
    requests.splice(0, requests.length, ...merged.slice(0, REQUEST_KEEP));
    historyReady = true;
    saveRequests();
    absorbStoredSigns();
    try { render(); } catch { /* The lists are saved even if a section cannot paint. */ }
    if (!$("moves")?.hidden) renderActivity();
  } catch {
    historyReady = true;
    requests.forEach(rememberExchangeSign);
  }
}

async function restoreHistoryRows(rows) {
  if (!Array.isArray(rows) || !rows.length) return;
  const byId = new Map(requests.map((item) => [item.id, item]));
  rows.forEach((item) => {
    if (!item || typeof item.id !== "string") return;
    rememberExchangeSign(item);
    byId.set(item.id, { ...(byId.get(item.id) || {}), ...listRecord(item) });
  });
  const merged = [...byId.values()].sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  requests.splice(0, requests.length, ...merged.slice(0, REQUEST_KEEP));
  historyReady = true;
  saveRequests();
  await historySave;
}

function sanitize(account) {
  if (!account || typeof account.id !== "string" || !/^[\w-]{8,}$/.test(account.id)) return null;
  if (!/^[0-9a-f]{64}$/.test(account.ph || "")) return null;
  const bal = signedMoney(account.bal);
  if (bal == null) return null;
  const name = String(account.name || "").trim();
  const type = String(account.type || "").trim();
  if (!name || !type) return null;
  const clean = { id: account.id, name: name.slice(0, 40), type: type.slice(0, 24), bal, ph: account.ph, kind: account.kind === "guest" ? "guest" : "regular" };
  const savedPw = typeof account.pw === "string" && account.pw ? account.pw : readPassVault()[account.id];
  if (typeof savedPw === "string" && savedPw) clean.pw = savedPw.slice(0, 100);
  const opened = Number(account.opened);
  if (Number.isFinite(opened) && opened > 0) clean.opened = opened;
  const birth = cleanBirth(account.birth);
  if (birth) clean.birth = birth;
  const photo = cleanAccountPhoto(account.photo);
  if (photo) clean.photo = photo;
  return clean;
}

function cleanAccountPhoto(src) {
  const text = String(src || "");
  if (!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(text)) return "";
  if (text.length < 32 || text.length > ACCOUNT_PHOTO_CHARS) return "";
  return text;
}

function accountInitials(account) {
  return String(account?.name || "?").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "?";
}

const GOV_LOGO_SVG = `<svg viewBox="0 0 64 48" aria-hidden="true"><path fill="currentColor" d="M32 1.5 60 16H4L32 1.5z"/><path fill="currentColor" d="M2 16h60v5H2z"/><path fill="currentColor" d="M7 22h9v3H7zm13 0h9v3h-9zm13 0h9v3h-9zm13 0h9v3h-9z"/><path fill="currentColor" d="M8.2 25h6.6v12H8.2zm13 0h6.6v12h-6.6zm13 0h6.6v12h-6.6zm13 0h6.6v12h-6.6z"/><path fill="currentColor" d="M7 37h9v2.4H7zm13 0h9v2.4h-9zm13 0h9v2.4h-9zm13 0h9v2.4h-9z"/><path fill="currentColor" d="M6 40.2h52v2.6H6zM2 43.2h60v2.4H2zM0 46h64v2H0z"/></svg>`;

function isGovernmentAccount(account) {
  return Boolean(account && account.id && account.id === state.settings.taxAccountId);
}

function governmentPhotoNode(className) {
  const badge = document.createElement("span");
  badge.className = `${className || "acct-photo"} is-gov-logo`;
  badge.setAttribute("aria-hidden", "true");
  badge.innerHTML = GOV_LOGO_SVG;
  return badge;
}

function accountPhotoNode(account, className) {
  if (!account) return null;
  if (isGovernmentAccount(account)) return governmentPhotoNode(className);
  if (account?.photo) {
    const img = document.createElement("img");
    img.className = className || "acct-photo";
    img.src = account.photo;
    img.alt = "";
    img.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openPhotoZoom(account.photo);
    });
    return img;
  }
  const badge = document.createElement("span");
  badge.className = className || "acct-photo";
  badge.textContent = accountInitials(account);
  badge.setAttribute("aria-hidden", "true");
  return badge;
}

function isoDay(ts) {
  const date = new Date(ts);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function typedDay(value) {
  const text = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const match = text.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (match) return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  const digits = text.replace(/\D/g, "");
  if (/^\d{8}$/.test(digits)) return `${digits.slice(4)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
  return "";
}

function showDay(value) {
  const iso = typedDay(value) || String(value || "");
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

function cleanBirth(value) {
  const text = typedDay(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return "";
  const date = new Date(`${text}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  if (date.getFullYear() < 1900 || date.getTime() > Date.now()) return "";
  if (date.getFullYear() !== Number(text.slice(0, 4)) || date.getMonth() + 1 !== Number(text.slice(5, 7)) || date.getDate() !== Number(text.slice(8, 10))) return "";
  return text;
}

function accountAgeYears(account) {
  const birth = cleanBirth(account?.birth);
  if (!birth) return null;
  const born = new Date(`${birth}T00:00:00`);
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const month = now.getMonth() - born.getMonth();
  if (month < 0 || (month === 0 && now.getDate() < born.getDate())) age -= 1;
  return age < 0 ? null : age;
}

function isBirthdayToday(account) {
  const birth = cleanBirth(account?.birth);
  if (!birth) return false;
  const now = new Date();
  const year = now.getFullYear();
  const mark = Date.UTC(year, Number(birth.slice(5, 7)) - 1, Number(birth.slice(8, 10)));
  const today = Date.UTC(year, now.getMonth(), now.getDate());
  const day = 24 * 60 * 60 * 1000;
  const gap = Math.min(
    Math.abs(today - mark),
    Math.abs(today - (mark - 365 * day)),
    Math.abs(today - (mark + 365 * day)),
    Math.abs(today - (mark - 366 * day)),
    Math.abs(today - (mark + 366 * day))
  );
  return gap <= 7 * day;
}

function cakeMarkup() {
  return `<span class="acct-cake" title="Birthday" aria-label="Birthday"><img src="network-birthday-cake.png" alt="" width="18" height="18" /></span>`;
}

const PASS_VAULT = "gizbit-pass-vault";

function readPassVault() {
  try {
    const data = JSON.parse(localStorage.getItem("gizbit-pass-vault") || "{}");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function writePassVault() {
  const bag = readPassVault();
  state.accounts.forEach((account) => {
    if (account && account.id && typeof account.pw === "string" && account.pw) bag[account.id] = account.pw.slice(0, 100);
  });
  const live = {};
  state.accounts.forEach((account) => {
    if (account && bag[account.id]) live[account.id] = bag[account.id];
  });
  try { localStorage.setItem("gizbit-pass-vault", JSON.stringify(live)); } catch { /* The in-memory passwords still hold. */ }
}

function restorePasswords() {
  const bag = readPassVault();
  let changed = false;
  state.accounts.forEach((account) => {
    if (!account || account.pw || !bag[account.id]) return;
    account.pw = String(bag[account.id]).slice(0, 100);
    changed = true;
  });
  return changed;
}

function saveAccounts() {
  // A failed or empty boot must never write over accounts that are still saved on this phone.
  if (!state.accounts.length && !allowEmptyAccounts && (storedUsableCount() || mirrorUsableCount())) return;
  restorePasswords();
  writePassVault();
  state.rev += 1;
  localStorage.setItem(STORAGE, JSON.stringify({ rev: state.rev, accounts: state.accounts, settings: state.settings }));
  mirrorData();
}

function saveActivity() {
  localStorage.setItem(ACTIVITY, JSON.stringify(activity.slice(0, 40)));
  mirrorData();
}

function roleAccountSign(accountId) {
  if (!accountId) return [];
  if (accountId === state.settings.taxAccountId) return cleanSign(state.settings.taxAccountSign);
  if (accountId === state.settings.gamingAccountId) return cleanSign(state.settings.gamingAccountSign);
  return [];
}

function stampRoleSigns() {
  requests.forEach((item) => {
    if (!item || exchangeSign(item).length) return;
    const sign = roleAccountSign(item.accountId);
    if (!sign.length) return;
    historySigns.set(item.id, sign);
    item.hasSign = true;
  });
}

function saveRequests() {
  stampRoleSigns();
  requests.forEach(rememberExchangeSign);
  if (requests.length > REQUEST_KEEP) requests.splice(REQUEST_KEEP);
  const source = historyReady ? requests.slice(0, HISTORY_RECENT).map(listRecord) : requests.map((item) => {
    const row = { ...item };
    const sign = exchangeSign(item);
    if (sign.length) row.sign = sign;
    return row;
  });
  let keep = source;
  while (keep.length) {
    try {
      localStorage.setItem(REQUESTS, JSON.stringify(keep));
      break;
    } catch {
      if (keep.length <= 40) break;
      keep = keep.slice(0, Math.max(40, Math.floor(keep.length * 0.75)));
    }
  }
  if (!historyReady && keep.length < requests.length) requests.splice(keep.length);
  mirrorData();
  queueHistorySave();
}

function savePassNotes() {
  localStorage.setItem(PASSNOTES, JSON.stringify(passNotes.slice(0, 20)));
  mirrorData();
}

function saveTaxes() {
  localStorage.setItem(TAXES, JSON.stringify(taxes.slice(0, 80)));
  mirrorData();
}

function remember(id) {
  if (!id || seen.has(id)) return false;
  seen.add(id);
  localStorage.setItem(SEEN, JSON.stringify([...seen].slice(-500)));
  return true;
}

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function foldPassword(text) {
  return String(text || "").trim().toLowerCase();
}

async function hashPassword(text) {
  return sha256(foldPassword(text));
}

async function foldAccountPasswords() {
  let changed = false;
  for (const account of state.accounts) {
    if (!account.pw) continue;
    const next = await hashPassword(account.pw);
    if (account.ph === next) continue;
    account.ph = next;
    changed = true;
  }
  if (!changed) return false;
  saveAccounts();
  publishLedger([]).catch(() => {});
  return true;
}

function moneyText(value, fromCents) {
  const raw = String(value ?? "").replace(/[,\s]/g, "");
  if (!/^\d+$/.test(raw)) return null;
  let amount = BigInt(raw);
  if (fromCents) amount = amount / 100n;
  if (amount < 0n || amount > MAX) return null;
  return amount.toString();
}

function signedMoney(value) {
  const raw = String(value ?? "").replace(/[,\s]/g, "");
  if (!/^-?\d+$/.test(raw)) return null;
  const amount = BigInt(raw);
  if (amount > MAX || amount < -MAX) return null;
  return amount.toString();
}

function parseAmount(value) {
  const amount = moneyText(value, false);
  if (amount == null || BigInt(amount) <= 0n) return null;
  return amount;
}

function formatFull(value) {
  const text = signedMoney(value) || "0";
  const neg = text.startsWith("-");
  const digits = (neg ? text.slice(1) : text).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return neg ? `-${digits}` : digits;
}

function floorBillion(value) {
  const amount = BigInt(value || "0");
  if (amount <= 0n) return 0n;
  return amount - (amount % BILLION);
}

function splitVat(revenue, rate) {
  const amount = floorBillion(revenue);
  const percent = BigInt(rate || "0");
  const net = (amount * 100n) / (100n + percent);
  return { revenue: amount, vat: floorBillion(amount - net), profit: floorBillion(net) };
}

function taxTotals(lines, rates, expenses) {
  let revenue = 0n;
  let vat = 0n;
  let profit = 0n;
  lines.forEach((line) => {
    const parts = splitVat(line.revenue, rates.vat);
    revenue += parts.revenue;
    vat += parts.vat;
    profit += parts.profit;
  });
  const spent = (expenses || []).reduce((sum, item) => sum + floorBillion(item.amount), 0n);
  const taxable = profit > spent ? profit - spent : 0n;
  const threshold = BigInt(rates.threshold);
  const rawTax = taxable <= threshold
    ? (taxable * BigInt(rates.low)) / 100n
    : (threshold * BigInt(rates.low)) / 100n + ((taxable - threshold) * BigInt(rates.high)) / 100n;
  const tax = floorBillion(rawTax);
  return {
    revenue: revenue.toString(),
    vat: vat.toString(),
    profit: taxable.toString(),
    expenses: spent.toString(),
    tax: tax.toString(),
    invoice: floorBillion(vat + tax).toString(),
  };
}

function formatBillions(value) {
  let amount = 0n;
  try {
    amount = BigInt(value || "0");
  } catch {
    amount = 0n;
  }
  const neg = amount < 0n;
  const abs = neg ? -amount : amount;
  const whole = abs / BILLION;
  const frac = abs % BILLION;
  let text = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (frac !== 0n) {
    const milli = (frac * 1000n) / BILLION;
    text += `.${milli.toString().padStart(3, "0").replace(/0+$/, "")}`;
  }
  return `${neg && abs !== 0n ? "-" : ""}${text}*`;
}

function billionsInputValue(value) {
  return formatBillions(value).replace(/\*$/, "");
}

function rawFromBillions(text) {
  const clean = String(text || "").replace(/[*\s,]/g, "");
  if (!/^\d+(\.\d{0,9})?$/.test(clean)) return null;
  const [whole, frac = ""] = clean.split(".");
  const padded = (frac + "000000000").slice(0, 9);
  try {
    return (BigInt(whole || "0") * BILLION + BigInt(padded)).toString();
  } catch {
    return null;
  }
}

function formatLoose(value) {
  let amount = 0n;
  try {
    amount = BigInt(value || "0");
  } catch {
    amount = 0n;
  }
  if (amount < 0n) amount = -amount;
  const scales = [[10n ** 12n, "Trillion"], [10n ** 9n, "Billion"]];
  for (const [unit, label] of scales) {
    if (amount < unit) continue;
    const scaled = (amount * 1000n) / unit;
    const whole = scaled / 1000n;
    const frac = scaled % 1000n;
    const wholeText = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    if (frac === 0n) return `${wholeText} ${label}`;
    const decimals = frac.toString().padStart(3, "0").replace(/0+$/, "");
    return `${wholeText}.${decimals} ${label}`;
  }
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function groupDigits(value) {
  const digits = String(value ?? "").replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function placeGroupedCaret(input) {
  const caret = input.selectionStart == null ? input.value.length : input.selectionStart;
  const digitsBefore = input.value.slice(0, caret).replace(/\D/g, "").length;
  const stripped = input.value.replace(/\D/g, "");
  const lead = stripped.length - stripped.replace(/^0+(?=\d)/, "").length;
  const keep = Math.max(0, digitsBefore - lead);
  const shown = groupDigits(input.value);
  input.value = shown;
  let pos = 0;
  let seen = 0;
  while (pos < shown.length && seen < keep) {
    if (/\d/.test(shown[pos])) seen += 1;
    pos += 1;
  }
  input.setSelectionRange(pos, pos);
}

function formatAmount(value) {
  let amount = 0n;
  try { amount = BigInt(signedMoney(value) || "0"); } catch { amount = 0n; }
  const neg = amount < 0n;
  if (neg) amount = -amount;
  const scales = [[10n ** 12n, "Trillion"], [10n ** 9n, "Billion"]];
  let shown = "";
  for (const [unit, label] of scales) {
    if (amount < unit) continue;
    const scaled = (amount * 1000n) / unit;
    const whole = scaled / 1000n;
    const frac = scaled % 1000n;
    if (frac === 0n) shown = `${formatFull(whole)} ${label}`;
    else {
      const decimals = frac.toString().padStart(3, "0").replace(/0+$/, "");
      shown = `${formatFull(whole)}.${decimals} ${label}`;
    }
    break;
  }
  if (!shown) shown = formatFull(amount);
  return neg ? `-${shown}` : shown;
}

function encode(sentence, payload) {
  return `${sentence}\n${JSON.stringify(payload)}`;
}

function decode(message) {
  if (!message || typeof message !== "string") return null;
  const trimmed = message.trim();
  try {
    const direct = JSON.parse(trimmed);
    if (direct && typeof direct === "object") return direct;
  } catch {
    /* The human sentence sits on the first line. */
  }
  const line = trimmed.split("\n").map((part) => part.trim()).reverse().find((part) => part.startsWith("{"));
  if (!line) return null;
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

function alertClosedPhones(sentence, payload) {
  const kind = payload && payload.kind;
  if (!["request", "gaming", "transfer", "tax", "loan-apply", "asset-buy"].includes(kind)) return;
  fetch(`${NTFY}/${TOPIC}`, {
    method: "POST",
    headers: { Title: "Gizbit Network", Priority: "high", Tags: "gizbit" },
    body: sentence,
    cache: "no-store",
  }).catch(() => {});
}

function publish(sentence, payload, urgent) {
  const send = async () => {
    if (cloudOn()) {
      try {
        await cloud.publish(encode(sentence, payload));
        alertClosedPhones(sentence, payload);
      } catch (err) {
        linkBroken = true;
        paintLink();
        throw err;
      }
      linkBroken = false;
      lastSend = Date.now();
      paintLink();
      return;
    }
    const attempt = async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch(`${NTFY}/${pairTopic()}`, {
          method: "POST",
          body: encode(sentence, payload),
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
      } finally {
        clearTimeout(timer);
      }
    };
    try {
      await attempt();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 700));
      try {
        await attempt();
      } catch (err) {
        linkBroken = true;
        paintLink();
        throw err;
      }
    }
    linkBroken = false;
    lastSend = Date.now();
    paintLink();
  };
  if (urgent) return send();
  const job = postChain.then(send);
  postChain = job.catch(() => {});
  return job;
}

function publishLedger(applied, answered) {
  const payload = ledgerPayload(applied, answered);
  saveCloudLedger(payload);
  return publish("Balances updated", payload);
}

// On the Firebase link the newest accounts also sit in one shared place, so the Terminal can read them while this phone is closed.
function saveCloudLedger(payload) {
  if (!cloudOn() || !payload.accounts.length) return;
  const copy = { ...payload, applied: [], answered: "" };
  const { ts, ...rest } = copy;
  cloud.saveLedger(encode("Balances updated", copy), JSON.stringify(rest)).catch(() => {});
}

function refreshCloudLedger() {
  if (!cloudOn() || !state.accounts.length) return;
  saveCloudLedger(ledgerPayload([], ""));
}

function ledgerPayload(applied, answered) {
  const payload = {
    v: 1,
    kind: "ledger",
    rev: state.rev,
    applied: applied || [],
    answered: typeof answered === "string" ? answered : "",
    accounts: state.accounts.map((account) => ({
      id: account.id,
      name: account.name,
      type: account.type,
      bal: account.bal,
      ph: account.ph,
      birth: cleanBirth(account.birth),
      photo: isGovernmentAccount(account) ? "" : cleanAccountPhoto(account.photo),
    })),
    settings: state.settings,
    locked: terminalLocked,
    lockedAccounts: state.settings.lockedAccounts || [],
    lockedDevices: state.settings.lockedDevices || [],
    kickedDevices: state.settings.kickedDevices || [],
    sessionNo: currentSessionLabel(),
    sessionLive: Boolean(sessionLive),
    sessionPresent: sessionLive && Array.isArray(sessionLive.present) ? sessionLive.present.slice(0, 40) : [],
    sessionStarted: sessionLive ? Number(sessionLive.started) || 0 : 0,
    orders: orders.slice(0, 20).map((item) => ({
      id: item.id,
      accountId: item.accountId,
      accountName: item.accountName,
      fine: item.fine || "0",
      paidFine: item.paidFine || "0",
      refusalFine: item.refusalFine || "0",
      minutes: item.minutes || 0,
      servedMinutes: item.servedMinutes || 0,
      charges: (item.charges || []).map((row) => row.name).slice(0, 6),
      ts: item.ts,
    })),
    replies: notes.flatMap((item) => {
      const note = cleanNote(item);
      if (!note || !note.accountId) return [];
      return (note.replies || []).map((reply) => ({
        id: reply.id,
        accountId: note.accountId,
        text: reply.text,
        ts: reply.ts,
      }));
    }).slice(0, 40),
    ts: Date.now(),
  };
  const pendingRows = requests.filter((item) => item.status === "pending" || item.status === "pending-debt");
  const requestRows = pendingRows
    .concat(requests.filter((item) => item.op === "interest" && item.status !== "pending" && item.status !== "pending-debt").slice(0, 12))
    .concat(requests.filter((item) => item.op !== "interest" && item.status !== "pending" && item.status !== "pending-debt").slice(0, 8))
    .filter((item, index, rows) => rows.findIndex((row) => row.id === item.id) === index)
    .map((item) => {
    const row = {
      id: item.id,
      accountId: item.accountId,
      name: item.name,
      op: item.op,
      amount: item.amount,
      status: item.status,
      applied: item.applied || "",
      ts: item.ts,
    };
    if (item.toId) row.toId = item.toId;
    if (item.toName) row.toName = item.toName;
    if (item.note) row.note = String(item.note).slice(0, 40);
    if (item.memo) row.memo = String(item.memo).slice(0, 40);
    if (item.signScore != null) row.signScore = item.signScore;
    if (item.counter) row.counter = item.counter;
    if (item.counterStatus) row.counterStatus = item.counterStatus;
    return row;
  });
  const playRows = plays.slice(0, 6).map((item) => ({
    id: item.id,
    accountId: item.accountId,
    name: item.name,
    amount: item.amount,
    cashOut: item.cashOut || "",
    tax: item.tax || "0",
    tip: item.tip || "0",
    dealerName: item.dealerName || "",
    status: item.status,
    ts: item.ts,
  }));
  const books = lastSessionBooks();
  const fits = (body) => encode("Balances updated", body).length <= 3900;
  const pack = (key, rows) => {
    const kept = [];
    rows.forEach((row) => {
      const trial = { ...payload, [key]: kept.concat([row]) };
      if (fits(trial)) kept.push(row);
    });
    if (kept.length) payload[key] = kept;
  };
  pack("requests", requestRows);
  pack("plays", playRows);
  if (books.length && fits({ ...payload, lastBooks: books })) payload.lastBooks = books;
  return payload;
}

let activityMark = "";
function activityRequestRow(item) {
  const row = {
    id: item.id,
    accountId: item.accountId,
    name: item.name,
    op: item.op,
    amount: item.amount,
    status: item.status,
    applied: item.applied || "",
    ts: item.ts,
  };
  if (item.toId) row.toId = item.toId;
  if (item.toName) row.toName = item.toName;
  if (item.memo) row.memo = String(item.memo).slice(0, 40);
  if (item.counter) row.counter = item.counter;
  if (item.counterStatus) row.counterStatus = item.counterStatus;
  return row;
}

function activityPages(key, rows) {
  const pages = [];
  let page = [];
  rows.forEach((row) => {
    const trial = { v: 1, kind: "activity", replace: false, requests: [], plays: [], interest: [], ts: 0, [key]: page.concat([row]) };
    if (page.length && encode("Activity", trial).length > 3900) {
      pages.push(page);
      page = [row];
    } else page.push(row);
  });
  if (page.length) pages.push(page);
  return pages;
}

function publishActivity(force) {
  const full = force === true;
  const settled = requests.filter((item) => item.op !== "interest" && item.status !== "pending" && item.status !== "pending-debt");
  const requestRows = requests.filter((item) => item.status === "pending" || item.status === "pending-debt")
    .concat(settled.slice(0, 24))
    .filter((item, index, rows) => rows.findIndex((row) => row.id === item.id) === index)
    .map(activityRequestRow);
  const playRows = (full ? plays : plays.slice(0, 8)).map((item) => ({
    id: item.id,
    accountId: item.accountId,
    name: item.name,
    amount: item.amount,
    cashOut: item.cashOut || "",
    tax: item.tax || "0",
    tip: item.tip || "0",
    dealerName: item.dealerName || "",
    status: item.status,
    ts: item.ts,
  }));
  const interestRows = requests.filter((item) => item.op === "interest").slice(0, 8).map((item) => ({
    id: item.id,
    accountId: item.accountId,
    name: item.name,
    op: "interest",
    amount: item.amount,
    status: "done",
    applied: item.applied || item.amount,
    toId: item.toId || "",
    toName: item.toName || "",
    ts: item.ts,
  }));
  const keep = full ? requests.map((item) => item.id) : [];
  const mark = JSON.stringify({ full, requestRows, playRows, interestRows, keep });
  if (cloudOn() && !force && mark === activityMark) return;
  activityMark = mark;
  const send = (body) => publish("Activity", body).catch(() => { activityMark = ""; });
  const jobs = [];
  activityPages("requests", requestRows).forEach((page) => {
    jobs.push(send({ v: 1, kind: "activity", replace: false, requests: page, plays: [], interest: [], ts: Date.now() }));
  });
  activityPages("plays", playRows).forEach((page) => {
    jobs.push(send({ v: 1, kind: "activity", replace: false, requests: [], plays: page, interest: [], ts: Date.now() }));
  });
  activityPages("interest", interestRows).forEach((page) => {
    jobs.push(send({ v: 1, kind: "activity", replace: false, requests: [], plays: [], interest: page, ts: Date.now() }));
  });
  const keepPages = [];
  let keepPage = [];
  if (!full) {
    Promise.all(jobs).catch(() => { activityMark = ""; });
    return;
  }
  keep.forEach((id) => {
    const trial = keepPage.concat([id]);
    const probe = { v: 1, kind: "activity", replace: false, keep: trial, keepStart: true, keepEnd: true, ts: 0 };
    if (keepPage.length && encode("Activity", probe).length > 3900) {
      keepPages.push(keepPage);
      keepPage = [id];
    } else keepPage = trial;
  });
  if (keepPage.length || !keepPages.length) keepPages.push(keepPage);
  const keepGen = Date.now();
  keepPages.forEach((page, index) => {
    jobs.push(send({
      v: 1,
      kind: "activity",
      replace: false,
      keep: page,
      keepPart: index,
      keepParts: keepPages.length,
      keepGen,
      ts: Date.now(),
    }));
  });
  if (!jobs.length) {
    jobs.push(send({ v: 1, kind: "activity", replace: false, keep: [], keepStart: true, keepEnd: true, ts: Date.now() }));
  }
  Promise.all(jobs).catch(() => { activityMark = ""; });
}

function publishPlay(play) {
  return publish(play.status === "chips" ? "Chips disbursed" : "Cash out saved", {
    v: 1,
    kind: "play",
    id: play.id,
    accountId: play.accountId,
    name: play.name,
    amount: play.amount,
    cashOut: play.cashOut || "",
    tax: play.tax || "0",
    tip: play.tip || "0",
    dealerName: play.dealerName || "",
    status: play.status,
    ts: Date.now(),
  }).catch(() => {});
}

function publishReject(id, reason) {
  return publish("Request refused", { v: 1, kind: "reject", id, reason, ts: Date.now() }).catch(() => {});
}

function setStatus(text) {
  const node = $("link-status");
  if (node) node.textContent = text;
}

function linkStamp(ts) {
  if (!ts) return "—";
  return `${sessionDateLong(ts)}, ${sessionClockTime(ts)}`;
}

function paintLink() {
  const now = Date.now();
  const live = cloudOn() ? Boolean(cloud && cloud.online()) || streamOpen : streamOpen;
  const on = live && !linkBroken && lastSend > 0 && now - lastSend < 90000 && lastHear > 0 && now - lastHear < 90000;
  if (on && !connectedSince) connectedSince = now;
  if (!on) connectedSince = 0;
  const mark = $("link-mark");
  if (mark) {
    mark.classList.toggle("is-on", on);
    mark.setAttribute("aria-label", on ? "Connected" : "Not connected");
  }
  const words = $("link-words");
  if (words) words.textContent = on ? "Connected" : "Not connected";
  const ledger = $("link-ledger");
  if (ledger) ledger.textContent = `Ledger sent: ${linkStamp(lastAnnounce)}`;
  const held = $("link-for");
  if (held) held.textContent = on && connectedSince ? `Connected for: ${sessionSpanText(now - connectedSince)}` : "Connected for: —";
  const heard = $("link-heard");
  if (heard) heard.textContent = `Last message: ${linkStamp(lastHear)}`;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const balances = $("balances");
  if (document.body.classList.contains("gov-theme")) meta.content = "#3a3a3a";
  else if (balances && balances.classList.contains("is-over") && balances.classList.contains("is-active")) meta.content = "#c0392b";
  else if (document.documentElement.classList.contains("theme-dark")) meta.content = "#12181f";
  else meta.content = "#1f4d76";
}

function colorModeChoice(value) {
  return value === "light" || value === "dark" ? value : "system";
}

function applyColorMode(value) {
  const mode = colorModeChoice(value == null ? state.settings?.colorMode : value);
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("theme-dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  paintLink();
}

function publishPong(id) {
  return publish("Still here", { v: 1, kind: "pong", id: id || uid(), ts: Date.now() }).catch(() => {});
}

let pingCtx = null;
let bannerTimer = 0;

function playPing() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) || "");
    if (saved && saved.settings && saved.settings.soundOn === false) return;
  } catch {
    /* A missing setting still allows the ping. */
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const dot = $("ping-dot");
  if (dot) {
    dot.classList.remove("is-on");
    void dot.offsetWidth;
    dot.classList.add("is-on");
  }
  if (!Ctx) return;
  if (!pingCtx) pingCtx = new Ctx();
  const ctx = pingCtx;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.18, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

function toast(text) {
  playPing();
  const node = $("toast");
  if (!node || !text) return;
  node.textContent = text;
  node.hidden = false;
  node.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.hidden = true;
    node.style.display = "";
  }, 2800);
}

function showBanner(text, dest) {
  const node = $("incoming");
  node.textContent = text;
  node.dataset.goto = dest || "";
  node.setAttribute("aria-hidden", "false");
  node.classList.add("is-down");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    node.classList.remove("is-down");
    node.setAttribute("aria-hidden", "true");
  }, 1000);
}

function logActivity(text, extra) {
  activity.unshift({
    id: extra?.id || uid(),
    text,
    ts: Date.now(),
    remote: Boolean(extra?.remote),
    reviewed: extra?.remote ? false : true,
  });
  activity.splice(40);
  saveActivity();
  renderActivity();
}

function formatWhen(ts) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(ts);
}

function trashMarkup() {
  return `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function lockIcon(locked) {
  if (locked) {
    return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function messageIcon(blocked) {
  const slash = blocked ? `<path d="M4 4l16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>` : "";
  return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 6h16v10H8l-4 3V6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>${slash}</svg>`;
}

function lastSeenText(ts) {
  const age = Date.now() - Number(ts || 0);
  if (age < 90000) return "now";
  if (age < 3600000) return `${Math.max(1, Math.round(age / 60000))} min ago`;
  if (age < 86400000) return `${Math.max(1, Math.round(age / 3600000))} hr ago`;
  return formatWhen(ts);
}

function backupRemindDays() {
  const value = String(state.settings.backupRemind || "5");
  return value === "1" || value === "7" || value === "30" ? Number(value) : 5;
}

function backupRemindLabel(days) {
  if (days === 1) return "Daily";
  if (days === 7) return "Weekly";
  if (days === 30) return "Monthly";
  return "Every 5 days";
}

function paintBackupRemind() {
  const box = $("backup-remind");
  const label = $("backup-remind-label");
  const days = String(backupRemindDays());
  if (box) {
    box.dataset.pane = days;
    box.querySelectorAll("button").forEach((button) => {
      const on = button.dataset.pane === days;
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-selected", on ? "true" : "false");
    });
    const pill = box.querySelector(".exchange-switch-pill");
    const on = box.querySelector(`button[data-pane="${days}"]`) || box.querySelector("button");
    if (pill && on && on.offsetWidth) {
      pill.style.left = "4px";
      pill.style.width = `${on.offsetWidth}px`;
      pill.style.height = `${on.offsetHeight}px`;
      pill.style.transform = `translate(${on.offsetLeft - 4}px, ${on.offsetTop - 4}px)`;
    }
  }
  if (label) label.textContent = backupRemindLabel(Number(days));
}

function checkBackupRemind() {
  const last = Number(localStorage.getItem("gizbit-last-backup") || "0");
  const days = backupRemindDays();
  const due = !last || Date.now() - last >= days * 86400000;
  if (!due) return;
  const stamp = localStorage.getItem("gizbit-backup-reminded") || "";
  const today = dayKey(Date.now());
  if (stamp === today) return;
  localStorage.setItem("gizbit-backup-reminded", today);
  const body = last ? `The last backup is more than ${days === 1 ? "a day" : `${days} days`} old.` : "No backup has been made yet.";
  toast(body);
  if (!("Notification" in window) || Notification.permission !== "granted" || !navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then((reg) => reg.showNotification("Backup reminder", {
    body,
    tag: "gizbit-backup-remind",
    renotify: true,
  })).catch(() => {});
}

function checkBirthdays() {
  const today = dayKey(Date.now());
  let sentList = [];
  try { sentList = JSON.parse(localStorage.getItem("gizbit-birthday-sent") || "[]"); } catch { sentList = []; }
  const sent = new Set(Array.isArray(sentList) ? sentList : []);
  let changed = false;
  state.accounts.forEach((account) => {
    if (!isBirthdayToday(account)) return;
    const key = `${today}:${account.id}`;
    if (sent.has(key)) return;
    sent.add(key);
    changed = true;
    toast(`Happy birthday, ${account.name}`);
    if (!("Notification" in window) || Notification.permission !== "granted" || !navigator.serviceWorker) return;
    navigator.serviceWorker.ready.then((reg) => reg.showNotification(`Happy birthday, ${account.name}`, {
      body: "It is their birthday today.",
      tag: `birthday-${account.id}`,
      renotify: true,
    })).catch(() => {});
  });
  if (changed) localStorage.setItem("gizbit-birthday-sent", JSON.stringify([...sent].slice(-80)));
}

function takeBirthday(body) {
  if (!body || !body.id || !remember(body.id)) return;
  const account = state.accounts.find((item) => item.id === body.accountId);
  const birth = cleanBirth(body.birth);
  if (!account || body.ph !== account.ph || !birth) {
    publishReject(body.id, account ? "The password did not match." : "That account was removed.");
    return;
  }
  account.birth = birth;
  saveAccounts();
  render();
  publishLedger([]).catch(() => {});
}

function renderAssetPhotoList(target, photos, removable, kind) {
  const list = $(target);
  if (!list) return;
  list.replaceChildren();
  photos.forEach((src, index) => {
    const card = document.createElement("figure");
    card.className = "order-photo";
    const img = document.createElement("img");
    img.src = src;
    img.alt = `Asset image ${index + 1}`;
    img.addEventListener("click", () => openPhotoZoom(src));
    card.append(img);
    if (removable) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "order-photo-remove";
      remove.setAttribute("aria-label", `Remove image ${index + 1}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        assetPhotos.splice(index, 1);
        renderAssetPhotoList(target, assetPhotos, true, kind);
      });
      card.append(remove);
    }
    list.append(card);
  });
}

async function addAssetPhotos(fileList, target) {
  const error = target === "asset-edit" ? $("asset-edit-error") : $("asset-error");
  if (error) error.textContent = "";
  const files = [...(fileList || [])];
  if (!files.length) return;
  if (assetPhotos.length >= ORDER_PHOTO_MAX) {
    if (error) error.textContent = "An asset can hold 4 images.";
    return;
  }
  const room = ORDER_PHOTO_MAX - assetPhotos.length;
  try {
    for (const file of files.slice(0, room)) {
      assetPhotos.push(await compressOrderPhoto(file));
    }
    if (files.length > room && error) error.textContent = "An asset can hold 4 images.";
  } catch (err) {
    if (error) error.textContent = err && err.message ? err.message : "That image could not be read.";
  }
  renderAssetPhotoList(target === "asset-edit" ? "asset-edit-photo-list" : "asset-photo-list", assetPhotos, true, target);
}

function reversePlayRequest(id) {
  const index = requests.findIndex((item) => item.id === id);
  if (index < 0) return;
  const item = requests[index];
  const amount = looseBig(item.applied || item.amount || "0");
  const from = state.accounts.find((account) => account.id === item.accountId);
  const to = item.toId ? state.accounts.find((account) => account.id === item.toId) : null;
  if (from) from.bal = (BigInt(from.bal || "0") + amount).toString();
  if (to) to.bal = (BigInt(to.bal || "0") - amount).toString();
  requests.splice(index, 1);
}

function savePlayAmounts(id) {
  const play = plays.find((item) => item.id === id);
  const error = document.querySelector(`[data-play="${id}"] .game-error`);
  const fail = (text) => {
    if (error) error.textContent = text;
  };
  if (!play || play.status === "review") return;
  const nextIn = moneyText($("play-edit-in")?.value, false);
  const nextOut = play.status === "out" ? moneyText($("play-edit-out")?.value, false) : play.cashOut;
  if (nextIn == null) {
    fail("Enter the cash in amount.");
    return;
  }
  if (play.status === "out" && nextOut == null) {
    fail("Enter the cash out amount.");
    return;
  }
  const wasOut = play.status === "out";
  playEdit = false;
  reversePlayRequest(play.id);
  reversePlayRequest(`${play.id}-out`);
  reversePlayRequest(`${play.id}-tax`);
  reversePlayRequest(`${play.id}-cut`);
  const taxIndex = taxes.findIndex((item) => item.id === `${play.id}-casino-tax`);
  if (taxIndex >= 0) taxes.splice(taxIndex, 1);
  play.amount = nextIn;
  play.cashOut = "";
  play.tax = "0";
  play.cut = "0";
  play.status = "review";
  saveTaxes();
  saveRequests();
  saveAccounts();
  savePlays();
  disburseChips(play.id);
  if (wasOut) {
    play.status = "chips";
    const body = $("play-body");
    if (body) {
      body.replaceChildren();
      body.dataset.play = play.id;
      const input = document.createElement("input");
      input.value = formatFull(nextOut);
      const err = document.createElement("p");
      err.className = "game-error";
      body.append(input, err);
    }
    cashOutPlay(play.id);
  }
  playEdit = false;
  fillPlaySheet(play.id);
  renderResort();
  toast("Casino amounts saved");
}

function openSessionExchanges() {
  const record = viewingSession ? sessionById(viewingSession) : null;
  if (!record || !sessionExchanges(record).length) return;
  const key = dayKey(record.started);
  openedDays.set(key, Date.now());
  closedDays.delete(key);
  saveDayFolds();
  sessionExchangeReturn = record.id;
  accountExchangeReturn = "";
  closeSessionSides();
  showTab("moves");
  paintSessionExchangeReturn();
  paintAccountExchangeReturn();
  renderActivity();
  const match = document.querySelector(`#activity .day-group[data-day="${key}"]`);
  if (match) match.scrollIntoView({ block: "start" });
}

function paintSessionExchangeReturn() {
  const date = $("session-exchanges-date");
  if (date) date.hidden = true;
}

function returnToSessionFromExchanges() {
  const id = sessionExchangeReturn;
  sessionExchangeReturn = "";
  paintSessionExchangeReturn();
  renderActivity();
  if (id) openSessionView(id);
}

function paintAccountExchangeReturn() {
  const back = $("account-exchanges-back");
  if (back) back.hidden = !accountExchangeReturn || Boolean(sessionExchangeReturn);
}

function openAccountTransfers() {
  const account = state.accounts.find((item) => item.id === viewingAccountId);
  if (!account) return;
  accountExchangeReturn = account.id;
  sessionExchangeReturn = "";
  setSide("account-page", false);
  viewingAccountId = "";
  showTab("moves");
  const input = $("exchange-search");
  if (input) {
    input.value = account.name;
    listSearch.moves = account.name;
    const box = input.closest(".pull-search");
    if (box) {
      box.hidden = false;
      box.classList.add("is-open");
    }
    paintSearchClear(input);
  }
  if ($("main")) $("main").scrollTop = 0;
  const moves = $("moves");
  if (moves) moves.scrollTop = 0;
  paintSessionExchangeReturn();
  paintAccountExchangeReturn();
  renderRequests();
  renderActivity();
}

function returnToAccountFromExchanges() {
  const id = accountExchangeReturn;
  accountExchangeReturn = "";
  paintAccountExchangeReturn();
  const input = $("exchange-search");
  if (input) input.value = "";
  listSearch.moves = "";
  hideIdlePullSearches();
  renderRequests();
  renderActivity();
  if (id) openAccountPage(id);
}

function eyeMarkup() {
  return `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
}

function penMarkup() {
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20l4.5-1.2L19 8.3 15.7 5 5.2 15.5 4 20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.8 6.8l3.4 3.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
}

function signMarkup() {
  return `<img class="sign-mark" src="network-sign-pen.png" alt="" />`;
}

function cleanSign(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 24).map((stroke) => {
    if (!Array.isArray(stroke)) return [];
    return stroke.slice(0, 400).map((point) => Math.max(0, Math.min(9999, Math.round(Number(point)) || 0)));
  }).filter((stroke) => stroke.length >= 2);
}

function signSpace(strokes) {
  let max = 0;
  strokes.forEach((stroke) => stroke.forEach((point) => {
    if (point > max) max = point;
  }));
  return max > 999 ? 9999 : 999;
}

function paintSignature(canvas, strokes, lineWidth, strokeStyle) {
  if (!canvas) return;
  const clean = cleanSign(strokes);
  const cssWidth = Math.max(canvas.clientWidth || canvas.offsetWidth || 320, 1);
  const cssHeight = Math.max(canvas.clientHeight || canvas.offsetHeight || 180, 1);
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  const ctx = canvas.getContext("2d");
  const nextW = Math.max(1, Math.round(cssWidth * ratio));
  const nextH = Math.max(1, Math.round(cssHeight * ratio));
  if (canvas.width !== nextW || canvas.height !== nextH) {
    canvas.width = nextW;
    canvas.height = nextH;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  if (!clean.length) return;
  ctx.strokeStyle = strokeStyle || "#173a5a";
  ctx.lineWidth = Number(lineWidth) > 0 ? Number(lineWidth) : 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const space = signSpace(clean);
  clean.forEach((stroke) => {
    const points = [];
    for (let i = 0; i + 1 < stroke.length; i += 2) {
      points.push([(stroke[i] / space) * cssWidth, (stroke[i + 1] / space) * cssHeight]);
    }
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length - 1; i += 1) {
      const midX = (points[i][0] + points[i + 1][0]) / 2;
      const midY = (points[i][1] + points[i + 1][1]) / 2;
      ctx.quadraticCurveTo(points[i][0], points[i][1], midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
  });
}

function drawSignature(canvas, strokes) {
  paintSignature(canvas, strokes);
  requestAnimationFrame(() => {
    paintSignature(canvas, strokes);
    requestAnimationFrame(() => paintSignature(canvas, strokes));
  });
}

function loadUsual() {
  try {
    const data = JSON.parse(localStorage.getItem(USUAL) || "{}");
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return data;
  } catch {
    return {};
  }
}

let usual = loadUsual();

function saveUsual() {
  localStorage.setItem(USUAL, JSON.stringify(usual));
  mirrorData();
}

function strokePoints(stroke) {
  const points = [];
  for (let i = 0; i + 1 < stroke.length; i += 2) points.push([stroke[i], stroke[i + 1]]);
  return points;
}

function resamplePoints(points, count) {
  if (!points.length) return [];
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  if (total === 0) return Array.from({ length: count }, () => [points[0][0], points[0][1]]);
  const out = [];
  let seg = 1;
  for (let i = 0; i < count; i += 1) {
    const dist = (total * i) / (count - 1);
    while (seg < lengths.length - 1 && lengths[seg] < dist) seg += 1;
    const span = lengths[seg] - lengths[seg - 1] || 1;
    const t = (dist - lengths[seg - 1]) / span;
    const a = points[seg - 1];
    const b = points[seg];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

function normalizeSign(strokes) {
  const clean = cleanSign(strokes).map(strokePoints).filter((points) => points.length >= 2);
  if (!clean.length) return [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  clean.forEach((points) => points.forEach(([x, y]) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }));
  const span = Math.max(1, maxX - minX, maxY - minY);
  const scale = 8000 / span;
  const offsetX = (9999 - (maxX - minX) * scale) / 2;
  const offsetY = (9999 - (maxY - minY) * scale) / 2;
  return clean.slice(0, 8).map((points) => resamplePoints(points, 16).map(([x, y]) => [
    Math.max(0, Math.min(9999, Math.round((x - minX) * scale + offsetX))),
    Math.max(0, Math.min(9999, Math.round((y - minY) * scale + offsetY))),
  ]).flat());
}

function averageSign(samples) {
  if (!samples.length) return [];
  const tally = new Map();
  samples.forEach((sample) => tally.set(sample.length, (tally.get(sample.length) || 0) + 1));
  let mode = samples[0].length;
  let best = 0;
  tally.forEach((count, size) => {
    if (count > best) {
      best = count;
      mode = size;
    }
  });
  const pool = samples.filter((sample) => sample.length === mode);
  const out = [];
  for (let i = 0; i < mode; i += 1) {
    const strokes = pool.map((sample) => resamplePoints(strokePoints(sample[i] || []), 16));
    const avg = [];
    for (let p = 0; p < 16; p += 1) {
      let x = 0;
      let y = 0;
      let n = 0;
      strokes.forEach((points) => {
        if (!points[p]) return;
        x += points[p][0];
        y += points[p][1];
        n += 1;
      });
      if (!n) continue;
      avg.push(Math.round(x / n), Math.round(y / n));
    }
    if (avg.length >= 4) out.push(avg);
  }
  return out;
}

function noteSign(accountId, id, sign, quiet) {
  const strokes = normalizeSign(sign);
  if (!accountId || !id || !strokes.length) return false;
  if (!usual[accountId] || typeof usual[accountId] !== "object") usual[accountId] = { ids: [], samples: [] };
  const bag = usual[accountId];
  if (!Array.isArray(bag.ids)) bag.ids = [];
  if (!Array.isArray(bag.samples)) bag.samples = [];
  if (bag.ids.includes(id)) return false;
  bag.ids.push(id);
  bag.samples.push(strokes);
  if (bag.samples.length > 24) bag.samples.splice(0, bag.samples.length - 24);
  if (bag.ids.length > 80) bag.ids.splice(0, bag.ids.length - 80);
  if (!quiet) saveUsual();
  return true;
}

function absorbStoredSigns() {
  let changed = false;
  requests.forEach((item) => {
    if (noteSign(item.accountId, item.id, exchangeSign(item), true)) changed = true;
  });
  taxes.forEach((item) => {
    if (noteSign(item.accountId, item.id, item.sign, true)) changed = true;
  });
  spends.forEach((item) => {
    if (noteSign(item.accountId, item.id, item.sign, true)) changed = true;
  });
  if (changed) saveUsual();
}

function usualSign(accountId) {
  const bag = usual[accountId];
  if (!bag || !Array.isArray(bag.samples) || !bag.samples.length) return [];
  return averageSign(bag.samples);
}

function isTransfer(item) {
  return item.op === "send" || item.op === "transfer";
}

function exchangeMemo(item) {
  const saved = String(item.memo || "").trim();
  if (saved === "Chips") return "Casino cash in";
  if (saved === "Cash out") return "Casino cash out";
  if (saved) return saved.slice(0, 40);
  if (item.op === "interest") return "Interest payment";
  if (String(item.id || "").endsWith("-pay")) return "Income tax invoice";
  if (item.note) return "Asset purchase";
  if (item.op === "withdraw") return "Withdrawal";
  if (item.op === "deposit") return "Deposit";
  if (isTransfer(item)) return "Transfer";
  return "Exchange";
}

const DAY_FOLD_KEY = "gizbit-day-folds";
const DAY_FOLD_MS = 60 * 60 * 1000;
const closedDays = new Set();
const openedDays = new Map();
const closedCasinoDays = new Set();
const openedCasinoDays = new Map();
const listFolds = {
  taxes: { closed: new Set(), opened: new Map() },
  gaming: { closed: new Set(), opened: new Map() },
  assets: { closed: new Set(), opened: new Map() },
  spends: { closed: new Set(), opened: new Map() },
  orders: { closed: new Set(), opened: new Map() },
};
const listSearch = { accounts: "", sessions: "", moves: "", casino: "", taxes: "", assets: "", charges: "", spends: "" };
let flagFocus = "";
let networkExchangeOp = "transfer";
let networkExchangeInk = [];
let networkExchangeWarned = "";
let sessionExchangeReturn = "";
let accountExchangeReturn = "";
let lastCasinoCashOut = null;

function loadDayFolds() {
  closedDays.clear();
  openedDays.clear();
  closedCasinoDays.clear();
  openedCasinoDays.clear();
  Object.values(listFolds).forEach((store) => clearFoldStore(store.closed, store.opened));
}

function saveDayFolds() {
  const opened = {};
  openedDays.forEach((ts, key) => { opened[key] = ts; });
  const openedCasino = {};
  openedCasinoDays.forEach((ts, key) => { openedCasino[key] = ts; });
  const lists = {};
  Object.entries(listFolds).forEach(([name, store]) => {
    const openedList = {};
    store.opened.forEach((ts, key) => { openedList[key] = ts; });
    lists[name] = { closed: [...store.closed], opened: openedList };
  });
  localStorage.setItem(DAY_FOLD_KEY, JSON.stringify({
    closed: [...closedDays],
    opened,
    closedCasino: [...closedCasinoDays],
    openedCasino,
    lists,
  }));
}

loadDayFolds();
const interestSplit = new Set();
let assetPhotos = [];
let playEdit = false;

function dayKey(ts) {
  const date = new Date(ts);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function yesterdayKey() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return dayKey(date.getTime());
}

function dayStartsShut(ts, key, shutSet, openSet) {
  const openedAt = openSet instanceof Map ? Number(openSet.get(key) || 0) : (openSet.has(key) ? Date.now() : 0);
  if (openedAt && Date.now() - openedAt < DAY_FOLD_MS) return false;
  if (openedAt && Date.now() - openedAt >= DAY_FOLD_MS && openSet instanceof Map) openSet.delete(key);
  if (shutSet.has(key)) return true;
  const today = dayKey(Date.now());
  return key !== today && key !== yesterdayKey();
}

function dayVisitShut(index, key, shutSet, openSet, query) {
  if (searchHoldsOpen(query)) return false;
  if (index === 0) return shutSet.has(key);
  return !openSet.has(key);
}

function fillDayBody(block, fill, items) {
  const body = block.querySelector(".day-body");
  if (!body || body.dataset.filled === "1") return;
  fill(body, items);
  body.dataset.filled = "1";
}

function clearFoldStore(closed, opened) {
  closed.clear();
  opened.clear();
}

function resetTabFolds(tab) {
  if (tab === "moves") clearFoldStore(closedDays, openedDays);
  if (tab === "resort") clearFoldStore(closedCasinoDays, openedCasinoDays);
  if (tab === "government") {
    Object.values(listFolds).forEach((store) => clearFoldStore(store.closed, store.opened));
  }
}

function resetArchiveFolds(id) {
  if (id === "assets-archive") clearFoldStore(listFolds.assets.closed, listFolds.assets.opened);
  if (id === "spend-archive") clearFoldStore(listFolds.spends.closed, listFolds.spends.opened);
  if (id === "tax-archive") clearFoldStore(listFolds.taxes.closed, listFolds.taxes.opened);
  if (id === "gaming-archive") clearFoldStore(listFolds.gaming.closed, listFolds.gaming.opened);
}

function groupByDay(items, stamp) {
  const groups = [];
  items.forEach((item) => {
    const ts = Number(stamp(item)) || Date.now();
    const key = dayKey(ts);
    let group = groups.find((entry) => entry.key === key);
    if (!group) {
      group = { key, ts, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  });
  return groups;
}

function dayGroupTotal(store, items) {
  let sum = 0n;
  (items || []).forEach((item) => {
    if (store === listFolds.spends) sum += looseBig(item.amount);
    else if (store === listFolds.assets) sum += looseBig(item.claimed ? (item.paid || item.price) : item.price);
    else if (store === listFolds.orders) sum += looseBig(item.fine);
    else if (store === listFolds.taxes || store === listFolds.gaming) sum += looseBig(item.totals?.invoice || item.tax || item.amount);
    else sum += looseBig(item.applied || item.amount);
  });
  return `${formatAmount(sum.toString())} ₲`;
}

function makeDayGroup(group, store, fill, tag, first, query) {
  const body = document.createElement(tag === "li" ? "ul" : "div");
  body.className = "day-body";
  const fold = document.createElement("div");
  fold.className = "day-fold";
  fold.append(body);
  const block = document.createElement(tag === "li" ? "li" : "div");
  block.className = "day-group";
  block.dataset.day = group.key;
  const shut = dayVisitShut(first ? 0 : 1, group.key, store.closed, store.opened, query);
  if (shut) block.classList.add("is-shut");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "day-head";
  const label = document.createElement("span");
  label.textContent = dayLabel(group.ts);
  const total = document.createElement("span");
  total.className = "day-total";
  total.textContent = dayGroupTotal(store, group.items);
  toggle.append(label, total);
  toggle.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  toggle.addEventListener("click", () => {
    block.classList.toggle("is-shut");
    if (block.classList.contains("is-shut")) {
      store.closed.add(group.key);
      store.opened.delete(group.key);
    } else {
      store.closed.delete(group.key);
      store.opened.set(group.key, Date.now());
      fillDayBody(block, fill, group.items);
    }
  });
  block.append(toggle, fold);
  if (!shut) fillDayBody(block, fill, group.items);
  return block;
}

function paintSearchClear(input) {
  const box = input && input.closest(".pull-search");
  if (!box) return;
  const clear = box.querySelector(".search-clear");
  const armed = document.activeElement === input || Boolean(String(input.value || "").length);
  if (clear) clear.hidden = !armed;
  box.classList.toggle("is-armed", armed);
}

function searchMatch(text, query) {
  const needle = String(query || "").trim().toLowerCase();
  if (!needle) return true;
  return String(text || "").toLowerCase().includes(needle);
}

function highlightMatch(text, query) {
  const raw = String(text || "");
  const needle = String(query || "").trim();
  const frag = document.createDocumentFragment();
  if (!needle) {
    frag.append(document.createTextNode(raw));
    return frag;
  }
  const lower = raw.toLowerCase();
  const find = needle.toLowerCase();
  let start = 0;
  let index = lower.indexOf(find);
  if (index < 0) {
    frag.append(document.createTextNode(raw));
    return frag;
  }
  while (index >= 0) {
    if (index > start) frag.append(document.createTextNode(raw.slice(start, index)));
    const mark = document.createElement("mark");
    mark.className = "search-hit";
    mark.textContent = raw.slice(index, index + needle.length);
    frag.append(mark);
    start = index + needle.length;
    index = lower.indexOf(find, start);
  }
  if (start < raw.length) frag.append(document.createTextNode(raw.slice(start)));
  return frag;
}

function paintSearchText(node, text, query) {
  if (!node) return;
  node.replaceChildren();
  const label = document.createElement("span");
  label.className = "search-text";
  label.append(highlightMatch(text, query));
  node.append(label);
}

function listedPlays() {
  return plays.filter((play) => play && typeof play.id === "string");
}

function listedTaxes() {
  return taxes.filter((item) => item && typeof item.id === "string");
}

function casinoLinkedPlayId(item) {
  if (!item) return "";
  const id = String(item.id || "");
  const memo = exchangeMemo(item);
  if (memo === "Casino cash in") return id;
  if (id.endsWith("-out") || id.endsWith("-tax") || id.endsWith("-cut")) return id.slice(0, id.lastIndexOf("-"));
  if (memo === "Casino cash out" || memo === "Tax on gaming profits" || memo === "Casino profit share") {
    const cut = id.lastIndexOf("-");
    return cut > 0 ? id.slice(0, cut) : id;
  }
  return "";
}

function listedRequest(item) {
  if (!item || typeof item.id !== "string") return false;
  const playId = casinoLinkedPlayId(item);
  if (playId && !plays.some((play) => play.id === playId)) return false;
  return true;
}

function listedRequests() {
  return requests.filter(listedRequest);
}

function dropCasinoRequestsForPlay(playId) {
  if (!playId) return false;
  let changed = false;
  for (let index = requests.length - 1; index >= 0; index -= 1) {
    if (casinoLinkedPlayId(requests[index]) !== playId) continue;
    requests.splice(index, 1);
    changed = true;
  }
  return changed;
}

function dropOrphanCasinoRequests() {
  const ids = new Set(listedPlays().map((play) => play.id));
  let changed = false;
  for (let index = requests.length - 1; index >= 0; index -= 1) {
    const playId = casinoLinkedPlayId(requests[index]);
    if (!playId || ids.has(playId)) continue;
    requests.splice(index, 1);
    changed = true;
  }
  return changed;
}

function pullSearchHasQuery(box) {
  const input = box && box.querySelector("input");
  return Boolean(input && String(input.value || "").trim());
}

function hideIdlePullSearches() {
  document.querySelectorAll(".pull-search").forEach((box) => {
    box.classList.add("is-open");
    const input = box.querySelector("input");
    if (input) paintSearchClear(input);
  });
}

function searchHoldsOpen(query) {
  return Boolean(String(query || "").trim());
}

function dayLabel(ts) {
  const date = new Date(ts);
  const now = new Date();
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) return "Today";
  if (dayKey(ts) === yesterdayKey()) return "Yesterday";
  const day = date.getDate();
  const teen = day % 100;
  const suffix = teen >= 11 && teen <= 13 ? "th" : ["th", "st", "nd", "rd"][day % 10] || "th";
  const month = date.toLocaleString(undefined, { month: "short" });
  return `${day}${suffix} ${month}`;
}

function exchangeCard(item) {
  const swipe = document.createElement("li");
  swipe.className = item.op === "interest" ? "swipe log-swipe is-interest" : "swipe log-swipe";
  const actions = document.createElement("div");
  actions.className = "swipe-actions one";
  const trash = document.createElement("button");
  trash.type = "button";
  trash.className = "swipe-trash";
  trash.setAttribute("aria-label", "Delete log");
  trash.innerHTML = trashMarkup();
  trash.addEventListener("click", () => deleteLog(item.id));
  actions.append(trash);
  const row = document.createElement("div");
  row.className = "log-row";
  const time = document.createElement("time");
  time.dateTime = new Date(item.ts).toISOString();
  time.textContent = sessionClockTime(item.ts);
  const line = document.createElement("span");
  const alleged = formatAmount(item.amount);
  const actual = item.applied ? formatAmount(item.applied) : "";
  const mover = personAccount(item.accountId, item.name);
  if (item.op === "interest") {
    paintPersonLine(line, mover, `${item.name} paid ${alleged} ₲ interest to ${item.toName || "an account"}`, listSearch.moves);
  } else if (item.note) {
    paintPersonLine(line, mover, `${item.name} bought ${item.note} for ${alleged} ₲`, listSearch.moves);
  } else if (isTransfer(item)) {
    paintPersonLine(line, mover, item.status === "pending-debt" && actual && actual !== alleged
      ? `${item.name} transferred ${actual} ₲ of ${alleged} ₲ to ${item.toName || "another account"}`
      : `${item.name} transferred ${alleged} ₲ to ${item.toName || "another account"}`, listSearch.moves);
  } else {
    const verb = item.op === "withdraw" ? "Withdrawal" : "Deposit";
    paintPersonLine(line, mover, actual && actual !== alleged
      ? `${item.name} · ${verb} · ${alleged} ₲ · received ${actual} ₲`
      : `${item.name} · ${verb} · ${alleged} ₲`, listSearch.moves);
  }
  const memo = document.createElement("span");
  memo.className = "log-memo";
  paintSearchText(memo, exchangeMemo(item), listSearch.moves);
  row.append(time, line, memo);
  if (item.status === "denied") {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = "Denied";
    row.append(tag);
  } else if (item.status === "pending-debt") {
    const applied = BigInt(item.applied || "0");
    const total = BigInt(item.amount || "0");
    const left = total > applied ? total - applied : 0n;
    const leftPct = total > 0n ? Math.min(100, Math.round(Number((left * 100n) / total))) : 0;
    const tag = document.createElement("span");
    tag.className = "tag is-debt";
    tag.textContent = left > 0n ? `Partial · ${leftPct}% left` : "Partial complete";
    row.append(tag);
    swipe.classList.add("is-part");
  } else if (item.status === "pending") {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = "Needs review";
    row.append(tag);
  }
  if (showExchangeTrash) row.classList.add("is-trash");
  swipe.append(actions, row);
  return swipe;
}

function bindStackHold(stack, key) {
  let timer = 0;
  let x = 0;
  let y = 0;
  stack.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    x = event.clientX;
    y = event.clientY;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = 0;
      if (interestSplit.has(key)) interestSplit.delete(key);
      else interestSplit.add(key);
      renderActivity();
    }, 450);
  });
  stack.addEventListener("pointermove", (event) => {
    if (!timer) return;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    if (dx * dx + dy * dy > 144) {
      clearTimeout(timer);
      timer = 0;
    }
  });
  const stop = () => {
    clearTimeout(timer);
    timer = 0;
  };
  stack.addEventListener("pointerup", stop);
  stack.addEventListener("pointercancel", stop);
}

function interestStack(items) {
  const stack = document.createElement("li");
  stack.className = "interest-stack";
  const key = items.map((item) => item.id).join(":");
  if (interestSplit.has(key)) stack.classList.add("is-split");
  const shown = interestSplit.has(key) ? items : items.slice(0, 3);
  shown.forEach((item) => stack.append(exchangeCard(item)));
  bindStackHold(stack, key);
  return stack;
}

function appendDayItems(body, items) {
  let burst = [];
  const flush = () => {
    if (!burst.length) return;
    if (burst.length === 1) body.append(exchangeCard(burst[0]));
    else body.append(interestStack(burst));
    burst = [];
  };
  items.forEach((item) => {
    if (item.op === "interest") {
      const prev = burst[burst.length - 1];
      if (prev && Math.abs(Number(prev.ts) - Number(item.ts)) > 15000) flush();
      burst.push(item);
    } else {
      flush();
      body.append(exchangeCard(item));
    }
  });
  flush();
}

const exchangeFilter = { time: "all", type: "all", account: "", min: "", max: "" };
let hideAutomated = localStorage.getItem("gizbit-hide-automated") === "1";

function isAutomatedExchange(item) {
  const memo = exchangeMemo(item);
  const id = String(item && item.id || "");
  if (memo === "Casino profit share" || memo === "Tax on gaming profits" || id.endsWith("-cut") || id.endsWith("-casino-tax") || id.includes("-casino-tax-pay-")) return true;
  const casinoId = state.settings.gamingAccountId;
  if (!casinoId || !item) return false;
  const casinoTax = memo === "Income tax invoice" || memo === "Income tax refund";
  return casinoTax && (item.accountId === casinoId || item.toId === casinoId);
}

function passesExchangePane(item) {
  if (hideAutomated && isAutomatedExchange(item)) return false;
  if (exchangePane === "transfers") return isTransfer(item);
  if (exchangePane === "cash") return !isTransfer(item);
  return true;
}

function paintExchangeSwitch() {
  const box = $("exchange-switch");
  if (!box) return;
  box.dataset.pane = exchangePane;
  box.querySelectorAll("button").forEach((button) => {
    const on = button.dataset.pane === exchangePane;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-selected", on ? "true" : "false");
  });
  const pill = box.querySelector(".exchange-switch-pill");
  const on = box.querySelector(`button[data-pane="${exchangePane}"]`) || box.querySelector("button");
  const place = () => {
    if (!pill || !on || !on.offsetWidth) return false;
    pill.style.left = "4px";
    pill.style.width = `${on.offsetWidth}px`;
    pill.style.height = `${on.offsetHeight}px`;
    pill.style.transform = `translate(${on.offsetLeft - 4}px, ${on.offsetTop - 4}px)`;
    return true;
  };
  requestAnimationFrame(() => {
    if (place()) return;
    requestAnimationFrame(place);
  });
}

function setExchangePane(pane) {
  const next = pane === "cash" || pane === "transfers" ? pane : "all";
  if (exchangePane === next) {
    paintExchangeSwitch();
    return;
  }
  buzz(12);
  exchangePane = next;
  renderRequests();
  renderActivity();
}

function exchangePaneFromX(box, clientX) {
  const buttons = [...box.querySelectorAll("button[data-pane]")];
  const hit = buttons.find((button) => {
    const rect = button.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right;
  });
  if (hit) return hit.dataset.pane || "all";
  const rect = box.getBoundingClientRect();
  const ratio = rect.width ? (clientX - rect.left) / rect.width : 0;
  if (ratio < 0.28) return "all";
  if (ratio < 0.72) return "cash";
  return "transfers";
}

function passesExchangeFilter(item) {
  if (!passesExchangePane(item)) return false;
  if (exchangeFilter.time !== "all") {
    const age = Date.now() - Number(item.ts || 0);
    const day = 24 * 60 * 60 * 1000;
    if (exchangeFilter.time === "today" && dayKey(item.ts) !== dayKey(Date.now())) return false;
    if (exchangeFilter.time === "week" && age > 7 * day) return false;
    if (exchangeFilter.time === "month" && age > 30 * day) return false;
  }
  if (exchangeFilter.type === "interest" && item.op !== "interest") return false;
  if (exchangeFilter.type === "transfer" && !isTransfer(item)) return false;
  if (exchangeFilter.type === "deposit" && item.op !== "deposit") return false;
  if (exchangeFilter.type === "withdraw" && item.op !== "withdraw") return false;
  if (exchangeFilter.account && item.accountId !== exchangeFilter.account && item.toId !== exchangeFilter.account) return false;
  const amount = BigInt(item.applied || item.amount || "0");
  if (exchangeFilter.min && amount < BigInt(exchangeFilter.min)) return false;
  if (exchangeFilter.max && amount > BigInt(exchangeFilter.max)) return false;
  return true;
}

function renderActivity() {
  if ($("moves")?.hidden) return;
  paintExchangeSwitch();
  const list = $("activity");
  list.replaceChildren();
  const done = requests.filter((item) => item.status && item.status !== "pending" && passesExchangeFilter(item) && searchMatch(`${item.name} ${item.toName || ""} ${item.note || ""} ${item.memo || ""} ${item.op}`, listSearch.moves));
  const groups = [];
  done.forEach((item) => {
    const key = dayKey(item.ts);
    let group = groups.find((entry) => entry.key === key);
    if (!group) {
      group = { key, ts: item.ts, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  });
  const sessionRecord = sessionExchangeReturn ? sessionById(sessionExchangeReturn) : null;
  if (sessionRecord) {
    const key = dayKey(sessionRecord.started);
    if (!groups.find((entry) => entry.key === key)) groups.unshift({ key, ts: sessionRecord.started, items: [] });
  }
  groups.forEach((group, index) => {
    const body = document.createElement("ul");
    body.className = "day-body";
    const fold = document.createElement("div");
    fold.className = "day-fold";
    fold.append(body);
    const block = document.createElement("li");
    block.className = "day-group";
    block.dataset.day = group.key;
    if (sessionRecord && dayKey(sessionRecord.started) === group.key) {
      const back = document.createElement("button");
      back.type = "button";
      back.className = "session-exchanges-back";
      back.textContent = "Back to session";
      back.addEventListener("click", returnToSessionFromExchanges);
      block.append(back);
    }
    const shut = dayVisitShut(index, group.key, closedDays, openedDays, listSearch.moves);
    if (shut) block.classList.add("is-shut");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "day-head";
    const label = document.createElement("span");
    label.textContent = dayLabel(group.ts);
    const total = document.createElement("span");
    total.className = "day-total";
    const sum = group.items.reduce((acc, item) => acc + looseBig(item.applied || item.amount), 0n);
    total.textContent = `${formatAmount(sum.toString())} ₲`;
    toggle.append(label, total);
    toggle.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    toggle.addEventListener("click", () => {
      block.classList.toggle("is-shut");
      if (block.classList.contains("is-shut")) {
        closedDays.add(group.key);
        openedDays.delete(group.key);
      } else {
        closedDays.delete(group.key);
        openedDays.set(group.key, Date.now());
        fillDayBody(block, appendDayItems, group.items);
      }
    });
    block.append(toggle, fold);
    if (!shut) fillDayBody(block, appendDayItems, group.items);
    list.append(block);
  });
  const empty = $("activity-empty");
  empty.textContent = exchangePane === "transfers"
    ? "Reviewed transfers show up here."
    : exchangePane === "cash"
      ? "Reviewed withdrawals and deposits show up here."
      : "Reviewed exchanges and transfers show up here.";
  empty.hidden = done.length > 0 || Boolean(sessionRecord);
}

function bindReveal(row, openRight, openLeft) {
  const right = openRight || 0;
  const left = openLeft || 0;
  let startX = 0;
  let startY = 0;
  let active = false;
  let origin = 0;
  const place = () => {
    if (row.classList.contains("is-open")) return right;
    if (row.classList.contains("is-sign")) return -left;
    return 0;
  };
  row.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target.closest("button, input")) return;
    startX = event.clientX;
    startY = event.clientY;
    origin = place();
    active = true;
  });
  row.addEventListener("pointermove", (event) => {
    if (!active) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
    const next = Math.max(-left, Math.min(right, origin + dx));
    row.style.transform = `translateX(${next}px)`;
  });
  const finish = (event) => {
    if (!active) return;
    active = false;
    const end = origin + (event.clientX - startX);
    row.style.transform = "";
    if (origin > 0) {
      row.classList.toggle("is-open", end > right * 0.45);
      row.classList.remove("is-sign");
      return;
    }
    if (origin < 0) {
      row.classList.toggle("is-sign", end < -left * 0.45);
      row.classList.remove("is-open");
      return;
    }
    row.classList.toggle("is-open", right > 0 && end > right * 0.45);
    row.classList.toggle("is-sign", left > 0 && end < -left * 0.45);
  };
  row.addEventListener("pointerup", finish);
  row.addEventListener("pointercancel", () => {
    active = false;
    row.style.transform = "";
  });
}

let balanceEdit = false;
let showAccountTrash = false;
let showExchangeTrash = false;
let viewingAccountId = "";
let notesBin = false;

function setBalanceHead() {
  const head = $("bal-head");
  if (!head) return;
  head.textContent = balanceEdit ? "Editing balance:" : "Balance (₲):";
}

function writeQuietBalance(account, input) {
  const amount = moneyText(input.value, false);
  if (amount == null) {
    input.value = formatFull(account.bal);
    return;
  }
  account.bal = amount;
  input.value = formatFull(amount);
  saveAccounts();
  publishLedger([]).catch(() => {});
  const full = input.parentElement && input.parentElement.querySelector(".bal-full");
  if (full) full.textContent = `${formatFull(amount)} GZBT`;
  paintBankTotal();
}

function paintBankTotal() {
  const sum = $("bank-sum");
  const total = state.accounts.reduce((running, account) => running + BigInt(account.bal || "0"), 0n);
  if (sum) sum.textContent = `${formatLoose(total)} ₲`;
  const limit = BigInt(state.settings.bankLimit || DEFAULT_BANK_LIMIT);
  const page = $("balances");
  if (page) page.classList.toggle("is-over", total > limit);
  paintBankFlags();
}

function paintBankFlags() {
  const box = $("bank-flags");
  if (!box) return;
  const counts = { low: 0, spend: 0, report: 0 };
  state.accounts.forEach((account) => {
    accountFlagKinds(account).forEach((kind) => {
      if (counts[kind] != null) counts[kind] += 1;
    });
  });
  const badges = [
    ["low", "Low balance", counts.low],
    ["spend", "High spend", counts.spend],
  ];
  box.replaceChildren();
  box.hidden = false;
  badges.forEach(([kind, label, count]) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `bank-flag is-${kind}`;
    chip.classList.toggle("is-on", flagFocus === kind);
    chip.setAttribute("aria-pressed", flagFocus === kind ? "true" : "false");
    chip.innerHTML = `${flagMarkup(kind)}<strong>${count}</strong><span>${label}</span>`;
    chip.addEventListener("click", () => {
      flagFocus = flagFocus === kind ? "" : kind;
      renderRows();
    });
    box.append(chip);
  });
}

function renderRows() {
  if (balanceEdit && document.activeElement && document.activeElement.classList.contains("bal-edit")) return;
  const body = $("rows");
  body.replaceChildren();
  const savedSort = localStorage.getItem("gizbit-account-sort") || "balance";
  const sort = savedSort === "opened" || savedSort === "age" ? savedSort : "balance";
  const ranked = state.accounts.slice().sort((a, b) => {
    const pin = (account) => account.id === state.settings.taxAccountId ? 0 : account.id === state.settings.gamingAccountId ? 1 : 2;
    const pinned = pin(a) - pin(b);
    if (pinned) return pinned;
    if (sort === "opened") return (Number(a.opened) || 0) - (Number(b.opened) || 0) || a.name.localeCompare(b.name);
    if (sort === "age") {
      const left = accountAgeYears(a);
      const right = accountAgeYears(b);
      if (left == null && right == null) return a.name.localeCompare(b.name);
      if (left == null) return 1;
      if (right == null) return -1;
      return right - left || a.name.localeCompare(b.name);
    }
    const left = BigInt(b.bal);
    const right = BigInt(a.bal);
    if (left > right) return 1;
    if (left < right) return -1;
    return a.name.localeCompare(b.name);
  });
  if (flagFocus) {
    ranked.sort((a, b) => {
      const left = accountFlagKinds(a).includes(flagFocus) ? 0 : 1;
      const right = accountFlagKinds(b).includes(flagFocus) ? 0 : 1;
      return left - right;
    });
  }
  const pinIds = [state.settings.taxAccountId, state.settings.gamingAccountId].filter(Boolean);
  const pinnedRows = pinIds.map((id) => ranked.find((account) => account.id === id)).filter(Boolean);
  const restRows = ranked.filter((account) => !pinIds.includes(account.id));
  ranked.splice(0, ranked.length, ...pinnedRows, ...restRows);
  const shown = ranked.filter((account) => searchMatch(`${account.name} ${account.type}`, listSearch.accounts));
  shown.forEach((account) => {
    const swipe = document.createElement("div");
    swipe.className = "swipe acct-swipe";
    const actions = document.createElement("div");
    actions.className = "swipe-actions one";
    const trash = document.createElement("button");
    trash.type = "button";
    trash.className = "swipe-trash";
    trash.setAttribute("aria-label", `Delete ${account.name}`);
    trash.innerHTML = trashMarkup();
    let taps = 0;
    let tapTimer = 0;
    trash.addEventListener("click", (event) => {
      event.stopPropagation();
      taps += 1;
      clearTimeout(tapTimer);
      if (taps >= 2) {
        taps = 0;
        deleteAccount(account.id);
        return;
      }
      tapTimer = window.setTimeout(() => {
        taps = 0;
      }, 450);
    });
    actions.append(trash);
    const row = document.createElement("div");
    row.className = "acct";
    if (showAccountTrash) row.classList.add("is-open");
    const name = document.createElement("span");
    name.className = "acct-name";
    paintAccountName(name, account, listSearch.accounts);
    const type = document.createElement("span");
    type.className = "acct-type";
    paintSearchText(type, `${account.type} · ${accountOpenedText(account)}`, listSearch.accounts);
    const short = document.createElement(balanceEdit ? "input" : "span");
    short.className = balanceEdit ? "bal-short bal-edit" : "bal-short";
    short.dataset.pw = account.pw || "";
    if (balanceEdit) {
      short.inputMode = "numeric";
      short.autocomplete = "off";
      short.setAttribute("aria-label", `Balance for ${account.name}`);
      short.value = formatFull(account.bal);
      short.addEventListener("input", () => placeGroupedCaret(short));
      short.addEventListener("change", () => writeQuietBalance(account, short));
    } else short.textContent = `${formatAmount(account.bal)} ₲`;
    const full = document.createElement("span");
    full.className = "bal-full";
    full.textContent = `${formatFull(account.bal)} GZBT`;
    row.append(name, type, short, full);
    row.addEventListener("click", () => {
      if (balanceEdit || showAccountTrash) return;
      if (isClosedAccount(account)) return;
      openAccountPage(account.id);
    });
    if (isClosedAccount(account)) row.classList.add("is-closed");
    swipe.append(actions, row);
    body.append(swipe);
  });
  const empty = $("empty");
  if (empty) {
    const query = String(listSearch.accounts || "").trim();
    empty.hidden = shown.length > 0;
    empty.textContent = query && state.accounts.length ? "No results" : "No accounts yet. Add one to start at 0 gizbits.";
  }
  paintBankTotal();
  paintAccountTrash();
  if (viewingAccountId) fillAccountPage(viewingAccountId);
}

function showBalancePasswords() {
  if (balanceEdit) return;
  document.body.classList.add("show-passwords");
  const head = $("bal-head");
  if (head) head.textContent = "Password:";
  document.querySelectorAll(".acct").forEach((row) => {
    const short = row.querySelector(".bal-short");
    const full = row.querySelector(".bal-full");
    if (!short || !full) return;
    if (!short.dataset.bal) short.dataset.bal = short.textContent;
    short.textContent = short.dataset.pw || "Not saved";
    full.hidden = true;
  });
}

function hideBalancePasswords() {
  document.body.classList.remove("show-passwords");
  if (balanceEdit) {
    setBalanceHead();
    return;
  }
  const head = $("bal-head");
  if (head) head.textContent = "Balance (₲):";
  document.querySelectorAll(".acct").forEach((row) => {
    const short = row.querySelector(".bal-short");
    const full = row.querySelector(".bal-full");
    if (!short || !full) return;
    if (short.dataset.bal) short.textContent = short.dataset.bal;
    full.hidden = false;
  });
}

function bindPasswordHold(row) {
  let timer = 0;
  let startX = 0;
  let startY = 0;
  const stop = () => {
    clearTimeout(timer);
    timer = 0;
    hideBalancePasswords();
  };
  row.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".acct-name, .swipe-trash")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    startX = event.clientX;
    startY = event.clientY;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = 0;
      showBalancePasswords();
    }, 400);
  });
  row.addEventListener("pointermove", (event) => {
    if (!timer) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (dx * dx + dy * dy > 100) {
      clearTimeout(timer);
      timer = 0;
    }
  });
  row.addEventListener("pointerup", () => {
    if (!timer && document.body.classList.contains("show-passwords")) skipAccountOpen = true;
    stop();
    window.setTimeout(() => { skipAccountOpen = false; }, 0);
  });
  row.addEventListener("pointercancel", stop);
  row.addEventListener("contextmenu", (event) => event.preventDefault());
}

function paintAccountTrash() {
  const button = $("account-trash");
  const page = $("balances");
  if (button) {
    button.classList.toggle("is-on", showAccountTrash);
    button.setAttribute("aria-pressed", showAccountTrash ? "true" : "false");
  }
  if (page) page.classList.toggle("show-account-trash", showAccountTrash);
}

function renderAccounts() {
  const select = $("move-account");
  if (!select) return;
  const current = select.value;
  select.replaceChildren();
  const blank = document.createElement("option");
  blank.value = "";
  blank.textContent = state.accounts.length ? "Select an account" : "No accounts yet";
  select.append(blank);
  state.accounts.forEach((account) => {
    const option = document.createElement("option");
    option.value = account.id;
    option.textContent = `${account.name} · ${account.type} · ${formatAmount(account.bal)} ₲`;
    select.append(option);
  });
  if ([...select.options].some((option) => option.value === current && current)) select.value = current;
  else if (state.accounts.length === 1) select.value = state.accounts[0].id;
}

function loadSession() {
  try {
    const data = JSON.parse(localStorage.getItem(SESSION) || "null");
    if (!data || !Number.isFinite(data.started) || !Array.isArray(data.opening)) return null;
    return {
      id: String(data.id || uid()),
      started: data.started,
      opening: data.opening,
      present: cleanIdList(data.present, 40),
      absent: cleanIdList(data.absent, 40),
      reasons: cleanReasons(data.reasons),
      no: Number(data.no) > 0 ? Math.round(Number(data.no)) : 0,
    };
  } catch {
    return null;
  }
}

function loadInterest() {
  try {
    const data = JSON.parse(localStorage.getItem(INTEREST) || "");
    return interestRecord(data);
  } catch {
    return freshInterest();
  }
}

function freshInterest() {
  return { joined: false, left: INTEREST_MS, mark: 0 };
}

function interestRecord(data) {
  const left = Number(data?.left);
  return {
    joined: Boolean(data?.joined),
    left: Number.isFinite(left) && left > 0 ? Math.min(left, INTEREST_MS) : INTEREST_MS,
    mark: Number(data?.mark) || 0,
  };
}

function loadGoneSessions() {
  try {
    const data = JSON.parse(localStorage.getItem(SESSION_GONE) || "[]");
    return Array.isArray(data) ? data.filter((id) => typeof id === "string" && id) : [];
  } catch {
    return [];
  }
}

function sessionGone(id) {
  return Boolean(id) && loadGoneSessions().includes(id);
}

function rememberGoneSession(id) {
  if (!id) return;
  const gone = loadGoneSessions();
  if (!gone.includes(id)) gone.push(id);
  localStorage.setItem(SESSION_GONE, JSON.stringify(gone.slice(-80)));
}

function withoutGoneSessions(rows) {
  return (Array.isArray(rows) ? rows : []).filter((item) => item && typeof item.id === "string" && !sessionGone(item.id));
}

function liveSessionAllowed(live) {
  if (!live || !Number.isFinite(live.started)) return false;
  if (live.id && sessionGone(live.id)) return false;
  if (live.id && sessions.some((item) => item.id === live.id)) return false;
  return true;
}

function dropGoneSessions() {
  const kept = withoutGoneSessions(sessions);
  if (kept.length === sessions.length) return false;
  sessions.splice(0, sessions.length, ...kept);
  localStorage.setItem(SESSIONS, JSON.stringify(sessions.slice(0, 40)));
  return true;
}

function saveSessions() {
  dropGoneSessions();
  localStorage.setItem(SESSIONS, JSON.stringify(sessions.slice(0, 40)));
  mirrorData();
}

function saveSession() {
  if (!sessionLive) localStorage.removeItem(SESSION);
  else localStorage.setItem(SESSION, JSON.stringify(sessionLive));
  mirrorData();
}

function saveInterest() {
  localStorage.setItem(INTEREST, JSON.stringify(interest));
  mirrorData();
}

function snapshotBooks() {
  return state.accounts.map((account) => ({ id: account.id, name: account.name, bal: account.bal }));
}

function formatMinutes(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatHours(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function interestGain(bal) {
  const amount = BigInt(bal || "0");
  let gain = floorBillion(amount * 5n / 10000n);
  if (gain <= 0n) return "0";
  const room = MAX - amount;
  if (room <= 0n) return "0";
  if (gain > room) gain = floorBillion(room);
  return gain > 0n ? gain.toString() : "0";
}

let interestWarn = 0;

function applyInterest() {
  const source = state.accounts.find((account) => account.id === state.settings.interestAccountId);
  if (!source) return "missing";
  const skip = new Set(state.settings.skipInterest || []);
  const payouts = [];
  state.accounts.forEach((account) => {
    if (account.id === source.id || skip.has(account.id)) return;
    const gain = interestGain(account.bal);
    if (gain === "0") return;
    payouts.push({ account, give: BigInt(gain) });
  });
  if (!payouts.length) return "none";
  const total = payouts.reduce((sum, row) => sum + row.give, 0n);
  if (BigInt(source.bal) < total) return "short";
  source.bal = (BigInt(source.bal) - total).toString();
  const stamp = Date.now();
  payouts.forEach((row, index) => {
    row.account.bal = (BigInt(row.account.bal) + row.give).toString();
    requests.unshift({
      id: uid(),
      accountId: source.id,
      name: source.name,
      op: "interest",
      amount: row.give.toString(),
      status: "done",
      applied: row.give.toString(),
      toId: row.account.id,
      toName: row.account.name,
      ts: stamp - index,
    });
  });
  requests.splice(REQUEST_KEEP);
  return "paid";
}

function settleInterest() {
  const result = applyInterest();
  if (result === "paid") {
    saveAccounts();
    saveRequests();
    render();
    publishLedger([]).catch(() => setStatus("Interest saved on this phone. The terminal will catch up when the connection is back."));
    publishActivity();
  }
  return result;
}

function catchInterest() {
  return;
  if (!interest.joined || !sessionLive) {
    if (interest.mark) {
      interest.mark = 0;
      saveInterest();
    }
    return;
  }
  const now = Date.now();
  if (!interest.mark) {
    interest.mark = now;
    saveInterest();
    return;
  }
  let spent = now - interest.mark;
  if (spent < 0) spent = 0;
  interest.mark = now;
  let hold = false;
  while (spent >= interest.left) {
    const result = settleInterest();
    if (result !== "paid" && result !== "none") {
      hold = true;
      interest.left = 60000;
      if (Date.now() - interestWarn > 20000) {
        interestWarn = Date.now();
        toast(result === "missing"
          ? "Choose the account that pays interest in Settings."
          : "The interest account does not have enough gizbits.");
      }
      break;
    }
    spent -= interest.left;
    interest.left = INTEREST_MS;
    /* Loans are no longer billed. */
  }
  if (!hold && spent < interest.left) interest.left -= spent;
  saveInterest();
}

let sessionWarnFor = "";

function showBareNote(tag, title, body) {
  playSuccess();
  if (!("Notification" in window) || Notification.permission !== "granted" || !navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, {
    body,
    tag,
    renotify: true,
    data: { id: tag },
  })).catch(() => {});
}

function checkSessionLong() {
  if (!sessionLive) {
    sessionWarnFor = "";
    return;
  }
  const started = Number(sessionLive.started) || 0;
  if (!started || Date.now() - started < SESSION_WARN_MS) return;
  if (sessionWarnFor === sessionLive.id) return;
  sessionWarnFor = sessionLive.id;
  const hours = Math.floor((Date.now() - started) / (60 * 60 * 1000));
  showBareNote(
    `session-long-${sessionLive.id}`,
    "Session still open",
    `Session ${sessionNumber(sessionLive.id)} has been on for ${hours}+ hours. End it when you are done.`
  );
  showIncoming(`Session ${sessionNumber(sessionLive.id)} has been open more than 6 hours.`);
}

function paintSessionClock() {
  const clock = $("session-clock");
  if (clock) clock.hidden = true;
  if (!sessionLive) return;
  const text = sessionDurationText({ ...sessionLive, live: true });
  document.querySelectorAll("[data-live-dur]").forEach((node) => {
    node.textContent = text;
  });
  const sessionView = $("session-view");
  if (viewingSession === sessionLive.id && sessionView && sessionView.classList.contains("is-open")) {
    const node = $("session-duration");
    if (node) node.textContent = text;
  }
  checkSessionLong();
}

function sessionById(id) {
  if (sessionLive && sessionLive.id === id) return { ...sessionLive, live: true };
  const item = sessions.find((row) => row.id === id);
  return item ? { ...item, live: false } : null;
}

function sessionWhen(item) {
  if (item.live || !item.ended) return `${formatWhen(item.started)} · Active`;
  return `${formatWhen(item.started)} – ${formatWhen(item.ended)}`;
}

function personName(id, record) {
  const account = state.accounts.find((item) => item.id === id);
  if (account) return account.name;
  const books = [...(record.opening || []), ...(record.closing || [])];
  const book = books.find((row) => row && row.id === id);
  return book ? book.name : "";
}

function looseBig(value) {
  const text = String(value ?? "0").replace(/[,\s]/g, "");
  if (!/^\d+$/.test(text)) return 0n;
  return BigInt(text);
}

function sessionCashMove(record, accountId) {
  const end = record.live ? Date.now() : Number(record.ended) || record.started;
  let deposits = 0n;
  let withdrawals = 0n;
  requests.forEach((item) => {
    if (!item || item.accountId !== accountId) return;
    if (!item.status || item.status === "pending" || item.status === "denied" || item.status === "review") return;
    const ts = Number(item.ts) || 0;
    if (ts < record.started || ts > end) return;
    const amount = looseBig(item.applied || item.amount || "0");
    if (item.op === "deposit") deposits += amount;
    if (item.op === "withdraw") withdrawals += amount;
  });
  return { deposits, withdrawals };
}

function bookRows(record) {
  const opening = record.opening || [];
  const closing = record.live ? snapshotBooks() : (record.closing || []);
  const seen = new Set();
  const rows = [];
  [...opening, ...closing].forEach((row) => {
    if (!row || seen.has(row.id)) return;
    seen.add(row.id);
    const open = opening.find((book) => book.id === row.id);
    const close = closing.find((book) => book.id === row.id);
    const before = looseBig(open ? open.bal : "0");
    const after = looseBig(close ? close.bal : "0");
    const accountId = (close || open).id;
    const cash = sessionCashMove(record, accountId);
    rows.push({ id: accountId, name: (close || open).name, before, after, diff: after - before - cash.deposits + cash.withdrawals });
  });
  rows.sort((a, b) => {
    if (a.after > b.after) return -1;
    if (a.after < b.after) return 1;
    return String(a.name).localeCompare(String(b.name));
  });
  return rows;
}

function sessionExchanges(record) {
  const end = record.live ? Date.now() : Number(record.ended) || record.started;
  return requests.filter((item) => item.status && item.status !== "pending" && item.ts >= record.started && item.ts <= end);
}

function setSide(id, on) {
  const node = $(id);
  if (!node) return;
  closePickers();
  node.classList.toggle("is-open", on);
  node.setAttribute("aria-hidden", on ? "false" : "true");
  if (on) node.removeAttribute("inert");
  else node.setAttribute("inert", "");
  if (!on) {
    pinAppScroll();
    resetArchiveFolds(id);
    if (id === "order-archive") clearFoldStore(listFolds.orders.closed, listFolds.orders.opened);
  }
  queuePlace();
}

function closeArchives() {
  ["tax-archive", "tax-split", "earnings", "assets-archive", "gaming-archive", "spend-archive", "loans-page", "contracts-page", "account-page"].forEach((id) => setSide(id, false));
  viewingAccountId = "";
}

function closeSessionSides() {
  viewingSession = "";
  attendEdit = false;
  rosterEdit = false;
  sessionPlaceEdit = false;
  ["session-attend", "session-view", "session-books", "session-roster"].forEach((id) => setSide(id, false));
}

function sessionChrono() {
  const past = withoutGoneSessions(sessions).slice().reverse();
  return sessionLive && !sessionGone(sessionLive.id) ? [...past, { ...sessionLive, live: true }] : past;
}

function sessionNumber(id) {
  const record = (sessionLive && sessionLive.id === id ? sessionLive : null) || sessions.find((item) => item.id === id);
  if (record && Number(record.no) > 0) return Number(record.no);
  const index = sessionChrono().findIndex((item) => item.id === id);
  return index < 0 ? 1 : index + 1;
}

function nextSessionNo() {
  let max = 0;
  sessions.forEach((item) => {
    const no = Number(item && item.no) || 0;
    if (no > max) max = no;
  });
  if (sessionLive && Number(sessionLive.no) > max) max = Number(sessionLive.no);
  return max + 1;
}

function stampSessionNumbers() {
  const rows = sessions.slice();
  if (sessionLive) rows.push(sessionLive);
  if (!rows.some((item) => !(Number(item && item.no) > 0))) return;
  const ordered = rows.slice().sort((a, b) => (Number(a.started) || 0) - (Number(b.started) || 0));
  let changed = false;
  ordered.forEach((item, index) => {
    if (Number(item.no) > 0) return;
    item.no = index + 1;
    changed = true;
  });
  if (!changed) return;
  if (sessions.length) localStorage.setItem(SESSIONS, JSON.stringify(sessions.slice(0, 40)));
  if (sessionLive) localStorage.setItem(SESSION, JSON.stringify(sessionLive));
}

function currentSessionLabel() {
  const all = sessionChrono();
  if (!all.length) return "1";
  return String(sessionNumber(all[all.length - 1].id));
}

function sessionDate(ts) {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(ts);
}

function sessionDateLong(ts) {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(ts);
}

function sessionClockTime(ts) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(ts);
}

function sessionStartedLine(ts) {
  return `${sessionDate(ts)}, ${sessionClockTime(ts)}`;
}

function sessionSpanText(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours <= 0) return minutes === 1 ? "1 min" : `${minutes} mins`;
  if (mins === 0) return hours === 1 ? "1 h" : `${hours} h`;
  return `${hours} h ${mins} min`;
}

function sessionDurationText(record) {
  const end = record.live ? Date.now() : Number(record.ended) || record.started;
  return sessionSpanText(end - record.started);
}

function lastSessionBooks() {
  const record = sessions[0];
  if (!record || !Array.isArray(record.closing)) return [];
  return record.closing.slice(0, 40).map((row) => ({
    id: row.id,
    bal: String(row.bal || "0"),
  }));
}

function pieMarkup() {
  return `<span class="pie-box" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="24" fill="#e7eef5"/><path d="M32 32 L32 8 A24 24 0 0 1 52.8 44 Z" fill="#1f4d76"/><circle cx="32" cy="32" r="24" fill="none" stroke="#1f4d76" stroke-width="3"/></svg></span>`;
}

function squareButton(kind, pressed, label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `sq ${kind}`;
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-pressed", pressed ? "true" : "false");
  button.addEventListener("click", onClick);
  return button;
}

function attendSwitch(present, locked, name, onPick) {
  const root = document.createElement("div");
  root.className = `attend-switch ${present ? "is-present" : "is-absent"}${locked ? " is-locked" : ""}`;
  root.setAttribute("role", "switch");
  root.setAttribute("aria-checked", present ? "true" : "false");
  root.setAttribute("aria-label", `${name}, ${present ? "Present" : "Absent"}`);
  const pill = document.createElement("span");
  pill.className = "attend-switch-pill";
  pill.setAttribute("aria-hidden", "true");
  const presentBtn = document.createElement("button");
  presentBtn.type = "button";
  presentBtn.textContent = "Present";
  presentBtn.disabled = locked;
  const absentBtn = document.createElement("button");
  absentBtn.type = "button";
  absentBtn.textContent = "Absent";
  absentBtn.disabled = locked;
  root.append(pill, presentBtn, absentBtn);
  if (locked) return root;
  const pick = (kind) => {
    if ((kind === "present") === present) return;
    onPick(kind);
  };
  presentBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    pick("present");
  });
  absentBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    pick("absent");
  });
  let startX = 0;
  let dragged = false;
  root.addEventListener("pointerdown", (event) => {
    startX = event.clientX;
    dragged = false;
    root.setPointerCapture(event.pointerId);
  });
  root.addEventListener("pointermove", (event) => {
    if (!root.hasPointerCapture(event.pointerId)) return;
    if (Math.abs(event.clientX - startX) > 10) dragged = true;
  });
  root.addEventListener("pointerup", (event) => {
    if (!dragged) return;
    pick(event.clientX >= startX ? "absent" : "present");
  });
  return root;
}

function skippedAttendance(id) {
  if ((state.settings.skipAttend || []).includes(id)) return true;
  if (id && (id === state.settings.taxAccountId || id === state.settings.gamingAccountId)) return true;
  const account = state.accounts.find((item) => item.id === id);
  return Boolean(account && isClosedAccount(account));
}

function rollCallIds(ids) {
  return (ids || []).filter((id) => {
    if (!id) return false;
    if (id === state.settings.taxAccountId || id === state.settings.gamingAccountId) return false;
    const account = state.accounts.find((item) => item.id === id);
    return !(account && isClosedAccount(account));
  });
}

function moneyOf(id, record) {
  const account = state.accounts.find((item) => item.id === id);
  if (account) return BigInt(account.bal || "0");
  const books = (record && (record.closing || record.opening)) || [];
  const row = books.find((item) => item.id === id);
  return BigInt((row && row.bal) || "0");
}

function richestIds(ids, record) {
  return ids.slice().sort((a, b) => {
    const left = moneyOf(b, record);
    const right = moneyOf(a, record);
    if (left > right) return 1;
    if (left < right) return -1;
    return personName(a, record).localeCompare(personName(b, record));
  });
}

function sessionLength(record) {
  const end = record.live ? Date.now() : Number(record.ended) || record.started;
  return `Length ${formatMinutes(end - record.started)}`;
}

function clockMarkup() {
  return `<svg class="session-clock-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

let menuSessionId = "";

let showSessionTrash = false;

function sessionListing(item) {
  const swipe = document.createElement("li");
  swipe.className = "swipe session-swipe";
  const actions = document.createElement("div");
  actions.className = "swipe-actions one";
  const trash = document.createElement("button");
  trash.type = "button";
  trash.className = "swipe-trash";
  trash.setAttribute("aria-label", `Delete Session ${sessionNumber(item.id)}`);
  trash.innerHTML = trashMarkup();
  trash.addEventListener("click", (event) => {
    event.stopPropagation();
    deleteSession(item.id);
  });
  actions.append(trash);
  const card = document.createElement("div");
  card.className = "session-card";
  if (showSessionTrash) card.classList.add("is-open");
  const main = document.createElement("button");
  main.type = "button";
  main.className = "session-main";
  main.insertAdjacentHTML("beforeend", `<span class="session-icon">${clockMarkup()}</span>`);
  const copy = document.createElement("span");
  copy.className = "session-copy";
  const name = document.createElement("strong");
  paintSearchText(name, item.live
    ? `Session ${sessionNumber(item.id)} (Active)`
    : `Session ${sessionNumber(item.id)}`, listSearch.sessions);
  const when = document.createElement("span");
  when.className = "session-when-line";
  when.textContent = sessionStartedLine(item.started);
  const dur = document.createElement("span");
  dur.className = "session-dur";
  const length = document.createElement("span");
  length.textContent = sessionDurationText(item);
  if (item.live) length.dataset.liveDur = "1";
  dur.append(length);
  copy.append(name, when, dur);
  main.append(copy);
  main.addEventListener("click", () => {
    if (showSessionTrash) return;
    openSessionView(item.id);
  });
  card.append(main);
  swipe.append(actions, card);
  return swipe;
}

function openSessionMenu(id) {
  menuSessionId = id;
  const card = $("session-menu-card");
  if (card) card.style.transform = "";
  const edit = $("session-menu-edit");
  if (edit) edit.hidden = !(sessionLive && sessionLive.id === id);
  $("session-menu").hidden = false;
}

function closeSessionMenu() {
  const sheet = $("session-menu");
  if (sheet) sheet.hidden = true;
  const card = $("session-menu-card");
  if (card) card.style.transform = "";
}

function paintFabs() {
  const sessionsOn = Boolean($("sessions")?.classList.contains("is-active"));
  const govOn = Boolean($("government")?.classList.contains("is-active"));
  const start = $("start-session");
  const spend = $("spend-add");
  if (start) start.hidden = !sessionsOn || Boolean(sessionLive);
  if (spend) spend.hidden = !govOn || govPane !== "dash";
  const listAsset = $("list-asset");
  if (listAsset) listAsset.hidden = !govOn || govPane !== "assets";
  const orderAdd = $("order-add");
  const lawBookOpen = Boolean($("order-law")?.classList.contains("is-open"));
  const lawEditOpen = Boolean($("law-edit")?.classList.contains("is-open") || $("law-view")?.classList.contains("is-open"));
  if (orderAdd) orderAdd.hidden = !govOn || govPane !== "order" || lawBookOpen || lawEditOpen;
  const lawAdd = $("law-add");
  if (lawAdd) lawAdd.hidden = !lawBookOpen || lawEditOpen;
  const add = $("add-account");
  if (add) add.hidden = !Boolean($("balances")?.classList.contains("is-active"));
  const exchangeAdd = $("exchange-add");
  if (exchangeAdd) {
    const movesOn = Boolean($("moves")?.classList.contains("is-active"));
    const sideOpen = Boolean(document.querySelector(".side-page.is-open, .archive.is-open"));
    exchangeAdd.hidden = !movesOn || sideOpen;
  }
  const casinoAdd = $("casino-add");
  if (casinoAdd) {
    const casinoOn = Boolean($("resort")?.classList.contains("is-active"));
    const sideOpen = Boolean(document.querySelector(".side-page.is-open, .archive.is-open"));
    casinoAdd.hidden = !casinoOn || sideOpen;
  }
  const casinoCalc = $("casino-calc");
  if (casinoCalc) {
    const casinoOn = Boolean($("resort")?.classList.contains("is-active"));
    const sideOpen = Boolean(document.querySelector(".side-page.is-open, .archive.is-open"));
    casinoCalc.hidden = !casinoOn || sideOpen;
  }
}

function paintSessions() {
  const list = $("session-list");
  if (!list) return;
  list.replaceChildren();
  const page = $("sessions");
  if (page) page.classList.toggle("show-session-trash", showSessionTrash);
  const trashBtn = $("session-trash");
  if (trashBtn) {
    trashBtn.classList.toggle("is-on", showSessionTrash);
    trashBtn.setAttribute("aria-pressed", showSessionTrash ? "true" : "false");
  }
  const sessionRows = [];
  if (sessionLive && !sessionGone(sessionLive.id)) sessionRows.push({ ...sessionLive, live: true });
  withoutGoneSessions(sessions).forEach((item) => sessionRows.push(item));
  const listed = sessionRows.filter((item) => searchMatch(`Session ${sessionNumber(item.id)} ${item.live ? "active" : ""}`, listSearch.sessions));
  listed.forEach((item) => list.append(sessionListing(item)));
  const total = $("session-total");
  const count = $("session-count");
  const all = listed;
  if (total) {
    const ms = all.reduce((sum, item) => {
      const end = item.live ? Date.now() : Number(item.ended) || item.started;
      return sum + Math.max(0, end - item.started);
    }, 0);
    total.textContent = all.length ? sessionSpanText(ms) : "";
  }
  if (count) count.textContent = all.length ? String(all.length) : "";
  const attendRate = $("session-attend-rate");
  const avgLength = $("session-avg-length");
  const bankStats = bankSessionStats(all);
  if (attendRate) attendRate.textContent = bankStats.rate;
  if (avgLength) avgLength.textContent = bankStats.avg;
  paintSessionClock();
  paintOpenSession();
  paintFabs();
  const attend = $("session-attend");
  if (attend && attend.classList.contains("is-open")) renderAttendance();
}

function reasonField(value, onInput) {
  const reason = document.createElement("label");
  reason.className = "reason-line";
  const cap = document.createElement("span");
  cap.textContent = "Reason";
  const input = document.createElement("input");
  input.placeholder = "Optional";
  input.maxLength = 80;
  input.value = value || "";
  input.addEventListener("input", () => onInput(input.value.trim().slice(0, 80)));
  reason.append(cap, input);
  return reason;
}

function renderAttendance() {
  const box = $("attend-rows");
  const empty = $("attend-empty");
  const start = $("attend-start");
  if (!box) return;
  box.replaceChildren();
  const ranked = state.accounts.slice().sort((a, b) => {
    const left = BigInt(b.bal || "0");
    const right = BigInt(a.bal || "0");
    if (left > right) return 1;
    if (left < right) return -1;
    return a.name.localeCompare(b.name);
  });
  const asked = ranked.filter((account) => !skippedAttendance(account.id));
  asked.forEach((account) => {
    const row = document.createElement("div");
    row.className = "attend-row";
    const name = document.createElement("span");
    name.className = "acct-name";
    paintAccountName(name, account, "", false);
    const absentOn = attendMarks.get(account.id) === "absent";
    row.append(name, attendSwitch(!absentOn, false, account.name, (kind) => setAttend(account.id, kind)));
    if (absentOn) row.append(reasonField(attendReasons.get(account.id) || "", (text) => {
      if (text) attendReasons.set(account.id, text);
      else attendReasons.delete(account.id);
    }));
    box.append(row);
  });
  if (empty) {
    empty.hidden = asked.length > 0;
    empty.textContent = state.accounts.length
      ? "No accounts are asked to attend."
      : "No accounts yet. Add one before starting a session.";
  }
  if (start) start.disabled = asked.length === 0;
}

function setAttend(id, kind) {
  attendMarks.set(id, kind);
  if (kind === "absent" && !attendReasons.get(id)) {
    const prior = lastAbsenceReasons()[id];
    if (prior) attendReasons.set(id, String(prior).slice(0, 80));
  }
  if (kind === "present") attendReasons.delete(id);
  renderAttendance();
}

function lastAbsenceReasons() {
  const last = sessions.length ? sessions[sessions.length - 1] : null;
  return last && last.reasons && typeof last.reasons === "object" ? last.reasons : {};
}

function openAttendance() {
  if (sessionLive) {
    openSessionView(sessionLive.id);
    return;
  }
  attendMarks = new Map();
  attendReasons = new Map();
  state.accounts.forEach((account) => {
    if (skippedAttendance(account.id)) return;
    attendMarks.set(account.id, "present");
  });
  closeArchives();
  renderAttendance();
  setSide("session-books", false);
  setSide("session-view", false);
  setSide("session-attend", true);
}

function sessionSource(id) {
  if (sessionLive && sessionLive.id === id) return sessionLive;
  return sessions.find((row) => row.id === id) || null;
}

function attendanceIds(record) {
  const ids = [];
  const push = (id) => {
    if (id && !ids.includes(id)) ids.push(id);
  };
  (record.present || []).forEach(push);
  (record.absent || []).forEach(push);
  (record.opening || []).forEach((row) => push(row.id));
  (record.closing || []).forEach((row) => push(row.id));
  state.accounts.forEach((account) => push(account.id));
  return ids;
}

function setSessionMark(sessionId, accountId, kind) {
  if (!sessionLive || sessionLive.id !== sessionId) return;
  const record = sessionSource(sessionId);
  if (!record) return;
  if (!Array.isArray(record.present)) record.present = [];
  if (!Array.isArray(record.absent)) record.absent = [];
  record.present = record.present.filter((id) => id !== accountId);
  record.absent = record.absent.filter((id) => id !== accountId);
  if (kind === "present") record.present.push(accountId);
  if (kind === "absent") {
    record.absent.push(accountId);
    if (!record.reasons) record.reasons = {};
    if (!record.reasons[accountId]) {
      const prior = lastAbsenceReasons()[accountId];
      if (prior) record.reasons[accountId] = String(prior).slice(0, 80);
    }
  }
  if (kind !== "absent" && record.reasons) delete record.reasons[accountId];
  if (sessionLive && sessionLive.id === sessionId) saveSession();
  else saveSessions();
  const fresh = sessionById(sessionId);
  if (fresh) {
    fillSessionFacts(fresh);
    if ($("session-roster") && $("session-roster").classList.contains("is-open")) fillRoster(fresh);
  }
}

function fillSessionFacts(record) {
  const date = $("session-date");
  if (!date) return;
  date.textContent = sessionDateLong(record.started);
  const number = $("session-no");
  if (number) number.textContent = String(sessionNumber(record.id));
  const location = $("session-location");
  if (location) location.textContent = record.place || state.settings.defaultPlace || "Not set";
  $("session-started").textContent = sessionClockTime(record.started);
  $("session-ended").textContent = record.live || !record.ended ? "-" : sessionClockTime(record.ended);
  $("session-duration").textContent = sessionDurationText(record);
  const sessionLabel = String(sessionNumber(record.id));
  const taxNode = $("session-tax");
  const expenseNode = $("session-expenses");
  if (taxNode) taxNode.textContent = `${formatAmount(taxForSession(sessionLabel).toString())} ₲`;
  if (expenseNode) {
    const spent = spends.filter((item) => String(item.session || "") === sessionLabel)
      .reduce((sum, item) => sum + looseBig(item.amount), 0n);
    expenseNode.textContent = `${formatAmount(spent.toString())} ₲`;
  }
  $("attended-count").textContent = String(rollCallIds(record.present).length);
  const pen = $("session-edit");
  if (pen) {
    pen.hidden = false;
    pen.classList.toggle("is-on", sessionPlaceEdit);
  }
  const box = $("session-edit-box");
  if (box) box.hidden = !sessionPlaceEdit;
  const placeInput = $("session-place-edit");
  if (placeInput && document.activeElement !== placeInput) {
    placeInput.value = record.place || state.settings.defaultPlace || "";
  }
}

function sessionRollIds(record) {
  const ids = [];
  const push = (id) => {
    if (id && !ids.includes(id)) ids.push(id);
  };
  (record.present || []).forEach(push);
  (record.absent || []).forEach(push);
  state.accounts.forEach((account) => {
    if (!skippedAttendance(account.id)) push(account.id);
  });
  return rollCallIds(ids).filter((id) => !skippedAttendance(id) || (record.present || []).includes(id) || (record.absent || []).includes(id));
}

function fillSessionEdit(record) {
  const list = $("session-edit-rows");
  if (!list) return;
  list.replaceChildren();
  richestIds(sessionRollIds(record), record).forEach((id) => {
    const name = personName(id, record);
    if (!name) return;
    const row = document.createElement("div");
    row.className = "attend-row";
    const label = document.createElement("span");
    label.className = "acct-name";
    const account = state.accounts.find((item) => item.id === id);
    if (account) paintAccountName(label, account, "", false);
    else label.textContent = name;
    const absentOn = (record.absent || []).includes(id);
    row.append(label, attendSwitch(!absentOn, false, name, (kind) => setSessionMark(record.id, id, kind)));
    if (absentOn) {
      row.append(reasonField((record.reasons && record.reasons[id]) || "", (text) => {
        if (!record.reasons) record.reasons = {};
        if (text) record.reasons[id] = text;
        else delete record.reasons[id];
        if (sessionLive && sessionLive.id === record.id) saveSession();
        else saveSessions();
      }));
    }
    list.append(row);
  });
}

function rosterLine(id, record, kind) {
  const name = personName(id, record);
  if (!name) return null;
  const li = document.createElement("li");
  const mark = document.createElement("span");
  mark.className = `sq ${kind}`;
  mark.setAttribute("aria-hidden", "true");
  const text = document.createElement("span");
  text.className = "roster-text";
  const who = document.createElement("span");
  who.className = "roster-who";
  const account = state.accounts.find((item) => item.id === id);
  if (account) {
    const photo = accountPhotoNode(account, "roster-photo");
    if (photo) who.append(photo);
    who.append(document.createTextNode(name));
    if (isBirthdayToday(account)) who.insertAdjacentHTML("beforeend", cakeMarkup());
  } else who.textContent = name;
  text.append(who);
  if (kind === "absent") {
    const reason = String((record.reasons && record.reasons[id]) || "").trim();
    if (reason) {
      const note = document.createElement("span");
      note.className = "roster-reason";
      note.textContent = reason;
      text.append(note);
    }
  }
  li.append(mark, text);
  return li;
}


function fillRoster(record) {
  const list = $("see-roster");
  const empty = $("see-roster-empty");
  const title = $("roster-title");
  const pen = $("roster-edit");
  if (!list || !empty) return;
  const live = Boolean(record && record.live && sessionLive && sessionLive.id === record.id);
  if (!live) rosterEdit = false;
  if (title) title.textContent = "Accounts present";
  if (pen) {
    pen.hidden = !live;
    pen.classList.toggle("is-on", rosterEdit);
  }
  list.replaceChildren();
  richestIds(sessionRollIds(record), record).forEach((id) => {
    const name = personName(id, record);
    if (!name) return;
    const row = document.createElement("div");
    row.className = "attend-row";
    const label = document.createElement("span");
    label.className = "acct-name";
    const account = state.accounts.find((item) => item.id === id);
    if (account) paintAccountName(label, account, "", false);
    else label.textContent = name;
    const absentOn = (record.absent || []).includes(id);
    const presentOn = (record.present || []).includes(id) || !absentOn;
    row.append(label, attendSwitch(presentOn && !absentOn, !rosterEdit, name, (kind) => setSessionMark(record.id, id, kind)));
    if (absentOn) {
      const reason = String((record.reasons && record.reasons[id]) || "").trim();
      if (rosterEdit) {
        row.append(reasonField(reason, (text) => {
          const stored = sessionSource(record.id) || record;
          if (!stored.reasons) stored.reasons = {};
          if (text) stored.reasons[id] = text;
          else delete stored.reasons[id];
          if (sessionLive && sessionLive.id === record.id) saveSession();
          else saveSessions();
        }));
      } else if (reason) {
        const note = document.createElement("span");
        note.className = "roster-reason";
        note.textContent = reason;
        row.append(note);
      }
    }
    list.append(row);
  });
  empty.hidden = list.childElementCount > 0;
  empty.textContent = "No accounts are on this role call.";
}

function fillSessionBooks(id) {
  const record = sessionById(id);
  const box = $("session-book-rows");
  if (!record || !box) return;
  box.replaceChildren();
  const rows = bookRows(record);
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No balances were recorded.";
    box.append(empty);
    return;
  }
  rows.forEach((row) => {
    const line = document.createElement("div");
    line.className = "acct";
    if (row.diff > 0n) line.classList.add("is-gain");
    else if (row.diff < 0n) line.classList.add("is-loss");
    const name = document.createElement("span");
    name.className = "acct-name";
    const account = personAccount(row.id, row.name);
    if (account) paintAccountName(name, account);
    else name.textContent = row.name;
    const type = document.createElement("span");
    type.className = "acct-type";
    type.textContent = account ? account.type : "";
    const short = document.createElement("span");
    short.className = "bal-short";
    if (row.diff === 0n) {
      short.textContent = "–";
      line.append(name, type, short);
    } else {
      const shown = row.diff > 0n ? row.diff : -row.diff;
      short.textContent = `${formatAmount(shown.toString())} ₲`;
      const full = document.createElement("span");
      full.className = "bal-full";
      full.textContent = `${formatFull(shown.toString())} GZBT`;
      line.append(name, type, short, full);
    }
    box.append(line);
  });
}

function fillSessionView(id) {
  const record = sessionById(id);
  if (!record) {
    closeSessionSides();
    return;
  }
  if (viewingSession !== id) {
    attendEdit = false;
    rosterEdit = false;
    sessionPlaceEdit = false;
  }
  viewingSession = id;
  const live = Boolean(sessionLive && sessionLive.id === id);
  $("session-view-title").textContent = live
    ? `Session ${sessionNumber(id)} (Active)`
    : `Session ${sessionNumber(id)}`;
  $("end-session").hidden = !record.live;
  const exchangesGo = $("session-exchanges-go");
  if (exchangesGo) {
    const none = sessionExchanges(record).length === 0;
    exchangesGo.disabled = none;
    exchangesGo.setAttribute("aria-disabled", none ? "true" : "false");
  }
  fillSessionFacts(record);
  paintSessionClock();
}

function paintOpenSession() {
  const page = $("session-view");
  if (!page || !page.classList.contains("is-open") || !viewingSession) return;
  fillSessionView(viewingSession);
  if ($("session-books").classList.contains("is-open")) fillSessionBooks(viewingSession);
}

function openSessionView(id) {
  if (!sessionById(id)) return;
  closeArchives();
  setSide("session-attend", false);
  setSide("session-books", false);
  fillSessionView(id);
  setSide("session-view", true);
}

function openSessionBooks() {
  if (!viewingSession) return;
  fillSessionBooks(viewingSession);
  setSide("session-books", true);
}

function deleteSession(id) {
  rememberGoneSession(id);
  if (sessionLive && sessionLive.id === id) {
    sessionLive = null;
    interest.mark = 0;
    saveSession();
    saveInterest();
    paintInterest();
  }
  const index = sessions.findIndex((item) => item.id === id);
  if (index >= 0) sessions.splice(index, 1);
  saveSessions();
  if (viewingSession === id) closeSessionSides();
  paintSessions();
}

function startSession() {
  const asked = state.accounts.filter((account) => !skippedAttendance(account.id));
  if (sessionLive || !asked.length) return;
  const present = [];
  const absent = [];
  asked.forEach((account) => {
    if (attendMarks.get(account.id) === "absent") absent.push(account.id);
    else present.push(account.id);
  });
  const reasons = {};
  attendReasons.forEach((text, id) => {
    if (absent.includes(id) && text) reasons[id] = text;
  });
  sessionLive = { id: uid(), no: nextSessionNo(), started: Date.now(), opening: snapshotBooks(), present, absent, reasons };
  saveSession();
  if (interest.joined) {
    interest.mark = Date.now();
    saveInterest();
  }
  setSide("session-attend", false);
  paintSessions();
  paintInterest();
  playSessionBell(true);
}

function closeEndSessionSheet() {
  const sheet = $("end-session-sheet");
  if (sheet) sheet.hidden = true;
  const earlier = $("end-earlier-box");
  if (earlier) earlier.hidden = true;
  const err = $("end-session-error");
  if (err) err.textContent = "";
}

function openEndSessionSheet() {
  if (!sessionLive) return;
  const earlier = $("end-earlier-box");
  if (earlier) earlier.hidden = true;
  const err = $("end-session-error");
  if (err) err.textContent = "";
  const input = $("end-session-time");
  if (input) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    input.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }
  const sheet = $("end-session-sheet");
  if (sheet) sheet.hidden = false;
}

function endSessionAt(endedAt) {
  if (!sessionLive) return;
  const id = sessionLive.id;
  const started = Number(sessionLive.started) || Date.now();
  let ended = Number(endedAt) || Date.now();
  if (!Number.isFinite(ended) || ended < started) ended = Date.now();
  if (ended > Date.now()) ended = Date.now();
  catchInterest();
  sessions.unshift({
    id,
    no: Number(sessionLive.no) > 0 ? Number(sessionLive.no) : nextSessionNo(),
    started,
    ended,
    opening: sessionLive.opening,
    closing: snapshotBooks(),
    present: sessionLive.present || [],
    absent: sessionLive.absent || [],
    reasons: cleanReasons(sessionLive.reasons),
    place: String(sessionLive.place || "").slice(0, 40),
    photos: Array.isArray(sessionLive.photos) ? sessionLive.photos.slice(0, 8) : [],
    late: Array.isArray(sessionLive.late) ? sessionLive.late.slice(0, 40) : [],
    leftEarly: Array.isArray(sessionLive.leftEarly) ? sessionLive.leftEarly.slice(0, 40) : [],
  });
  sessions.splice(40);
  sessionLive = null;
  sessionWarnFor = "";
  interest.mark = 0;
  saveSessions();
  saveSession();
  saveInterest();
  paintSessions();
  paintInterest();
  publishLedger([]).catch(() => {});
  closeEndSessionSheet();
  playSessionBell(false);
  if (viewingSession === id) openSessionView(id);
}

function endSession() {
  endSessionAt(Date.now());
}

function endSessionEarlier() {
  if (!sessionLive) return;
  const input = $("end-session-time");
  const err = $("end-session-error");
  const raw = input ? String(input.value || "") : "";
  const match = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) {
    if (err) err.textContent = "Pick an ending time.";
    return;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    if (err) err.textContent = "That time is not valid.";
    return;
  }
  const started = new Date(Number(sessionLive.started) || Date.now());
  const ended = new Date(started);
  ended.setHours(hour, minute, 0, 0);
  if (ended.getTime() < started.getTime()) ended.setDate(ended.getDate() + 1);
  if (ended.getTime() > Date.now()) {
    if (err) err.textContent = "Ending time cannot be in the future.";
    return;
  }
  if (ended.getTime() < started.getTime()) {
    if (err) err.textContent = "Ending time must be after the session started.";
    return;
  }
  endSessionAt(ended.getTime());
}

function paintInterest() {
  const fill = $("interest-fill");
  const clock = $("interest-clock");
  const note = $("interest-state");
  if (!fill || !clock || !note) return;
  const left = Math.max(0, interest.left);
  fill.style.width = `${(left / INTEREST_MS) * 100}%`;
  clock.textContent = formatHours(left);
  note.textContent = interest.joined && sessionLive ? "Counting down" : "Paused until a session is on";
}

function renderInterestRows() {
  const rows = $("interest-rows");
  if (!rows) return;
  const skip = new Set(state.settings.skipInterest || []);
  rows.replaceChildren();
  state.accounts.forEach((account) => {
    const row = document.createElement("div");
    row.className = "interest-row";
    const name = document.createElement("span");
    name.className = "acct-name";
    paintAccountName(name, account);
    const due = document.createElement("span");
    if (skip.has(account.id)) due.textContent = "Skipped";
    else if (account.id === state.settings.interestAccountId) due.textContent = "Pays interest";
    else due.textContent = `${formatAmount(interestGain(account.bal))} ₲`;
    row.append(name, due);
    rows.append(row);
  });
  paintInterest();
}

function openInterest() {
  if (!interest.joined) {
    interest.joined = true;
    interest.left = INTEREST_MS;
    interest.mark = sessionLive ? Date.now() : 0;
    saveInterest();
  }
  const page = $("interest");
  page.classList.add("is-open");
  page.setAttribute("aria-hidden", "false");
  renderInterestRows();
}

function closeInterest() {
  const page = $("interest");
  page.classList.remove("is-open");
  page.setAttribute("aria-hidden", "true");
}

function payInterestNow() {
  const result = settleInterest();
  if (result === "paid" || result === "none") {
    interest.left = INTEREST_MS;
    interest.mark = sessionLive ? Date.now() : 0;
    saveInterest();
    renderInterestRows();
  }
  const notes = {
    paid: "Interest paid",
    none: "No interest was due",
    missing: "Choose the account that pays interest in Settings.",
    short: "The interest account does not have enough gizbits.",
  };
  toast(notes[result] || "Interest was not paid");
}

function saveAssets() {
  localStorage.setItem(LISTED, JSON.stringify(assets.slice(0, 40)));
}

function saveAssetBuys() {
  localStorage.setItem(ASSET_BUYS, JSON.stringify(assetBuys.slice(0, 40)));
}

function publishAssets() {
  return publish("Assets listed", {
    v: 1,
    kind: "assets",
    items: assets.map((item) => ({
      id: item.id,
      name: item.name,
      note: item.note,
      price: item.claimed ? (item.paid || item.price) : item.price,
      claimed: Boolean(item.claimed),
      owner: item.owner || "",
      paid: item.paid || "",
      ts: item.ts || 0,
      photos: cleanOrderPhotos(item.photos),
    })),
    ts: Date.now(),
  }).catch(() => {});
}

function readBillion(value) {
  const amount = parseAmount(value);
  if (amount == null) return "";
  const floored = floorBillion(amount);
  return floored > 0n ? floored.toString() : "";
}

function readAssetPrice(value) {
  const raw = String(value ?? "").replace(/[,\s]/g, "");
  if (!raw) return null;
  if (/^0+$/.test(raw)) return "0";
  const amount = moneyText(raw, false);
  if (amount == null) return null;
  if (BigInt(amount) < BILLION) return "";
  return floorBillion(amount).toString();
}

function listAsset(event) {
  event.preventDefault();
  const error = $("asset-error");
  error.textContent = "";
  const name = $("asset-name").value.trim().slice(0, 40);
  const note = $("asset-note").value.trim().slice(0, 200);
  const price = readAssetPrice($("asset-price").value);
  if (!name) {
    error.textContent = "Enter the asset name.";
    return;
  }
  if (price == null) {
    error.textContent = "Enter 0 gizbits or at least 1 billion.";
    return;
  }
  if (price === "") {
    error.textContent = "Enter 0 gizbits or at least 1 billion.";
    return;
  }
  assets.unshift({ id: uid(), name, note, price, ts: Date.now(), photos: cleanOrderPhotos(assetPhotos) });
  assets.splice(40);
  saveAssets();
  renderGovernment();
  publishAssets();
  setSide("asset-sheet", false);
  $("asset-form").reset();
  assetPhotos = [];
  renderAssetPhotoList("asset-photo-list", assetPhotos, true, "asset");
  toast("Asset listed");
}

function takeAssetBuy(body) {
  if (!body || typeof body.id !== "string" || !remember(body.id)) return;
  const account = state.accounts.find((item) => item.id === body.accountId);
  const asset = assets.find((item) => item.id === body.assetId);
  if (!account || body.ph !== account.ph || !asset || asset.claimed) {
    publishReject(body.id, !account ? "That account was removed." : !asset ? "That asset is no longer listed." : asset && asset.claimed ? "That asset is already claimed." : "The password did not match.");
    return;
  }
  assetBuys.unshift({
    id: body.id,
    assetId: asset.id,
    assetName: asset.name,
    assetNote: asset.note,
    amount: asset.price,
    accountId: account.id,
    name: account.name,
    status: "pending",
    ts: Date.now(),
  });
  assetBuys.splice(40);
  saveAssetBuys();
  renderRequests();
  showIncoming(`${account.name} wants to own ${asset.name}. Tap to open it.`);
  showSystemNote(body.id, `Asset request from ${account.name}`, asset.name);
}

let assetBuyId = "";

function openAssetBuy(id) {
  const buy = assetBuys.find((item) => item.id === id && item.status === "pending");
  if (!buy) return;
  assetBuyId = id;
  $("asset-buy-title").textContent = buy.assetName;
  $("asset-buy-note").textContent = buy.assetNote || "";
  $("asset-buy-who").textContent = `${buy.name} wants to own this.`;
  $("asset-buy-amount").value = formatFull(buy.amount);
  $("asset-buy-error").textContent = "";
  $("asset-buy").hidden = false;
}

function closeAssetBuy() {
  assetBuyId = "";
  $("asset-buy").hidden = true;
}

function confirmAssetBuy() {
  const buy = assetBuys.find((item) => item.id === assetBuyId && item.status === "pending");
  const error = $("asset-buy-error");
  if (!buy) return;
  error.textContent = "";
  const amount = readBillion($("asset-buy-amount").value);
  if (!amount) {
    error.textContent = "Enter at least 1 billion gizbits.";
    return;
  }
  const buyer = state.accounts.find((item) => item.id === buy.accountId);
  const sink = state.accounts.find((item) => item.id === state.settings.taxAccountId);
  const asset = assets.find((item) => item.id === buy.assetId);
  if (!buyer) {
    error.textContent = "That account is no longer on this phone.";
    return;
  }
  if (!asset) {
    error.textContent = "That asset is no longer listed.";
    return;
  }
  if (!sink) {
    error.textContent = "Set the account that receives tax payments in Settings.";
    return;
  }
  if (sink.id === buyer.id) {
    error.textContent = "Choose a different account for tax payments.";
    return;
  }
  const want = BigInt(amount);
  const available = BigInt(buyer.bal);
  const pay = available < want ? available : want;
  if (pay > 0n) {
    const nextSink = BigInt(sink.bal) + pay;
    if (nextSink > MAX) {
      error.textContent = "That tax account cannot hold that much.";
      return;
    }
    buyer.bal = (available - pay).toString();
    sink.bal = nextSink.toString();
  }
  asset.claimed = true;
  asset.owner = buyer.name;
  asset.ownerId = buyer.id;
  asset.paid = amount;
  asset.soldAt = Date.now();
  buy.amount = amount;
  buy.status = "done";
  saveAccounts();
  saveAssets();
  saveAssetBuys();
  requests.unshift({
    id: buy.id,
    accountId: buyer.id,
    name: buyer.name,
    op: "transfer",
    amount,
    status: pay < want ? "pending-debt" : "done",
    applied: pay.toString(),
    toId: sink.id,
    toName: sink.name,
    note: asset.name,
    ts: Date.now(),
  });
  requests.splice(REQUEST_KEEP);
  saveRequests();
  render();
  closeAssetBuy();
  clearNotification(buy.id);
  publishLedger([buy.id]).catch(() => setStatus("Saved on this phone. The terminal will catch up when the connection is back."));
  publishAssets();
  toast("Asset sold");
}

function denyAssetBuy() {
  const buy = assetBuys.find((item) => item.id === assetBuyId && item.status === "pending");
  if (!buy) return;
  buy.status = "denied";
  saveAssetBuys();
  publishReject(buy.id, "The asset request was refused.");
  closeAssetBuy();
  clearNotification(buy.id);
  toast("Asset refused");
}

function saveLoans() {
  localStorage.setItem(LOANS, JSON.stringify(loans.slice(0, 40)));
}

function fillLoanAccount() {
  fillRole("loan-account", state.settings.loanAccountId, "loanAccountId");
}

function cleanLoan(item) {
  if (!item || typeof item.id !== "string") return null;
  const amount = moneyText(item.amount, false);
  if (!amount) return null;
  const status = item.status === "review" || item.status === "active" || item.status === "paid"
    ? item.status
    : item.repaid ? "paid" : "active";
  const count = String(item.count ?? "").replace(/\D/g, "");
  return {
    id: item.id,
    accountId: typeof item.accountId === "string" ? item.accountId : "",
    name: String(item.name || "Account").slice(0, 40),
    amount,
    rate: percentText(item.rate, "0"),
    count: count || (status === "active" ? "1" : "0"),
    billed: Math.max(0, Number(item.billed) || 0),
    paid: moneyText(item.paid, false) || "0",
    due: moneyText(item.due, false) || "0",
    status,
    ts: Number(item.ts) || 0,
  };
}

function loanTotal(loan) {
  const principal = BigInt(loan.amount || "0");
  const rate = BigInt(loan.rate || "0");
  return principal + (principal * rate) / 100n;
}

function loanBand(amount) {
  const value = BigInt(amount);
  return (state.settings.loanBands || []).find((band) => value >= BigInt(band.min) && value <= BigInt(band.max)) || null;
}

function publishLoans() {
  const rows = loans.slice(0, 20).map((loan) => ({
    id: loan.id,
    accountId: loan.accountId,
    name: loan.name,
    amount: loan.amount,
    rate: loan.rate,
    count: loan.count,
    billed: loan.billed,
    paid: loan.paid,
    due: loan.due,
    status: loan.status,
    ts: loan.ts,
  }));
  publish("Loans", { v: 1, kind: "loans", loans: rows, ts: Date.now() }).catch(() => {});
}

function billLoans() {
  let changed = false;
  loans.forEach((loan) => {
    if (loan.status !== "active") return;
    const count = Number(loan.count) || 0;
    if (loan.billed >= count) return;
    const total = loanTotal(loan);
    const paid = BigInt(loan.paid || "0");
    const due = BigInt(loan.due || "0");
    const outstanding = total > paid ? total - paid : 0n;
    const unbilled = outstanding > due ? outstanding - due : 0n;
    if (unbilled <= 0n) return;
    const left = count - loan.billed;
    const installment = left <= 1 ? unbilled : unbilled / BigInt(left);
    if (installment <= 0n) return;
    loan.due = (due + installment).toString();
    loan.billed += 1;
    changed = true;
  });
  if (!changed) return;
  saveLoans();
  renderLoans();
  publishLoans();
}

function renderLoans() {
  if (loans.some((item) => !item || !item.status)) {
    const cleaned = loans.map(cleanLoan).filter(Boolean);
    loans.splice(0, loans.length, ...cleaned);
    saveLoans();
  }
  const list = $("loan-list");
  const note = $("loan-out");
  if (!list) return;
  const open = loans.filter((item) => item.status === "active");
  const owed = open.reduce((sum, item) => {
    const left = loanTotal(item) - BigInt(item.paid || "0");
    return sum + (left > 0n ? left : 0n);
  }, 0n);
  if (note) note.textContent = owed > 0n ? `${formatAmount(owed.toString())} ₲ is still to be paid back.` : "Nothing is out on loan.";
  list.replaceChildren();
  loans.forEach((item) => {
    const card = document.createElement("article");
    card.className = "loan-card";
    const title = document.createElement("p");
    title.className = "loan-title";
    const loanText = item.status === "review"
      ? `${item.name} asked for ${formatAmount(item.amount)} ₲`
      : item.status === "paid"
        ? `${item.name} paid off ${formatAmount(item.amount)} ₲`
        : `${item.name} owes ${formatAmount((loanTotal(item) - BigInt(item.paid || "0")).toString())} ₲`;
    paintPersonLine(title, personAccount(item.accountId, item.name), loanText);
    card.append(title);
    if (item.status === "review") {
      const field = document.createElement("label");
      field.className = "field";
      const span = document.createElement("span");
      span.textContent = "Amount to approve (₲)";
      const input = document.createElement("input");
      input.inputMode = "numeric";
      input.autocomplete = "off";
      input.value = groupDigits(item.amount);
      input.addEventListener("input", () => placeGroupedCaret(input));
      field.append(span, input);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn slim";
      button.textContent = "Approve";
      button.addEventListener("click", () => approveLoan(item.id, input.value));
      card.append(field, button);
    } else if (item.status === "active") {
      const total = loanTotal(item);
      const paid = BigInt(item.paid || "0");
      const ratio = total > 0n ? Number((paid * 10000n) / total) / 100 : 0;
      const bar = document.createElement("div");
      bar.className = "loan-bar";
      const fill = document.createElement("span");
      fill.style.width = `${Math.max(0, Math.min(100, ratio))}%`;
      bar.append(fill);
      const meta = document.createElement("p");
      meta.className = "quiet";
      meta.textContent = `${formatAmount(paid.toString())} ₲ paid of ${formatAmount(total.toString())} ₲ · ${item.rate}% · bill ${formatAmount(item.due)} ₲ · ${item.billed} of ${item.count}`;
      card.append(bar, meta);
    }
    list.append(card);
  });
}

function fillLoanFormula() {
  const box = $("loan-bands");
  if (!box || box.querySelector("input:focus")) return;
  box.replaceChildren();
  state.settings.loanBands.forEach((band) => {
    const row = document.createElement("div");
    row.className = "loan-band";
    ["min", "max", "rate", "count"].forEach((key) => {
      const input = document.createElement("input");
      input.dataset.band = key;
      input.inputMode = "numeric";
      input.autocomplete = "off";
      input.value = key === "rate" || key === "count" ? band[key] : groupDigits(band[key]);
      if (key === "min" || key === "max") input.addEventListener("input", () => placeGroupedCaret(input));
      row.append(input);
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn slim";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => row.remove());
    row.append(remove);
    box.append(row);
  });
}

function saveLoanFormula() {
  const error = $("loan-error");
  const rows = [...document.querySelectorAll("#loan-bands .loan-band")].map((row) => ({
    min: parseAmount(row.querySelector("[data-band=min]").value),
    max: parseAmount(row.querySelector("[data-band=max]").value),
    rate: row.querySelector("[data-band=rate]").value,
    count: row.querySelector("[data-band=count]").value,
  }));
  const bands = normalizeLoanBands(rows);
  const valid = rows.length && rows.every((row) => row.min && row.max) && bands.length === rows.length;
  if (!valid) {
    if (error) error.textContent = "Each range needs a minimum, a maximum, a rate, and a payment count.";
    return;
  }
  state.settings = { ...state.settings, loanBands: bands };
  saveAccounts();
  if (error) error.textContent = "";
  publishLedger([]).catch(() => {});
  toast("Loan formula saved");
}

function approveLoan(id, raw) {
  const error = $("loan-error");
  if (error) error.textContent = "";
  const loan = loans.find((item) => item.id === id && item.status === "review");
  const lender = state.accounts.find((item) => item.id === state.settings.loanAccountId);
  const borrower = loan && state.accounts.find((item) => item.id === loan.accountId);
  const amount = readBillion(raw);
  if (!loan || !borrower) {
    if (error) error.textContent = "That application is no longer here.";
    return;
  }
  if (!lender) {
    if (error) error.textContent = "Choose the account that pays loans in Settings.";
    return;
  }
  if (!amount) {
    if (error) error.textContent = "Enter the amount to approve.";
    return;
  }
  const band = loanBand(amount);
  if (!band) {
    if (error) error.textContent = "That amount is outside the loan ranges.";
    return;
  }
  if (BigInt(lender.bal) < BigInt(amount)) {
    if (error) error.textContent = "The loan account does not have enough gizbits.";
    return;
  }
  const next = BigInt(borrower.bal) + BigInt(amount);
  if (next > MAX) {
    if (error) error.textContent = "That account cannot hold that much.";
    return;
  }
  lender.bal = (BigInt(lender.bal) - BigInt(amount)).toString();
  borrower.bal = next.toString();
  loan.amount = amount;
  loan.rate = band.rate;
  loan.count = band.count;
  loan.billed = 0;
  loan.paid = "0";
  loan.due = "0";
  loan.status = "active";
  requests.unshift({
    id: `${loan.id}-loan`,
    accountId: lender.id,
    name: lender.name,
    op: "transfer",
    amount,
    status: "done",
    applied: amount,
    toId: borrower.id,
    toName: borrower.name,
    memo: "Loan",
    ts: Date.now(),
  });
  requests.splice(REQUEST_KEEP);
  saveAccounts();
  saveRequests();
  saveLoans();
  render();
  publishLedger([]).catch(() => {});
  publishLoans();
  showBanner(`${borrower.name} was approved for a loan`, "");
}

function takeLoanApply(body) {
  if (!body || !body.id || !remember(body.id)) return;
  publishReject(body.id, "Loans are no longer available.");
  return;
  const account = state.accounts.find((item) => item.id === body.accountId);
  const amount = moneyText(body.amount, false);
  if (!account || body.ph !== account.ph || !amount) {
    publishReject(body.id, "The loan application was not accepted.");
    return;
  }
  if (loans.some((item) => item.accountId === account.id && item.status !== "paid")) {
    publishReject(body.id, "That account already has a loan.");
    return;
  }
  loans.unshift(cleanLoan({
    id: body.id,
    accountId: account.id,
    name: account.name,
    amount: floorBillion(BigInt(amount)).toString(),
    status: "review",
    ts: Date.now(),
  }));
  loans.splice(40);
  saveLoans();
  renderLoans();
  publishLoans();
  showBanner(`${account.name} applied for a loan`, "");
}

function takeLoanPay(body) {
  if (!body || !body.id || !remember(body.id)) return;
  publishReject(body.id, "Loans are no longer available.");
  return;
  const loan = loans.find((item) => item.id === body.loanId && item.status === "active");
  const borrower = loan && state.accounts.find((item) => item.id === loan.accountId);
  const lender = state.accounts.find((item) => item.id === state.settings.loanAccountId);
  const amount = moneyText(body.amount, false);
  if (!loan || !borrower || !lender || body.ph !== borrower.ph || body.accountId !== borrower.id || !amount) {
    publishReject(body.id, "The loan payment was not accepted.");
    return;
  }
  const pay = floorBillion(BigInt(amount));
  const total = loanTotal(loan);
  const paid = BigInt(loan.paid || "0");
  const due = BigInt(loan.due || "0");
  const outstanding = total > paid ? total - paid : 0n;
  if (pay <= 0n || pay > outstanding || (due > 0n && pay < due)) {
    publishReject(body.id, due > 0n ? "Pay at least the bill that is due." : "That payment does not match the loan.");
    return;
  }
  if (BigInt(borrower.bal) < pay) {
    publishReject(body.id, "That account does not have enough gizbits.");
    return;
  }
  const next = BigInt(lender.bal) + pay;
  if (next > MAX) {
    publishReject(body.id, "The loan account cannot hold that much.");
    return;
  }
  borrower.bal = (BigInt(borrower.bal) - pay).toString();
  lender.bal = next.toString();
  loan.paid = (paid + pay).toString();
  loan.due = "0";
  if (BigInt(loan.paid) >= total) loan.status = "paid";
  requests.unshift({
    id: body.id,
    accountId: borrower.id,
    name: borrower.name,
    op: "transfer",
    amount: pay.toString(),
    status: "done",
    applied: pay.toString(),
    toId: lender.id,
    toName: lender.name,
    memo: "Loan repayment",
    ts: Date.now(),
  });
  requests.splice(REQUEST_KEEP);
  saveAccounts();
  saveRequests();
  saveLoans();
  render();
  publishLedger([body.id]).catch(() => {});
  publishLoans();
}

function saveContracts() {
  localStorage.setItem(CONTRACTS, JSON.stringify(contracts.slice(0, 40)));
}

function contractChoices() {
  return [{ value: "", label: "Select an account" }].concat(
    state.accounts.map((account) => ({ value: account.id, label: account.name })),
  );
}

function renderContracts() {
  const from = $("contract-from");
  const to = $("contract-to");
  if (from) mountPicker(from, contractChoices(), from.dataset.value || "");
  if (to) mountPicker(to, contractChoices(), to.dataset.value || "");
  const list = $("contract-list");
  const note = $("contract-note");
  if (!list) return;
  const open = contracts.filter((item) => !item.paid);
  if (note) note.textContent = open.length ? `${open.length} still open.` : "No contracts between accounts yet.";
  list.replaceChildren();
  contracts.forEach((item) => {
    const card = document.createElement("article");
    card.className = "loan-card";
    const title = document.createElement("p");
    paintPersonLine(title, personAccount(item.fromId, item.fromName), item.paid
      ? `${item.title}: ${item.fromName} paid ${item.toName} ${formatAmount(item.amount)} ₲`
      : `${item.title}: ${item.fromName} owes ${item.toName} ${formatAmount(item.amount)} ₲`);
    card.append(title);
    if (!item.paid) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn slim";
      button.textContent = "Settle";
      button.addEventListener("click", () => settleContract(item.id));
      card.append(button);
    }
    list.append(card);
  });
}

function makeContract() {
  const error = $("contract-error");
  if (error) error.textContent = "";
  const from = state.accounts.find((item) => item.id === ($("contract-from").dataset.value || ""));
  const to = state.accounts.find((item) => item.id === ($("contract-to").dataset.value || ""));
  const amount = readBillion($("contract-amount").value);
  const title = $("contract-title").value.trim().slice(0, 40);
  if (!from || !to || from.id === to.id) {
    if (error) error.textContent = "Choose two different accounts.";
    return;
  }
  if (!amount) {
    if (error) error.textContent = "Enter at least 1 billion gizbits.";
    return;
  }
  if (!title) {
    if (error) error.textContent = "Name the contract.";
    return;
  }
  contracts.unshift({
    id: uid(),
    fromId: from.id,
    toId: to.id,
    fromName: from.name,
    toName: to.name,
    amount,
    title,
    paid: false,
    ts: Date.now(),
  });
  contracts.splice(40);
  saveContracts();
  $("contract-amount").value = "";
  $("contract-title").value = "";
  renderContracts();
  toast("Contract made");
}

function settleContract(id) {
  const item = contracts.find((row) => row.id === id && !row.paid);
  const error = $("contract-error");
  if (!item) return;
  const from = state.accounts.find((account) => account.id === item.fromId);
  const to = state.accounts.find((account) => account.id === item.toId);
  if (!from || !to) {
    if (error) error.textContent = "That account is no longer on this phone.";
    return;
  }
  if (BigInt(from.bal) < BigInt(item.amount)) {
    if (error) error.textContent = `${from.name} does not have enough gizbits.`;
    return;
  }
  const next = BigInt(to.bal) + BigInt(item.amount);
  if (next > MAX) {
    if (error) error.textContent = "That account cannot hold that much.";
    return;
  }
  from.bal = (BigInt(from.bal) - BigInt(item.amount)).toString();
  to.bal = next.toString();
  item.paid = true;
  item.fromName = from.name;
  item.toName = to.name;
  requests.unshift({
    id: `${item.id}-contract`,
    accountId: from.id,
    name: from.name,
    op: "transfer",
    amount: item.amount,
    status: "done",
    applied: item.amount,
    toId: to.id,
    toName: to.name,
    memo: "Contract",
    ts: Date.now(),
  });
  requests.splice(REQUEST_KEEP);
  saveAccounts();
  saveRequests();
  saveContracts();
  if (error) error.textContent = "";
  render();
  renderContracts();
  publishLedger([]).catch(() => {});
  toast("Contract settled");
}

function render() {
  if (dropOrphanCasinoRequests()) saveRequests();
  [
    renderRows, renderAccounts, renderActivity, renderRequests, renderGovernment,
    fillTaxAccount, fillGamingAccount,
    () => fillMarkRows(false), paintSessions, renderResort,
    paintTabBadges, sweepNotifications, renderNotes, checkLowBalanceSounds, checkBirthdays, checkBackupRemind,
  ].forEach((paint) => {
    try { paint(); } catch (err) { console.error(err); }
  });
}

function paintTabBadges() {
  const counts = {
    moves: requests.filter((item) => item.status === "pending").length
      + requests.filter((item) => item.status === "pending-debt" && !seenDebts.has(item.id)).length
      + assetBuys.filter((item) => item.status === "pending").length,
    government: taxes.filter((item) => item.status === "review").length
      + assetBuys.filter((item) => item.status === "pending").length
      + orders.filter((item) => BigInt(item.fine || "0") > BigInt(item.paidFine || "0")).length,
    resort: plays.filter((item) => item.status === "review").length,
  };
  document.querySelectorAll(".tabs button").forEach((button) => {
    const tab = button.dataset.tab;
    let badge = button.querySelector(".tab-badge");
    const count = counts[tab] || 0;
    if (!count) {
      if (badge) badge.remove();
      return;
    }
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "tab-badge";
      badge.setAttribute("aria-hidden", "true");
      button.append(badge);
    }
  });
  paintGovTabBadges();
}

function paintGovTabBadges() {
  const counts = {
    "gov-tab-taxes": taxes.filter((item) => item.status === "review").length,
    "gov-tab-assets": assetBuys.filter((item) => item.status === "pending").length,
    "gov-tab-order": orders.filter((item) => BigInt(item.fine || "0") > BigInt(item.paidFine || "0")).length,
  };
  Object.entries(counts).forEach(([id, count]) => {
    const button = $(id);
    if (!button) return;
    let badge = button.querySelector(".tab-badge");
    if (!count) {
      if (badge) badge.remove();
      return;
    }
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "tab-badge";
      badge.setAttribute("aria-hidden", "true");
      button.append(badge);
    }
  });
}

function setGovTheme(on) {
  const want = Boolean(on);
  const has = document.body.classList.contains("gov-theme");
  if (has === want) return;
  document.body.classList.add("theme-fading");
  document.body.classList.toggle("gov-theme", want);
  window.clearTimeout(setGovTheme.timer);
  setGovTheme.timer = window.setTimeout(() => {
    document.body.classList.remove("theme-fading");
  }, 320);
}

const PLACE_KEY = "gizbit-network-place";
const PLACE_SIDES = ["order-new", "law-edit", "spend-new", "tax-new", "set-presets", "set-taxes", "set-terms", "set-roles", "set-lock", "set-display", "set-connections", "set-backups"];
let placeReady = false;
let placeTimer = 0;

function currentPlaceTab() {
  const on = document.querySelector(".page.is-active");
  return on && on.id ? on.id : "balances";
}

function openPlaceSide() {
  return PLACE_SIDES.find((id) => $(id)?.classList.contains("is-open")) || "";
}

function readPlaceFields(side) {
  const fields = {};
  const root = side ? $(side) : null;
  if (!root) return fields;
  root.querySelectorAll("input, textarea, select").forEach((node) => {
    if (!node.id || node.type === "file" || node.type === "password" || node.type === "hidden") return;
    fields[node.id] = node.type === "checkbox" ? node.checked : node.value;
  });
  root.querySelectorAll(".picker[id]").forEach((node) => {
    fields[node.id] = node.dataset.value || "";
  });
  return fields;
}

function savePlace() {
  if (!placeReady) return;
  const side = openPlaceSide();
  const place = {
    tab: currentPlaceTab(),
    side,
    fields: readPlaceFields(side),
    orderCharges: side === "order-new" ? orderCharges.map((row) => ({ ...row })) : [],
    lawId: side === "law-edit" ? lawEditId : "",
  };
  try { localStorage.setItem(PLACE_KEY, JSON.stringify(place)); } catch { /* The open page still works if storage is full. */ }
}

function queuePlace() {
  if (!placeReady) return;
  clearTimeout(placeTimer);
  placeTimer = window.setTimeout(savePlace, 200);
}

function writePlaceFields(fields) {
  if (!fields || typeof fields !== "object") return;
  Object.keys(fields).forEach((id) => {
    const node = $(id);
    if (!node) return;
    if (node.classList.contains("picker")) {
      node.dataset.value = String(fields[id] || "");
      return;
    }
    if (node.type === "checkbox") node.checked = fields[id] === true;
    else if ("value" in node) node.value = String(fields[id] ?? "");
  });
}

function restorePlace() {
  let place = null;
  try { place = JSON.parse(localStorage.getItem(PLACE_KEY) || "null"); } catch { place = null; }
  placeReady = true;
  if (!place || typeof place !== "object") return;
  const tab = ["balances", "sessions", "moves", "government", "resort", "settings"].includes(place.tab) ? place.tab : "balances";
  showTab(tab);
  const side = PLACE_SIDES.includes(place.side) ? place.side : "";
  if (!side) return;
  if (side === "order-new") {
    openOrderForm("");
    if (Array.isArray(place.orderCharges)) orderCharges = place.orderCharges.filter((row) => row && row.name);
    writePlaceFields(place.fields);
    fillOrderAccountPicker();
    fillOrderChargePicker();
    fillOrderDegreePicker();
    renderOrderChargeList();
    paintOrderTotals();
    return;
  }
  if (side === "law-edit") {
    openLawEdit(place.lawId || "");
    writePlaceFields(place.fields);
    return;
  }
  if (side === "spend-new" && typeof openSpendForm === "function") openSpendForm("");
  else if (side.startsWith("set-") && typeof openSetting === "function") openSetting(side);
  else setSide(side, true);
  writePlaceFields(place.fields);
}

let shownTab = "";

function showTab(name) {
  const tab = name === "home" ? "balances" : name;
  if (shownTab && shownTab !== tab) resetTabFolds(shownTab);
  shownTab = tab;
  closePickers();
  buzz(14);
  document.querySelectorAll(".page").forEach((page) => {
    const on = page.id === tab;
    page.classList.toggle("is-active", on);
    page.hidden = !on;
    if (on) {
      page.classList.remove("page-enter");
      void page.offsetWidth;
      page.classList.add("page-enter");
    }
  });
  document.querySelectorAll(".tabs button").forEach((button) => {
    const on = button.dataset.tab === tab;
    button.classList.toggle("is-active", on);
    button.setAttribute("aria-selected", on ? "true" : "false");
  });
  const add = $("add-account");
  if (add) add.hidden = tab !== "balances";
  setGovTheme(tab === "government");
  if (tab !== "moves") {
    sessionExchangeReturn = "";
    accountExchangeReturn = "";
  }
  if (tab === "moves") {
    markDebtsSeen();
    paintExchangeSwitch();
    paintSessionExchangeReturn();
    paintAccountExchangeReturn();
    renderActivity();
  }
  if (tab === "settings") paintLastBackup();
  if (flagFocus) {
    flagFocus = "";
    renderRows();
  }
  paintFabs();
  paintLink();
  paintTabBadges();
  hideIdlePullSearches();
  if ($("main")) $("main").scrollTop = 0;
  queuePlace();
}

function openSheet() {
  $("account-error").textContent = "";
  $("sheet").hidden = false;
  $("acc-name").focus();
}

function closeSheet() {
  $("sheet").hidden = true;
}

function pairTopic() {
  try {
    const saved = localStorage.getItem(PAIR_KEY);
    if (saved && /^gizbit-net-[a-z0-9]{8,32}$/.test(saved)) return saved;
    localStorage.setItem(PAIR_KEY, TOPIC);
  } catch {
    /* Private mode still uses the baked-in pair. */
  }
  return TOPIC;
}

function sinceQuery() {
  try {
    const saved = JSON.parse(localStorage.getItem(CURSOR) || "");
    if (saved && typeof saved.id === "string" && saved.id) return saved.id;
    if (saved && Number.isFinite(saved.time)) return String(saved.time);
  } catch {
    /* First run reads the recent queue. */
  }
  return "12h";
}

function noteCursor(data) {
  if (!data || !data.id || !Number.isFinite(data.time)) return;
  localStorage.setItem(CURSOR, JSON.stringify({ id: data.id, time: data.time }));
}

async function messageText(data) {
  const text = typeof data?.message === "string" ? data.message : "";
  const url = data?.attachment && typeof data.attachment.url === "string" ? data.attachment.url : "";
  if (!url || !url.startsWith(`${NTFY}/`) || decode(text)) return text;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const body = await res.text();
        if (decode(body)) return body;
      }
    } catch {
      /* Try the attachment again before giving up. */
    }
    await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
  }
  return text;
}

const attachFails = new Map();
function attachmentPending(data, text) {
  const url = data?.attachment && typeof data.attachment.url === "string" ? data.attachment.url : "";
  if (!url || !url.startsWith(`${NTFY}/`) || decode(text)) return false;
  const key = String(data?.id || url);
  const n = (attachFails.get(key) || 0) + 1;
  attachFails.set(key, n);
  if (n >= 5) {
    attachFails.delete(key);
    return false;
  }
  return true;
}

function acceptLedgerRestore(body) {
  if (!body || !Array.isArray(body.accounts) || !body.accounts.length) return false;
  const rev = Number.isInteger(body.rev) ? body.rev : 0;
  // This phone is the source of truth once it has accounts. Taking a ledger from the link here
  // would let a second copy of the app (or a stranger on the old relay) overwrite real balances.
  if (state.accounts.length) return false;
  const next = body.accounts.map(sanitize).filter(Boolean);
  if (!next.length) return false;
  state.accounts = next;
  foldAccountPasswords().catch(() => {});
  if (body.settings) state.settings = normalizeSettings(body.settings);
  state.rev = Math.max(state.rev, rev || state.rev);
  localStorage.setItem(STORAGE, JSON.stringify({ rev: state.rev, accounts: state.accounts, settings: state.settings }));
  mirrorData();
  saveVaultSnapshot();
  if (typeof body.locked === "boolean") terminalLocked = body.locked;
  if (Array.isArray(body.requests) && body.requests.length) {
    body.requests.forEach((item) => {
      if (!item || typeof item.id !== "string" || requests.some((row) => row.id === item.id)) return;
      requests.unshift(item);
    });
    saveRequests();
  }
  if (Array.isArray(body.plays) && body.plays.length) {
    body.plays.forEach((item) => {
      if (!item || typeof item.id !== "string" || plays.some((row) => row.id === item.id)) return;
      plays.unshift(item);
    });
    localStorage.setItem(PLAYS, JSON.stringify(plays.slice(0, 40)));
  }
  paintLock();
  render();
  toast("Accounts restored");
  return true;
}

let lastLedgerAsk = 0;
function askLedgerRestore() {
  if (state.accounts.length) return;
  if (Date.now() - lastLedgerAsk < 15000) return;
  lastLedgerAsk = Date.now();
  publish("Need accounts", { v: 1, kind: "ledger-ask", id: uid(), ts: Date.now() }).catch(() => {});
}

async function handleMessage(data, bucket) {
  if (data.event && data.event !== "message") {
    noteCursor(data);
    return;
  }
  const text = await messageText(data);
  const body = decode(text);
  if (!body || body.v !== 1) {
    // A tax return can arrive as an attachment. Leave the cursor until it can be read.
    if (!attachmentPending(data, text)) noteCursor(data);
    return;
  }
  noteCursor(data);
  if (data && data.from && (state.settings.kickedDevices || []).includes(data.from)) return;
  if (body.kind === "ledger" || body.kind === "ledger-restore") {
    if (acceptLedgerRestore(body)) bucket.restored = true;
    return;
  }
  if (body.kind === "ledger-ask") return;
  if (body.kind === "history-ask") {
    publishOlderHistory(body).catch(() => {});
    return;
  }
  if (["ping", "request", "gaming", "transfer", "tax", "tax-delete", "tax-clear", "password", "asset-buy", "note", "tx", "sign-report", "sign-report-seen", "login"].includes(body.kind)) {
    lastHear = Date.now();
    paintLink();
  }
  if (data && data.from) {
    if (body.kind === "ping") noteDevice(data.from, "Terminal", typeof body.accountId === "string" ? body.accountId : "");
    else noteDevice(data.from, "Terminal");
  }
  if (body.kind === "ping") {
    if (!state.accounts.length) return;
    const age = Number.isFinite(Number(data.age)) ? Number(data.age) : Math.max(0, Date.now() - Number(body.ts || 0));
    if (!body.id || age > 120000) return;
    if (!remember(`ping:${body.id}`)) return;
    bucket.ping = body.id;
    if (body.sync) bucket.sync = true;
    if (body.hello) bucket.hello = true;
    return;
  }
  if (body.kind === "cancel") {
    const item = requests.find((entry) => entry.id === body.id && entry.status === "pending");
    const account = state.accounts.find((entry) => entry.id === body.accountId);
    if (item && account && body.ph === account.ph && item.accountId === account.id) {
      item.status = "denied";
      item.applied = "";
      saveRequests();
      renderRequests();
      clearNotification(item.id);
      publishDecision(item);
      publishLedger([]).catch(() => {});
    }
    return;
  }
  if (body.kind === "request") {
    if (takeRequest(body)) bucket.requests = true;
    return;
  }
  if (body.kind === "gaming") {
    if (takeGaming(body)) bucket.requests = true;
    return;
  }
  if (body.kind === "transfer") {
    if (takeTransfer(body)) bucket.requests = true;
    return;
  }
  if (body.kind === "tax") {
    takeTax(body);
    return;
  }
  if (body.kind === "tax-delete") {
    takeTaxDelete(body);
    return;
  }
  if (body.kind === "tax-clear") {
    takeTaxClear(body);
    return;
  }
  if (body.kind === "counter-reply") {
    if (typeof takeCounterReply === "function") takeCounterReply(body);
    return;
  }
  if (body.kind === "photo") {
    if (typeof takeAccountPhoto === "function") takeAccountPhoto(body);
    return;
  }
  if (body.kind === "login") {
    const account = state.accounts.find((item) => item.id === body.accountId);
    if (account && body.ph === account.ph) {
      account.lastLogin = Date.now();
      saveAccounts();
      if (viewingAccountId === account.id) fillAccountPage(account.id);
    }
    return;
  }
  if (body.kind === "password") {
    takePassword(body).catch(() => {});
    return;
  }
  if (body.kind === "birthday") {
    takeBirthday(body);
    return;
  }
  if (body.kind === "sign-report" || body.kind === "sign-report-seen") return;
  if (body.kind === "asset-buy") {
    takeAssetBuy(body);
    return;
  }
  if (body.kind === "note") {
    takeNote(body);
    return;
  }
  if (body.kind === "loan-apply" || body.kind === "loan-pay") {
    if (body.id) publishReject(body.id, "Loans are no longer available.");
    return;
  }
  if (body.kind === "tx") {
    const id = takeTx(body);
    if (id) bucket.applied.push(id);
  }
}

function settleDebts(accountId) {
  const account = state.accounts.find((item) => item.id === accountId);
  if (!account) return false;
  let changed = false;
  const debts = requests
    .filter((item) => item.status === "pending-debt" && item.accountId === accountId)
    .sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));
  debts.forEach((item) => {
    const need = BigInt(item.amount || "0") - BigInt(item.applied || "0");
    if (need <= 0n) {
      item.status = "done";
      changed = true;
      return;
    }
    let available = BigInt(account.bal || "0");
    if (available <= 0n) return;
    const pay = available < need ? available : need;
    const to = item.toId ? state.accounts.find((row) => row.id === item.toId) : null;
    if (to) {
      const nextTo = BigInt(to.bal) + pay;
      if (nextTo > MAX) return;
      to.bal = nextTo.toString();
    }
    account.bal = (available - pay).toString();
    item.applied = (BigInt(item.applied || "0") + pay).toString();
    if (BigInt(item.applied) >= BigInt(item.amount || "0")) {
      item.status = item.op === "transfer" ? "sent" : "done";
    }
    changed = true;
  });
  if (changed) {
    saveAccounts();
    saveRequests();
  }
  return changed;
}

function creditAccount(account, amount) {
  const next = BigInt(account.bal) + BigInt(amount);
  if (next > MAX) return false;
  account.bal = next.toString();
  settleDebts(account.id);
  return true;
}

function takeTx(tx) {
  if (!tx || !tx.id || !remember(tx.id)) return "";
  const account = state.accounts.find((item) => item.id === tx.accountId);
  const amount = parseAmount(tx.amount);
  const op = tx.op === "deposit" || tx.op === "withdraw" ? tx.op : "";
  if (!account || !op || amount == null) return "";
  const direction = op === "deposit" ? "to" : "from";
  if (tx.ph !== account.ph) {
    logActivity(`Other phone tried to ${op} ${formatAmount(amount)} ₲ ${direction} ${account.name}. The password did not match.`);
    publishReject(tx.id, "The password did not match.");
    return "";
  }
  if (op === "deposit") {
    if (!creditAccount(account, amount)) {
      logActivity(`Other phone tried to deposit ${formatAmount(amount)} ₲ to ${account.name}. That balance would be too large.`);
      publishReject(tx.id, "That balance would be too large.");
      return "";
    }
    saveAccounts();
    logActivity(`Other phone deposited ${formatAmount(amount)} ₲ to ${account.name}. Balance is ${formatAmount(account.bal)} ₲.`, { remote: true });
    render();
    return tx.id;
  }
  const want = BigInt(amount);
  const available = BigInt(account.bal);
  const paid = available < want ? available : want;
  if (paid <= 0n) {
    requests.unshift({
      id: tx.id,
      accountId: account.id,
      name: account.name,
      op: "withdraw",
      amount,
      status: "pending-debt",
      applied: "0",
      ts: Date.now(),
    });
    requests.splice(REQUEST_KEEP);
    saveRequests();
    logActivity(`${account.name} withdrew 0 ₲ (pending ${formatAmount(amount)} ₲).`);
    render();
    return tx.id;
  }
  account.bal = (available - paid).toString();
  saveAccounts();
  const row = {
    id: tx.id,
    accountId: account.id,
    name: account.name,
    op: "withdraw",
    amount,
    status: paid < want ? "pending-debt" : "done",
    applied: paid.toString(),
    ts: Date.now(),
  };
  requests.unshift(row);
  requests.splice(REQUEST_KEEP);
  saveRequests();
  logActivity(
    paid < want
      ? `Other phone withdrew ${formatAmount(paid.toString())} ₲ from ${account.name} (${formatAmount((want - paid).toString())} ₲ still pending).`
      : `Other phone withdrew ${formatAmount(paid.toString())} ₲ from ${account.name}. Balance is ${formatAmount(account.bal)} ₲.`,
    { remote: true }
  );
  render();
  return tx.id;
}

function sanitizeExpenses(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).map((item) => {
    const name = String(item?.name || "").trim().slice(0, 40);
    const note = String(item?.note || "").trim().slice(0, 120) || "Filed";
    const amount = moneyText(item?.amount, false);
    if (!name || amount == null) return null;
    const floored = floorBillion(amount);
    if (floored <= 0n) return null;
    return { name, note, amount: floored.toString() };
  }).filter(Boolean);
}

function taxMoney(value) {
  if (typeof value === "number" && Number.isFinite(value)) value = Math.trunc(value).toString();
  return moneyText(value, false);
}

function sanitizeTaxLines(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).map((line) => {
    const name = String(line?.name || "").trim().slice(0, 40);
    const qty = taxMoney(line?.qty);
    const revenue = taxMoney(line?.revenue);
    if (!name || !qty || qty === "0" || revenue == null) return null;
    return { name, qty, revenue };
  }).filter(Boolean);
}

function ackTax(id) {
  publish("Tax return received", { v: 1, kind: "tax-ack", id, ts: Date.now() }).catch(() => {});
}

function takeTax(body) {
  if (!body || typeof body.id !== "string") return false;
  if (taxes.some((item) => item.id === body.id)) {
    ackTax(body.id);
    return false;
  }
  let account = state.accounts.find((item) => item.id === body.accountId);
  const ph = String(body.ph || "").toLowerCase();
  if (!account && ph) {
    const same = state.accounts.filter((item) => String(item.ph || "").toLowerCase() === ph);
    if (same.length === 1) account = same[0];
  }
  if (!account || ph !== String(account.ph || "").toLowerCase()) {
    publishReject(body.id, "The password did not match.");
    if (remember(`tax-bad:${body.id}`)) logActivity("A tax return was not filed. The password did not match.");
    return false;
  }
  const business = String(body.business || "").trim().slice(0, 60);
  let sheet = String(body.sheet || "").replace(/\D/g, "").replace(/^0+/, "");
  const lines = sanitizeTaxLines(body.lines);
  const expenses = sanitizeExpenses(body.expenses);
  if (!business || !lines.length) {
    logActivity("A tax return was not filed. It had no business or no products.");
    publishReject(body.id, "That tax return had no business or no products.");
    return false;
  }
  if (!sheet) sheet = String(taxes.length + 1);
  let rates;
  let totals;
  try {
    rates = {
      vat: percentText(body.vatRate, state.settings.vatRate),
      low: percentText(body.lowRate, state.settings.profitLow),
      high: percentText(body.highRate, state.settings.profitHigh),
      threshold: moneyText(body.threshold, false) || state.settings.profitThreshold,
    };
    totals = taxTotals(lines, rates, expenses);
  } catch {
    logActivity("A tax return was not filed. The amounts could not be read.");
    publishReject(body.id, "That tax return could not be read.");
    return false;
  }
  if (!remember(body.id)) {
    ackTax(body.id);
    return false;
  }
  taxes.unshift({
    id: body.id,
    accountId: account.id,
    owner: account.name,
    business,
    session: String(body.session || "").replace(/\D/g, "").replace(/^0+/, "") || currentSessionLabel(),
    sheet,
    vatRate: rates.vat,
    lowRate: rates.low,
    highRate: rates.high,
    threshold: rates.threshold,
    lines,
    expenses,
    totals,
    status: "review",
    sign: cleanSign(body.sign),
    ts: Number(body.ts) || Date.now(),
  });
  saveTaxes();
  noteSign(account.id, body.id, body.sign);
  renderGovernment();
  paintTabBadges();
  playTaxStamp();
  showIncoming(`${business} filed a tax return`, "government");
  ackTax(body.id);
  publish("Tax sync", {
    v: 1,
    kind: "tax-sync",
    replace: false,
    taxes: [thinTaxSync(taxes[0])],
    ts: Date.now(),
  }).catch(() => {});
  return true;
}

function payTax(item, totals, allowNegative) {
  const account = state.accounts.find((entry) => entry.id === item.accountId);
  const nextInvoice = BigInt(totals.invoice || "0");
  const prevInvoice = item.status === "paid" ? BigInt(item.totals?.invoice || "0") : 0n;
  const delta = nextInvoice - prevInvoice;
  const sink = state.accounts.find((entry) => entry.id === state.settings.taxAccountId);
  if (delta !== 0n) {
    if (!account) return "That account is no longer on this phone.";
    if (!sink) return "Set the account that receives tax payments in Settings.";
    if (sink.id === account.id) return "Choose a different account for tax payments.";
    if (delta > 0n) {
      const want = delta;
      const available = BigInt(account.bal);
      const pay = allowNegative ? want : (available < want ? (available > 0n ? available : 0n) : want);
      if (pay > 0n) {
        const nextSink = BigInt(sink.bal) + pay;
        if (nextSink > MAX) return "That tax account cannot hold that much.";
        if (available - pay < -MAX) return "That account cannot hold that much.";
        account.bal = (available - pay).toString();
        sink.bal = nextSink.toString();
      }
      if (!allowNegative && available < want) account.bal = "0";
      requests.unshift({
        id: `${item.id}-pay-${Date.now()}`,
        accountId: account.id,
        name: account.name,
        op: "transfer",
        amount: want.toString(),
        status: !allowNegative && pay < want ? "pending-debt" : "done",
        applied: pay.toString(),
        toId: sink.id,
        toName: sink.name,
        memo: "Income tax invoice",
        ts: Date.now(),
      });
      saveRequests();
    } else {
      const back = -delta;
      if (BigInt(sink.bal) < back) return "The tax account does not have enough gizbits to change this.";
      if (BigInt(account.bal) + back > MAX) return "That account cannot hold that much.";
      sink.bal = (BigInt(sink.bal) - back).toString();
      account.bal = (BigInt(account.bal) + back).toString();
    }
    saveAccounts();
    if (delta < 0n) {
      const back = -delta;
      requests.unshift({
        id: `${item.id}-pay-${Date.now()}`,
        accountId: sink.id,
        name: sink.name,
        op: "transfer",
        amount: back.toString(),
        status: "done",
        applied: back.toString(),
        toId: account.id,
        toName: account.name,
        memo: "Income tax refund",
        ts: Date.now(),
      });
      saveRequests();
    }
    renderActivity();
  }
  item.totals = totals;
  item.status = "paid";
  saveTaxes();
  render();
  publishLedger([item.id]).catch(() => {});
  publish("Tax sync", {
    v: 1,
    kind: "tax-sync",
    replace: false,
    taxes: [thinTaxSync(item)],
    ts: Date.now(),
  }).catch(() => {});
  toast(prevInvoice === 0n ? "Tax payment sent" : "Tax return updated");
  return "";
}

function takeTaxDelete(body) {
  if (!body || typeof body.id !== "string" || !remember(`tax-delete:${body.id}`)) return;
  const index = taxes.findIndex((item) => item.id === body.id);
  if (index < 0) return;
  taxes.splice(index, 1);
  saveTaxes();
  renderGovernment();
}

function takeTaxClear(body) {
  const stamp = Number(body?.ts) || 0;
  if (!stamp || !remember(`tax-clear:${stamp}`)) return;
  taxes.splice(0, taxes.length);
  saveTaxes();
  renderGovernment();
}

function deleteTax(id) {
  const index = taxes.findIndex((item) => item.id === id);
  if (index < 0) return;
  taxes.splice(index, 1);
  saveTaxes();
  renderGovernment();
  remember(`tax-delete:${id}`);
  publish("Tax return removed", { v: 1, kind: "tax-delete", id, ts: Date.now() }).catch(() => {});
}

function amountParts(value) {
  const text = formatAmount(value);
  const split = text.match(/^(.*)\s(Billion|Trillion)$/);
  if (!split) return { num: text, unit: "" };
  return { num: split[1], unit: split[2] };
}

function stackLabel(top, bottom) {
  const cell = document.createElement("span");
  cell.className = "tax-stack";
  const title = document.createElement("b");
  title.textContent = top;
  cell.append(title);
  if (bottom) {
    const sub = document.createElement("small");
    sub.textContent = bottom;
    cell.append(sub);
  }
  return cell;
}

function stackMoney(value) {
  const parts = amountParts(value);
  const cell = document.createElement("span");
  cell.className = "money-stack";
  const num = document.createElement("b");
  num.textContent = parts.num;
  cell.append(num);
  if (parts.unit) {
    const unit = document.createElement("small");
    unit.textContent = parts.unit;
    cell.append(unit);
  }
  return cell;
}

function sumRow(label, amount, big) {
  const row = document.createElement("p");
  if (big) row.className = "is-invoice";
  const name = document.createElement("span");
  name.textContent = withColon(label);
  const value = document.createElement("strong");
  value.textContent = `${formatAmount(amount)} ₲`;
  row.append(name, value);
  return row;
}

let reviewId = "";

function openTaxReview(id) {
  const item = taxes.find((entry) => entry.id === id);
  if (!item) return;
  reviewId = id;
  const totals = item.totals || {};
  const write = (field, amount) => {
    $(field).value = formatFull(amount || "0");
  };
  write("review-revenue", totals.revenue);
  write("review-profit", totals.profit);
  write("review-expenses", totals.expenses);
  write("review-vat", totals.vat);
  write("review-tax", totals.tax);
  write("review-invoice", totals.invoice);
  $("review-title").textContent = item.business || "Tax return";
  $("review-error").textContent = "";
  const lines = $("review-lines");
  lines.replaceChildren();
  (item.lines || []).forEach((line) => {
    const parts = splitVat(line.revenue, item.vatRate);
    const row = document.createElement("p");
    row.textContent = `${line.name} · ${formatAmount(parts.revenue)} ₲`;
    lines.append(row);
  });
  $("tax-review").hidden = false;
}

function readReviewAmount(id) {
  const digits = $(id).value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!digits || digits === "0") return "0";
  const floored = floorBillion(digits);
  if (floored <= 0n) return null;
  return floored.toString();
}

function confirmTaxReview() {
  const item = taxes.find((entry) => entry.id === reviewId);
  const error = $("review-error");
  error.textContent = "";
  if (!item || item.status !== "review") {
    $("tax-review").hidden = true;
    return;
  }
  const fields = ["review-revenue", "review-profit", "review-expenses", "review-vat", "review-tax", "review-invoice"];
  const amounts = fields.map(readReviewAmount);
  if (amounts.some((amount) => amount == null)) {
    error.textContent = "Each amount is rounded down to 1 billion gizbits.";
    return;
  }
  const totals = {
    revenue: amounts[0],
    profit: amounts[1],
    expenses: amounts[2],
    vat: amounts[3],
    tax: amounts[4],
    invoice: amounts[5],
  };
  const problem = payTax(item, totals);
  if (problem) {
    error.textContent = problem;
    return;
  }
  reviewId = "";
  $("tax-review").hidden = true;
}

function paidTaxes() {
  return listedTaxes().filter((item) => item.status === "paid");
}

function taxBuckets() {
  const income = paidTaxes().reduce((sum, item) => sum + BigInt(item.totals?.tax || "0"), 0n);
  const vat = paidTaxes().reduce((sum, item) => sum + BigInt(item.totals?.vat || "0"), 0n);
  const gaming = listedPlays().reduce((sum, item) => item.status === "out" ? sum + BigInt(item.tax || "0") : sum, 0n);
  return { income, vat, gaming, total: income + vat + gaming };
}

function taxCollected() {
  return taxBuckets().total;
}

function cleanSpend(item) {
  if (!item || typeof item.id !== "string" || !/^[\w-]{8,}$/.test(item.id)) return null;
  const name = String(item.name || "").trim().slice(0, 40);
  const note = String(item.note || "").trim().slice(0, 160);
  const amount = moneyText(item.amount, false);
  if (!name || !note || amount == null) return null;
  const floored = floorBillion(amount);
  if (floored <= 0n) return null;
  const category = String(item.category || "").trim().slice(0, 40);
  const clean = {
    id: item.id,
    name,
    note,
    amount: floored.toString(),
    category,
    sign: cleanSign(item.sign),
    ts: Number(item.ts) || Date.now(),
    session: String(item.session || "").replace(/\D/g, "").slice(0, 6) || "1",
  };
  const receipt = cleanOrderPhoto(item.receipt);
  if (receipt) clean.receipt = receipt;
  if (item.kind === "salary" || category === "Salary") {
    clean.kind = "salary";
    clean.job = String(item.job || note).trim().slice(0, 40);
    clean.hourly = moneyText(item.hourly, false) || "";
    clean.hours = String(item.hours || "").trim().slice(0, 12);
    clean.accountId = typeof item.accountId === "string" ? item.accountId : "";
    clean.accountName = String(item.accountName || name).trim().slice(0, 40);
    clean.paid = item.paid !== false;
  }
  return clean;
}

function saveSpends() {
  localStorage.setItem(SPENDS, JSON.stringify(spends.slice(0, 80)));
  mirrorData();
}

function saveLaws() {
  localStorage.setItem(LAWS, JSON.stringify(laws.slice(0, 80)));
  mirrorData();
}

function saveOrders() {
  localStorage.setItem(ORDERS, JSON.stringify(orders.slice(0, 80)));
  mirrorData();
}

function formatServed(minutes) {
  const count = Math.max(0, Math.round(Number(minutes) || 0));
  return `${count} minute${count === 1 ? "" : "s"}`;
}

function saleAmount(value) {
  try {
    const amount = BigInt(value || "0");
    return amount > 0n ? amount : 0n;
  } catch {
    return 0n;
  }
}

function finesTotal() {
  return orders.reduce((sum, item) => sum + BigInt(item && item.fine || "0"), 0n);
}

function assetSalesTotal() {
  const counted = new Set();
  let sum = 0n;
  // Assign and auction sales live on the claimed asset. Terminal sales also write a done buy.
  assets.forEach((item) => {
    if (!item || !item.claimed) return;
    sum += saleAmount(item.paid || item.price);
    if (item.id) counted.add(item.id);
  });
  assetBuys.forEach((item) => {
    if (!item || item.status !== "done") return;
    if (item.assetId && counted.has(item.assetId)) return;
    sum += saleAmount(item.amount);
    if (item.assetId) counted.add(item.assetId);
  });
  return sum;
}

function fundSources() {
  return [
    { label: "Taxes", amount: taxCollected(), color: "#8ec5ff" },
    { label: "Asset sales", amount: assetSalesTotal(), color: "#7dcea0" },
    { label: "Fines", amount: finesTotal(), color: "#f0b27a" },
  ];
}

function spendTotal() {
  return spends.reduce((sum, item) => sum + BigInt(item.amount || "0"), 0n);
}

function fundsLeft() {
  const gross = fundSources().reduce((sum, item) => sum + item.amount, 0n);
  return gross - spendTotal();
}

function formatFunds(amount) {
  if (amount < 0n) return `-${formatAmount((-amount).toString())}`;
  return formatAmount(amount.toString());
}

function paintGovPane() {
  const names = { dash: "Funds", taxes: "Taxes", assets: "Assets", order: "Judicial Order" };
  const pane = names[govPane] ? govPane : "dash";
  govPane = pane;
  const head = $("gov-subhead");
  if (head) head.textContent = names[pane];
  const taxPrint = $("tax-print-go");
  if (taxPrint) taxPrint.hidden = true;
  [
    ["dash", "gov-dash", "gov-tab-dash"],
    ["taxes", "gov-taxes", "gov-tab-taxes"],
    ["assets", "gov-assets", "gov-tab-assets"],
    ["order", "gov-order", "gov-tab-order"],
  ].forEach(([key, pageId, tabId]) => {
    const page = $(pageId);
    const tab = $(tabId);
    const on = pane === key;
    if (page) page.hidden = !on;
    if (tab) {
      tab.classList.toggle("is-on", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    }
  });
  paintFabs();
}

function listedAge(ts) {
  const ms = Math.max(0, Date.now() - (Number(ts) || Date.now()));
  const days = Math.floor(ms / 86400000);
  if (days >= 1) return `${days} day${days === 1 ? "" : "s"}`;
  const hours = Math.floor(ms / 3600000);
  if (hours >= 1) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const mins = Math.max(1, Math.floor(ms / 60000));
  return `${mins} min`;
}

function soldAssetRows() {
  const counted = new Set();
  const rows = [];
  assets.forEach((item) => {
    if (!item || !item.claimed) return;
    rows.push({ amount: saleAmount(item.paid || item.price), owner: item.owner || "", ownerId: item.ownerId || "" });
    if (item.id) counted.add(item.id);
  });
  assetBuys.forEach((item) => {
    if (!item || item.status !== "done") return;
    if (item.assetId && counted.has(item.assetId)) return;
    rows.push({ amount: saleAmount(item.amount), owner: item.name || "", ownerId: item.accountId || "" });
    if (item.assetId) counted.add(item.assetId);
  });
  return rows;
}

function renderGovAssets() {
  const count = $("assets-claimed");
  const available = $("assets-available");
  const unsold = assets.filter((item) => item && !item.claimed);
  const sold = soldAssetRows();
  if (count) count.textContent = String(assets.filter((item) => item.claimed).length);
  if (available) available.textContent = String(unsold.length);
  const asking = unsold.reduce((sum, item) => sum + saleAmount(item.price), 0n);
  const soldTotal = sold.reduce((sum, item) => sum + item.amount, 0n);
  const rawAverage = sold.length ? soldTotal / BigInt(sold.length) : 0n;
  const average = sold.length && rawAverage < BILLION ? BILLION : rawAverage;
  const owners = new Map();
  assets.forEach((item) => {
    if (!item || !item.claimed) return;
    const key = item.ownerId || item.owner || "";
    if (!key) return;
    const row = owners.get(key) || { name: item.owner || "Account", count: 0 };
    row.count += 1;
    if (item.owner) row.name = item.owner;
    owners.set(key, row);
  });
  let ownerName = "None yet";
  let ownerCount = 0;
  owners.forEach((row) => {
    if (row.count > ownerCount) {
      ownerCount = row.count;
      ownerName = `${row.name} (${row.count})`;
    }
  });
  fillFacts($("asset-stats"), [
    ["Total asking value of unsold assets", `${formatAmount(asking.toString())} ₲`],
    ["Total sold value", `${formatAmount(soldTotal.toString())} ₲`],
    ["Average sale price", sold.length ? `${formatAmount(average.toString())} ₲` : "No sales yet"],
    ["Account that owns the most assets", ownerName],
  ]);
}

function deleteAsset(id) {
  const index = assets.findIndex((item) => item.id === id);
  if (index < 0) return;
  assets.splice(index, 1);
  saveAssets();
  if (assetDetailId === id) {
    assetDetailId = "";
    assetEdit = false;
    setSide("asset-detail", false);
  }
  publishAssets();
  renderGovernment();
}

function paintAssetSwitch() {
  const box = $("asset-switch");
  if (!box) return;
  box.dataset.pane = assetPane;
  box.querySelectorAll("button").forEach((button) => {
    const on = button.dataset.pane === assetPane;
    button.setAttribute("aria-selected", on ? "true" : "false");
  });
}

function renderAssetsArchive() {
  paintAssetSwitch();
  const list = $("assets-archive-list");
  const empty = $("assets-archive-empty");
  if (!list || !empty) return;
  list.classList.toggle("is-bin", assetBin);
  const bin = $("assets-archive-bin");
  if (bin) bin.classList.toggle("is-on", assetBin);
  list.replaceChildren();
  const shown = assets.filter((item) => {
    if (assetPane === "claimed" && !item.claimed) return false;
    if (assetPane === "unclaimed" && item.claimed) return false;
    return searchMatch(`${item.name} ${item.note || ""} ${item.owner || ""}`, listSearch.assets);
  }).sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  empty.hidden = shown.length > 0;
  empty.textContent = assetPane === "claimed" ? "No claimed assets yet." : assetPane === "unclaimed" ? "No unclaimed assets." : "No assets listed yet.";
  const assetDays = groupByDay(shown, (item) => item.ts || item.soldAt || Date.now());
  assetDays.forEach((group, index) => {
    list.append(makeDayGroup(group, listFolds.assets, (body, items) => {
      items.forEach((item) => {
        body.append(assetArchiveRow(item));
      });
    }, undefined, index === 0, listSearch.assets));
  });
}

function assetArchiveRow(item) {
  const swipe = document.createElement("div");
  swipe.className = "swipe tax-swipe";
  const actions = document.createElement("div");
  actions.className = "swipe-actions one";
  const trash = document.createElement("button");
  trash.type = "button";
  trash.className = "swipe-trash";
  trash.setAttribute("aria-label", `Delete ${item.name || "asset"}`);
  trash.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  trash.addEventListener("click", () => deleteAsset(item.id));
  actions.append(trash);
  const open = document.createElement("button");
  open.type = "button";
  open.className = item.claimed ? "spend-row" : "spend-row is-unclaimed";
  const who = document.createElement("span");
  paintSearchText(who, item.name || "Asset", listSearch.assets);
  const when = document.createElement("span");
  if (item.claimed) paintPersonLine(when, personAccount(item.ownerId, item.owner), `Claimed · ${item.owner || ""}`, listSearch.assets);
  else paintSearchText(when, "Unclaimed", listSearch.assets);
  const money = document.createElement("strong");
  money.textContent = `${formatAmount(item.claimed ? (item.paid || item.price) : item.price)} ₲`;
  open.append(who, when, money);
  open.addEventListener("click", () => {
    if (assetBin) return;
    openAssetDetail(item.id);
  });
  swipe.append(actions, open);
  return swipe;
}

function openAssetDetail(id) {
  const item = assets.find((row) => row.id === id);
  const table = $("asset-detail-table");
  const title = $("asset-detail-name");
  const assign = $("asset-assign-go");
  const transfer = $("asset-transfer-go");
  if (!item || !table) return;
  assetDetailId = id;
  if (title) title.textContent = item.name || "Asset";
  table.replaceChildren();
  const rows = [
    ["Description", item.note || ""],
    ["Asking price", `${formatAmount(item.price)} ₲`],
    ["Status", item.claimed ? "Claimed" : "Unclaimed"],
  ];
  if (item.claimed) {
    rows.push(["Owner", item.owner || ""], ["Paid", `${formatAmount(item.paid || item.price)} ₲`]);
    if (item.soldAt) rows.push(["Sold", sessionDateLong(item.soldAt)]);
  }
  if (item.ts) rows.push(["Listed", sessionDateLong(item.ts)]);
  rows.forEach(([label, value]) => table.append(factsRow(label, value)));
  renderAssetPhotoList("asset-detail-photos", cleanOrderPhotos(item.photos), false, "asset");
  const editForm = $("asset-edit-form");
  const pen = $("asset-edit");
  if (pen) pen.classList.toggle("is-on", assetEdit);
  if (editForm) editForm.hidden = !assetEdit;
  table.hidden = assetEdit;
  if (assetEdit) {
    const nameField = $("asset-edit-name");
    const note = $("asset-edit-note");
    const price = $("asset-edit-price");
    const error = $("asset-edit-error");
    if (nameField) nameField.value = item.name || "";
    if (note) note.value = item.note || "";
    if (price) price.value = formatFull(item.price || "0");
    if (error) error.textContent = "";
    assetPhotos = cleanOrderPhotos(item.photos);
    renderAssetPhotoList("asset-edit-photo-list", assetPhotos, true, "asset-edit");
  }
  const detailPhotos = $("asset-detail-photos");
  if (detailPhotos) detailPhotos.hidden = assetEdit;
  if (assign) assign.hidden = Boolean(item.claimed) || assetEdit;
  const govAssign = $("asset-gov-go");
  if (govAssign) govAssign.hidden = Boolean(item.claimed) || assetEdit;
  if (transfer) transfer.hidden = !item.claimed || assetEdit;
  const printer = $("asset-print-go");
  if (printer) printer.hidden = !item.claimed;
  const pad = $("asset-detail-sign");
  const empty = $("asset-detail-sign-empty");
  const buyerStrokes = cleanSign(item.buyerSign || item.sign || []);
  const lukeStrokes = cleanSign(item.lukeSign || []);
  const hasSign = buyerStrokes.length > 0 || lukeStrokes.length > 0;
  if (empty) empty.hidden = hasSign || !item.claimed;
  if (pad) {
    pad.hidden = buyerStrokes.length === 0;
    if (buyerStrokes.length) requestAnimationFrame(() => drawSignature(pad, buyerStrokes));
  }
  let lukePad = $("asset-detail-luke-sign");
  if (lukeStrokes.length) {
    if (!lukePad && pad) {
      const lukeLabel = document.createElement("p");
      lukeLabel.className = "tax-kicker";
      lukeLabel.textContent = "Luke signature";
      lukePad = document.createElement("canvas");
      lukePad.id = "asset-detail-luke-sign";
      lukePad.className = "sign-view";
      pad.after(lukeLabel, lukePad);
    }
    if (lukePad) {
      lukePad.hidden = false;
      requestAnimationFrame(() => drawSignature(lukePad, lukeStrokes));
    }
  } else if (lukePad) {
    lukePad.hidden = true;
  }
  setSide("asset-detail", true);
}

function closeAssetSides() {
  assetDetailId = "";
  assetEdit = false;
  stopAuctionTimer();
  ["asset-detail", "asset-assign-choice", "asset-assign", "asset-auction", "asset-auction-sign", "asset-transfer"].forEach((id) => setSide(id, false));
}

function saveAssetEdit(event) {
  event.preventDefault();
  const item = assets.find((row) => row.id === assetDetailId);
  const error = $("asset-edit-error");
  if (!item || !error) return;
  error.textContent = "";
  const name = ($("asset-edit-name")?.value || "").trim().slice(0, 40);
  const note = $("asset-edit-note").value.trim().slice(0, 200);
  const price = readAssetPrice($("asset-edit-price").value);
  if (!name) {
    error.textContent = "Enter the asset name.";
    return;
  }
  if (price == null || price === "") {
    error.textContent = "Enter 0 gizbits or at least 1 billion.";
    return;
  }
  item.name = name;
  item.note = note;
  item.price = price;
  item.photos = cleanOrderPhotos(assetPhotos);
  saveAssets();
  publishAssets();
  assetEdit = false;
  openAssetDetail(item.id);
  renderGovernment();
}

function fillAssetBuyerPicker() {
  const root = $("asset-buyer");
  if (!root) return;
  const value = root.dataset.value || state.accounts[0]?.id || "";
  mountPicker(root, accountChoices().filter((item) => item.value), value, (picked) => {
    root.dataset.value = picked;
  });
}

function openAssetAssignChoice() {
  setSide("asset-assign-choice", true);
}

function openAssetAssignForm() {
  const item = assets.find((row) => row.id === assetDetailId);
  if (!item || item.claimed) return;
  assetLukeInk.splice(0, assetLukeInk.length);
  assetBuyerInk.splice(0, assetBuyerInk.length);
  $("asset-assign-error").textContent = "";
  fillAssetBuyerPicker();
  const price = $("asset-assign-price");
  if (price) price.value = formatFull(item.price || "");
  setSide("asset-assign", true);
  requestAnimationFrame(() => {
    drawSignature($("asset-luke-pad"), assetLukeInk);
    drawSignature($("asset-buyer-pad"), assetBuyerInk);
  });
}

function transferAssetSale(buyer, sink, asset, amount, signs) {
  const value = BigInt(amount);
  const available = BigInt(buyer.bal);
  const pay = available < value ? available : value;
  if (pay > 0n) {
    const nextSink = BigInt(sink.bal) + pay;
    if (nextSink > MAX) return "That tax account cannot hold that much.";
    buyer.bal = (available - pay).toString();
    sink.bal = nextSink.toString();
  }
  saveAccounts();
  const row = {
    id: uid(),
    accountId: buyer.id,
    name: buyer.name,
    op: "transfer",
    amount: amount.toString(),
    status: pay < value ? "pending-debt" : "done",
    applied: pay.toString(),
    toId: sink.id,
    toName: sink.name,
    note: asset.name,
    ts: Date.now(),
    sign: signs?.buyer || [],
  };
  requests.unshift(row);
  requests.splice(REQUEST_KEEP);
  saveRequests();
  asset.claimed = true;
  asset.owner = buyer.name;
  asset.ownerId = buyer.id;
  asset.paid = amount.toString();
  asset.soldAt = Date.now();
  asset.buyerSign = cleanSign(signs?.buyer || []);
  asset.lukeSign = cleanSign(signs?.luke || []);
  saveAssets();
  assetBuys.unshift({
    id: row.id,
    assetId: asset.id,
    assetName: asset.name,
    assetNote: asset.note,
    amount: amount.toString(),
    accountId: buyer.id,
    name: buyer.name,
    status: "done",
    ts: Date.now(),
  });
  assetBuys.splice(40);
  saveAssetBuys();
  publishAssets();
  render();
  return "";
}

function confirmAssetAssign() {
  const error = $("asset-assign-error");
  const item = assets.find((row) => row.id === assetDetailId);
  if (!item || item.claimed) return;
  error.textContent = "";
  const buyerId = $("asset-buyer")?.dataset.value;
  const buyer = state.accounts.find((row) => row.id === buyerId);
  const sink = state.accounts.find((row) => row.id === state.settings.taxAccountId);
  const amount = readAssetPrice($("asset-assign-price").value);
  if (!buyer) {
    error.textContent = "Choose the buyer account.";
    return;
  }
  if (!sink) {
    error.textContent = "Set the account that receives tax payments in Settings.";
    return;
  }
  if (sink.id === buyer.id) {
    error.textContent = "Choose a different account for tax payments.";
    return;
  }
  if (amount == null || amount === "") {
    error.textContent = "Enter 0 gizbits or at least 1 billion.";
    return;
  }
  if (!cleanSign(assetLukeInk).length || !cleanSign(assetBuyerInk).length) {
    error.textContent = "Both signatures are required.";
    return;
  }
  const problem = transferAssetSale(buyer, sink, item, amount, { luke: assetLukeInk, buyer: assetBuyerInk });
  if (problem) {
    error.textContent = problem;
    return;
  }
  closeAssetSides();
  setSide("assets-archive", true);
  renderAssetsArchive();
  renderGovAssets();
  toast("Asset assigned");
}

function openAssetTransfer() {
  const item = assets.find((row) => row.id === assetDetailId);
  if (!item || !item.claimed) return;
  assetTransferFromInk.splice(0, assetTransferFromInk.length);
  assetTransferToInk.splice(0, assetTransferToInk.length);
  const error = $("asset-transfer-error");
  if (error) error.textContent = "";
  const root = $("asset-transfer-to");
  if (root) {
    const choices = accountChoices().filter((entry) => entry.value && entry.value !== item.ownerId);
    const value = choices[0]?.value || "";
    root.dataset.value = value;
    mountPicker(root, choices, value, (picked) => {
      root.dataset.value = picked;
    });
  }
  setSide("asset-transfer", true);
  requestAnimationFrame(() => {
    drawSignature($("asset-transfer-from-pad"), assetTransferFromInk);
    drawSignature($("asset-transfer-to-pad"), assetTransferToInk);
  });
}

function confirmAssetTransfer() {
  const error = $("asset-transfer-error");
  const item = assets.find((row) => row.id === assetDetailId);
  if (!item || !item.claimed || !error) return;
  error.textContent = "";
  const toId = $("asset-transfer-to")?.dataset.value;
  const next = state.accounts.find((row) => row.id === toId);
  if (!next) {
    error.textContent = "Choose the account that will receive the asset.";
    return;
  }
  if (next.id === item.ownerId) {
    error.textContent = "Choose a different account.";
    return;
  }
  if (!cleanSign(assetTransferFromInk).length || !cleanSign(assetTransferToInk).length) {
    error.textContent = "Both accounts must sign.";
    return;
  }
  item.owner = next.name;
  item.ownerId = next.id;
  item.buyerSign = cleanSign(assetTransferToInk);
  item.lukeSign = cleanSign(assetTransferFromInk);
  item.paid = item.paid || "0";
  saveAssets();
  publishAssets();
  closeAssetSides();
  setSide("assets-archive", true);
  renderAssetsArchive();
  renderGovAssets();
  toast("Asset transferred");
}

function stopAuctionTimer() {
  if (auctionTimer) {
    clearInterval(auctionTimer);
    auctionTimer = 0;
  }
}

function paintAuctionTimer() {
  const node = $("asset-auction-timer");
  if (!node) return;
  if (!auctionEndsAt) {
    node.textContent = "0:30";
    return;
  }
  const left = Math.max(0, Math.ceil((auctionEndsAt - Date.now()) / 1000));
  node.textContent = `0:${String(left).padStart(2, "0")}`;
  if (left <= 0) finishAuction();
}

function paintAuctionBoard() {
  const high = $("asset-auction-high");
  const history = $("asset-auction-history");
  const bidBtn = $("asset-auction-bid");
  const startWrap = $("asset-auction-start-wrap");
  const begin = $("asset-auction-begin");
  if (high) {
    high.textContent = auctionHigh
      ? `High bid: ${auctionHigh.name} · ${formatAmount(auctionHigh.amount)} ₲`
      : "No bids yet.";
  }
  if (history) {
    history.replaceChildren();
    auctionBids.slice().reverse().forEach((bid) => {
      const li = document.createElement("li");
      paintPersonLine(li, personAccount(bid.accountId, bid.name), `${bid.name} · ${formatAmount(bid.amount)} ₲`);
      history.append(li);
    });
  }
  const live = auctionEndsAt > Date.now();
  if (bidBtn) bidBtn.hidden = !live;
  if (begin) begin.hidden = live;
  if (startWrap) startWrap.hidden = live;
}

function openAssetAuction() {
  const item = assets.find((row) => row.id === assetDetailId);
  if (!item || item.claimed) return;
  auctionAssetId = item.id;
  auctionPicks = new Set(state.accounts.map((row) => row.id));
  auctionBids = [];
  auctionHigh = null;
  auctionEndsAt = 0;
  auctionWinner = null;
  $("asset-auction-error").textContent = "";
  const start = $("asset-auction-start");
  if (start) start.value = formatFull(item.price || "");
  const box = $("asset-auction-accounts");
  if (box) {
    box.replaceChildren();
    state.accounts.forEach((account) => {
      const label = document.createElement("label");
      label.className = "auction-pick";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = auctionPicks.has(account.id);
      input.addEventListener("change", () => {
        if (input.checked) auctionPicks.add(account.id);
        else auctionPicks.delete(account.id);
      });
      const who = document.createElement("span");
      who.className = "acct-name";
      paintAccountName(who, account);
      label.append(input, who);
      box.append(label);
    });
  }
  paintAuctionBoard();
  paintAuctionTimer();
  setSide("asset-auction", true);
}

function startAssetAuction() {
  const error = $("asset-auction-error");
  error.textContent = "";
  if (auctionPicks.size < 1) {
    error.textContent = "Choose at least one participating account.";
    return;
  }
  const amount = readAssetPrice($("asset-auction-start").value);
  if (amount == null || amount === "") {
    error.textContent = "Enter 0 gizbits or at least 1 billion.";
    return;
  }
  auctionBids = [{ accountId: "", name: "Starting bid", amount }];
  auctionHigh = { accountId: "", name: "Starting bid", amount };
  auctionEndsAt = Date.now() + 30000;
  stopAuctionTimer();
  auctionTimer = setInterval(paintAuctionTimer, 250);
  paintAuctionBoard();
  paintAuctionTimer();
}

function raiseAuctionBid() {
  const error = $("asset-auction-error");
  if (!auctionEndsAt || auctionEndsAt <= Date.now()) return;
  const picks = [...auctionPicks];
  if (!picks.length) return;
  const accountId = picks[Math.floor(Math.random() * picks.length)];
  const account = state.accounts.find((row) => row.id === accountId);
  if (!account) return;
  const base = BigInt(auctionHigh?.amount || "1000000000");
  const amount = (base + 1000000000n).toString();
  const bid = { accountId, name: account.name, amount };
  auctionBids.push(bid);
  auctionHigh = bid;
  error.textContent = "";
  paintAuctionBoard();
}

function finishAuction() {
  stopAuctionTimer();
  auctionEndsAt = 0;
  if (!auctionHigh || !auctionHigh.accountId) {
    $("asset-auction-error").textContent = "Auction ended with no buyer bid.";
    paintAuctionBoard();
    return;
  }
  auctionWinner = auctionHigh;
  auctionLukeInk.splice(0, auctionLukeInk.length);
  auctionBuyerInk.splice(0, auctionBuyerInk.length);
  $("asset-auction-sign-error").textContent = "";
  $("asset-auction-winner").textContent = `${auctionWinner.name} won for ${formatAmount(auctionWinner.amount)} ₲`;
  setSide("asset-auction-sign", true);
  requestAnimationFrame(() => {
    drawSignature($("asset-auction-luke-pad"), auctionLukeInk);
    drawSignature($("asset-auction-buyer-pad"), auctionBuyerInk);
  });
}

function confirmAuctionAward() {
  const error = $("asset-auction-sign-error");
  const item = assets.find((row) => row.id === auctionAssetId);
  const winner = auctionWinner;
  if (!item || !winner || item.claimed) return;
  error.textContent = "";
  const buyer = state.accounts.find((row) => row.id === winner.accountId);
  const sink = state.accounts.find((row) => row.id === state.settings.taxAccountId);
  if (!buyer || !sink) {
    error.textContent = "That account is no longer on this phone.";
    return;
  }
  if (!cleanSign(auctionLukeInk).length || !cleanSign(auctionBuyerInk).length) {
    error.textContent = "Both signatures are required.";
    return;
  }
  const problem = transferAssetSale(buyer, sink, item, winner.amount, { luke: auctionLukeInk, buyer: auctionBuyerInk });
  if (problem) {
    error.textContent = problem;
    return;
  }
  closeAssetSides();
  setSide("assets-archive", true);
  renderAssetsArchive();
  renderGovAssets();
  toast("Auction awarded");
}

function bindSignPad(canvas, bucket, redraw) {
  if (!canvas || canvas.dataset.bound) return;
  canvas.dataset.bound = "1";
  let drawing = false;
  let stroke = [];
  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((event.clientX - rect.left) / Math.max(rect.width, 1)) * 999);
    const y = Math.round(((event.clientY - rect.top) / Math.max(rect.height, 1)) * 999);
    return [Math.max(0, Math.min(999, x)), Math.max(0, Math.min(999, y))];
  };
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* synthetic tap */ }
    drawing = true;
    const [x, y] = point(event);
    stroke = [x, y, x, y];
    bucket.push(stroke);
    redraw();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drawing) return;
    const [x, y] = point(event);
    stroke.push(x, y);
    redraw();
  });
  const stop = () => {
    drawing = false;
    stroke = [];
  };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
}

function sizeBarPiece(node, amount, total, alone) {
  const share = total > 0n ? Number((amount * 10000n) / total) / 100 : 100;
  const weight = alone ? 100 : Math.max(share, 4);
  node.style.flex = `${weight} 0 0`;
  node.style.width = `${weight}%`;
}

function fillGovTable(table, rows) {
  if (!table) return;
  table.classList.add("facts-table");
  table.replaceChildren();
  rows.forEach(([label, value]) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = withColon(label);
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(name, cell);
    table.append(row);
  });
}

function openGamingTax(id) {
  const play = plays.find((item) => item.id === id);
  if (!play) return;
  const stake = BigInt(play.amount || "0");
  const out = BigInt(play.cashOut || "0");
  const profit = out > stake ? out - stake : 0n;
  const title = $("gaming-tax-title");
  if (title) title.textContent = "Tax on gaming profits";
  fillGovTable($("gaming-tax-who"), [
    ["Name", play.name || ""],
    ["Time", sessionClockTime(play.ts || Date.now())],
    ["Date", sessionDateLong(play.ts || Date.now())],
    ["Session no.", play.session || ""],
  ]);
  fillGovTable($("gaming-tax-money"), [
    ["Cashed in", `${formatAmount(stake.toString())} ₲`],
    ["Cashed out", `${formatAmount(out.toString())} ₲`],
    ["Profit", `${formatAmount(profit.toString())} ₲`],
    ["Tax on gaming profits", `${formatAmount(play.tax || "0")} ₲`],
  ]);
  const signCanvas = $("gaming-tax-sign");
  const signEmpty = $("gaming-tax-sign-empty");
  const strokes = cleanSign(play.sign);
  if (signEmpty) signEmpty.hidden = strokes.length > 0;
  if (signCanvas) {
    signCanvas.hidden = strokes.length === 0;
    if (strokes.length) requestAnimationFrame(() => drawSignature(signCanvas, strokes));
  }
  setSide("gaming-tax-sheet", true);
}

function paintSpendSwitch() {
  const box = $("spend-switch");
  if (!box) return;
  syncSpendCatsFromSpends();
  const used = new Set(spends.map((item) => spendCategoryName(item)).filter(Boolean));
  const visible = [...used].filter((name) => name !== "Uncategorised").concat(
    spendCats.filter((name) => used.has(name) && name !== "Uncategorised")
  ).filter((name, index, all) => all.indexOf(name) === index);
  if (used.has("Uncategorised")) visible.push("Uncategorised");
  if (visible.length === 1) spendPane = visible[0];
  else if (spendPane !== "all" && !visible.includes(spendPane)) spendPane = "all";
  box.className = "spend-switch";
  if (visible.length <= 1) box.classList.add("is-one");
  else if (visible.length === 2) box.classList.add("is-two");
  box.replaceChildren();
  const pill = document.createElement("span");
  pill.className = "spend-switch-pill";
  pill.setAttribute("aria-hidden", "true");
  box.append(pill);
  const tabs = visible.length === 1
    ? visible.map((name) => ({ id: name, label: name }))
    : visible.length === 2
      ? visible.map((name) => ({ id: name, label: name }))
      : [{ id: "all", label: "All" }, ...visible.map((name) => ({ id: name, label: name }))];
  if (visible.length === 2 && spendPane === "all") spendPane = visible[0];
  tabs.forEach((tab) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "tab");
    button.dataset.pane = tab.id;
    button.setAttribute("aria-selected", spendPane === tab.id ? "true" : "false");
    button.textContent = tab.label;
    button.addEventListener("click", () => {
      buzz(12);
      spendPane = tab.id;
      renderSpendArchive();
    });
    box.append(button);
  });
  const placeSpendPill = () => {
    const on = [...box.querySelectorAll("button")].find((btn) => btn.dataset.pane === spendPane) || box.querySelector("button");
    if (!on || !pill) return;
    const left = on.offsetLeft;
    const top = on.offsetTop;
    const width = on.offsetWidth;
    const height = on.offsetHeight;
    pill.style.transition = "none";
    pill.style.width = `${Math.max(width, 48)}px`;
    pill.style.height = `${Math.max(height, 40)}px`;
    pill.style.transform = `translate(${left}px, ${top - 4}px)`;
    requestAnimationFrame(() => { pill.style.transition = ""; });
    const maxY = Math.max(0, box.scrollHeight - box.clientHeight);
    if (maxY > 0) {
      const target = Math.min(maxY, Math.max(0, top - (box.clientHeight - height) / 2));
      box.scrollTo({ top: target, behavior: "auto" });
    }
  };
  placeSpendPill();
  requestAnimationFrame(placeSpendPill);
}

function fillSpendCatPicker() {
  const root = $("spend-cat");
  if (!root) return;
  syncSpendCatsFromSpends();
  const current = root.dataset.value || "";
  if (current && current !== "__new__" && !spendCats.includes(current)) spendCats.push(current);
  const options = spendCats.map((name) => ({ value: name, label: name }));
  options.push({ value: "__new__", label: "New category" });
  const value = spendCats.includes(current) ? current : "Salary";
  root.dataset.value = value;
  mountPicker(root, options, value, (picked) => {
    root.dataset.value = picked;
    const wrap = $("spend-cat-new-wrap");
    if (wrap) wrap.hidden = picked !== "__new__";
    paintSpendMode();
  });
  const wrap = $("spend-cat-new-wrap");
  if (wrap) wrap.hidden = root.dataset.value !== "__new__";
  paintSpendMode();
}

function spendIsSalary() {
  return ($("spend-cat")?.dataset.value || "") === "Salary";
}

function parseHours(value) {
  const text = String(value || "").trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, frac = ""] = text.split(".");
  const hundredths = BigInt(whole) * 100n + BigInt((frac + "00").slice(0, 2));
  return hundredths > 0n ? hundredths : null;
}

function salaryPayAmount() {
  const hourly = parseAmount($("spend-hourly")?.value || "");
  const hours = parseHours($("spend-hours")?.value || "");
  if (!hourly || !hours) return 0n;
  return floorBillion((BigInt(hourly) * hours) / 100n);
}

function paintSalaryPay() {
  const line = $("spend-pay");
  if (!line) return;
  const pay = salaryPayAmount();
  line.textContent = pay > 0n ? `${formatAmount(pay.toString())} ₲` : "—";
}

function fillSpendAccountPicker() {
  const root = $("spend-account");
  if (!root) return;
  const sinkId = state.settings.taxAccountId || "";
  const options = [{ value: "", label: "Select an account" }];
  state.accounts.forEach((account) => {
    if (account.id !== sinkId) options.push({ value: account.id, label: account.name });
  });
  const value = options.some((item) => item.value === root.dataset.value) ? root.dataset.value : "";
  mountPicker(root, options, value, (picked) => {
    root.dataset.value = picked;
  });
}

function paintSpendMode() {
  const salary = spendIsSalary();
  const regular = $("spend-regular");
  const salaryBox = $("spend-salary");
  if (regular) regular.hidden = salary;
  if (salaryBox) salaryBox.hidden = !salary;
  if (salary) {
    fillSpendAccountPicker();
    paintSalaryPay();
  }
}

function renderSpendArchive() {
  paintSpendSwitch();
  const list = $("spend-archive-list");
  const empty = $("spend-archive-empty");
  if (!list || !empty) return;
  list.classList.toggle("is-bin", spendBin);
  const bin = $("spend-archive-bin");
  if (bin) bin.classList.toggle("is-on", spendBin);
  list.replaceChildren();
  let ordered = spends.slice().sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  if (spendPane !== "all") ordered = ordered.filter((item) => spendCategoryName(item) === spendPane);
  ordered = ordered.filter((item) => searchMatch(`${item.name} ${item.note || ""} ${item.category || ""} ${item.job || ""} ${item.accountName || ""}`, listSearch.spends));
  empty.hidden = ordered.length > 0;
  groupByDay(ordered, (item) => item.ts || Date.now()).forEach((group, index) => {
    list.append(makeDayGroup(group, listFolds.spends, (body, items) => {
      items.forEach((item) => {
    const swipe = document.createElement("div");
    swipe.className = "swipe tax-swipe";
    const actions = document.createElement("div");
    actions.className = "swipe-actions one";
    const trash = document.createElement("button");
    trash.type = "button";
    trash.className = "swipe-trash";
    trash.setAttribute("aria-label", `Delete ${item.name}`);
    trash.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    trash.addEventListener("click", () => deleteSpend(item.id));
    actions.append(trash);
    const open = document.createElement("button");
    open.type = "button";
    open.className = "spend-row";
    const who = document.createElement("span");
    if (item.kind === "salary" || item.accountId) paintPersonLine(who, personAccount(item.accountId, item.accountName || item.name), item.name);
    else who.textContent = item.name;
    const when = document.createElement("span");
    when.textContent = `${spendCategoryName(item)} · ${sessionDateLong(item.ts || Date.now())}`;
    const money = document.createElement("strong");
    money.textContent = `-${formatAmount(item.amount)} ₲`;
    open.append(who, when, money);
    open.addEventListener("click", () => {
      if (spendBin) return;
      openSpend(item.id);
    });
    swipe.append(actions, open);
    body.append(swipe);
      });
    }, undefined, index === 0, listSearch.spends));
  });
}

function addFundSlice(map, accountId, name, amount) {
  if (amount <= 0n) return;
  const key = accountId || name || "Account";
  const current = map.get(key) || { name: name || "Account", amount: 0n };
  current.amount += amount;
  if (name) current.name = name;
  map.set(key, current);
}

function fundSlices() {
  const map = new Map();
  taxSlices("total").forEach((slice) => addFundSlice(map, slice.accountId || slice.name, slice.name, slice.amount));
  assets.forEach((item) => {
    if (!item || !item.claimed) return;
    addFundSlice(map, item.ownerId || item.owner, item.owner || "Account", saleAmount(item.paid || item.price));
  });
  assetBuys.forEach((item) => {
    if (!item || item.status !== "done") return;
    if (item.assetId && assets.some((asset) => asset.id === item.assetId && asset.claimed)) return;
    addFundSlice(map, item.accountId, item.name, saleAmount(item.amount));
  });
  addFundSlice(map, "fines", "Fines", finesTotal());
  return [...map.values()].sort((a, b) => (a.amount < b.amount ? 1 : a.amount > b.amount ? -1 : 0));
}

function openFundsSplit() {
  const slices = fundSlices();
  const pie = $("funds-pie");
  const key = $("funds-pie-key");
  const empty = $("funds-pie-empty");
  if (!pie || !key || !empty) return;
  key.replaceChildren();
  if (!slices.length) {
    pie.hidden = true;
    empty.hidden = false;
    setSide("funds-split", true);
    return;
  }
  empty.hidden = true;
  pie.hidden = false;
  const percents = sharePercents(slices.map((slice) => slice.amount));
  let cursor = 0;
  const stops = [];
  slices.forEach((slice, index) => {
    const color = TAX_COLORS[index % TAX_COLORS.length];
    const next = cursor + percents[index];
    stops.push(`${color} ${cursor}% ${next}%`);
    cursor = next;
    const row = document.createElement("p");
    const swatch = document.createElement("i");
    swatch.style.background = color;
    const label = document.createElement("span");
    label.textContent = withColon(slice.name);
    const share = document.createElement("strong");
    share.textContent = `${formatAmount(slice.amount.toString())} ₲ · ${percents[index]}%`;
    row.append(swatch, label, share);
    key.append(row);
  });
  pie.style.background = `conic-gradient(${stops.join(", ")})`;
  setSide("funds-split", true);
}

function cleanNote(item) {
  if (!item || typeof item.id !== "string" || !/^[\w-]{8,}$/.test(item.id)) return null;
  const text = String(item.text || "").trim().slice(0, 280);
  if (!text) return null;
  const replies = Array.isArray(item.replies) ? item.replies.map((reply) => {
    if (!reply || typeof reply.id !== "string") return null;
    const replyText = String(reply.text || "").trim().slice(0, 280);
    if (!replyText) return null;
    return { id: reply.id, text: replyText, ts: Number(reply.ts) || Date.now() };
  }).filter(Boolean).slice(0, 20) : [];
  return {
    id: item.id,
    text,
    anonymous: item.anonymous === true,
    accountId: typeof item.accountId === "string" ? item.accountId : "",
    name: String(item.name || "").slice(0, 40),
    ts: Number(item.ts) || Date.now(),
    seen: item.seen === true,
    replies,
  };
}

function saveNotes() {
  localStorage.setItem(NOTES, JSON.stringify(notes.slice(0, 80)));
  mirrorData();
}

function takeNote(body) {
  if (!body || typeof body.id !== "string" || !remember(body.id)) return;
  const account = state.accounts.find((item) => item.id === body.accountId);
  const text = String(body.text || "").trim().slice(0, 280);
  if (!account || body.ph !== account.ph || !text) {
    if (body.id) publishReject(body.id, account ? "The password did not match." : "That account was removed.");
    return;
  }
  if ((state.settings.blockedMessages || []).includes(account.id)) {
    publishReject(body.id, "This account cannot send messages.");
    return;
  }
  notes.unshift(cleanNote({
    id: body.id,
    text,
    anonymous: body.anonymous === true,
    accountId: account.id,
    name: account.name,
    ts: Date.now(),
    seen: false,
  }));
  notes.splice(80);
  saveNotes();
  renderNotes();
  paintTabBadges();
  showBanner(body.anonymous === true ? "Anonymous message" : `${account.name} sent a message`, "notes");
}

function renderNotes() {
  const list = $("notes-list");
  const empty = $("notes-empty");
  const label = $("notes-label");
  const unread = notes.filter((item) => item && !item.seen).length;
  if (label) label.textContent = unread ? `Terminal messages (${unread})` : "Terminal messages";
  const homeCount = $("home-notes-count");
  const homeNotes = $("home-notes");
  if (homeCount) {
    homeCount.hidden = unread < 1;
    homeCount.textContent = unread > 9 ? "9+" : String(unread);
  }
  if (homeNotes) homeNotes.setAttribute("aria-label", unread ? `Messages (${unread})` : "Messages");
  if (!list || !empty) return;
  const page = $("notes-page");
  if (page) page.classList.toggle("is-bin", notesBin);
  const bin = $("notes-bin");
  if (bin) bin.classList.toggle("is-on", notesBin);
  list.replaceChildren();
  empty.hidden = notes.length > 0;
  notes.forEach((item, index) => {
    const row = cleanNote(item);
    if (!row) return;
    notes[index] = row;
    const swipe = document.createElement("div");
    swipe.className = "swipe note-swipe";
    const actions = document.createElement("div");
    actions.className = "swipe-actions one";
    const trash = document.createElement("button");
    trash.type = "button";
    trash.className = "swipe-trash";
    trash.setAttribute("aria-label", "Delete message");
    trash.innerHTML = trashMarkup();
    trash.addEventListener("click", () => deleteNote(row.id));
    actions.append(trash);
    const card = document.createElement("article");
    card.className = row.seen ? "note-card" : "note-card is-new";
    const who = document.createElement("strong");
    if (row.anonymous) who.textContent = "Anonymous";
    else paintPersonLine(who, personAccount(row.accountId, row.name), row.name || "Account");
    const when = document.createElement("time");
    when.dateTime = new Date(row.ts).toISOString();
    when.textContent = formatWhen(row.ts);
    const text = document.createElement("p");
    text.textContent = row.text;
    card.append(who, when, text);
    if (row.replies.length) {
      const replies = document.createElement("div");
      replies.className = "note-replies";
      row.replies.forEach((reply) => {
        const line = document.createElement("p");
        line.textContent = `Reply: ${reply.text}`;
        replies.append(line);
      });
      card.append(replies);
    }
    if (!notesBin && row.accountId) {
      const replyBox = document.createElement("div");
      replyBox.className = "note-reply";
      const input = document.createElement("textarea");
      input.maxLength = 280;
      input.placeholder = "Reply to this account";
      const send = document.createElement("button");
      send.type = "button";
      send.className = "btn";
      send.textContent = "Reply";
      send.addEventListener("click", () => replyToNote(row.id, input.value));
      replyBox.append(input, send);
      card.append(replyBox);
    }
    swipe.append(actions, card);
    list.append(swipe);
  });
}

function deleteNote(id) {
  const index = notes.findIndex((item) => item && item.id === id);
  if (index < 0) return;
  notes.splice(index, 1);
  saveNotes();
  renderNotes();
}

async function replyToNote(id, value) {
  const note = notes.find((item) => item && item.id === id);
  const text = String(value || "").trim().slice(0, 280);
  if (!note || !note.accountId || !text) {
    toast("Type a reply first.");
    return;
  }
  const reply = { id: uid(), text, ts: Date.now() };
  note.replies = [...(note.replies || []), reply].slice(-20);
  saveNotes();
  renderNotes();
  try {
    await publish("Network replied", {
      v: 1,
      kind: "note-reply",
      id: reply.id,
      noteId: note.id,
      accountId: note.accountId,
      text,
      ts: reply.ts,
    });
    toast("Reply sent");
  } catch {
    toast("Saved on this phone. The Terminal will catch up when the connection is back.");
  }
  publishLedger([]).catch(() => {});
}

function openNotes() {
  notes.forEach((item) => {
    if (item) item.seen = true;
  });
  saveNotes();
  renderNotes();
  setSide("notes-page", true);
}

function fillFacts(table, rows) {
  if (!table) return;
  table.replaceChildren();
  rows.forEach(([label, value]) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = withColon(label);
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(name, cell);
    table.append(row);
  });
}

function euroOf(amount) {
  let rate;
  try { rate = BigInt(state.settings.euroRate || DEFAULT_EURO); } catch { rate = BigInt(DEFAULT_EURO); }
  if (rate <= 0n) return "—";
  const sign = amount < 0n ? "-" : "";
  const abs = amount < 0n ? -amount : amount;
  const cents = (abs * 100n) / rate;
  return `${sign}${formatFull((cents / 100n).toString())}.${(cents % 100n).toString().padStart(2, "0")} EUR`;
}

function sessionSpanMs(record) {
  const end = record.live ? Date.now() : Number(record.ended) || record.started;
  return Math.max(0, end - record.started);
}

function bankSessionStats(rows) {
  const all = Array.isArray(rows) ? rows : sessionChrono();
  const people = state.accounts.filter((account) => !skippedAttendance(account.id));
  let expected = 0;
  let present = 0;
  let ms = 0;
  all.forEach((record) => {
    ms += sessionSpanMs(record);
    people.forEach((account) => {
      expected += 1;
      if ((record.present || []).includes(account.id)) present += 1;
    });
  });
  return {
    rate: expected ? `${Math.round((present * 100) / expected)}%` : "",
    avg: all.length ? sessionSpanText(ms / all.length) : "",
  };
}

function accountSessionStats(account) {
  if (skippedAttendance(account.id)) return { rate: "Skipped", avg: "Skipped" };
  const all = sessionChrono();
  let present = 0;
  let ms = 0;
  all.forEach((record) => {
    if (!(record.present || []).includes(account.id)) return;
    present += 1;
    ms += sessionSpanMs(record);
  });
  return {
    rate: all.length ? `${Math.round((present * 100) / all.length)}%` : "No sessions yet",
    avg: present ? sessionSpanText(ms / present) : "No sessions attended",
  };
}

function ordinalPlace(n) {
  const value = Number(n) || 0;
  const teen = value % 100;
  if (teen >= 11 && teen <= 13) return `${value}th`;
  if (value % 10 === 1) return `${value}st`;
  if (value % 10 === 2) return `${value}nd`;
  if (value % 10 === 3) return `${value}rd`;
  return `${value}th`;
}

function leaderboardPlace(account) {
  if (isClosedAccount(account)) return "";
  const ranked = state.accounts.filter((item) => !isClosedAccount(item)).sort((a, b) => {
    const left = BigInt(b.bal || "0");
    const right = BigInt(a.bal || "0");
    if (left > right) return 1;
    if (left < right) return -1;
    return a.name.localeCompare(b.name);
  });
  const index = ranked.findIndex((item) => item.id === account.id);
  return index < 0 ? "" : ordinalPlace(index + 1);
}

function requestMoved(item) {
  if (!item || item.status === "pending" || item.status === "denied" || item.status === "review") return 0n;
  try { return BigInt(item.applied || item.amount || "0"); } catch { return 0n; }
}

function accountMoneyFlow(account) {
  let received = 0n;
  let spent = 0n;
  listedRequests().forEach((item) => {
    const amount = requestMoved(item);
    if (amount <= 0n) return;
    const memo = String(item.memo || "");
    if (memo === "Casino cash in" || memo === "Casino cash out" || memo === "Income tax invoice" || memo === "Income tax refund" || memo === "Tax on gaming profits") return;
    if (item.op === "deposit" && item.accountId === account.id) received += amount;
    else if (item.op === "withdraw" && item.accountId === account.id) spent += amount;
    else if (isTransfer(item)) {
      if (item.accountId === account.id) spent += amount;
      if (item.toId === account.id) received += amount;
    }
  });
  listedPlays().forEach((play) => {
    if (play.accountId !== account.id) return;
    if (play.status === "chips" || play.status === "out") spent += looseBig(play.amount);
    if (play.status === "out") received += looseBig(play.cashOut) - looseBig(play.tax);
  });
  listedTaxes().forEach((item) => {
    if (item.accountId !== account.id || item.status !== "paid") return;
    spent += looseBig(item.totals?.invoice || item.totals?.tax || "0");
  });
  return { received, spent };
}

function accountGrowthText(account) {
  const row = lastSessionBooks().find((item) => item.id === account.id);
  if (!row) return "No last session yet";
  const delta = BigInt(account.bal || "0") - BigInt(row.bal || "0");
  if (delta === 0n) return "No change";
  const size = formatAmount((delta < 0n ? -delta : delta).toString());
  return `${delta > 0n ? "+" : "-"}${size} ₲`;
}

function accountCasino(account) {
  let cashIn = 0n;
  let cashOut = 0n;
  listedPlays().forEach((play) => {
    if (play.accountId !== account.id) return;
    if (play.status === "chips" || play.status === "out") cashIn += looseBig(play.amount);
    if (play.status === "out") cashOut += looseBig(play.cashOut);
  });
  return { cashIn, cashOut };
}

function accountTaxPaid(account) {
  return listedTaxes().reduce((sum, item) => {
    if (item.accountId !== account.id || item.status !== "paid") return sum;
    return sum + looseBig(item.totals?.invoice || "0");
  }, 0n);
}

function isTaxSink(account) {
  return Boolean(account && state.settings.taxAccountId && account.id === state.settings.taxAccountId);
}

function fitFlowAmount(node) {
  if (!node) return;
  let size = 20;
  node.style.fontSize = "20px";
  while (size > 11 && node.scrollWidth > node.clientWidth + 1) {
    size -= 1;
    node.style.fontSize = `${size}px`;
  }
}

function paintAccountFlow(box, received, spent) {
  if (!box) return;
  const total = received + spent;
  const recvPct = total > 0n ? Number((received * 100n) / total) : 0;
  const spentPct = total > 0n ? 100 - recvPct : 0;
  box.replaceChildren();
  const pair = document.createElement("div");
  pair.className = "account-flow-pair";
  [
    ["TOTAL RECEIVED", received, "up", "#1f8a4c", "+"],
    ["TOTAL SPENT", spent, "down", "#a33b3b", "-"],
  ].forEach(([label, amount, arrow, color, sign]) => {
    const col = document.createElement("div");
    col.className = "account-flow-col";
    const title = document.createElement("p");
    title.className = "account-flow-kicker";
    title.textContent = label;
    const mark = document.createElement("p");
    mark.className = `account-flow-arrow ${arrow}`;
    mark.style.color = color;
    mark.textContent = arrow === "up" ? "↑" : "↓";
    const value = document.createElement("strong");
    value.textContent = `${sign}${formatFull(amount.toString())}`;
    const unit = document.createElement("span");
    unit.textContent = "GZBT";
    col.append(title, mark, value, unit);
    pair.append(col);
  });
  const bar = document.createElement("div");
  bar.className = "account-flow-bar";
  const recvBar = document.createElement("span");
  recvBar.style.width = `${recvPct}%`;
  recvBar.style.background = "#1f8a4c";
  const spentBar = document.createElement("span");
  spentBar.style.width = `${spentPct}%`;
  spentBar.style.background = "#a33b3b";
  bar.append(recvBar, spentBar);
  const share = document.createElement("p");
  share.className = "account-flow-share";
  share.textContent = `${recvPct}% received  ${spentPct}% spent`;
  box.append(pair, bar, share);
  requestAnimationFrame(() => {
    pair.querySelectorAll("strong").forEach((node) => fitFlowAmount(node));
  });
}

function paintAccountBars(box, items) {
  if (!box) return;
  const max = items.reduce((top, item) => {
    const size = item.amount < 0n ? -item.amount : item.amount;
    return size > top ? size : top;
  }, 1n);
  box.replaceChildren();
  items.forEach((item) => {
    const col = document.createElement("div");
    col.className = "flow-col";
    const bar = document.createElement("div");
    bar.className = "flow-bar";
    const size = item.amount < 0n ? -item.amount : item.amount;
    bar.style.height = `${Math.max(8, Number((size * 96n) / max))}px`;
    bar.style.background = item.color;
    const name = document.createElement("p");
    name.textContent = item.label;
    const value = document.createElement("strong");
    value.textContent = item.text;
    col.append(bar, name, value);
    box.append(col);
  });
}

function flagMarkup(kind) {
  const color = kind === "spend" ? "#c0392b" : kind === "report" ? "#6b3fa0" : "#c48a12";
  const label = kind === "spend" ? "High spend" : kind === "report" ? "Reported" : "Low balance";
  return `<span class="acct-flag is-${kind}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 3v18" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4h11l-2.4 4L18 12H7z" fill="${color}"/></svg></span>`;
}

function spendWindowStart() {
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  const today = day.getTime();
  const sessionStart = sessionLive ? Number(sessionLive.started) || 0 : 0;
  return Math.max(today, sessionStart);
}

function accountSpendSince(account, since) {
  let spent = 0n;
  listedRequests().forEach((item) => {
    if ((Number(item.ts) || 0) < since) return;
    const amount = requestMoved(item);
    if (amount <= 0n) return;
    const memo = String(item.memo || "");
    if (memo === "Casino cash in" || memo === "Casino cash out" || memo === "Income tax invoice" || memo === "Income tax refund" || memo === "Tax on gaming profits") return;
    if (item.op === "withdraw" && item.accountId === account.id) spent += amount;
    else if (isTransfer(item) && item.accountId === account.id) spent += amount;
  });
  listedPlays().forEach((play) => {
    if (play.accountId !== account.id) return;
    if ((Number(play.ts) || 0) < since) return;
    if (play.status === "chips" || play.status === "out") spent += looseBig(play.amount);
  });
  listedTaxes().forEach((item) => {
    if (item.accountId !== account.id || item.status !== "paid") return;
    if ((Number(item.ts) || 0) < since) return;
    spent += looseBig(item.totals?.invoice || item.totals?.tax || "0");
  });
  return spent;
}

function accountFlagKinds(account) {
  const kinds = [];
  if (!account || isClosedAccount(account)) return kinds;
  const low = BigInt(state.settings.lowFlag || "0");
  const spend = BigInt(state.settings.spendFlag || "0");
  if (low > 0n && BigInt(account.bal || "0") <= low) kinds.push("low");
  if (spend > 0n && accountSpendSince(account, spendWindowStart()) >= spend) kinds.push("spend");
  return kinds;
}

function isClosedAccount(account) {
  if (!account) return false;
  return account.id === state.settings.taxAccountId || account.id === state.settings.gamingAccountId;
}

function accountOpenedText(account) {
  const opened = Number(account?.opened) || 0;
  if (opened > 0) return sessionDateLong(opened);
  const times = [];
  requests.forEach((item) => {
    if (item.accountId === account.id || item.toId === account.id) times.push(Number(item.ts) || 0);
  });
  const first = times.filter(Boolean).sort((a, b) => a - b)[0];
  return first ? sessionDateLong(first) : "Not recorded";
}

function paintAccountName(node, account, query, showFlags) {
  if (!node || !account) return;
  node.replaceChildren();
  const photo = accountPhotoNode(account);
  if (photo) node.append(photo);
  const label = document.createElement("span");
  label.className = "acct-name-text";
  label.append(highlightMatch(account.name, query));
  node.append(label);
  if (isBirthdayToday(account)) node.insertAdjacentHTML("beforeend", cakeMarkup());
  if (showFlags === false) return;
  accountFlagKinds(account).forEach((kind) => {
    node.insertAdjacentHTML("beforeend", flagMarkup(kind));
  });
}

function accountById(id) {
  return (state.accounts || []).find((account) => account.id === id) || null;
}

function accountByName(name) {
  const needle = String(name || "").trim().toLowerCase();
  if (!needle) return null;
  return (state.accounts || []).find((account) => String(account.name || "").trim().toLowerCase() === needle) || null;
}

function personAccount(id, name) {
  return accountById(id) || accountByName(name);
}

function paintPersonLine(node, account, text, query) {
  if (!node) return;
  node.classList.add("person-line");
  node.replaceChildren();
  const photo = accountPhotoNode(account);
  if (photo) node.append(photo);
  const label = document.createElement("span");
  label.className = "search-text";
  label.append(highlightMatch(text != null ? String(text) : ((account && account.name) || ""), query || ""));
  node.append(label);
}

function paintPickerPerson(node, value, label) {
  if (!node) return;
  const account = value ? accountById(value) : null;
  const person = Boolean(account && (label === account.name || String(label || "").indexOf(account.name) === 0));
  node.classList.toggle("is-person", person);
  node.replaceChildren();
  const photo = person ? accountPhotoNode(account) : null;
  if (photo) node.append(photo);
  node.append(document.createTextNode(label || ""));
}

function accountStatementLines(account) {
  return listedRequests().filter((item) => {
    if (!item || !item.status || item.status === "pending") return false;
    return item.accountId === account.id || item.toId === account.id;
  });
}

function statementKind(item) {
  if (isTransfer(item)) return "Transfer";
  if (item.op === "withdraw") return "Withdrawal";
  if (item.op === "deposit") return "Deposit";
  return item.op || "Exchange";
}

function fillAccountStatement(account) {
  const box = $("account-statement");
  if (!box || !account) return;
  const flow = accountMoneyFlow(account);
  const lines = accountStatementLines(account).slice().sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
  box.replaceChildren();
  const title = document.createElement("h1");
  title.textContent = `${account.name} statement`;
  const when = document.createElement("p");
  when.className = "exchange-print-when";
  when.textContent = `${formatWhen(Date.now())} · ${lines.length} exchange${lines.length === 1 ? "" : "s"}`;
  const balance = document.createElement("p");
  balance.className = "statement-balance";
  balance.textContent = `Balance: ${formatFull(account.bal)} GZBT`;
  box.append(title, when, balance);
  const facts = document.createElement("table");
  facts.className = "exchange-print-table statement-facts";
  const factHead = document.createElement("tr");
  const factLabels = ["Balance", "Amount received", "Amount spent"];
  const factValues = [
    `${formatFull(account.bal)} GZBT`,
    `${formatFull(flow.received.toString())} GZBT`,
    `${formatFull(flow.spent.toString())} GZBT`,
  ];
  factLabels.forEach((label) => {
    const cell = document.createElement("th");
    cell.textContent = withColon(label);
    factHead.append(cell);
  });
  const factRow = document.createElement("tr");
  factValues.forEach((value) => {
    const cell = document.createElement("td");
    cell.textContent = value;
    factRow.append(cell);
  });
  facts.append(factHead, factRow);
  box.append(facts);
  const sign = document.createElement("div");
  sign.className = "statement-sign";
  const signName = document.createElement("p");
  signName.textContent = "Luke Anthony";
  const signLine = document.createElement("div");
  signLine.className = "statement-sign-line";
  const signLabel = document.createElement("p");
  signLabel.textContent = "Signature";
  sign.append(signName, signLine, signLabel);
  box.append(sign);
  const head = document.createElement("h2");
  head.textContent = "Transfers and exchanges";
  box.append(head);
  if (!lines.length) {
    const empty = document.createElement("p");
    empty.textContent = "No transfers or exchanges yet.";
    box.append(empty);
  } else {
    appendPrintDays(box, lines, true);
  }
}

function statementRangeDefaults() {
  const today = isoDay(Date.now());
  const last = sessionLive || sessions[0];
  const start = last && Number(last.started) ? isoDay(last.started) : today;
  return { from: start, to: today };
}

function readStatementRange() {
  const from = typedDay($("statement-from")?.value || "");
  const to = typedDay($("statement-to")?.value || "");
  return { from, to };
}

function applyStatementRange() {
  const range = readStatementRange();
  if (typeof window.setStatementRange === "function") window.setStatementRange(range.from, range.to);
}

function paintStatementPage() {
  const account = state.accounts.find((item) => item.id === viewingAccountId);
  const body = $("statement-page-body");
  if (!account || !body) return;
  applyStatementRange();
  loadAllHistorySigns().then(() => {
    if (viewingAccountId !== account.id) return;
    fillAccountStatement(account);
    const sheetNow = $("account-statement");
    body.replaceChildren();
    if (sheetNow) {
      const copy = sheetNow.cloneNode(true);
      copy.hidden = false;
      copy.removeAttribute("hidden");
      copy.id = "statement-page-sheet";
      body.append(copy);
      paintPrintSigns(copy);
    }
  });
  fillAccountStatement(account);
  const sheet = $("account-statement");
  body.replaceChildren();
  if (sheet) {
    const copy = sheet.cloneNode(true);
    copy.hidden = false;
    copy.removeAttribute("hidden");
    copy.id = "statement-page-sheet";
    body.append(copy);
    paintPrintSigns(copy);
  }
}

function openAccountStatement() {
  const account = state.accounts.find((item) => item.id === viewingAccountId);
  if (!account) return;
  const defaults = statementRangeDefaults();
  if ($("statement-from")) $("statement-from").value = showDay(defaults.from);
  if ($("statement-to")) $("statement-to").value = showDay(defaults.to);
  paintStatementPage();
  setSide("statement-page", true);
}

async function printAccountStatement() {
  const account = state.accounts.find((item) => item.id === viewingAccountId);
  if (!account) return;
  await loadAllHistorySigns();
  applyStatementRange();
  fillAccountStatement(account);
  const box = $("account-statement");
  if (box) box.hidden = false;
  document.body.classList.add("print-statement");
  paintPrintSigns(box);
  window.print();
}

const assetPrintInk = new WeakMap();

function fillAssetCertificate(item) {
  const box = $("asset-print");
  if (!box || !item) return;
  box.replaceChildren();
  const crest = document.createElement("p");
  crest.className = "asset-print-kicker";
  crest.textContent = "Gizbit Network";
  const title = document.createElement("h1");
  title.textContent = "Certificate of Ownership";
  const name = document.createElement("h2");
  name.textContent = item.name || "Asset";
  const when = document.createElement("p");
  when.className = "asset-print-when";
  when.textContent = formatWhen(Date.now());
  box.append(crest, title, name, when);
  const table = document.createElement("table");
  table.className = "asset-print-table";
  const rows = [
    ["Description", item.note || "—"],
    ["Asking price", `${formatFull(item.price || "0")} GZBT`],
    ["Status", item.claimed ? "Claimed" : "Unclaimed"],
    ["Owner", item.claimed ? (item.owner || "—") : "—"],
    ["Amount paid", item.claimed ? `${formatFull(item.paid || item.price || "0")} GZBT` : "—"],
  ];
  rows.forEach(([label, value]) => {
    const row = document.createElement("tr");
    const th = document.createElement("th");
    th.textContent = withColon(label);
    const td = document.createElement("td");
    td.textContent = value;
    row.append(th, td);
    table.append(row);
  });
  box.append(table);
  const signs = document.createElement("div");
  signs.className = "asset-print-signs";
  [
    ["Owner signature", cleanSign(item.buyerSign || item.sign || [])],
    ["Luke Anthony", cleanSign(item.lukeSign || [])],
  ].forEach(([label, strokes]) => {
    const block = document.createElement("div");
    block.className = "asset-print-sign-block";
    const cap = document.createElement("p");
    cap.textContent = label;
    const canvas = document.createElement("canvas");
    canvas.className = "asset-print-sign";
    canvas.width = 280;
    canvas.height = 90;
    assetPrintInk.set(canvas, strokes);
    const line = document.createElement("div");
    line.className = "asset-print-sign-line";
    block.append(cap, canvas, line);
    signs.append(block);
  });
  box.append(signs);
  const foot = document.createElement("p");
  foot.className = "asset-print-foot";
  foot.textContent = "This certificate records the ownership of the asset named above on the Gizbit Network.";
  box.append(foot);
}

function assetSignAspect() {
  const pad = document.querySelector(".sign-view");
  if (pad && pad.clientWidth > 2 && pad.clientHeight > 2) return pad.clientWidth / pad.clientHeight;
  return 2;
}

function paintAssetPrintSigns(box) {
  if (!box) return;
  const aspect = assetSignAspect();
  box.querySelectorAll("canvas.asset-print-sign").forEach((canvas) => {
    const width = Math.max(canvas.clientWidth || canvas.offsetWidth || 320, 1);
    canvas.style.height = `${Math.max(72, Math.round(width / aspect))}px`;
    paintSignature(canvas, assetPrintInk.get(canvas) || [], 0.8);
  });
}

function printAssetCertificate() {
  const item = assets.find((row) => row.id === assetDetailId);
  if (!item) return;
  fillAssetCertificate(item);
  const box = $("asset-print");
  if (box) box.hidden = false;
  document.body.classList.add("print-asset");
  paintAssetPrintSigns(box);
  window.print();
}

const exchangePrintInk = new WeakMap();

function exchangePrintStatus(item) {
  if (item.refunded) return "Refunded";
  if (item.status === "denied") return "Denied";
  if (item.status === "pending") return "Pending";
  if (item.status === "pending-debt") return "Partly paid";
  if (item.status === "disbursed") return "Disbursed";
  if (item.status === "done" || item.status === "sent" || item.status === "whole") return "Approved";
  return "Approved";
}

function exchangePrintFrom(item) {
  if (item.op === "deposit") return "Cash";
  return item.name || "Account";
}

function exchangePrintTo(item) {
  if (isTransfer(item)) return item.toName || "another account";
  if (item.op === "withdraw") return "Cash";
  if (item.op === "deposit") return item.name || "Account";
  return item.toName || item.name || "Account";
}

function appendPrintDays(box, lines, statement) {
  const groups = [];
  lines.forEach((item) => {
    const key = dayKey(item.ts);
    let group = groups.find((entry) => entry.key === key);
    if (!group) {
      group = { key, ts: item.ts, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  });
  groups.forEach((group) => {
    const section = document.createElement("section");
    section.className = "exchange-print-day";
    const head = document.createElement("h2");
    head.textContent = dayLabel(group.ts);
    const table = document.createElement("table");
    table.className = "exchange-print-table";
    const header = document.createElement("tr");
    (statement
      ? ["Time", "Type", "Sender", "Recipient", "Amount", "Description", "Signature"]
      : ["When", "Type", "Sender", "Recipient", "Amount", "Description", "Status", "Signature"]).forEach((label) => {
      const cell = document.createElement("th");
      cell.textContent = withColon(label);
      header.append(cell);
    });
    table.append(header);
    group.items.forEach((item) => {
      const row = document.createElement("tr");
      (statement
        ? [
          sessionClockTime(item.ts),
          statementKind(item),
          exchangePrintFrom(item),
          exchangePrintTo(item),
          `${formatFull(item.amount || "0")} GZBT`,
          exchangeMemo(item) || "—",
        ]
        : [
          formatWhen(item.ts),
          statementKind(item),
          exchangePrintFrom(item),
          exchangePrintTo(item),
          `${formatFull(item.amount || "0")} GZBT`,
          exchangeMemo(item) || "—",
          exchangePrintStatus(item),
        ]).forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      });
      const signCell = document.createElement("td");
      signCell.className = "exchange-print-sign-cell";
      const canvas = document.createElement("canvas");
      canvas.className = "exchange-print-sign";
      canvas.width = 144;
      canvas.height = 52;
      canvas.setAttribute("aria-label", exchangeHasSign(item) ? "Signature" : "No signature");
      exchangePrintInk.set(canvas, exchangeSign(item));
      signCell.append(canvas);
      row.append(signCell);
      table.append(row);
    });
    section.append(head, table);
    box.append(section);
  });
}

function fillExchangePrint() {
  const box = $("exchange-print");
  if (!box) return;
  const lines = requests.filter((item) => item && item.ts && passesExchangePane(item)).slice().sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
  box.replaceChildren();
  const title = document.createElement("h1");
  title.textContent = "Registered Exchanges";
  const when = document.createElement("p");
  when.className = "exchange-print-when";
  when.textContent = `${formatWhen(Date.now())} · ${lines.length} exchange${lines.length === 1 ? "" : "s"}`;
  box.append(title, when);
  if (!lines.length) {
    const empty = document.createElement("p");
    empty.textContent = "No exchanges yet.";
    box.append(empty);
    return;
  }
  appendPrintDays(box, lines);
}

function paintPrintSigns(box) {
  if (!box) return;
  box.querySelectorAll("canvas.exchange-print-sign").forEach((canvas) => {
    paintSignature(canvas, exchangePrintInk.get(canvas) || [], 0.7);
  });
}

async function printExchanges() {
  await loadAllHistorySigns();
  fillExchangePrint();
  const box = $("exchange-print");
  if (box) box.hidden = false;
  document.body.classList.add("print-exchanges");
  paintPrintSigns(box);
  window.print();
}

const taxPrintInk = new WeakMap();

function taxPrintLogo() {
  const wrap = document.createElement("div");
  wrap.className = "tax-print-logo";
  wrap.innerHTML = `<svg viewBox="0 0 64 48" aria-hidden="true"><path fill="currentColor" d="M32 1.5 60 16H4L32 1.5z"/><path fill="currentColor" d="M2 16h60v5H2z"/><path fill="currentColor" d="M7 22h9v3H7zm13 0h9v3h-9zm13 0h9v3h-9zm13 0h9v3h-9z"/><path fill="currentColor" d="M8.2 25h6.6v12H8.2zm13 0h6.6v12h-6.6zm13 0h6.6v12h-6.6zm13 0h6.6v12h-6.6z"/><path fill="currentColor" d="M7 37h9v2.4H7zm13 0h9v2.4h-9zm13 0h9v2.4h-9zm13 0h9v2.4h-9z"/><path fill="currentColor" d="M6 40.2h52v2.6H6zM2 43.2h60v2.4H2zM0 46h64v2H0z"/></svg>`;
  const cap = document.createElement("p");
  cap.textContent = "NATIONAL GIZBIT GOVERNMENT";
  wrap.append(cap);
  return wrap;
}

function taxPrintCell(text, numeric) {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (numeric) cell.className = "num";
  return cell;
}

function taxPrintBlankForm() {
  return {
    blank: true,
    business: "",
    owner: "",
    session: "",
    sheet: "",
    sign: [],
    lines: [],
    expenses: [],
    vatRate: state.settings.vatRate || DEFAULT_VAT,
    lowRate: state.settings.profitLow || DEFAULT_PROFIT_LOW,
    highRate: state.settings.profitHigh || DEFAULT_PROFIT_HIGH,
    threshold: state.settings.profitThreshold || DEFAULT_PROFIT_THRESHOLD,
    totals: { revenue: "0", vat: "0", profit: "0", expenses: "0", tax: "0", invoice: "0" },
  };
}

function casinoAccountName() {
  const casino = state.accounts.find((account) => account.id === state.settings.gamingAccountId);
  return (casino && casino.name) || "Diamond Resort Casino";
}

function isCasinoFiledTax(item) {
  return Boolean(item && String(item.id || "").endsWith("-casino-tax"));
}

function casinoOwnerName(item) {
  if (!item) return casinoAccountName();
  if (isCasinoFiledTax(item)) return casinoAccountName();
  return item.owner || "";
}

function rewriteCasinoTaxOwners() {
  const name = casinoAccountName();
  const casinoId = state.settings.gamingAccountId || "";
  let changed = false;
  taxes.forEach((item) => {
    if (!isCasinoFiledTax(item)) return;
    if (item.owner !== name) {
      item.owner = name;
      changed = true;
    }
    if (casinoId && item.accountId !== casinoId) {
      item.accountId = casinoId;
      changed = true;
    }
    if (item.business !== name) {
      item.business = name;
      changed = true;
    }
  });
  if (!changed) return false;
  saveTaxes();
  if (typeof publishTaxSnapshot === "function") publishTaxSnapshot().catch(() => {});
  return true;
}

function fillTaxPrintPageOne(item) {
  const page = document.createElement("section");
  page.className = "tax-print-page";
  const top = document.createElement("div");
  top.className = "tax-print-top";
  const id = document.createElement("table");
  id.className = "tax-print-id";
  [
    ["BUSINESS NAME", item.business || ""],
    ["OWNER FULL NAME", casinoOwnerName(item)],
    ["SESSION NUMBER", item.session || ""],
    ["SHEET NUMBER", item.sheet || ""],
  ].forEach(([label, value]) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.textContent = label;
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(name, cell);
    id.append(row);
  });
  const signRow = document.createElement("tr");
  signRow.className = "tax-print-sign-row";
  const signName = document.createElement("th");
  signName.textContent = "SIGNATURE";
  const signCell = document.createElement("td");
  const canvas = document.createElement("canvas");
  canvas.className = "tax-print-sign";
  canvas.width = 280;
  canvas.height = 64;
  canvas.setAttribute("aria-label", cleanSign(item.sign).length ? "Signature" : "No signature");
  taxPrintInk.set(canvas, cleanSign(item.sign));
  signCell.append(canvas);
  signRow.append(signName, signCell);
  id.append(signRow);
  top.append(id, taxPrintLogo());
  const unit = document.createElement("p");
  unit.className = "tax-print-unit";
  unit.textContent = "*BILLION (GZBT ₲)";
  const table = document.createElement("table");
  table.className = "tax-print-table tax-print-goods";
  const head = document.createElement("tr");
  ["DESCRIPTION OF GOODS", "PURCHASER", "QNT", "GROSS AMOUNT*", "VAT*", "NET PROFIT*"].forEach((label) => {
    const cell = document.createElement("th");
    cell.textContent = label;
    head.append(cell);
  });
  table.append(head);
  const lines = item.lines || [];
  const rate = item.vatRate || state.settings.vatRate || "0";
  let gross = 0n;
  let vat = 0n;
  let profit = 0n;
  const slots = Math.max(16, lines.length);
  for (let index = 0; index < slots; index += 1) {
    const row = document.createElement("tr");
    const line = lines[index];
    if (line && line.revenue) {
      const parts = splitVat(line.revenue, rate);
      gross += parts.revenue;
      vat += parts.vat;
      profit += parts.profit;
      row.append(
        taxPrintCell(line.name || ""),
        taxPrintCell(line.purchaser || ""),
        taxPrintCell(line.qty ? formatFull(line.qty) : "", true),
        taxPrintCell(formatBillions(parts.revenue), true),
        taxPrintCell(formatBillions(parts.vat), true),
        taxPrintCell(formatBillions(parts.profit), true),
      );
    } else if (line) {
      row.append(
        taxPrintCell(line.name || ""),
        taxPrintCell(line.purchaser || ""),
        taxPrintCell(line.qty ? formatFull(line.qty) : "", true),
        taxPrintCell(""),
        taxPrintCell(""),
        taxPrintCell(""),
      );
    } else {
      row.append(taxPrintCell(""), taxPrintCell(""), taxPrintCell(""), taxPrintCell(""), taxPrintCell(""), taxPrintCell(""));
    }
    table.append(row);
  }
  const total = document.createElement("tr");
  total.className = "is-total";
  total.append(
    taxPrintCell("TOTAL: *"),
    taxPrintCell("N/A"),
    taxPrintCell("N/A"),
    taxPrintCell(item.blank || !lines.some((line) => line.revenue) ? "" : formatBillions(gross), true),
    taxPrintCell(item.blank || !lines.some((line) => line.revenue) ? "" : formatBillions(vat), true),
    taxPrintCell(item.blank || !lines.some((line) => line.revenue) ? "" : formatBillions(profit), true),
  );
  table.append(total);
  const legal = document.createElement("p");
  legal.className = "tax-print-legal";
  legal.textContent = "THE SUBMISSION OF FALSE OR INCORRECT INFORMATION IS PUNISHABLE BY LAW AND MAY RESULT IN FINES";
  page.append(top, unit, table, legal);
  return page;
}

function fillTaxPrintPageTwo(item) {
  const page = document.createElement("section");
  page.className = "tax-print-page";
  const top = document.createElement("div");
  top.className = "tax-print-top";
  const title = document.createElement("h1");
  title.className = "tax-print-title";
  title.textContent = "GROSS TAX PAYABLE";
  top.append(title, taxPrintLogo());
  const unit = document.createElement("p");
  unit.className = "tax-print-unit";
  unit.textContent = "*BILLION (GZBT ₲)";
  const totals = item.totals || { revenue: "0", vat: "0", profit: "0", expenses: "0", tax: "0" };
  const showAmounts = !item.blank && (item.lines || []).some((line) => line.revenue);
  const sum = document.createElement("table");
  sum.className = "tax-print-table tax-print-sum";
  [
    ["TOTAL REVENUE*", showAmounts ? formatBillions(totals.revenue) : ""],
    ["TOTAL EXPENSES*", showAmounts || (item.expenses || []).length ? formatBillions(totals.expenses || "0") : ""],
    ["TOTAL PROFITS*", showAmounts ? formatBillions(totals.profit) : ""],
  ].forEach(([label, value]) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.textContent = label;
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(name, cell);
    sum.append(row);
  });
  const levy = document.createElement("table");
  levy.className = "tax-print-table tax-print-levy";
  const levyHead = document.createElement("tr");
  ["NAME", "TOTAL*", "TAX RATE (%)", "GROSS TAX*"].forEach((label) => {
    const cell = document.createElement("th");
    cell.textContent = label;
    levyHead.append(cell);
  });
  levy.append(levyHead);
  const threshold = BigInt(item.threshold || state.settings.profitThreshold || "0");
  const taxable = BigInt(totals.profit || "0");
  const under = taxable < threshold ? taxable : threshold;
  const over = taxable > threshold ? taxable - threshold : 0n;
  const low = BigInt(item.lowRate || state.settings.profitLow || "0");
  const high = BigInt(item.highRate || state.settings.profitHigh || "0");
  const officialTax = BigInt(totals.tax || "0");
  let underTax = floorBillion((under * low) / 100n);
  let overTax = floorBillion((over * high) / 100n);
  const drift = officialTax - (underTax + overTax);
  if (over > 0n) overTax += drift;
  else underTax += drift;
  const levyRows = [
    [`PROFITS UNDER ${formatBillions(threshold)} THRESHOLD`, showAmounts ? formatBillions(under) : "", String(low), showAmounts ? formatBillions(underTax) : ""],
    [`PROFITS OVER ${formatBillions(threshold)} THRESHOLD`, showAmounts ? formatBillions(over) : "", String(high), showAmounts ? formatBillions(overTax) : ""],
    ["VAT*", showAmounts ? formatBillions(totals.revenue) : "", String(item.vatRate || state.settings.vatRate || 0), showAmounts ? formatBillions(totals.vat) : ""],
  ];
  levyRows.forEach((cells) => {
    const row = document.createElement("tr");
    row.append(taxPrintCell(cells[0]), taxPrintCell(cells[1], true), taxPrintCell(cells[2], true), taxPrintCell(cells[3], true));
    levy.append(row);
  });
  const levyTotal = document.createElement("tr");
  levyTotal.className = "is-total";
  levyTotal.append(
    taxPrintCell("TOTAL: *"),
    taxPrintCell("N/A"),
    taxPrintCell("N/A"),
    taxPrintCell(showAmounts ? formatBillions(officialTax + BigInt(totals.vat || "0")) : "", true),
  );
  levy.append(levyTotal);
  page.append(top, unit, sum, levy);
  return page;
}

function networkTaxPrintItem() {
  const sheet = $("tax-sheet");
  if (sheet && sheet.classList.contains("is-open") && taxSheetId) {
    const item = taxes.find((entry) => entry.id === taxSheetId);
    if (item) {
      const lines = item.lines || [];
      const filled = Boolean(item.business || lines.length || (item.expenses || []).length || cleanSign(item.sign).length);
      return { ...item, blank: !filled };
    }
  }
  return taxPrintBlankForm();
}

function fillTaxPrint() {
  const box = $("tax-print");
  if (!box) return;
  const item = networkTaxPrintItem();
  box.replaceChildren(fillTaxPrintPageOne(item), fillTaxPrintPageTwo(item));
}

function paintTaxPrintSigns(box) {
  if (!box) return;
  box.querySelectorAll("canvas.tax-print-sign").forEach((canvas) => {
    paintSignature(canvas, taxPrintInk.get(canvas) || [], 0.8, "#000");
  });
}

function setTaxPrintPageRule(on) {
  let style = $("tax-print-page-rule");
  if (!on) {
    if (style) style.remove();
    return;
  }
  if (!style) {
    style = document.createElement("style");
    style.id = "tax-print-page-rule";
    document.head.append(style);
  }
  style.textContent = "@media print { @page { size: A4; margin: 0; } }";
}

function printTaxes() {
  try {
    fillTaxPrint();
  } catch (err) {
    console.error(err);
    toast("Could not prepare the tax sheet.");
    return;
  }
  const box = $("tax-print");
  if (box) {
    box.hidden = false;
    box.removeAttribute("hidden");
  }
  document.body.classList.add("print-taxes");
  setTaxPrintPageRule(true);
  paintTaxPrintSigns(box);
  window.setTimeout(() => window.print(), 40);
}

function fillAccountPage(id) {
  const account = state.accounts.find((item) => item.id === id);
  if (!account || isClosedAccount(account)) {
    viewingAccountId = "";
    setSide("account-page", false);
    return;
  }
  viewingAccountId = id;
  const title = $("account-page-title");
  if (title) {
    title.replaceChildren();
    title.append(document.createTextNode(account.name));
    if (isBirthdayToday(account)) title.insertAdjacentHTML("beforeend", cakeMarkup());
    accountFlagKinds(account).forEach((kind) => {
      title.insertAdjacentHTML("beforeend", flagMarkup(kind));
    });
  }
  const facts = [];
  const place = leaderboardPlace(account);
  if (place) facts.push(["Leaderboard", place]);
  if (!skippedAttendance(account.id)) {
    const attend = accountSessionStats(account);
    facts.push(["Attendance rate", attend.rate]);
    facts.push(["Average session length", attend.avg]);
  }
  facts.unshift(["Opened", accountOpenedText(account)]);
  if (account.birth) facts.splice(1, 0, ["Birthday", sessionDateLong(new Date(`${account.birth}T00:00:00`).getTime())]);
  const counts = accountMoveCounts(account);
  facts.push(["Deposits", String(counts.deposits)]);
  facts.push(["Withdrawals", String(counts.withdrawals)]);
  facts.push(["Transfers", String(counts.transfers)]);
  facts.push(["Share of bank capacity", accountBankShare(account)]);
  const flags = accountFlagKinds(account).map((kind) => kind === "spend" ? "High spend" : kind === "report" ? "Reported" : "Low balance");
  if (flags.length) facts.push(["Flags", flags.join(", ")]);
  if (isBirthdayToday(account)) facts.push(["Today", "Birthday"]);
  fillFacts($("account-page-facts"), facts);
  paintAccountRecent(account);
  paintAccountPhoto(account);
  const birth = $("account-birth");
  if (birth && document.activeElement !== birth) birth.value = showDay(account.birth);
}

function accountMoveCounts(account) {
  const counts = { deposits: 0, withdrawals: 0, transfers: 0 };
  listedRequests().forEach((item) => {
    if (!item || !item.status || item.status === "pending" || item.status === "denied") return;
    if (isTransfer(item)) {
      if (item.accountId === account.id || item.toId === account.id) counts.transfers += 1;
      return;
    }
    if (item.accountId !== account.id) return;
    if (item.op === "deposit") counts.deposits += 1;
    if (item.op === "withdraw") counts.withdrawals += 1;
  });
  return counts;
}

function accountBankShare(account) {
  const cap = looseBig(state.settings.bankLimit || DEFAULT_BANK_LIMIT);
  if (cap <= 0n) return "—";
  const bal = looseBig(account.bal || "0");
  const pct = Number((bal * 10000n) / cap) / 100;
  return `${pct.toFixed(2)}%`;
}

function paintPhotoButton(button, account) {
  if (!button) return;
  button.replaceChildren();
  if (!account) {
    button.textContent = "?";
    return;
  }
  if (isGovernmentAccount(account)) {
    button.append(governmentPhotoNode("gov-logo-photo"));
    button.setAttribute("aria-label", "Government logo");
    return;
  }
  button.setAttribute("aria-label", "Change account photo");
  if (account.photo) {
    const img = document.createElement("img");
    img.src = account.photo;
    img.alt = `${account.name} photo`;
    button.append(img);
  } else button.textContent = accountInitials(account);
}

function paintAccountPhoto(account) {
  paintPhotoButton($("account-photo"), account);
  const edit = $("account-photo-edit");
  if (edit) edit.hidden = isGovernmentAccount(account);
}

function clearClosedAccountPhotos() {
  const account = state.accounts.find((item) => item.id === state.settings.taxAccountId);
  if (!account || !account.photo) return;
  delete account.photo;
  saveAccounts();
}

function paintAccountRecent(account) {
  const list = $("account-recent");
  const empty = $("account-recent-empty");
  if (!list) return;
  list.replaceChildren();
  const lines = accountStatementLines(account).slice().sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0)).slice(0, 6);
  if (empty) empty.hidden = lines.length > 0;
  lines.forEach((item) => {
    const row = document.createElement("li");
    const when = document.createElement("time");
    when.textContent = formatWhen(item.ts);
    const line = document.createElement("span");
    const verb = isTransfer(item) ? "Transfer" : item.op === "withdraw" ? "Withdrawal" : "Deposit";
    line.textContent = isTransfer(item)
      ? `${verb} · ${formatAmount(item.amount)} ₲ · ${item.accountId === account.id ? item.toName || "another account" : item.name}`
      : `${verb} · ${formatAmount(item.amount)} ₲`;
    row.append(when, line);
    if (exchangeHasSign(item)) {
      row.classList.add("has-sign");
      row.addEventListener("click", () => showSignature(item));
    }
    list.append(row);
  });
}

function openAccountPage(id) {
  const account = state.accounts.find((item) => item.id === id);
  if (!account || isClosedAccount(account)) return;
  fillAccountPage(id);
  setSide("account-page", true);
  const body = $("account-page") && $("account-page").querySelector(".archive-body");
  if (body) body.scrollTop = 0;
}

function saveAccountBirth() {
  const account = state.accounts.find((item) => item.id === viewingAccountId);
  const input = $("account-birth");
  const error = $("account-birth-error");
  if (!account || !input) return;
  const raw = String(input.value || "").trim();
  if (!raw) {
    if (!account.birth) return;
    delete account.birth;
    saveAccounts();
    fillAccountPage(account.id);
    publishLedger([]).catch(() => {});
    return;
  }
  const birth = cleanBirth(raw);
  if (!birth) {
    if (error) error.textContent = "Enter a birthday as DD/MM/YYYY that is not in the future.";
    return;
  }
  if (error) error.textContent = "";
  if (account.birth === birth) {
    input.value = showDay(birth);
    return;
  }
  account.birth = birth;
  input.value = showDay(birth);
  saveAccounts();
  fillAccountPage(account.id);
  publishLedger([]).catch(() => {});
}

function networkAccountChoices() {
  const options = [{ value: "", label: "Select an account" }];
  state.accounts.forEach((account) => {
    if (account.closed) return;
    options.push({ value: account.id, label: account.name });
  });
  return options;
}

function paintNetworkExchange() {
  const slider = $("network-exchange-slider");
  if (slider) slider.dataset.op = networkExchangeOp;
  document.querySelectorAll("#network-exchange-slider button").forEach((button) => {
    button.setAttribute("aria-selected", button.dataset.op === networkExchangeOp ? "true" : "false");
  });
  const transfer = networkExchangeOp === "transfer";
  if ($("network-to-field")) $("network-to-field").hidden = !transfer;
  if ($("network-from-label")) $("network-from-label").textContent = "Sender";
  if ($("network-exchange-go")) $("network-exchange-go").textContent = transfer ? "Transfer" : "Withdraw";
  const from = $("network-from");
  const to = $("network-to");
  if (from) mountPicker(from, networkAccountChoices(), from.dataset.value || "", () => paintNetworkExchangeSign());
  if (to) mountPicker(to, networkAccountChoices(), to.dataset.value || "", () => {});
  const terms = $("network-terms-text");
  if (terms) terms.textContent = transfer ? (state.settings.transferTerms || "") : (state.settings.terms || "");
  paintNetworkExchangeSign();
}

function paintNetworkExchangeSign() {
  const agreed = Boolean($("network-agree")?.checked);
  const block = $("network-sign-block");
  if (block) block.hidden = !agreed;
  if (agreed) requestAnimationFrame(() => drawSignature($("network-sign"), networkExchangeInk));
  const fromId = $("network-from")?.dataset.value || "";
}

function openNetworkExchange() {
  networkExchangeOp = "transfer";
  networkExchangeInk.splice(0, networkExchangeInk.length);
  networkExchangeWarned = "";
  if ($("network-from")) $("network-from").dataset.value = "";
  if ($("network-to")) $("network-to").dataset.value = "";
  if ($("network-amount")) $("network-amount").value = "";
  if ($("network-agree")) $("network-agree").checked = false;
  if ($("network-exchange-error")) $("network-exchange-error").textContent = "";
  paintNetworkExchange();
  setSide("network-exchange", true);
  paintFabs();
  const body = $("network-exchange")?.querySelector(".archive-body");
  if (body) body.scrollTop = 0;
  const pad = $("network-sign");
  if (pad) requestAnimationFrame(() => drawSignature(pad, networkExchangeInk));
}

function recordNetworkExchange(item) {
  requests.unshift(item);
  requests.splice(REQUEST_KEEP);
  saveRequests();
}

function runNetworkExchange() {
  const error = $("network-exchange-error");
  if (error) error.textContent = "";
  const fromId = $("network-from")?.dataset.value || "";
  const from = state.accounts.find((item) => item.id === fromId);
  const amount = parseAmount($("network-amount")?.value || "");
  if (!from) {
    if (error) error.textContent = "Select an account.";
    return;
  }
  if (from.closed || (state.settings.frozenAccounts || []).includes(from.id)) {
    if (error) error.textContent = from.closed ? "That account is closed." : "That account is frozen.";
    return;
  }
  if (amount == null) {
    if (error) error.textContent = "Enter a whole number of gizbits.";
    return;
  }
  if (!$("network-agree")?.checked) {
    if (error) error.textContent = "Agree to the terms first.";
    return;
  }
  const sign = cleanSign(networkExchangeInk);
  if (!sign.length) {
    if (error) error.textContent = "The account sending or withdrawing the gizbits must sign.";
    return;
  }
  if (networkExchangeOp === "transfer") {
    const toId = $("network-to")?.dataset.value || "";
    const to = state.accounts.find((item) => item.id === toId);
    if (!to || to.id === from.id) {
      if (error) error.textContent = "Choose the account that will receive the gizbits.";
      return;
    }
    if (to.closed || (state.settings.frozenAccounts || []).includes(to.id)) {
      if (error) error.textContent = to.closed ? "That account is closed." : "That account is frozen.";
      return;
    }
    const value = BigInt(amount);
    const available = BigInt(from.bal);
    const paid = available < value ? available : value;
    const room = MAX - BigInt(to.bal);
    const move = paid <= room ? paid : (room > 0n ? room : 0n);
    if (move <= 0n) {
      if (error) error.textContent = "That transfer cannot be completed.";
      return;
    }
    from.bal = (available - move).toString();
    to.bal = (BigInt(to.bal) + move).toString();
    saveAccounts();
    settleDebts(to.id);
    recordNetworkExchange({
      id: uid(),
      accountId: from.id,
      name: from.name,
      op: "transfer",
      amount,
      status: move < value ? "pending-debt" : "sent",
      applied: move.toString(),
      toId: to.id,
      toName: to.name,
      sign,
      ts: Date.now(),
    });
    logActivity(`${from.name} transferred ${formatAmount(move.toString())} ₲ to ${to.name}.`);
    render();
    publishLedger([]).catch(() => {});
    setSide("network-exchange", false);
    paintFabs();
    toast(`Transferred ${formatAmount(move.toString())} ₲`);
    return;
  }
  const want = BigInt(amount);
  const available = BigInt(from.bal);
  const paid = available < want ? available : want;
  from.bal = (available - paid).toString();
  saveAccounts();
  recordNetworkExchange({
    id: uid(),
    accountId: from.id,
    name: from.name,
    op: "withdraw",
    amount,
    status: paid < want ? "pending-debt" : "disbursed",
    applied: paid.toString(),
    sign,
    ts: Date.now(),
  });
  logActivity(paid < want
    ? `Withdrew ${formatAmount(paid.toString())} ₲ from ${from.name} (${formatAmount((want - paid).toString())} ₲ pending).`
    : `Withdrew ${formatAmount(paid.toString())} ₲ from ${from.name}. Balance is ${formatAmount(from.bal)} ₲.`);
  render();
  publishLedger([]).catch(() => {});
  setSide("network-exchange", false);
  paintFabs();
  toast(paid < want ? `Withdrew ${formatAmount(paid.toString())} ₲ · remainder pending` : `Withdrew ${formatAmount(paid.toString())} ₲`);
}

function taxForSession(label) {
  let total = 0n;
  paidTaxes().forEach((item) => {
    if (String(item.session || "") !== String(label)) return;
    total += looseBig(item.totals?.tax || "0") + looseBig(item.totals?.vat || "0");
  });
  listedPlays().forEach((play) => {
    if (play.status !== "out" || String(play.session || "") !== String(label)) return;
    total += looseBig(play.tax);
  });
  return total;
}

function paintFundsFlow(incoming, spent, left) {
  const box = $("funds-flow");
  if (!box) return;
  const rows = [
    ["Funds in", incoming, "#8ec5ff"],
    ["Funds spent", spent, "#f08a8a"],
    ["Funds left", left, left < 0n ? "#f08a8a" : "#7dcea0"],
  ].sort((a, b) => {
    const leftSize = a[1] < 0n ? -a[1] : a[1];
    const rightSize = b[1] < 0n ? -b[1] : b[1];
    return leftSize < rightSize ? 1 : leftSize > rightSize ? -1 : 0;
  });
  const max = rows.reduce((top, [, amount]) => {
    const size = amount < 0n ? -amount : amount;
    return size > top ? size : top;
  }, 1n);
  box.classList.remove("has-negative");
  box.classList.add("is-ranked");
  box.replaceChildren();
  rows.forEach(([label, amount, color]) => {
    const row = document.createElement("div");
    row.className = "flow-rank";
    const name = document.createElement("p");
    name.textContent = withColon(label);
    const track = document.createElement("div");
    track.className = "flow-track";
    const bar = document.createElement("div");
    bar.className = amount < 0n ? "flow-bar is-negative" : "flow-bar";
    const size = amount < 0n ? -amount : amount;
    bar.style.width = size > 0n ? `${Math.max(4, Number((size * 100n) / max))}%` : "0";
    bar.style.background = color;
    track.append(bar);
    const value = document.createElement("strong");
    value.textContent = `${formatFunds(amount)} ₲`;
    row.append(name, track, value);
    box.append(row);
  });
}

function paintResortSessionStats() {
  const sessionTable = $("resort-session-stats");
  const bySession = $("resort-by-session");
  const label = sessionLive || sessions.length ? currentSessionLabel() : "";
  const finished = listedPlays().filter((play) => play.status === "out");
  const sessionPlays = label ? finished.filter((play) => String(play.session || "") === String(label)) : [];
  const sessionProfit = sessionPlays.reduce((sum, play) => sum + houseNet(play), 0n);
  const cashIns = listedPlays().filter((play) => play.status === "chips" || play.status === "out");
  const biggestIn = cashIns.reduce((best, play) => {
    const amount = looseBig(play.amount);
    return !best || amount > looseBig(best.amount) ? play : best;
  }, null);
  const biggestOut = finished.reduce((best, play) => {
    const amount = looseBig(play.cashOut);
    return !best || amount > looseBig(best.cashOut) ? play : best;
  }, null);
  if (sessionTable) {
    sessionTable.replaceChildren();
    const casinoTaxPaid = listedTaxes().filter((item) => isCasinoFiledTax(item) && item.status === "paid").reduce((sum, item) => sum + looseBig(item.totals?.invoice || "0"), 0n);
    [
      ["Casino taxes paid", null, `${formatAmount(casinoTaxPaid.toString())} ₲`],
      ["Biggest cash-in", biggestIn, biggestIn ? `${formatAmount(biggestIn.amount)} ₲` : "None yet"],
      ["Biggest cash-out", biggestOut, biggestOut ? `${formatAmount(biggestOut.cashOut)} ₲` : "None yet"],
    ].forEach(([label, play, value]) => {
      const row = document.createElement("tr");
      if (play) row.className = "is-link";
      const name = document.createElement("th");
      name.scope = "row";
      name.textContent = withColon(label);
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(name, cell);
      if (play) row.addEventListener("click", () => openPlayDetail(play.id));
      sessionTable.append(row);
    });
  }
  if (bySession) bySession.replaceChildren();
}

function closeRecord() {
  if (sessionLive) return { ...sessionLive, live: true };
  return sessions[0] || null;
}

function fillCloseSheet() {
  const record = closeRecord();
  const when = $("close-sheet-when");
  const books = $("close-sheet-books");
  const label = record ? String(sessionNumber(record.id)) : currentSessionLabel();
  if (when) {
    when.textContent = record
      ? `${record.live ? "Live session" : "Last session"} ${label} · ${sessionStartedLine(record.started)}`
      : "No session yet. Showing the current bank.";
  }
  const casinoProfit = listedPlays().filter((play) => play.status === "out" && String(play.session || "") === label)
    .reduce((sum, play) => sum + houseNet(play), 0n);
  const expenses = spends.filter((item) => String(item.session || "") === label)
    .reduce((sum, item) => sum + looseBig(item.amount), 0n);
  fillFacts($("close-sheet-facts"), [
    ["Tax collected", `${formatAmount(taxForSession(label).toString())} ₲`],
    ["Casino profit", `${formatFunds(casinoProfit)} ₲`],
    ["Expenses", `${formatAmount(expenses.toString())} ₲`],
  ]);
  if (!books) return;
  books.replaceChildren();
  const snapshot = record
    ? (record.live ? snapshotBooks() : (record.closing || record.opening || []))
    : snapshotBooks();
  snapshot.forEach((row) => {
    const line = document.createElement("div");
    line.className = "acct";
    const name = document.createElement("span");
    name.className = "acct-name";
    const bookAccount = personAccount(row.id, row.name);
    if (bookAccount) paintAccountName(name, bookAccount);
    else name.textContent = row.name || personName(row.id, record) || "Account";
    const bal = document.createElement("span");
    bal.className = "bal-short";
    bal.textContent = `${formatAmount(row.bal || "0")} ₲`;
    line.append(name, bal);
    books.append(line);
  });
}

function openCloseSheet() {
  fillCloseSheet();
  setSide("close-sheet", true);
}

function renderFunds() {
  paintGovPane();
  syncSpendCatsFromSpends();
  const figure = $("gov-funds");
  const bar = $("gov-funds-bar");
  const key = $("gov-funds-key");
  if (!figure || !bar || !key) return;
  const sources = fundSources();
  const gross = sources.reduce((sum, item) => sum + item.amount, 0n);
  const spent = spendTotal();
  figure.textContent = `${formatFunds(fundsLeft())} ₲`;
  const parts = sources.filter((item) => item.amount > 0n);
  bar.replaceChildren();
  bar.hidden = !parts.length;
  parts.forEach((item) => {
    const seg = document.createElement("span");
    const share = gross > 0n ? Number((item.amount * 10000n) / gross) / 100 : 100;
    seg.style.width = `${parts.length === 1 ? 100 : Math.max(share, 4)}%`;
    seg.style.background = item.color;
    bar.append(seg);
  });
  key.replaceChildren();
  const table = document.createElement("table");
  table.className = "facts-table tax-key";
  const percents = sharePercents(sources.map((item) => item.amount));
  sources.forEach((item, index) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.scope = "row";
    const swatch = document.createElement("i");
    swatch.style.background = item.color;
    name.append(swatch, document.createTextNode(withColon(item.label)));
    const money = document.createElement("td");
    money.textContent = gross > 0n
      ? `${formatAmount(item.amount.toString())} ₲ (${percents[index]}%)`
      : `${formatAmount(item.amount.toString())} ₲`;
    row.append(name, money);
    table.append(row);
  });
  const expenseRow = document.createElement("tr");
  const expenseName = document.createElement("th");
  expenseName.scope = "row";
  const expenseSwatch = document.createElement("i");
  expenseSwatch.style.background = "transparent";
  expenseName.append(expenseSwatch, document.createTextNode(withColon("Expenses")));
  const expenseMoney = document.createElement("td");
  expenseMoney.textContent = spent > 0n ? `-${formatAmount(spent.toString())} ₲` : `${formatAmount("0")} ₲`;
  expenseRow.append(expenseName, expenseMoney);
  table.append(expenseRow);
  key.append(table);
  paintFundsFlow(gross, spent, fundsLeft());
  renderSpendArchive();
}

function openSpendForm(id) {
  const existing = id ? spends.find((item) => item.id === id) : null;
  spendEditId = existing ? existing.id : "";
  spendInk = existing ? cleanSign(existing.sign) : [];
  const name = $("spend-name");
  const note = $("spend-note");
  const amount = $("spend-amount");
  const error = $("spend-error");
  const catNew = $("spend-cat-new");
  const cat = $("spend-cat");
  if (name) name.value = "";
  if (note) note.value = "";
  if (amount) amount.value = "";
  if (catNew) catNew.value = "";
  if ($("spend-job")) $("spend-job").value = "";
  if ($("spend-hourly")) $("spend-hourly").value = "";
  if ($("spend-hours")) $("spend-hours").value = "";
  if ($("spend-account")) $("spend-account").dataset.value = "";
  if (cat) cat.dataset.value = existing ? spendCategoryName(existing) : "Salary";
  if (existing && existing.kind !== "salary") {
    if (name) name.value = existing.name || "";
    if (note) note.value = existing.note || "";
    if (amount) amount.value = formatFull(existing.amount || "");
  }
  if (existing && existing.kind === "salary") {
    if ($("spend-account")) $("spend-account").dataset.value = existing.accountId || "";
    if ($("spend-job")) $("spend-job").value = existing.job || existing.note || "";
    if ($("spend-hourly")) $("spend-hourly").value = formatFull(existing.hourly || "");
    if ($("spend-hours")) $("spend-hours").value = existing.hours || "";
  }
  if (error) error.textContent = "";
  const heading = $("spend-new") && $("spend-new").querySelector("h1");
  if (heading) heading.textContent = existing ? "Edit expense" : "New Government expense";
  fillSpendCatPicker();
  if (existing) setSide("spend-view", false);
  setSide("spend-new", true);
  const pad = $("spend-pad");
  if (pad) requestAnimationFrame(() => drawSignature(pad, spendInk));
}

function confirmSalarySpend(error, sign) {
  const job = String($("spend-job")?.value || "").trim().slice(0, 40);
  const hourly = parseAmount($("spend-hourly")?.value || "");
  const hours = parseHours($("spend-hours")?.value || "");
  const accountId = $("spend-account")?.dataset.value || "";
  const payee = state.accounts.find((item) => item.id === accountId);
  const sink = state.accounts.find((item) => item.id === state.settings.taxAccountId);
  if (!sink) {
    error.textContent = "Choose the tax account in Settings first.";
    return;
  }
  if (!payee) {
    error.textContent = "Choose the account to be paid.";
    return;
  }
  if (payee.id === sink.id) {
    error.textContent = "Choose a different account to be paid.";
    return;
  }
  if (!job) {
    error.textContent = "Enter the job.";
    return;
  }
  if (!hourly) {
    error.textContent = "Enter the hourly remuneration.";
    return;
  }
  if (!hours) {
    error.textContent = "Enter the total time in hours.";
    return;
  }
  const amount = salaryPayAmount();
  if (amount <= 0n) {
    error.textContent = "The calculated pay must be at least 1 billion gizbits.";
    return;
  }
  const editing = spends.find((item) => item.id === spendEditId && item.kind === "salary");
  if (editing && editing.paid) {
    const oldSink = state.accounts.find((item) => item.id === state.settings.taxAccountId);
    const oldPayee = state.accounts.find((item) => item.id === editing.accountId);
    const oldAmount = BigInt(editing.amount || "0");
    if (!oldSink || !oldPayee || BigInt(oldPayee.bal) < oldAmount || BigInt(oldSink.bal) + oldAmount > MAX) {
      error.textContent = "That salary cannot be changed because the old payment cannot be reversed.";
      return;
    }
    oldPayee.bal = (BigInt(oldPayee.bal) - oldAmount).toString();
    oldSink.bal = (BigInt(oldSink.bal) + oldAmount).toString();
    const payIndex = requests.findIndex((row) => row.id === `${editing.id}-pay`);
    if (payIndex >= 0) requests.splice(payIndex, 1);
  }
  const restoreSalary = () => {
    if (!editing || !editing.paid) return;
    const oldPayee = state.accounts.find((item) => item.id === editing.accountId);
    const oldAmount = BigInt(editing.amount || "0");
    if (oldPayee) oldPayee.bal = (BigInt(oldPayee.bal) + oldAmount).toString();
    sink.bal = (BigInt(sink.bal) - oldAmount).toString();
    if (!requests.some((row) => row.id === `${editing.id}-pay`)) {
      requests.unshift({
        id: `${editing.id}-pay`,
        accountId: sink.id,
        name: sink.name,
        op: "transfer",
        amount: oldAmount.toString(),
        status: "done",
        applied: oldAmount.toString(),
        toId: editing.accountId,
        toName: editing.accountName || editing.name,
        memo: "Salary",
        sign: editing.sign,
        ts: editing.ts,
      });
    }
  };
  if (BigInt(sink.bal) < amount) {
    restoreSalary();
    error.textContent = "The tax account does not have enough gizbits.";
    return;
  }
  if (BigInt(payee.bal) + amount > MAX) {
    restoreSalary();
    error.textContent = "That account cannot hold that much.";
    return;
  }
  sink.bal = (BigInt(sink.bal) - amount).toString();
  payee.bal = (BigInt(payee.bal) + amount).toString();
  const id = editing ? editing.id : uid();
  const row = {
    id,
    name: payee.name,
    note: job,
    category: "Salary",
    kind: "salary",
    job,
    hourly,
    hours: String($("spend-hours").value || "").trim(),
    accountId: payee.id,
    accountName: payee.name,
    amount: amount.toString(),
    sign,
    paid: true,
    ts: editing ? editing.ts : Date.now(),
    session: editing ? editing.session : currentSessionLabel(),
  };
  if (editing) Object.assign(editing, row);
  else {
    spends.unshift(row);
    spends.splice(80);
  }
  spendEditId = "";
  requests.unshift({
    id: `${id}-pay`,
    accountId: sink.id,
    name: sink.name,
    op: "transfer",
    amount: amount.toString(),
    status: "done",
    applied: amount.toString(),
    toId: payee.id,
    toName: payee.name,
    memo: "Salary",
    sign,
    ts: Date.now(),
  });
  saveAccounts();
  saveRequests();
  saveSpends();
  setSide("spend-new", false);
  if (editing) openSpend(editing.id);
  render();
  publishLedger([]).catch(() => {});
}

function confirmSpend() {
  const error = $("spend-error");
  if (!error) return;
  error.textContent = "";
  const sign = cleanSign(spendInk);
  if (!sign.length) {
    error.textContent = "Sign the expense.";
    return;
  }
  if (spendIsSalary()) {
    confirmSalarySpend(error, sign);
    return;
  }
  const name = String($("spend-name").value || "").trim().slice(0, 40);
  const note = String($("spend-note").value || "").trim().slice(0, 160);
  const raw = parseAmount($("spend-amount").value);
  if (!name) {
    error.textContent = "Enter the name of the expense.";
    return;
  }
  if (!note) {
    error.textContent = "Enter a description.";
    return;
  }
  if (raw == null) {
    error.textContent = "Enter the funds allocated.";
    return;
  }
  const amount = floorBillion(raw);
  if (amount <= 0n) {
    error.textContent = "Enter at least 1 billion gizbits.";
    return;
  }
  let category = $("spend-cat")?.dataset.value || "__new__";
  if (category === "__new__") {
    category = addSpendCategory($("spend-cat-new")?.value || "");
    if (!category) {
      error.textContent = "Enter a name for the new category.";
      return;
    }
  } else if (!category) {
    error.textContent = "Choose or create a category.";
    return;
  }
  const editing = spends.find((item) => item.id === spendEditId);
  if (editing && editing.kind !== "salary") {
    editing.name = name;
    editing.note = note;
    editing.category = category;
    editing.amount = amount.toString();
    editing.sign = sign;
  } else {
    spends.unshift({
      id: uid(),
      name,
      note,
      category,
      amount: amount.toString(),
      sign,
      ts: Date.now(),
      session: currentSessionLabel(),
    });
    spends.splice(80);
  }
  spendEditId = "";
  saveSpends();
  setSide("spend-new", false);
  if (editing) openSpend(editing.id);
  renderGovernment();
}

function deleteSpend(id) {
  const index = spends.findIndex((item) => item.id === id);
  if (index < 0) return;
  const item = spends[index];
  if (item.kind === "salary" && item.paid) {
    const sink = state.accounts.find((account) => account.id === state.settings.taxAccountId);
    const payee = state.accounts.find((account) => account.id === item.accountId);
    const amount = BigInt(item.amount || "0");
    if (!sink || !payee) {
      toast("That salary cannot be reversed because an account is missing.");
      return;
    }
    if (BigInt(payee.bal) < amount) {
      toast("That account no longer holds the salary, so it cannot be deleted.");
      return;
    }
    if (BigInt(sink.bal) + amount > MAX) {
      toast("The tax account cannot hold that much.");
      return;
    }
    payee.bal = (BigInt(payee.bal) - amount).toString();
    sink.bal = (BigInt(sink.bal) + amount).toString();
    const payIndex = requests.findIndex((row) => row.id === `${item.id}-pay`);
    if (payIndex >= 0) requests.splice(payIndex, 1);
    saveAccounts();
    saveRequests();
  }
  spends.splice(index, 1);
  saveSpends();
  if (spendOpenId === id) {
    spendOpenId = "";
    setSide("spend-view", false);
  }
  render();
  publishLedger([]).catch(() => {});
}

function openSpend(id) {
  const item = spends.find((entry) => entry.id === id);
  const table = $("spend-view-table");
  const title = $("spend-view-name");
  if (!item || !table) return;
  spendOpenId = id;
  if (title) title.textContent = item.name;
  table.classList.add("facts-table");
  table.replaceChildren();
  const rows = item.kind === "salary"
    ? [
      ["Category", "Salary"],
      ["Account", item.accountName || item.name],
      ["Job", item.job || item.note],
      ["Hourly remuneration", `${formatAmount(item.hourly || "0")} ₲`],
      ["Total time", `${item.hours || "0"} hours`],
      ["Pay", `${formatAmount(item.amount)} ₲`],
      ["Tax", "Tax free"],
      ["Date", sessionDateLong(item.ts)],
      ["Time", sessionClockTime(item.ts)],
      ["Session", item.session],
    ]
    : [
      ["Category", spendCategoryName(item)],
      ["Description", item.note],
      ["Amount", `${formatAmount(item.amount)} ₲`],
      ["Date", sessionDateLong(item.ts)],
      ["Time", sessionClockTime(item.ts)],
      ["Session", item.session],
    ];
  rows.forEach(([label, value]) => {
    table.append(factsRow(label, value));
  });
  const pad = $("spend-view-sign-pad");
  const empty = $("spend-view-sign-empty");
  const strokes = cleanSign(item.sign);
  if (empty) empty.hidden = strokes.length > 0;
  if (pad) {
    pad.hidden = strokes.length === 0;
    if (strokes.length) requestAnimationFrame(() => drawSignature(pad, strokes));
  }
  setSide("spend-view", true);
}

function bindSpendPad() {
  const canvas = $("spend-pad");
  if (!canvas || canvas.dataset.bound) return;
  canvas.dataset.bound = "1";
  let drawing = false;
  let stroke = [];
  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((event.clientX - rect.left) / Math.max(rect.width, 1)) * 999);
    const y = Math.round(((event.clientY - rect.top) / Math.max(rect.height, 1)) * 999);
    return [Math.max(0, Math.min(999, x)), Math.max(0, Math.min(999, y))];
  };
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* A synthetic tap still draws. */ }
    drawing = true;
    const [x, y] = point(event);
    stroke = [x, y, x, y];
    spendInk.push(stroke);
    drawSignature(canvas, spendInk);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drawing) return;
    const [x, y] = point(event);
    stroke.push(x, y);
    drawSignature(canvas, spendInk);
  });
  const stop = () => {
    drawing = false;
    stroke = [];
  };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
}

const TAX_COLORS = ["#1f4d76", "#e4572e", "#2a9d8f", "#f4a261", "#7b2cbf", "#2d6a4f", "#d62828", "#0077b6", "#f72585", "#bc6c25", "#6c757d", "#ffbe0b"];

function addPayer(map, id, name, amount) {
  if (amount <= 0n) return;
  const key = id || name || "Account";
  const row = map.get(key) || { name: name || "Account", amount: 0n };
  row.amount += amount;
  if (name) row.name = name;
  map.set(key, row);
}

function taxSlices(kind) {
  const map = new Map();
  if (kind === "income" || kind === "vat" || kind === "total") {
    paidTaxes().forEach((item) => {
      const tax = BigInt(item.totals?.tax || "0");
      const vat = BigInt(item.totals?.vat || "0");
      const amount = kind === "income" ? tax : kind === "vat" ? vat : tax + vat;
      addPayer(map, item.accountId, casinoOwnerName(item) || item.business, amount);
    });
  }
  if (kind === "gaming" || kind === "total") {
    listedPlays().forEach((item) => {
      if (item.status !== "out") return;
      addPayer(map, item.accountId, item.name, BigInt(item.tax || "0"));
    });
  }
  return [...map.values()].sort((a, b) => (a.amount < b.amount ? 1 : a.amount > b.amount ? -1 : 0));
}

function sharePercents(amounts) {
  const total = amounts.reduce((sum, amount) => sum + amount, 0n);
  if (total <= 0n) return amounts.map(() => 0);
  const scaled = amounts.map((amount) => (amount * 10000n) / total);
  const floors = scaled.map((value) => Number(value / 100n));
  let left = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = scaled.map((value, index) => ({ index, rem: value % 100n }))
    .sort((a, b) => (a.rem === b.rem ? 0 : a.rem > b.rem ? -1 : 1));
  for (let step = 0; step < left; step += 1) floors[order[step % order.length].index] += 1;
  return floors;
}

function openTaxSplit(kind) {
  const titles = {
    income: "Income tax",
    vat: "VAT",
    gaming: "Tax on gaming profits",
    total: "Tax collected",
  };
  const title = $("tax-split-title");
  if (title) title.textContent = titles[kind] || "Tax collected";
  const slices = taxSlices(kind);
  const pie = $("tax-pie");
  const key = $("tax-pie-key");
  const empty = $("tax-pie-empty");
  if (!pie || !key || !empty) return;
  key.replaceChildren();
  if (!slices.length) {
    pie.hidden = true;
    empty.hidden = false;
    setSide("tax-split", true);
    return;
  }
  empty.hidden = true;
  pie.hidden = false;
  const percents = sharePercents(slices.map((slice) => slice.amount));
  let cursor = 0;
  const stops = [];
  slices.forEach((slice, index) => {
    const color = TAX_COLORS[index % TAX_COLORS.length];
    const next = cursor + percents[index];
    stops.push(`${color} ${cursor}% ${next}%`);
    cursor = next;
    const row = document.createElement("p");
    const swatch = document.createElement("i");
    swatch.style.background = color;
    const label = document.createElement("span");
    label.textContent = withColon(slice.name);
    const share = document.createElement("strong");
    share.textContent = `${percents[index]}%`;
    row.append(swatch, label, share);
    key.append(row);
  });
  pie.style.background = `conic-gradient(${stops.join(", ")})`;
  setSide("tax-split", true);
}

function renderEarnings() {
  const body = $("earnings-body");
  if (!body) return;
  const income = listedTaxes().reduce((sum, item) => item.status === "review" ? sum : sum + BigInt(item.totals?.tax || "0"), 0n);
  const vat = listedTaxes().reduce((sum, item) => item.status === "review" ? sum : sum + BigInt(item.totals?.vat || "0"), 0n);
  const gaming = listedPlays().reduce((sum, item) => item.status === "out" ? sum + BigInt(item.tax || "0") : sum, 0n);
  const sales = assetSalesTotal();
  const fines = finesTotal();
  const rows = [
    ["Income tax", income],
    ["VAT", vat],
    ["Tax on gaming profits", gaming],
    ["Asset sales", sales],
    ["Fines", fines],
    ["Total", income + vat + gaming + sales + fines],
  ];
  body.replaceChildren();
  rows.forEach(([label, amount]) => {
    const row = document.createElement("div");
    row.className = "earn-row";
    const name = document.createElement("span");
    name.textContent = withColon(label);
    const money = document.createElement("strong");
    money.textContent = `${formatAmount(amount.toString())} ₲`;
    row.append(name, money);
    body.append(row);
  });
}

function renderTaxBar() {
  const bar = $("tax-bar");
  const key = $("tax-bar-key");
  if (!bar || !key) return;
  const buckets = taxBuckets();
  const parts = [
    ["Income tax", buckets.income, "#8ec5ff", "income"],
    ["VAT", buckets.vat, "#f2c14e", "vat"],
    ["Tax on gaming profits", buckets.gaming, "#f08a8a", "gaming"],
  ].filter(([, amount]) => amount > 0n).sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0));
  const total = parts.reduce((sum, [, amount]) => sum + amount, 0n);
  bar.replaceChildren();
  key.replaceChildren();
  if (!parts.length || total <= 0n) {
    bar.hidden = true;
    key.hidden = true;
    return;
  }
  bar.hidden = false;
  key.hidden = false;
  const table = document.createElement("table");
  table.className = "facts-table tax-key";
  parts.forEach(([label, amount, color, kind]) => {
    const seg = document.createElement("button");
    seg.type = "button";
    sizeBarPiece(seg, amount, total, parts.length === 1);
    seg.style.background = color;
    seg.setAttribute("aria-label", label);
    seg.addEventListener("click", () => openTaxSplit(kind));
    bar.append(seg);
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.scope = "row";
    const swatch = document.createElement("i");
    swatch.style.background = color;
    name.append(swatch, document.createTextNode(withColon(label)));
    const money = document.createElement("td");
    money.textContent = `${formatAmount(amount.toString())} ₲`;
    row.append(name, money);
    row.addEventListener("click", () => openTaxSplit(kind));
    table.append(row);
  });
  key.append(table);
}

function sheetTable(headers, widths) {
  const table = document.createElement("table");
  table.className = "tax-sheet-table";
  const cols = document.createElement("colgroup");
  widths.forEach((width) => {
    const col = document.createElement("col");
    col.style.width = width;
    cols.append(col);
  });
  const head = document.createElement("thead");
  const row = document.createElement("tr");
  headers.forEach((label, index) => {
    const cell = document.createElement("th");
    cell.textContent = label ? withColon(label) : label;
    if (index > 0) cell.className = "num";
    row.append(cell);
  });
  head.append(row);
  table.append(cols, head);
  const body = document.createElement("tbody");
  table.append(body);
  return { table, body };
}

function withColon(label) {
  const text = String(label ?? "");
  if (!text || text.endsWith(":")) return text;
  return `${text}:`;
}

function sheetRow(cells, total) {
  const row = document.createElement("tr");
  if (total) row.className = "is-total";
  cells.forEach((value, index) => {
    const cell = document.createElement("td");
    cell.textContent = index === 0 ? withColon(value) : value;
    if (index > 0) cell.className = "num";
    row.append(cell);
  });
  return row;
}

function factsRow(label, value, total) {
  const row = document.createElement("tr");
  if (total) row.className = "is-total";
  const name = document.createElement("th");
  name.scope = "row";
  name.textContent = withColon(label);
  const cell = document.createElement("td");
  cell.textContent = value;
  row.append(name, cell);
  return row;
}

function taxRatesOf(item) {
  return {
    vat: item.vatRate || state.settings.vatRate || "0",
    low: item.lowRate || state.settings.profitLow || "0",
    high: item.highRate || state.settings.profitHigh || "0",
    threshold: item.threshold || state.settings.profitThreshold || "0",
  };
}

function editField(value, field, numeric) {
  const input = document.createElement("input");
  input.className = "tax-edit";
  input.dataset.field = field;
  input.value = value;
  input.inputMode = numeric ? "decimal" : "text";
  input.addEventListener("input", refreshTaxEdit);
  return input;
}

function linesFromSheet(item) {
  const rows = [...$("tax-sheet-goods").querySelectorAll("tr[data-line]")];
  if (!rows.length) return item.lines || [];
  return rows.map((row, index) => {
    const previous = (item.lines || [])[index] || {};
    const name = row.querySelector("[data-field='name']").value.trim().slice(0, 60);
    const qty = row.querySelector("[data-field='qty']").value.replace(/\D/g, "") || previous.qty || "0";
    const revenue = rawFromBillions(row.querySelector("[data-field='revenue']").value);
    return {
      name: name || previous.name || "Item",
      qty,
      revenue: revenue || previous.revenue || "0",
    };
  });
}

function expensesFromSheet(item) {
  const rows = [...$("tax-sheet-expenses").querySelectorAll("tr[data-expense]")];
  if (!rows.length) return item.expenses || [];
  return rows.map((row, index) => {
    const previous = (item.expenses || [])[index] || {};
    const name = row.querySelector("[data-field='name']").value.trim().slice(0, 60);
    const amount = rawFromBillions(row.querySelector("[data-field='amount']").value);
    return {
      name: name || previous.name || "Expense",
      note: previous.note || "",
      amount: amount || previous.amount || "0",
    };
  });
}

function paintFigures(totals) {
  const figures = $("tax-sheet-figures");
  figures.replaceChildren();
  const table = sheetTable(["Name", "Amount"], ["62%", "38%"]);
  [
    ["Total revenue", totals.revenue],
    ["Expenses", totals.expenses || "0"],
    ["Profits", totals.profit],
  ].forEach(([label, amount]) => table.body.append(sheetRow([label, formatBillions(amount)])));
  figures.append(table.table);
}

function paintLevy(item, totals) {
  const levy = $("tax-sheet-levy");
  levy.replaceChildren();
  const levyTable = sheetTable(["Name", "Total", "Tax Rate (%)", "Gross Tax"], ["40%", "22%", "16%", "22%"]);
  const taxable = BigInt(totals.profit || "0");
  const threshold = BigInt(item.threshold || state.settings.profitThreshold || "0");
  const under = taxable < threshold ? taxable : threshold;
  const over = taxable > threshold ? taxable - threshold : 0n;
  const low = BigInt(item.lowRate || state.settings.profitLow || "0");
  const high = BigInt(item.highRate || state.settings.profitHigh || "0");
  const officialTax = BigInt(totals.tax || "0");
  let underTax = floorBillion((under * low) / 100n);
  let overTax = floorBillion((over * high) / 100n);
  const drift = officialTax - (underTax + overTax);
  if (over > 0n) overTax += drift;
  else underTax += drift;
  levyTable.body.append(sheetRow([
    `Profits under ${formatBillions(threshold)} threshold`,
    formatBillions(under),
    `${low}%`,
    formatBillions(underTax),
  ]));
  if (over > 0n) {
    levyTable.body.append(sheetRow([
      "Profits over threshold",
      formatBillions(over),
      `${high}%`,
      formatBillions(overTax),
    ]));
  }
  levyTable.body.append(sheetRow([
    "VAT",
    formatBillions(totals.revenue),
    `${item.vatRate || state.settings.vatRate || 0}%`,
    formatBillions(totals.vat),
  ]));
  levyTable.body.append(sheetRow(["Total", "", "", formatBillions(officialTax + BigInt(totals.vat || "0"))], true));
  levy.append(levyTable.table);
  $("tax-sheet-invoice").textContent = `${formatAmount(totals.invoice)} ₲`;
}

function refreshTaxEdit() {
  const item = taxes.find((entry) => entry.id === taxSheetId);
  if (!item || !taxEditing) return;
  const lines = linesFromSheet(item);
  const expenses = expensesFromSheet(item);
  const totals = taxTotals(lines, taxRatesOf(item), expenses);
  const rate = item.vatRate || state.settings.vatRate || "0";
  let gross = 0n;
  let vat = 0n;
  let profit = 0n;
  $("tax-sheet-goods").querySelectorAll("tr[data-line]").forEach((row, index) => {
    const parts = splitVat(lines[index].revenue, rate);
    gross += parts.revenue;
    vat += parts.vat;
    profit += parts.profit;
    row.querySelector("[data-calc='vat']").textContent = formatBillions(parts.vat);
    row.querySelector("[data-calc='profit']").textContent = formatBillions(parts.profit);
  });
  const total = $("tax-sheet-goods").querySelector("tr.is-total");
  if (total) {
    const cells = total.querySelectorAll("td");
    cells[2].textContent = formatBillions(gross);
    cells[3].textContent = formatBillions(vat);
    cells[4].textContent = formatBillions(profit);
  }
  paintFigures(totals);
  paintLevy(item, totals);
}

function commitTaxEdit() {
  const item = taxes.find((entry) => entry.id === taxSheetId);
  if (!item) return false;
  if (isCasinoFiledTax(item)) return false;
  const lines = linesFromSheet(item);
  const expenses = expensesFromSheet(item);
  const totals = taxTotals(lines, taxRatesOf(item), expenses);
  const previousLines = item.lines;
  const previousExpenses = item.expenses;
  const changed = JSON.stringify(lines) !== JSON.stringify(previousLines) || JSON.stringify(expenses) !== JSON.stringify(previousExpenses);
  if (!changed) return true;
  item.lines = lines;
  item.expenses = expenses;
  const problem = payTax(item, totals);
  const msg = $("tax-sheet-msg");
  if (problem) {
    item.lines = previousLines;
    item.expenses = previousExpenses;
    if (msg) msg.textContent = problem;
    return false;
  }
  if (msg) msg.textContent = "";
  return true;
}

function identityTable(item, editable) {
  const table = document.createElement("table");
  table.className = "tax-sheet-table";
  const body = document.createElement("tbody");
  [
    ["business", "Business name", item.business || ""],
    ["owner", "Full name", casinoOwnerName(item)],
    ["session", "Session number", item.session || ""],
    ["sheet", "Invoice number", item.sheet || ""],
  ].forEach(([key, label, value]) => {
    const row = document.createElement("tr");
    const name = document.createElement("td");
    name.textContent = withColon(label);
    const cell = document.createElement("td");
    if (editable) {
      const input = document.createElement("input");
      input.className = "tax-edit";
      input.dataset.ident = key;
      input.value = value;
      cell.append(input);
    } else {
      cell.textContent = value;
    }
    row.append(name, cell);
    body.append(row);
  });
  table.append(body);
  return table;
}

function paintIdentity(item) {
  const box = $("tax-sheet-meta");
  if (!box) return;
  box.replaceChildren(identityTable(item, taxReviewStep === 1));
  if (taxReviewStep === 1) {
    const note = document.createElement("p");
    note.className = "quiet";
    note.textContent = "Check these details, then tap Next to see the products and amounts.";
    box.append(note);
  }
}

function paintReviewDots() {
  const box = $("tax-review-dots");
  if (!box) return;
  box.hidden = taxReviewStep < 1;
  box.replaceChildren();
  for (let step = 1; step <= 5; step += 1) {
    const dot = document.createElement("span");
    if (step === taxReviewStep) dot.className = "is-on";
    else if (step < taxReviewStep) dot.className = "is-done";
    box.append(dot);
  }
}

function paintReviewExpenses() {
  const item = taxes.find((entry) => entry.id === taxSheetId);
  const exp = $("tax-sheet-expenses");
  if (!item || !exp) return;
  exp.replaceChildren();
  if (!(item.expenses || []).length) {
    const note = document.createElement("p");
    note.className = "quiet";
    note.textContent = "No expenses on this return.";
    exp.append(note);
    return;
  }
  item.expenses.forEach((entry, index) => {
    const card = document.createElement("article");
    card.className = "review-expense";
    if (entry.editing) {
      const name = document.createElement("input");
      name.className = "tax-edit";
      name.value = entry.name;
      name.addEventListener("input", () => {
        entry.name = name.value.trim().slice(0, 40);
      });
      const amount = document.createElement("input");
      amount.className = "tax-edit";
      amount.inputMode = "decimal";
      amount.value = billionsInputValue(entry.amount);
      amount.addEventListener("change", () => {
        const raw = rawFromBillions(amount.value);
        const floored = floorBillion(raw || "0");
        if (floored > 0n) entry.amount = floored.toString();
      });
      card.append(name, amount);
    } else {
      const line = document.createElement("p");
      const label = document.createElement("span");
      label.textContent = entry.name;
      const money = document.createElement("strong");
      money.textContent = `${formatAmount(entry.amount)} ₲`;
      line.append(label, money);
      card.append(line);
    }
    const actions = document.createElement("div");
    actions.className = "review-actions";
    const approve = document.createElement("button");
    approve.type = "button";
    approve.className = "btn";
    approve.textContent = entry.decision === "yes" ? "Approved" : "Approve";
    approve.addEventListener("click", () => {
      entry.decision = "yes";
      entry.editing = false;
      item.totals = taxTotals(item.lines || [], taxRatesOf(item), item.expenses || []);
      saveTaxes();
      paintReviewExpenses();
    });
    const deny = document.createElement("button");
    deny.type = "button";
    deny.className = "btn ghost";
    deny.textContent = "Deny";
    deny.addEventListener("click", () => {
      item.expenses.splice(index, 1);
      item.totals = taxTotals(item.lines || [], taxRatesOf(item), item.expenses || []);
      saveTaxes();
      paintReviewExpenses();
    });
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "btn ghost";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => {
      entry.editing = true;
      entry.decision = "";
      paintReviewExpenses();
    });
    actions.append(approve, deny, edit);
    card.append(actions);
    exp.append(card);
  });
}

function paintFilerSign() {
  const item = taxes.find((entry) => entry.id === taxSheetId);
  const canvas = $("tax-review-view");
  const empty = $("tax-review-sign-empty");
  if (!item || !canvas) return;
  const strokes = item.sign || [];
  if (empty) empty.hidden = strokes.length > 0;
  canvas.hidden = !strokes.length;
  if (strokes.length) drawSignature(canvas, strokes);
}

function bindReviewPad() {
  const canvas = $("tax-review-pad");
  if (!canvas || canvas.dataset.bound) return;
  canvas.dataset.bound = "1";
  canvas.style.touchAction = "none";
  let drawing = false;
  let stroke = [];
  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((event.clientX - rect.left) / Math.max(rect.width, 1)) * 999);
    const y = Math.round(((event.clientY - rect.top) / Math.max(rect.height, 1)) * 999);
    return [Math.max(0, Math.min(999, x)), Math.max(0, Math.min(999, y))];
  };
  const addSamples = (event) => {
    const samples = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : [event];
    const list = samples.length ? samples : [event];
    list.forEach((sample) => {
      const [x, y] = point(sample);
      stroke.push(x, y);
    });
  };
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.cancelable) event.preventDefault();
    try { canvas.setPointerCapture(event.pointerId); } catch { /* A synthetic tap still draws. */ }
    drawing = true;
    const [x, y] = point(event);
    stroke = [x, y, x, y];
    addSamples(event);
    reviewInk.push(stroke);
    drawSignature(canvas, reviewInk);
  }, { passive: false });
  canvas.addEventListener("pointermove", (event) => {
    if (!drawing) return;
    if (event.cancelable) event.preventDefault();
    addSamples(event);
    drawSignature(canvas, reviewInk);
  }, { passive: false });
  const stop = () => {
    drawing = false;
    stroke = [];
  };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
}

function paintReviewChrome() {
  const reviewing = taxReviewStep > 0;
  paintReviewDots();
  const star = document.querySelector("#tax-sheet .tax-star-note");
  if (star) star.hidden = reviewing && taxReviewStep !== 2;
  const goods = $("tax-sheet-goods");
  if (goods) goods.hidden = reviewing && taxReviewStep !== 2;
  const figures = $("tax-sheet-figures");
  if (figures) figures.hidden = reviewing;
  const expenses = $("tax-sheet-expenses");
  if (expenses) expenses.hidden = reviewing && taxReviewStep !== 3;
  const levy = $("tax-sheet-levy");
  if (levy) levy.hidden = reviewing;
  const invoice = document.querySelector("#tax-sheet .tax-invoice");
  if (invoice) invoice.hidden = reviewing;
  const actions = document.querySelector("#tax-sheet .tax-sheet-actions");
  if (actions) actions.hidden = reviewing;
  const nav = $("tax-review-nav");
  if (nav) nav.hidden = taxReviewStep < 1 || taxReviewStep > 3;
  const filed = $("tax-review-sign");
  if (filed) filed.hidden = taxReviewStep !== 4;
  const own = $("tax-review-own");
  if (own) own.hidden = taxReviewStep !== 5;
  if (taxReviewStep === 4) paintFilerSign();
  if (taxReviewStep === 5) {
    bindReviewPad();
    const pad = $("tax-review-pad");
    if (pad) {
      requestAnimationFrame(() => {
        drawSignature(pad, reviewInk);
        revealField(pad, 20);
      });
    }
  }
}

function readIdentity(item) {
  document.querySelectorAll("#tax-sheet-meta [data-ident]").forEach((input) => {
    const key = input.dataset.ident;
    const limit = key === "session" || key === "sheet" ? 6 : 40;
    item[key] = input.value.trim().slice(0, limit);
  });
  saveTaxes();
}

function startTaxReview(id) {
  const item = taxes.find((entry) => entry.id === id);
  reviewBackup = item ? JSON.parse(JSON.stringify(item)) : null;
  taxSheetId = id;
  taxReviewStep = 1;
  taxEditing = false;
  reviewInk = [];
  const msg = $("tax-sheet-msg");
  if (msg) msg.textContent = "";
  fillTaxSheet();
  setSide("tax-sheet", true);
}

function taxReviewNext() {
  const item = taxes.find((entry) => entry.id === taxSheetId);
  const msg = $("tax-sheet-msg");
  if (!item) return;
  if (msg) msg.textContent = "";
  if (taxReviewStep === 1) {
    readIdentity(item);
    taxReviewStep = 2;
    taxEditing = true;
  } else if (taxReviewStep === 2) {
    item.lines = linesFromSheet(item);
    item.totals = taxTotals(item.lines, taxRatesOf(item), item.expenses || []);
    saveTaxes();
    taxEditing = false;
    taxReviewStep = 3;
  } else if (taxReviewStep === 3) {
    if ((item.expenses || []).some((entry) => entry.decision !== "yes")) {
      if (msg) msg.textContent = "Approve or deny each expense.";
      return;
    }
    item.totals = taxTotals(item.lines || [], taxRatesOf(item), item.expenses || []);
    saveTaxes();
    taxReviewStep = 4;
  }
  fillTaxSheet();
}

function finishReview() {
  const item = taxes.find((entry) => entry.id === taxSheetId);
  const msg = $("tax-sheet-msg");
  if (!item) return;
  if (!reviewInk.length) {
    if (msg) msg.textContent = "Sign to finish the review.";
    return;
  }
  item.reviewSign = cleanSign(reviewInk);
  const totals = taxTotals(item.lines || [], taxRatesOf(item), item.expenses || []);
  const problem = payTax(item, totals);
  if (problem) {
    if (msg) msg.textContent = problem;
    return;
  }
  reviewBackup = null;
  taxReviewStep = 0;
  taxEditing = false;
  taxSheetId = "";
  setSide("tax-sheet", false);
  renderGovernment();
  toast("Review finished");
}

function openTaxSheet(id) {
  const opening = taxes.find((entry) => entry.id === id);
  if (opening && opening.status === "review") {
    startTaxReview(id);
    return;
  }
  taxReviewStep = 0;
  if (taxSheetId !== id) taxEditing = false;
  taxSheetId = id;
  const button = $("tax-sheet-edit");
  if (button) {
    button.classList.remove("is-on");
    button.setAttribute("aria-pressed", "false");
  }
  fillTaxSheet();
  setSide("tax-sheet", true);
}

function fillTaxSheet() {
  const item = taxes.find((entry) => entry.id === taxSheetId);
  if (!item || !$("tax-sheet")) {
    taxSheetId = "";
    setSide("tax-sheet", false);
    return;
  }
  if (isCasinoFiledTax(item)) taxEditing = false;
  const editButton = $("tax-sheet-edit");
  if (editButton) editButton.hidden = isCasinoFiledTax(item);
  const totals = taxEditing
    ? taxTotals(item.lines || [], taxRatesOf(item), item.expenses || [])
    : (item.totals || { revenue: "0", vat: "0", profit: "0", expenses: "0", tax: "0", invoice: "0" });
  $("tax-sheet-name").textContent = taxReviewStep ? "Review tax return" : `${item.business || "Tax return"} tax return`;
  $("tax-sheet-date").textContent = sessionDateLong(item.ts || Date.now());
  paintIdentity(item);
  const goods = $("tax-sheet-goods");
  goods.replaceChildren();
  const goodsTable = sheetTable(
    ["Goods Description", "Quantity sold", "Gross Amount", "VAT", "Net profit"],
    ["30%", "14%", "20%", "16%", "20%"],
  );
  let gross = 0n;
  let vat = 0n;
  let profit = 0n;
  (item.lines || []).forEach((line, index) => {
    const parts = splitVat(line.revenue, item.vatRate);
    gross += parts.revenue;
    vat += parts.vat;
    profit += parts.profit;
    if (!taxEditing) {
      goodsTable.body.append(sheetRow([
        line.name,
        formatFull(line.qty),
        formatBillions(parts.revenue),
        formatBillions(parts.vat),
        formatBillions(parts.profit),
      ]));
      return;
    }
    const row = document.createElement("tr");
    row.dataset.line = String(index);
    const name = document.createElement("td");
    name.append(editField(line.name, "name", false));
    const qty = document.createElement("td");
    qty.className = "num";
    qty.append(editField(formatFull(line.qty), "qty", true));
    const revenue = document.createElement("td");
    revenue.className = "num";
    revenue.append(editField(billionsInputValue(parts.revenue), "revenue", true));
    const vatCell = document.createElement("td");
    vatCell.className = "num";
    vatCell.dataset.calc = "vat";
    vatCell.textContent = formatBillions(parts.vat);
    const profitCell = document.createElement("td");
    profitCell.className = "num";
    profitCell.dataset.calc = "profit";
    profitCell.textContent = formatBillions(parts.profit);
    row.append(name, qty, revenue, vatCell, profitCell);
    goodsTable.body.append(row);
  });
  goodsTable.body.append(sheetRow(["Total", "", formatBillions(gross), formatBillions(vat), formatBillions(profit)], true));
  goods.append(goodsTable.table);
  paintFigures(totals);
  const exp = $("tax-sheet-expenses");
  exp.replaceChildren();
  if (taxReviewStep === 3) {
    paintReviewExpenses();
  } else if ((item.expenses || []).length) {
    const expenseTable = sheetTable(["Expense", "Amount"], ["70%", "30%"]);
    item.expenses.forEach((entry, index) => {
      if (!taxEditing) {
        expenseTable.body.append(sheetRow([entry.name, formatBillions(entry.amount)]));
        return;
      }
      const row = document.createElement("tr");
      row.dataset.expense = String(index);
      const name = document.createElement("td");
      name.append(editField(entry.name, "name", false));
      const amount = document.createElement("td");
      amount.className = "num";
      amount.append(editField(billionsInputValue(entry.amount), "amount", true));
      row.append(name, amount);
      expenseTable.body.append(row);
    });
    exp.append(expenseTable.table);
  }
  paintLevy(item, totals);
  paintReviewChrome();
}

function orderTotals(charges) {
  const fine = (charges || []).reduce((sum, row) => sum + BigInt(row.fine || "0"), 0n);
  const minutes = (charges || []).reduce((sum, row) => sum + (Number(row.minutes) || 0), 0);
  const compensation = (charges || []).reduce((sum, row) => sum + BigInt(row.compensation || "0"), 0n);
  return { fine, minutes, compensation };
}

function chargeLine(charge) {
  const bits = [charge.name];
  if (charge.degree) bits.push(charge.degree);
  bits.push(`${formatAmount(charge.fine || "0")} ₲`, formatServed(charge.minutes));
  if (charge.compensate) bits.push("Compensation");
  else if (BigInt(charge.compensation || "0") > 0n) {
    const names = cleanOrderPayouts(charge.payouts).map((row) => `${row.accountName} ${formatAmount(row.amount)} ₲`);
    bits.push(names.length ? `Compensation ${names.join(", ")}` : `Compensation ${formatAmount(charge.compensation)} ₲`);
  }
  return bits.join(" · ");
}

function lawUpdatedText(law) {
  if (!law?.updated) return "—";
  return `${sessionDateLong(law.updated)} · ${sessionClockTime(law.updated)}`;
}

function lawDescriptionText(law) {
  if (law?.note) return law.note;
  const degrees = lawDegrees(law);
  if (!degrees.length) return "—";
  if (degrees.length === 1) return degrees[0].note || "—";
  return degrees.map((row) => `${row.name}: ${row.note || "—"}`).join(" · ");
}

function paintOrderTotals() {
  const totals = orderTotals(orderCharges);
  if ($("order-time")) $("order-time").textContent = formatServed(totals.minutes);
  if ($("order-fine")) $("order-fine").textContent = `${formatAmount(totals.fine.toString())} ₲`;
  if ($("order-comp")) $("order-comp").textContent = `${formatAmount(totals.compensation.toString())} ₲`;
}

function fillOrderAccountPicker() {
  const root = $("order-account");
  if (!root) return;
  const options = [{ value: "", label: "Select an account" }];
  state.accounts.forEach((account) => options.push({ value: account.id, label: account.name }));
  const value = options.some((item) => item.value === root.dataset.value) ? root.dataset.value : "";
  mountPicker(root, options, value, (picked) => {
    root.dataset.value = picked;
    fillOrderCompPicker();
  });
}

function fillOrderChargePicker() {
  const root = $("order-charge");
  if (!root) return;
  const options = [{ value: "", label: laws.length ? "Choose a crime" : "No crimes in the Judicial Order" }];
  laws.forEach((law) => {
    options.push({
      value: law.id,
      label: law.name,
    });
  });
  const value = options.some((item) => item.value === root.dataset.value) ? root.dataset.value : "";
  mountPicker(root, options, value, (picked) => {
    root.dataset.value = picked;
    if ($("order-degree")) $("order-degree").dataset.value = "";
    fillOrderDegreePicker();
    paintOrderPenaltyFields();
    paintOrderCompField();
  });
}

function fillOrderDegreePicker() {
  const root = $("order-degree");
  if (!root) return;
  const law = laws.find((item) => item.id === ($("order-charge")?.dataset.value || ""));
  const options = [{ value: "", label: law ? "Choose a degree" : "Choose a crime first" }];
  lawDegrees(law).forEach((degree) => {
    options.push({
      value: degree.id,
      label: `${degree.name} · ${formatAmount(degree.fine || "0")} ₲ · ${formatServed(degree.minutes)}`,
      detail: degree.note || "No description",
    });
  });
  const value = options.some((item) => item.value === root.dataset.value) ? root.dataset.value : "";
  mountPicker(root, options, value, (picked) => {
    root.dataset.value = picked;
    paintOrderPenaltyFields();
    paintOrderCompField();
  });
}

function paintOrderPenaltyFields() {
  const law = laws.find((item) => item.id === ($("order-charge")?.dataset.value || ""));
  const degree = law ? findLawDegree(law, $("order-degree")?.dataset.value || "") : null;
  const fine = $("order-charge-fine");
  const minutes = $("order-charge-minutes");
  if (!degree || !($("order-degree")?.dataset.value)) {
    if (fine) fine.value = "";
    if (minutes) minutes.value = "";
    return;
  }
  if (fine) fine.value = !degree.fine || degree.fine === "0" ? "0" : formatFull(degree.fine);
  if (minutes) minutes.value = String(degree.minutes || 0);
}

function fillOrderCompPicker() {
  const root = $("order-comp-account");
  if (!root) return;
  const charged = $("order-account")?.dataset.value || "";
  const options = [{ value: "", label: "Select an account" }];
  state.accounts.forEach((account) => {
    if (account.id === charged) return;
    options.push({ value: account.id, label: account.name });
  });
  const value = options.some((item) => item.value === root.dataset.value) ? root.dataset.value : "";
  mountPicker(root, options, value, (picked) => {
    root.dataset.value = picked;
  });
}

function renderOrderCompList() {
  const list = $("order-comp-list");
  if (!list) return;
  list.replaceChildren();
  orderCompPays.forEach((row, index) => {
    const line = document.createElement("div");
    line.className = "order-charge";
    const text = document.createElement("span");
    text.textContent = `${row.accountName}: ${formatAmount(row.amount)} ₲`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${row.accountName}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      orderCompPays.splice(index, 1);
      renderOrderCompList();
    });
    line.append(text, remove);
    list.append(line);
  });
}

function addOrderCompPay() {
  const error = $("order-error");
  if (error) error.textContent = "";
  const account = state.accounts.find((item) => item.id === ($("order-comp-account")?.dataset.value || ""));
  if (!account) {
    if (error) error.textContent = "Select an account for the compensation.";
    return;
  }
  if (account.id === ($("order-account")?.dataset.value || "")) {
    if (error) error.textContent = "Choose a different account for the compensation.";
    return;
  }
  const raw = String($("order-comp-amount")?.value || "").trim();
  const amount = raw === "0" ? null : parseAmount(raw);
  if (amount == null) {
    if (error) error.textContent = "Enter the compensation amount.";
    return;
  }
  const existing = orderCompPays.find((row) => row.accountId === account.id);
  if (existing) existing.amount = (BigInt(existing.amount) + BigInt(amount)).toString();
  else orderCompPays.push({ accountId: account.id, accountName: account.name, amount });
  if ($("order-comp-account")) $("order-comp-account").dataset.value = "";
  if ($("order-comp-amount")) $("order-comp-amount").value = "";
  fillOrderCompPicker();
  renderOrderCompList();
}

function paintOrderCompField() {
  const law = laws.find((item) => item.id === ($("order-charge")?.dataset.value || ""));
  const field = $("order-comp-field");
  const input = $("order-comp-amount");
  const on = Boolean(law && law.compensate);
  if (field) field.hidden = !on;
  if (!on) {
    orderCompPays = [];
    if (input) input.value = "";
    if ($("order-comp-account")) $("order-comp-account").dataset.value = "";
    renderOrderCompList();
    return;
  }
  fillOrderCompPicker();
  renderOrderCompList();
}

function paintOrderChargeButtons() {
  const adding = $("order-add-charge");
  const saving = $("order-save-charge");
  if (adding) adding.hidden = orderChargeEdit >= 0;
  if (saving) saving.hidden = orderChargeEdit < 0;
}

function resetOrderChargeEditor() {
  orderChargeEdit = -1;
  if ($("order-charge")) $("order-charge").dataset.value = "";
  if ($("order-degree")) $("order-degree").dataset.value = "";
  if ($("order-comp-amount")) $("order-comp-amount").value = "";
  if ($("order-comp-account")) $("order-comp-account").dataset.value = "";
  orderCompPays = [];
  fillOrderChargePicker();
  fillOrderDegreePicker();
  paintOrderPenaltyFields();
  paintOrderCompField();
  paintOrderChargeButtons();
}

function renderOrderChargeList() {
  const list = $("order-charge-list");
  if (!list) return;
  list.replaceChildren();
  orderCharges.forEach((charge, index) => {
    const row = document.createElement("div");
    row.className = "order-charge";
    const text = document.createElement("span");
    text.textContent = chargeLine(charge);
    const tools = document.createElement("div");
    tools.className = "order-charge-tools";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "session-pen";
    edit.setAttribute("aria-label", `Edit ${charge.name}`);
    edit.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20l4.5-1.2L19 8.3 15.7 5 5.2 15.5 4 20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.8 6.8l3.4 3.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
    edit.addEventListener("click", () => editOrderCharge(index));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${charge.name}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      orderCharges.splice(index, 1);
      if (orderChargeEdit === index) resetOrderChargeEditor();
      else if (orderChargeEdit > index) orderChargeEdit -= 1;
      renderOrderChargeList();
      paintOrderTotals();
    });
    tools.append(edit, remove);
    row.append(text, tools);
    list.append(row);
  });
}

function readOrderCharge() {
  const error = $("order-error");
  const law = laws.find((item) => item.id === ($("order-charge")?.dataset.value || ""));
  if (!law) {
    if (error) error.textContent = "Choose a crime.";
    return null;
  }
  const degree = findLawDegree(law, $("order-degree")?.dataset.value || "");
  if (!degree || !($("order-degree")?.dataset.value)) {
    if (error) error.textContent = "Choose a degree.";
    return null;
  }
  let compensation = "0";
  let payouts = [];
  if (law.compensate) {
    payouts = cleanOrderPayouts(orderCompPays);
    if (!payouts.length) {
      if (error) error.textContent = "Add at least one compensation account.";
      return null;
    }
    compensation = payoutTotal(payouts).toString();
  }
  const fineRaw = String($("order-charge-fine")?.value || "").trim();
  const minutesRaw = String($("order-charge-minutes")?.value || "").trim();
  const fine = fineRaw === "" || fineRaw === "0" ? "0" : parseAmount(fineRaw);
  if (fine == null) {
    if (error) error.textContent = "Add a fine, or enter 0 if there is no fine.";
    return null;
  }
  if (minutesRaw && !/^\d+$/.test(minutesRaw)) {
    if (error) error.textContent = "Enter the time served in whole minutes.";
    return null;
  }
  const minutes = minutesRaw ? Math.min(MAX_SERVED_MINUTES, Number(minutesRaw)) : 0;
  if (fine === "0" && minutes <= 0 && !law.compensate) {
    if (error) error.textContent = "Add a fine or time served for this charge.";
    return null;
  }
  return {
    lawId: law.id,
    degreeId: degree.id,
    name: law.name,
    degree: degree.name,
    note: degree.note || "",
    fine,
    minutes,
    compensation,
    payouts,
  };
}

function renderOrderPhotoList(target, photos, removable) {
  const list = $(target);
  if (!list) return;
  list.replaceChildren();
  photos.forEach((src, index) => {
    const card = document.createElement("figure");
    card.className = "order-photo";
    const img = document.createElement("img");
    img.src = src;
    img.alt = `Crime report image ${index + 1}`;
    card.append(img);
    if (removable) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "order-photo-remove";
      remove.setAttribute("aria-label", `Remove image ${index + 1}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        orderPhotos.splice(index, 1);
        renderOrderPhotoList("order-photo-list", orderPhotos, true);
      });
      card.append(remove);
    }
    list.append(card);
  });
}

function compressOrderPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !String(file.type || "").startsWith("image/")) {
      reject(new Error("Choose an image."));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, ORDER_PHOTO_EDGE / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
      canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("That image could not be read."));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let quality = 0.72;
      let data = canvas.toDataURL("image/jpeg", quality);
      while (data.length > ORDER_PHOTO_CHARS && quality > 0.4) {
        quality -= 0.08;
        data = canvas.toDataURL("image/jpeg", quality);
      }
      const clean = cleanOrderPhoto(data);
      if (!clean) reject(new Error("That image is too large."));
      else resolve(clean);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That image could not be read."));
    };
    img.src = url;
  });
}

async function addOrderPhotos(fileList) {
  const error = $("order-error");
  if (error) error.textContent = "";
  const files = [...(fileList || [])];
  if (!files.length) return;
  if (orderPhotos.length >= ORDER_PHOTO_MAX) {
    if (error) error.textContent = "A crime report can hold 4 images.";
    return;
  }
  const room = ORDER_PHOTO_MAX - orderPhotos.length;
  try {
    for (const file of files.slice(0, room)) {
      orderPhotos.push(await compressOrderPhoto(file));
    }
    if (files.length > room && error) error.textContent = "A crime report can hold 4 images.";
    renderOrderPhotoList("order-photo-list", orderPhotos, true);
  } catch (err) {
    if (error) error.textContent = err && err.message ? err.message : "That image could not be read.";
    renderOrderPhotoList("order-photo-list", orderPhotos, true);
  }
}

function openOrderForm(id) {
  const existing = id ? orders.find((item) => item.id === id) : null;
  orderEditId = existing ? existing.id : "";
  orderCharges = existing ? existing.charges.map((row) => ({ ...row })) : [];
  orderPhotos = existing ? cleanOrderPhotos(existing.photos) : [];
  orderChargeEdit = -1;
  if ($("order-new-title")) $("order-new-title").textContent = existing ? "Edit judicial order" : "New judicial order";
  if ($("order-account")) $("order-account").dataset.value = existing ? existing.accountId : "";
  if ($("order-note")) $("order-note").value = existing ? existing.note || "" : "";
  if ($("order-refusal-fine")) $("order-refusal-fine").value = existing && existing.refusalFine ? formatFull(existing.refusalFine) : "";
  if ($("order-error")) $("order-error").textContent = "";
  if ($("order-photos")) $("order-photos").value = "";
  fillOrderAccountPicker();
  resetOrderChargeEditor();
  renderOrderChargeList();
  renderOrderPhotoList("order-photo-list", orderPhotos, true);
  paintOrderTotals();
  setSide("order-view", false);
  setSide("order-new", true);
}

function editOrderCharge(index) {
  const charge = orderCharges[index];
  if (!charge) return;
  orderChargeEdit = index;
  if ($("order-charge")) $("order-charge").dataset.value = charge.lawId || "";
  fillOrderChargePicker();
  if ($("order-degree")) $("order-degree").dataset.value = charge.degreeId || "";
  fillOrderDegreePicker();
  if ($("order-charge-fine")) $("order-charge-fine").value = !charge.fine || charge.fine === "0" ? "0" : formatFull(charge.fine);
  if ($("order-charge-minutes")) $("order-charge-minutes").value = String(charge.minutes || 0);
  orderCompPays = cleanOrderPayouts(charge.payouts);
  if ($("order-comp-amount")) $("order-comp-amount").value = "";
  if ($("order-comp-account")) $("order-comp-account").dataset.value = "";
  paintOrderCompField();
  paintOrderChargeButtons();
  if ($("order-error")) $("order-error").textContent = "";
}

function addOrderCharge() {
  const error = $("order-error");
  if (error) error.textContent = "";
  const charge = readOrderCharge();
  if (!charge) return;
  if (orderChargeEdit >= 0) orderCharges[orderChargeEdit] = charge;
  else orderCharges.push(charge);
  resetOrderChargeEditor();
  renderOrderChargeList();
  paintOrderTotals();
}

function orderPayouts(charges) {
  const map = new Map();
  (charges || []).forEach((charge) => {
    cleanOrderPayouts(charge.payouts).forEach((row) => {
      const current = map.get(row.accountId) || { accountId: row.accountId, accountName: row.accountName, amount: "0" };
      current.amount = (BigInt(current.amount) + BigInt(row.amount)).toString();
      current.accountName = row.accountName;
      map.set(row.accountId, current);
    });
  });
  return [...map.values()];
}

function reverseOrderPay(order) {
  if (!order || order.paidFine == null) return "";
  const payer = state.accounts.find((item) => item.id === order.accountId);
  const sink = state.accounts.find((item) => item.id === state.settings.taxAccountId);
  const finePaid = BigInt(order.paidFine || "0");
  const payouts = cleanOrderPayouts(order.payouts);
  if (finePaid > 0n) {
    if (!sink) return "Set the account that receives tax payments in Settings.";
    if (BigInt(sink.bal) < finePaid) return "The tax account does not have enough gizbits to change this order.";
  }
  for (const row of payouts) {
    const payee = state.accounts.find((item) => item.id === row.accountId);
    if (!payee) return `${row.accountName} is no longer on this phone.`;
    if (BigInt(payee.bal) < BigInt(row.amount)) return `${row.accountName} does not have enough gizbits to change this order.`;
  }
  if (!payer) return "That account is no longer on this phone.";
  const back = finePaid + payoutTotal(payouts);
  if (BigInt(payer.bal) + back > MAX) return "That account cannot hold that much.";
  if (finePaid > 0n && sink) sink.bal = (BigInt(sink.bal) - finePaid).toString();
  payouts.forEach((row) => {
    const payee = state.accounts.find((item) => item.id === row.accountId);
    if (payee) payee.bal = (BigInt(payee.bal) - BigInt(row.amount)).toString();
  });
  payer.bal = (BigInt(payer.bal) + back).toString();
  return "";
}

function applyOrderPay(account, fine, payouts) {
  const sink = state.accounts.find((item) => item.id === state.settings.taxAccountId);
  const wantFine = BigInt(fine || "0");
  const wantComp = payoutTotal(payouts);
  if (wantFine > 0n) {
    if (!sink) return { error: "Set the account that receives tax payments in Settings." };
    if (sink.id === account.id) return { error: "Choose a different account for tax payments." };
  }
  for (const row of payouts) {
    const payee = state.accounts.find((item) => item.id === row.accountId);
    if (!payee) return { error: `${row.accountName} is no longer on this phone.` };
    if (payee.id === account.id) return { error: "Compensation cannot be paid to the charged account." };
    if (BigInt(payee.bal) + BigInt(row.amount) > MAX) return { error: `${row.accountName} cannot hold that much.` };
  }
  const available = BigInt(account.bal);
  const finePaid = available < wantFine ? available : wantFine;
  if (finePaid > 0n && sink) {
    const nextSink = BigInt(sink.bal) + finePaid;
    if (nextSink > MAX) return { error: "That tax account cannot hold that much." };
  }
  const left = available - finePaid;
  if (wantComp > left) return { error: "That account does not have enough gizbits for the compensation." };
  if (finePaid > 0n && sink) {
    account.bal = (available - finePaid).toString();
    sink.bal = (BigInt(sink.bal) + finePaid).toString();
  } else if (available < wantFine) {
    account.bal = "0";
  }
  payouts.forEach((row) => {
    const payee = state.accounts.find((item) => item.id === row.accountId);
    if (!payee) return;
    account.bal = (BigInt(account.bal) - BigInt(row.amount)).toString();
    payee.bal = (BigInt(payee.bal) + BigInt(row.amount)).toString();
  });
  return { error: "", paidFine: finePaid.toString(), payouts: cleanOrderPayouts(payouts) };
}

function confirmOrder() {
  const error = $("order-error");
  if (!error) return;
  error.textContent = "";
  const account = state.accounts.find((item) => item.id === ($("order-account")?.dataset.value || ""));
  if (!account) {
    error.textContent = "Select an account.";
    return;
  }
  if (!orderCharges.length) {
    error.textContent = "Add at least one charge.";
    return;
  }
  const refusalFine = moneyText($("order-refusal-fine")?.value || "", false);
  if (!refusalFine || refusalFine === "0") {
    error.textContent = "Enter the fine if this person refuses to go to jail.";
    return;
  }
  const totals = orderTotals(orderCharges);
  const payouts = orderPayouts(orderCharges);
  const existing = orders.find((item) => item.id === orderEditId);
  if (existing) {
    const reversed = reverseOrderPay(existing);
    if (reversed) {
      error.textContent = reversed;
      return;
    }
  }
  const paid = applyOrderPay(account, totals.fine.toString(), payouts);
  if (paid.error) {
    if (existing) applyOrderPay(
      state.accounts.find((item) => item.id === existing.accountId) || account,
      existing.paidFine || "0",
      cleanOrderPayouts(existing.payouts)
    );
    error.textContent = paid.error;
    return;
  }
  const payload = {
    accountId: account.id,
    accountName: account.name,
    note: String($("order-note")?.value || "").trim().slice(0, 400),
    charges: orderCharges.map((row) => ({ ...row })),
    fine: totals.fine.toString(),
    minutes: totals.minutes,
    compensation: totals.compensation.toString(),
    photos: cleanOrderPhotos(orderPhotos),
    paidFine: paid.paidFine,
    payouts: paid.payouts,
    refusalFine,
  };
  if (existing) {
    Object.assign(existing, payload);
  } else {
    orders.unshift({
      id: uid(),
      ...payload,
      ts: Date.now(),
      session: currentSessionLabel(),
    });
    orders.splice(80);
  }
  saveAccounts();
  saveOrders();
  publishLedger([]).catch(() => {});
  orderEditId = "";
  setSide("order-new", false);
  render();
  renderGovernment();
}

function renderJudicial() {
  const count = $("order-count");
  if (count) count.textContent = String(orders.length);
  const fines = finesTotal();
  const minutes = orders.reduce((sum, item) => sum + (Number(item.minutes) || 0), 0);
  const compensation = orders.reduce((sum, item) => sum + BigInt(item.compensation || "0"), 0n);
  fillFacts($("order-stats"), [
    ["Crimes in the Judicial Order", String(laws.length)],
    ["Total fines", `${formatAmount(fines.toString())} ₲`],
    ["Total time served", formatServed(minutes)],
    ["Total compensation", `${formatAmount(compensation.toString())} ₲`],
  ]);
}

function renderOrderArchive() {
  const list = $("order-archive-list");
  const empty = $("order-archive-empty");
  if (!list || !empty) return;
  list.classList.toggle("is-bin", orderBin);
  const bin = $("order-archive-bin");
  if (bin) bin.classList.toggle("is-on", orderBin);
  list.replaceChildren();
  const ordered = orders.slice().sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0)).filter((item) => searchMatch(`${item.accountName} ${(item.charges || []).map((row) => row.name).join(" ")}`, listSearch.charges));
  empty.hidden = ordered.length > 0;
  groupByDay(ordered, (item) => item.ts || Date.now()).forEach((group, index) => {
    list.append(makeDayGroup(group, listFolds.orders, (body, items) => {
      items.forEach((item) => {
    const swipe = document.createElement("div");
    swipe.className = "swipe tax-swipe";
    const actions = document.createElement("div");
    actions.className = "swipe-actions one";
    const trash = document.createElement("button");
    trash.type = "button";
    trash.className = "swipe-trash";
    trash.setAttribute("aria-label", `Delete ${item.accountName}`);
    trash.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    trash.addEventListener("click", () => deleteOrder(item.id));
    actions.append(trash);
    const open = document.createElement("button");
    open.type = "button";
    open.className = "spend-row";
    const who = document.createElement("span");
    paintPersonLine(who, personAccount(item.accountId, item.accountName), item.accountName, listSearch.charges);
    const when = document.createElement("span");
    paintSearchText(when, `${item.charges.map((row) => row.name).join(", ")} · ${sessionDateLong(item.ts || Date.now())}`, listSearch.charges);
    const money = document.createElement("strong");
    money.textContent = `${formatAmount(item.fine)} ₲`;
    open.append(who, when, money);
    open.addEventListener("click", () => {
      if (orderBin) return;
      openOrder(item.id);
    });
    swipe.append(actions, open);
    body.append(swipe);
      });
    }, undefined, index === 0, listSearch.charges));
  });
}

function openOrder(id) {
  const item = orders.find((entry) => entry.id === id);
  const table = $("order-view-table");
  const title = $("order-view-name");
  if (!item || !table) return;
  orderOpenId = id;
  if (title) title.textContent = item.accountName;
  table.classList.add("facts-table");
  table.replaceChildren();
  const rows = [
    ["Account", item.accountName],
    ["Description", item.note || "—"],
    ["Charges", item.charges.map((row) => row.name).join(", ")],
    ["Time served", formatServed(item.minutes)],
    ["Fine", `${formatAmount(item.fine)} ₲`],
    ["Fine paid", `${formatAmount(item.paidFine != null ? item.paidFine : "0")} ₲`],
    ["Compensation", `${formatAmount(item.compensation || "0")} ₲`],
    ["Date", sessionDateLong(item.ts)],
    ["Time", sessionClockTime(item.ts)],
    ["Session", item.session],
  ];
  item.charges.forEach((charge, index) => {
    rows.splice(3 + index, 0, [`Charge ${index + 1}`, charge.note ? `${chargeLine(charge)} · ${charge.note}` : chargeLine(charge)]);
  });
  cleanOrderPayouts(item.payouts).forEach((row) => {
    rows.push([`Compensation to ${row.accountName}`, `${formatAmount(row.amount)} ₲`]);
  });
  rows.forEach(([label, value]) => table.append(factsRow(label, value)));
  renderOrderPhotoList("order-view-photos", cleanOrderPhotos(item.photos), false);
  setSide("order-view", true);
}

function deleteOrder(id) {
  const index = orders.findIndex((item) => item.id === id);
  if (index < 0) return;
  const reversed = reverseOrderPay(orders[index]);
  if (reversed) {
    toast(reversed);
    return;
  }
  orders.splice(index, 1);
  saveAccounts();
  saveOrders();
  publishLedger([]).catch(() => {});
  render();
  if (orderOpenId === id) {
    orderOpenId = "";
    setSide("order-view", false);
  }
  renderGovernment();
}

function blankLawDegree() {
  return { id: uid(), name: "", note: "", fine: "0", minutes: 0 };
}

function readLawDegreeDraft() {
  return [...document.querySelectorAll("#law-degree-list .law-degree")].map((card, index) => ({
    id: card.dataset.id || uid(),
    name: String(card.querySelector(".law-degree-name")?.value || degreeName(index)).trim().slice(0, 40) || degreeName(index),
    note: String(card.querySelector(".law-degree-note")?.value || "").trim().slice(0, 400),
    fineRaw: String(card.querySelector(".law-degree-fine")?.value || "").trim(),
    minutesRaw: String(card.querySelector(".law-degree-minutes")?.value || "").trim(),
  }));
}

function renderLawDegreeForm() {
  const list = $("law-degree-list");
  if (!list) return;
  list.replaceChildren();
  lawDraftDegrees.forEach((degree, index) => {
    const card = document.createElement("div");
    card.className = "law-degree";
    card.dataset.id = degree.id;
    const head = document.createElement("div");
    head.className = "law-degree-head";
    const title = document.createElement("strong");
    title.textContent = degree.name || degreeName(index);
    head.append(title);
    if (lawDraftDegrees.length > 1) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "pad-clear";
      remove.setAttribute("aria-label", `Remove ${degreeName(index)}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        lawDraftDegrees = readLawDegreeDraft().filter((_, row) => row !== index).map((row) => ({
          id: row.id,
          name: row.name,
          note: row.note,
          fine: row.fineRaw === "" || row.fineRaw === "0" ? "0" : row.fineRaw,
          minutes: /^\d+$/.test(row.minutesRaw) ? Number(row.minutesRaw) : 0,
        }));
        renderLawDegreeForm();
      });
      head.append(remove);
    }
    const degreeLabel = document.createElement("label");
    degreeLabel.className = "field";
    degreeLabel.innerHTML = `<span>Degree</span>`;
    const degreeBox = document.createElement("input");
    degreeBox.className = "law-degree-name";
    degreeBox.maxLength = 40;
    degreeBox.autocomplete = "off";
    degreeBox.value = degree.name || degreeName(index);
    degreeLabel.append(degreeBox);
    const note = document.createElement("label");
    note.className = "field";
    note.innerHTML = `<span>Description</span>`;
    const noteBox = document.createElement("textarea");
    noteBox.className = "law-degree-note";
    noteBox.maxLength = 400;
    noteBox.rows = 6;
    noteBox.value = degree.note || "";
    note.append(noteBox);
    const fine = document.createElement("label");
    fine.className = "field";
    fine.innerHTML = `<span>Maximum fine</span>`;
    const fineBox = document.createElement("input");
    fineBox.className = "law-degree-fine";
    fineBox.inputMode = "numeric";
    fineBox.autocomplete = "off";
    fineBox.placeholder = "0 if there is no fine";
    fineBox.value = !degree.fine || degree.fine === "0" ? "0" : formatFull(degree.fine);
    fineBox.addEventListener("input", () => placeGroupedCaret(fineBox));
    fine.append(fineBox);
    const minutes = document.createElement("label");
    minutes.className = "field";
    minutes.innerHTML = `<span>Time served (minutes)</span>`;
    const minutesBox = document.createElement("input");
    minutesBox.className = "law-degree-minutes";
    minutesBox.inputMode = "numeric";
    minutesBox.autocomplete = "off";
    minutesBox.placeholder = "0 if there is no time";
    minutesBox.value = String(degree.minutes || 0);
    minutes.append(minutesBox);
    card.append(head, degreeLabel, note, fine, minutes);
    list.append(card);
  });
}

function openLawEdit(id) {
  const law = id ? laws.find((item) => item.id === id) : null;
  lawEditId = law ? law.id : "";
  if ($("law-edit-title")) $("law-edit-title").textContent = law ? law.name : "New crime";
  if ($("law-name")) $("law-name").value = law ? law.name : "";
  if ($("law-note")) $("law-note").value = law ? law.note || "" : "";
  if ($("law-comp")) $("law-comp").checked = Boolean(law && law.compensate);
  if ($("law-error")) $("law-error").textContent = "";
  lawDraftDegrees = law
    ? lawDegrees(law).map((row) => ({ ...row }))
    : [blankLawDegree()];
  renderLawDegreeForm();
  setSide("law-edit", true);
  paintFabs();
}

function openLawView(id) {
  const law = laws.find((item) => item.id === id);
  const table = $("law-view-table");
  const title = $("law-view-name");
  const degrees = $("law-view-degrees");
  if (!law || !table || !degrees) return;
  lawOpenId = id;
  if (title) title.textContent = law.name;
  table.classList.add("facts-table");
  table.replaceChildren();
  [
    ["Name", law.name],
    ["Description", lawDescriptionText(law)],
    ["Last updated", lawUpdatedText(law)],
    ["Max fine", `${formatAmount(lawMaxFine(law))} ₲`],
    ["Time served", formatServed(lawMaxMinutes(law))],
    ["Degrees", String(lawDegrees(law).length)],
    ["Compensation", law.compensate ? "Yes" : "No"],
  ].forEach(([label, value]) => table.append(factsRow(label, value)));
  degrees.replaceChildren();
  lawDegrees(law).forEach((degree) => {
    const card = document.createElement("table");
    card.className = "facts-table play-table";
    [
      ["Degree", degree.name],
      ["Description", degree.note || "—"],
      ["Maximum fine", `${formatAmount(degree.fine || "0")} ₲`],
      ["Time served", formatServed(degree.minutes)],
    ].forEach(([label, value]) => card.append(factsRow(label, value)));
    degrees.append(card);
  });
  setSide("law-view", true);
  paintFabs();
}

function saveLaw() {
  const error = $("law-error");
  if (!error) return;
  error.textContent = "";
  const name = String($("law-name")?.value || "").trim().slice(0, 40);
  const note = String($("law-note")?.value || "").trim().slice(0, 400);
  const compensate = Boolean($("law-comp")?.checked);
  if (!name) {
    error.textContent = "Enter the crime name.";
    return;
  }
  const draft = readLawDegreeDraft();
  if (!draft.length) {
    error.textContent = "Add at least one degree.";
    return;
  }
  const degrees = [];
  for (let index = 0; index < draft.length; index += 1) {
    const row = draft[index];
    const fine = row.fineRaw === "" || row.fineRaw === "0" ? "0" : parseAmount(row.fineRaw);
    if (fine == null) {
      error.textContent = `Enter the fine for ${degreeName(index)}, or 0 if there is no fine.`;
      return;
    }
    if (row.minutesRaw && !/^\d+$/.test(row.minutesRaw)) {
      error.textContent = `Enter the time served for ${degreeName(index)} in whole minutes.`;
      return;
    }
    const minutes = row.minutesRaw ? Math.min(MAX_SERVED_MINUTES, Number(row.minutesRaw)) : 0;
    if (fine === "0" && minutes <= 0 && !compensate) {
      error.textContent = `Enter a fine or time served for ${degreeName(index)}.`;
      return;
    }
    degrees.push({
      id: row.id,
      name: row.name || degreeName(index),
      note: row.note,
      fine,
      minutes,
    });
  }
  const existing = laws.find((item) => item.id === lawEditId);
  const saved = {
    id: existing ? existing.id : uid(),
    name,
    note,
    compensate,
    updated: Date.now(),
    degrees,
  };
  if (existing) Object.assign(existing, saved);
  else laws.push(saved);
  laws.splice(80);
  saveLaws();
  lawOpenId = saved.id;
  setSide("law-edit", false);
  renderGovernment();
  openLawView(saved.id);
}

function deleteLaw(id) {
  const index = laws.findIndex((item) => item.id === id);
  if (index < 0) return;
  laws.splice(index, 1);
  saveLaws();
  if (lawEditId === id) {
    lawEditId = "";
    setSide("law-edit", false);
  }
  if (lawOpenId === id) {
    lawOpenId = "";
    setSide("law-view", false);
  }
  renderGovernment();
  paintFabs();
}

function lawListRow(law, onOpen) {
  const open = document.createElement("button");
  open.type = "button";
  open.className = "spend-row law-row";
  const who = document.createElement("span");
  who.textContent = law.name;
  const meta = document.createElement("strong");
  const time = document.createElement("span");
  time.textContent = formatServed(lawMaxMinutes(law));
  const fine = document.createElement("span");
  fine.textContent = `${formatAmount(lawMaxFine(law))} ₲`;
  meta.append(time, fine);
  open.append(who, meta);
  open.addEventListener("click", onOpen);
  return open;
}

function renderLawBook() {
  const list = $("order-law-list");
  const empty = $("order-law-empty");
  if (!list || !empty) return;
  list.classList.toggle("is-bin", lawBin);
  const bin = $("order-law-bin");
  if (bin) bin.classList.toggle("is-on", lawBin);
  list.replaceChildren();
  empty.hidden = laws.length > 0;
  laws.forEach((law) => {
    const swipe = document.createElement("div");
    swipe.className = "swipe tax-swipe";
    const actions = document.createElement("div");
    actions.className = "swipe-actions one";
    const trash = document.createElement("button");
    trash.type = "button";
    trash.className = "swipe-trash";
    trash.setAttribute("aria-label", `Delete ${law.name}`);
    trash.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    trash.addEventListener("click", () => deleteLaw(law.id));
    actions.append(trash);
    swipe.append(actions, lawListRow(law, () => {
      if (lawBin) return;
      openLawView(law.id);
    }));
    list.append(swipe);
  });
}

function renderGovernment() {
  renderFunds();
  renderGovAssets();
  renderAssetsArchive();
  renderJudicial();
  renderOrderArchive();
  renderLawBook();
  const collected = $("tax-collected");
  if (collected) collected.textContent = `${formatAmount(taxCollected().toString())} ₲`;
  const sessionLabel = sessionLive || sessions.length ? currentSessionLabel() : "";
  let biggest = 0n;
  paidTaxes().forEach((item) => {
    const amount = looseBig(item.totals?.invoice || "0") || (looseBig(item.totals?.tax || "0") + looseBig(item.totals?.vat || "0"));
    if (amount > biggest) biggest = amount;
  });
  listedPlays().forEach((play) => {
    if (play.status !== "out") return;
    const amount = looseBig(play.tax);
    if (amount > biggest) biggest = amount;
  });
  const sessionCount = sessionChrono().length;
  const averageTax = sessionCount ? taxCollected() / BigInt(sessionCount) : 0n;
  const filed = sessionLabel
    ? taxes.filter((item) => String(item.session || "") === String(sessionLabel)).length
    : 0;
  fillFacts($("tax-more-stats"), [
    ["Biggest single tax payment", `${formatAmount(biggest.toString())} ₲`],
    ["Average tax per session", sessionCount ? `${formatAmount(averageTax.toString())} ₲` : "No sessions yet"],
    ["Returns filed this session", String(filed)],
  ]);
  rewriteCasinoTaxOwners();
  renderTaxBar();
  renderEarnings();
  const list = $("gov-list");
  const empty = $("gov-empty");
  const gamingList = $("gaming-tax-list");
  const gamingEmpty = $("gaming-tax-empty");
  const switcher = $("tax-switch");
  if (switcher) switcher.classList.toggle("is-gaming", taxPane === "gaming");
  const incomeTab = $("tax-tab-income");
  const gamingTab = $("tax-tab-gaming");
  if (incomeTab) incomeTab.setAttribute("aria-selected", taxPane === "income" ? "true" : "false");
  if (gamingTab) gamingTab.setAttribute("aria-selected", taxPane === "gaming" ? "true" : "false");
  const hideBox = $("hide-auto-taxes");
  if (hideBox) {
    hideBox.checked = hideAutoTaxes;
    const wrap = hideBox.closest("label");
    if (wrap) wrap.hidden = taxPane !== "income";
  }
  const incomeTaxes = taxes.filter((item) => {
    if (hideAutoTaxes && isCasinoFiledTax(item)) return false;
    return searchMatch(`${item.business} ${casinoOwnerName(item)} ${item.owner || ""} ${item.sheet || ""}`, listSearch.taxes);
  }).sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  if (list) list.hidden = taxPane !== "income";
  if (empty) {
    empty.hidden = taxPane !== "income" || incomeTaxes.length > 0;
    empty.textContent = hideAutoTaxes ? "No terminal tax returns yet." : "Tax returns filed from a terminal show up here.";
  }
  if (gamingList) gamingList.hidden = taxPane !== "gaming";
  if (gamingEmpty) gamingEmpty.hidden = taxPane !== "gaming" || listedPlays().some((item) => item.status === "out" && BigInt(item.tax || "0") > 0n);
  if (!list) return;
  list.classList.toggle("is-bin", taxBin);
  if (gamingList) gamingList.classList.toggle("is-bin", taxBin);
  const taxBinBtn = $("tax-bin");
  if (taxBinBtn) taxBinBtn.classList.toggle("is-on", taxBin);
  list.replaceChildren();
  groupByDay(incomeTaxes, (item) => item.ts || Date.now()).forEach((group, index) => {
    list.append(makeDayGroup(group, listFolds.taxes, (body, items) => {
      items.forEach((item) => {
    const totals = item.totals || { revenue: "0", vat: "0", profit: "0", expenses: "0", tax: "0", invoice: "0" };
    const swipe = document.createElement("div");
    swipe.className = "swipe tax-swipe";
    const actions = document.createElement("div");
    actions.className = "swipe-actions one";
    const trash = document.createElement("button");
    trash.type = "button";
    trash.className = "swipe-trash";
    trash.setAttribute("aria-label", `Delete ${item.business || "tax return"}`);
    trash.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    trash.addEventListener("click", () => deleteTax(item.id));
    actions.append(trash);
    const card = document.createElement("article");
    card.className = "tax-file tax-fold";
    const bar = document.createElement("div");
    bar.className = "tax-fold-bar";
    const main = document.createElement("button");
    main.type = "button";
    main.className = "tax-fold-main";
    const grid = document.createElement("span");
    grid.className = "tax-card";
    const business = document.createElement("strong");
    business.className = "biz";
    paintSearchText(business, item.business || "Tax return", listSearch.taxes);
    if (item.status === "review") {
      const lock = document.createElement("span");
      lock.className = "tax-lock";
      lock.setAttribute("aria-label", "Needs approval");
      lock.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
      business.append(lock);
    }
    const when = document.createElement("span");
    when.className = "when";
    when.textContent = sessionDateLong(item.ts || Date.now());
    const who = document.createElement("span");
    who.className = "who";
    paintPersonLine(who, personAccount(item.ownerId, casinoOwnerName(item)), casinoOwnerName(item), listSearch.taxes);
    const money = document.createElement("span");
    money.className = "sum";
    money.textContent = `${formatAmount(totals.invoice)} ₲`;
    grid.append(business, when, who, money);
    main.append(grid);
    main.addEventListener("click", () => {
      if (taxBin) return;
      openTaxSheet(item.id);
    });
    bar.append(main);
    card.append(bar);
    swipe.append(actions, card);
    body.append(swipe);
      });
    }, undefined, index === 0, listSearch.taxes));
  });
  if (taxSheetId && !taxEditing && !taxReviewStep) fillTaxSheet();
  if (!gamingList) return;
  gamingList.replaceChildren();
  const casino = state.accounts.find((account) => account.id === state.settings.gamingAccountId);
  const gamingTaxes = listedPlays().filter((item) => item.status === "out" && BigInt(item.tax || "0") > 0n)
    .sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  groupByDay(gamingTaxes, (item) => item.ts || Date.now()).forEach((group, index) => {
    gamingList.append(makeDayGroup(group, listFolds.gaming, (body, items) => {
      items.forEach((item) => {
    const swipe = document.createElement("div");
    swipe.className = "swipe tax-swipe";
    const actions = document.createElement("div");
    actions.className = "swipe-actions one";
    const trash = document.createElement("button");
    trash.type = "button";
    trash.className = "swipe-trash";
    trash.setAttribute("aria-label", `Delete gaming tax for ${item.name}`);
    trash.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    trash.addEventListener("click", () => deletePlay(item.id));
    actions.append(trash);
    const card = document.createElement("article");
    card.className = "tax-file";
    const main = document.createElement("button");
    main.type = "button";
    main.className = "game-open";
    const grid = document.createElement("span");
    grid.className = "tax-card";
    const business = document.createElement("strong");
    business.className = "biz";
    paintPersonLine(business, personAccount(item.accountId, item.name), `${casino ? casino.name : "Casino"} (${item.name})`, listSearch.taxes);
    const when = document.createElement("span");
    when.className = "when";
    when.textContent = sessionDateLong(item.ts || Date.now());
    const money = document.createElement("span");
    money.className = "sum";
    money.textContent = `${formatAmount(item.tax)} ₲`;
    const spacer = document.createElement("span");
    grid.append(business, when, spacer, money);
    main.append(grid);
    main.addEventListener("click", () => {
      if (taxBin) return;
      openGamingTax(item.id);
    });
    card.append(main);
    swipe.append(actions, card);
    body.append(swipe);
      });
    }, undefined, index === 0, listSearch.taxes));
  });
  // Tax reviews are handled on this tab, so the red dot has to follow the list.
  paintTabBadges();
}

// Firebase link: the waiting messages arrive one by one through takeLive, then the accounts are announced once.
function alreadyHaveCloudItem(body) {
  if (!body || !body.id) return false;
  if (seen.has(body.id)) return true;
  if (requests.some((item) => item.id === body.id)) return true;
  if (plays.some((item) => item.id === body.id)) return true;
  if (assetBuys.some((item) => item.id === body.id)) return true;
  return false;
}

let replayingCloud = false;
async function replayMissedCloudMessages() {
  if (!cloudOn() || typeof cloud.history !== "function" || replayingCloud) return false;
  replayingCloud = true;
  let added = false;
  try {
    const rows = await cloud.history();
    rows.sort((a, b) => (Number(a.t) || 0) - (Number(b.t) || 0));
    const cutoff = Date.now() - 6 * 60 * 60 * 1000;
    for (const row of rows) {
      if ((Number(row.t) || 0) && row.t < cutoff) continue;
      const body = decode(row.b);
      if (!body || body.v !== 1 || !body.id) continue;
      if (!["request", "transfer", "gaming", "cancel", "password", "asset-buy", "tax", "note"].includes(body.kind)) continue;
      if (body.kind === "cancel") {
        const open = requests.find((item) => item.id === body.id && item.status === "pending");
        if (!open) continue;
      } else if (alreadyHaveCloudItem(body)) {
        continue;
      }
      const bucket = { ping: false, applied: [] };
      await handleMessage({
        event: "message",
        message: row.b,
        age: Math.max(0, Date.now() - (Number(row.t) || Date.now())),
        from: "",
      }, bucket);
      if (bucket.requests) added = true;
    }
    if (added) {
      renderRequests();
      paintTabBadges();
      publishLedger([]).catch(() => {});
      publishActivity(true);
    }
    return added;
  } catch {
    return added;
  } finally {
    replayingCloud = false;
  }
}

async function cloudCatchUp() {
  await cloud.caughtUp();
  await syncServerBank().catch(() => {});
  await recoverCloudHistory().catch(() => {});
  const replayed = await replayMissedCloudMessages().catch(() => false);
  if (!state.accounts.length) {
    askLedgerRestore();
    return;
  }
  if (announced && !replayed) return;
  await publishLedger([], "");
  publishActivity(true);
  queueCloudArchive();
  announced = true;
  lastAnnounce = Date.now();
  if (streamOpen) setStatus("Listening for the other phone");
}

// The Terminal typed the pairing code: leave the old relay and carry on over Firebase.
function cloudPaired() {
  streamOpen = cloud.online();
  if (streamOpen) lastStream = Date.now();
  announced = false;
  pairInvite = null;
  listen();
  catchUp().catch(() => {});
  paintPair();
  paintLink();
  showBanner("Phones paired", "");
}

async function catchUp() {
  if (cloudOn()) {
    await cloudCatchUp();
    return;
  }
  const res = await fetch(`${NTFY}/${pairTopic()}/json?poll=1&since=${encodeURIComponent(sinceQuery())}`, { cache: "no-store" });
  if (res.status !== 404 && !res.ok) throw new Error(String(res.status));
  const bucket = { ping: false, applied: [] };
  const text = res.status === 404 ? "" : await res.text();
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const data = JSON.parse(trimmed);
      const body = decode(typeof data?.message === "string" ? data.message : "");
      if (body && body.v === 1 && body.kind === "help" && typeof window.takeHelp === "function") window.takeHelp(body);
      await handleMessage(data, bucket);
    } catch {
      /* Skip a line that is not a message. */
    }
  }
  if (bucket.restored) {
    announced = true;
    lastAnnounce = Date.now();
  }
  const asked = Boolean(bucket.ping || bucket.applied.length || bucket.requests || bucket.restored);
  if (!asked && announced) return;
  if (!state.accounts.length && !bucket.applied.length && !bucket.requests) {
    askLedgerRestore();
    return;
  }
  if (bucket.ping) await publishPong(bucket.ping);
  if (bucket.sync) showSyncing();
  try {
    await publishLedger(bucket.applied, bucket.ping || "");
    if (bucket.ping || bucket.sync) publishActivity(Boolean(bucket.sync || bucket.hello));
    if (bucket.sync) publishTaxSnapshot().catch(() => {});
  } finally {
    if (bucket.sync) hideSyncing();
  }
  announced = true;
  lastAnnounce = Date.now();
  if (streamOpen) setStatus("Listening for the other phone");
}

let listenTimer = 0;
function markStreamAlive() {
  streamOpen = true;
  lastStream = Date.now();
  paintLink();
}

// One message from the other phone, whichever link carried it. Messages are handled strictly in order.
let inbound = Promise.resolve();
function takeLive(data) {
  try {
    const body = decode(typeof data?.message === "string" ? data.message : "");
    if (body && body.v === 1 && body.kind === "help" && typeof window.takeHelp === "function") window.takeHelp(body);
  } catch {
    /* The ordered handler still reads the message. */
  }
  inbound = inbound.then(async () => {
    const bucket = { ping: false, applied: [] };
    await handleMessage(data, bucket);
    if (!state.accounts.length) {
      askLedgerRestore();
      return;
    }
    if (bucket.ping) publishPong(bucket.ping);
    const work = Boolean(bucket.sync || bucket.applied.length || bucket.requests || bucket.restored);
    // Always answer a Terminal ping with the latest ledger so a newly opened account can log in.
    if (!work && !bucket.ping) return;
    // On the Firebase link the shared ledger already holds the newest accounts, so a routine ping needs only the pong.
    if (!work && !bucket.hello && cloudOn()) {
      refreshCloudLedger();
      publishActivity(Boolean(bucket.hello));
      return;
    }
    if (bucket.sync) showSyncing();
    try {
      await publishLedger(bucket.applied, bucket.ping || "");
      if (bucket.ping || bucket.sync) publishActivity(Boolean(bucket.sync || bucket.hello));
      if (bucket.sync) publishTaxSnapshot().catch(() => {});
      lastAnnounce = Date.now();
      if (streamOpen) setStatus("Listening for the other phone");
    } catch {
      setStatus("Saved on this phone. The other phone will catch up when the connection is back.");
    } finally {
      if (bucket.sync) hideSyncing();
    }
  }).catch(() => {});
  return inbound;
}

function listen() {
  if (listenTimer) {
    clearTimeout(listenTimer);
    listenTimer = 0;
  }
  if (source) source.close();
  if (cloudOn()) {
    source = null;
    cloud.start().then(() => {
      streamOpen = Boolean(cloud.online());
      if (streamOpen) lastStream = Date.now();
      paintLink();
    }).catch(() => {});
    return;
  }
  const live = new EventSource(`${NTFY}/${pairTopic()}/sse?since=${encodeURIComponent(sinceQuery())}`);
  source = live;
  live.onopen = markStreamAlive;
  live.addEventListener("open", markStreamAlive);
  live.addEventListener("keepalive", markStreamAlive);
  live.onerror = () => {
    if (source !== live || cloudOn()) return;
    streamOpen = false;
    paintLink();
    if (live.readyState === EventSource.CLOSED && !listenTimer) {
      listenTimer = setTimeout(() => {
        listenTimer = 0;
        listen();
      }, 1200);
    }
  };
  source.onmessage = (event) => {
    markStreamAlive();
    let data;
    try {
      data = JSON.parse(event.data);
    } catch {
      return;
    }
    takeLive(data);
  };
}

function move(op) {
  const error = $("move-error");
  error.textContent = "";
  const account = state.accounts.find((item) => item.id === $("move-account").value);
  const amount = parseAmount($("move-amount").value);
  if (!account) {
    error.textContent = "Select an account.";
    return;
  }
  if (amount == null) {
    error.textContent = "Enter a whole number of gizbits.";
    return;
  }
  if (op === "deposit") {
    if (!creditAccount(account, amount)) {
      error.textContent = "That would make the balance too large.";
      return;
    }
    saveAccounts();
    logActivity(`Deposited ${formatAmount(amount)} ₲ to ${account.name}. Balance is ${formatAmount(account.bal)} ₲.`);
    $("move-amount").value = "";
    render();
    toast(`Deposited ${formatAmount(amount)} ₲`);
    publishLedger([]).catch(() => setStatus("Saved on this phone. The other phone will catch up when the connection is back."));
    return;
  }
  const want = BigInt(amount);
  const available = BigInt(account.bal);
  const paid = available < want ? available : want;
  account.bal = (available - paid).toString();
  saveAccounts();
  if (paid < want) {
    requests.unshift({
      id: uid(),
      accountId: account.id,
      name: account.name,
      op: "withdraw",
      amount,
      status: "pending-debt",
      applied: paid.toString(),
      ts: Date.now(),
    });
    requests.splice(REQUEST_KEEP);
    saveRequests();
  }
  logActivity(
    paid < want
      ? `Withdrew ${formatAmount(paid.toString())} ₲ from ${account.name} (${formatAmount((want - paid).toString())} ₲ pending).`
      : `Withdrew ${formatAmount(paid.toString())} ₲ from ${account.name}. Balance is ${formatAmount(account.bal)} ₲.`
  );
  $("move-amount").value = "";
  render();
  toast(paid < want ? `Withdrew ${formatAmount(paid.toString())} ₲ · remainder pending` : `Withdrew ${formatAmount(paid.toString())} ₲`);
  publishLedger([]).catch(() => setStatus("Saved on this phone. The other phone will catch up when the connection is back."));
}

let pendingDelete = "";
let pendingReview = "";

function deleteAccount(id) {
  const account = state.accounts.find((item) => item.id === id);
  if (!account) return;
  state.accounts = state.accounts.filter((item) => item.id !== account.id);
  allowEmptyAccounts = state.accounts.length === 0;
  saveAccounts();
  allowEmptyAccounts = false;
  logActivity(`Removed ${account.name}.`);
  render();
  publishLedger([]).catch(() => {});
}

function deleteLog(id) {
  const index = requests.findIndex((item) => item.id === id);
  if (index < 0) return;
  const item = requests[index];
  const pardoned = item.status === "pending-debt";
  requests.splice(index, 1);
  seenDebts.delete(id);
  saveSeenDebts();
  saveRequests();
  render();
  publish("Activity", { v: 1, kind: "activity", replace: false, gone: [id], ts: Date.now() }).catch(() => {});
  publishActivity();
  publishLedger([]).catch(() => {});
  if (pardoned) toast("Pending transfer pardoned");
  clearNotification(id);
}

let passEditId = "";

function openPassword(id) {
  const account = state.accounts.find((item) => item.id === id);
  if (!account) return;
  passEditId = id;
  $("pass-title").textContent = account.name;
  $("pass-edit").hidden = false;
  $("pass-view").value = account.pw || "";
  $("pass-view").placeholder = account.pw ? "" : "Not saved on this phone";
  $("pass-view").readOnly = true;
  $("pass-save").hidden = true;
  $("pass-error").textContent = "";
  $("pass-sheet").hidden = false;
}

const SIGN_REPORT_FLAG = `<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M6 3v18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4h11l-2.4 4L18 12H7z" fill="currentColor"/></svg><span>Report</span>`;
const SIGN_REPORTED_FLAG = `<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M6 3v18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4h11l-2.4 4L18 12H7z" fill="currentColor"/></svg><span>Reported</span>`;

function lukeAccountId() {
  const luke = state.accounts.find((account) => account.name === "Luke Anthony");
  return luke ? luke.id : "";
}

function paintSignReport(button, accountId, hasSign) {
  if (!button) return;
  if (!button.dataset.ready) {
    button.innerHTML = SIGN_REPORT_FLAG;
    button.dataset.ready = "1";
    button.addEventListener("click", () => reportSignature(button.dataset.accountId || ""));
  }
  const id = typeof accountId === "string" ? accountId : "";
  button.dataset.accountId = id;
  button.hidden = !id || !hasSign;
  const reported = Boolean(id && (state.settings.signReports || []).includes(id));
  button.classList.toggle("is-on", reported);
  button.innerHTML = reported ? SIGN_REPORTED_FLAG : SIGN_REPORT_FLAG;
  button.setAttribute("aria-label", reported ? "Signature already reported" : "Report signature");
}

function reportSignature(accountId) {
  return;
  const account = state.accounts.find((item) => item.id === accountId);
  if (!account) return;
  if ((state.settings.signReports || []).includes(accountId)) return;
  const list = cleanIdList(state.settings.signReports, 40);
  if (!list.includes(accountId)) list.push(accountId);
  state.settings.signReports = list.slice(0, 40);
  saveAccounts();
  publishLedger([]).catch(() => {});
  document.querySelectorAll(".sign-report").forEach((button) => {
    if (button.dataset.accountId === accountId) paintSignReport(button, accountId, true);
  });
  toast(`${account.name} will see a signature warning`);
}

function clearSignReport(accountId) {
  const list = cleanIdList(state.settings.signReports, 40).filter((id) => id !== accountId);
  if (list.length === (state.settings.signReports || []).length) return;
  state.settings.signReports = list;
  saveAccounts();
  publishLedger([]).catch(() => {});
  render();
}

async function showSignature(item, fromExchanges) {
  let strokes = item && item.op ? exchangeSign(item) : cleanSign(item && item.sign);
  if (!strokes.length && item && item.id && (item.hasSign || requests.some((row) => row.id === item.id))) {
    strokes = await loadExchangeSign(item.id);
  }
  $("sign-title").textContent = "Signature";
  $("sign-empty").textContent = "No signature was saved for this exchange.";
  $("sign-empty").hidden = strokes.length > 0;
  $("sign-sheet").hidden = false;
  requestAnimationFrame(() => drawSignature($("sign-view"), strokes));
}

function showUsual(account) {
  const strokes = usualSign(account.id);
  $("sign-title").textContent = `Usual signature for ${account.name}`;
  $("sign-empty").textContent = "No signature yet for this account.";
  $("sign-empty").hidden = strokes.length > 0;
  $("sign-sheet").hidden = false;
  requestAnimationFrame(() => drawSignature($("sign-view"), strokes));
}

function askDelete(id) {
  const account = state.accounts.find((item) => item.id === id);
  if (!account) return;
  pendingDelete = id;
  $("confirm-text").textContent = `Delete ${account.name}? This removes the account from both phones.`;
  $("confirm").hidden = false;
}

function closeConfirm() {
  pendingDelete = "";
  $("confirm").hidden = true;
}

function confirmDelete() {
  const account = state.accounts.find((item) => item.id === pendingDelete);
  closeConfirm();
  if (!account) return;
  state.accounts = state.accounts.filter((item) => item.id !== account.id);
  delete usual[account.id];
  saveUsual();
  allowEmptyAccounts = state.accounts.length === 0;
  saveAccounts();
  allowEmptyAccounts = false;
  logActivity(`Removed ${account.name}.`);
  render();
  publishLedger([]).catch(() => {});
}

function openReview(id) {
  const item = activity.find((entry) => entry.id === id);
  if (!item) return;
  pendingReview = id;
  $("review-text").textContent = item.text;
  $("review").hidden = false;
}

function closeReview() {
  pendingReview = "";
  $("review").hidden = true;
}

function markReviewed() {
  const item = activity.find((entry) => entry.id === pendingReview);
  closeReview();
  if (!item) return;
  item.reviewed = true;
  saveActivity();
  renderActivity();
}

const LOW_WARNED = "gizbit-low-warned";
const APP_SOUNDS = ["success-sound", "ringtone", "cash-in-sound", "tax-stamp-sound", "vault-lock-sound", "session-bell-sound", "low-balance-sound"];
let soundsUnlocked = false;
let lowWatchReady = false;
let lowWarned = loadLowWarned();

function loadLowWarned() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOW_WARNED) || "[]");
    return new Set(Array.isArray(raw) ? raw.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function saveLowWarned() {
  localStorage.setItem(LOW_WARNED, JSON.stringify([...lowWarned]));
}

function unlockAppSounds() {
  if (soundsUnlocked) return;
  soundsUnlocked = true;
  APP_SOUNDS.forEach((id) => {
    const audio = $(id);
    if (!audio) return;
    audio.muted = true;
    audio.volume = 0;
    const played = audio.play();
    if (!played) {
      audio.muted = false;
      audio.volume = 1;
      return;
    }
    played.then(() => {
      audio.pause();
      audio.currentTime = 0;
      audio.muted = false;
      audio.volume = 1;
    }).catch(() => {
      audio.muted = false;
      audio.volume = 1;
    });
  });
}

function playClip(id, options) {
  const audio = $(id);
  if (!audio) return;
  const rate = options && options.rate ? options.rate : 1;
  const maxMs = options && options.maxMs ? options.maxMs : 0;
  try {
    audio.pause();
    audio.currentTime = 0;
    audio.playbackRate = rate;
    let volume = 1;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) || "");
      if (saved && saved.settings && saved.settings.soundOn === false) return;
      if (saved && saved.settings && saved.settings.soundVolume != null) volume = Math.max(0, Math.min(1, Number(saved.settings.soundVolume) / 100));
    } catch {
      volume = 1;
    }
    audio.volume = volume;
  } catch {
    /* The file may still be loading. */
  }
  const played = audio.play();
  if (played) played.catch(() => {});
  window.clearTimeout(audio.stopTimer);
  if (maxMs) {
    audio.stopTimer = window.setTimeout(() => {
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.playbackRate = 1;
      } catch {
        /* Ignore a clip that already ended. */
      }
    }, maxMs);
  }
}

function playSuccess() {
  playClip("success-sound");
}

function playCashIn() {
  playClip("cash-in-sound", { maxMs: 1800 });
}

function playTaxStamp() {
  playClip("tax-stamp-sound");
}

function playVaultLock(locking) {
  playClip("vault-lock-sound", locking ? { maxMs: 1600 } : { rate: 1.15, maxMs: 1200 });
}

function playSessionBell(starting) {
  playClip("session-bell-sound", starting ? {} : { rate: 0.86 });
}

function checkLowBalanceSounds() {
  const low = BigInt(state.settings.lowFlag || "0");
  const nowLow = new Set();
  if (low > 0n) {
    state.accounts.forEach((account) => {
      if (BigInt(account.bal || "0") <= low) nowLow.add(account.id);
    });
  }
  if (!lowWatchReady) {
    lowWarned = nowLow;
    saveLowWarned();
    lowWatchReady = true;
    return;
  }
  let crossed = false;
  nowLow.forEach((id) => {
    if (!lowWarned.has(id)) crossed = true;
  });
  [...lowWarned].forEach((id) => {
    if (!nowLow.has(id)) lowWarned.delete(id);
  });
  nowLow.forEach((id) => lowWarned.add(id));
  saveLowWarned();
  if (crossed) playClip("low-balance-sound");
}

function takeTransfer(body) {
  if (!body || !body.id || !remember(body.id)) return false;
  const from = state.accounts.find((item) => item.id === body.fromId);
  const to = state.accounts.find((item) => item.id === body.toId);
  const amount = parseAmount(body.amount);
  if (!from || !to || from.id === to.id || amount == null || body.ph !== from.ph) {
    publishReject(body.id, from ? "The password did not match." : "That account was removed.");
    return false;
  }
  const value = BigInt(amount);
  if (value <= 0n || value % 1000000000n !== 0n) {
    publishReject(body.id, "Transfer a whole number of billions.");
    return false;
  }
  const available = BigInt(from.bal);
  const paid = available < value ? available : value;
  const room = MAX - BigInt(to.bal);
  const move = paid <= room ? paid : (room > 0n ? room : 0n);
  if (move > 0n) {
    from.bal = (available - move).toString();
    to.bal = (BigInt(to.bal) + move).toString();
  }
  saveAccounts();
  settleDebts(to.id);
  requests.unshift({
    id: body.id,
    accountId: from.id,
    name: from.name,
    op: "transfer",
    amount,
    status: move < value ? "pending-debt" : "sent",
    applied: move.toString(),
    toId: to.id,
    toName: to.name,
    ts: Date.now(),
    sign: cleanSign(body.sign),
  });
  requests.splice(REQUEST_KEEP);
  saveRequests();
  noteSign(from.id, body.id, body.sign);
  logActivity(
    move < value
      ? `${from.name} transferred ${formatAmount(move.toString())} ₲ to ${to.name} (${formatAmount((value - move).toString())} ₲ pending).`
      : `${from.name} transferred ${formatAmount(move.toString())} ₲ to ${to.name}.`
  );
  render();
  return true;
}

function takeRequest(req) {
  if (!req || !req.id || !remember(req.id)) return false;
  const account = state.accounts.find((item) => item.id === req.accountId);
  const amount = parseAmount(req.amount);
  const op = req.op === "deposit" || req.op === "withdraw" ? req.op : "";
  if (!account || !op || amount == null || req.ph !== account.ph) {
    publishReject(req.id, account ? "The password did not match." : "That account was removed.");
    return false;
  }
  requests.unshift({
    id: req.id,
    accountId: account.id,
    name: account.name,
    op,
    amount,
    status: "pending",
    applied: "",
    ts: Date.now(),
    sign: cleanSign(req.sign),
  });
  requests.splice(REQUEST_KEEP);
  saveRequests();
  noteSign(account.id, req.id, req.sign);
  renderRequests();
  notifyPending(requests[0]);
  return true;
}

function savePlays() {
  localStorage.setItem(PLAYS, JSON.stringify(plays.slice(0, 40)));
  mirrorData();
}

function fillEmptyList(target, rows, key, limit) {
  if (target.length || !Array.isArray(rows) || !rows.length) return false;
  rows.forEach((item) => {
    if (!item || typeof item.id !== "string" || target.some((row) => row.id === item.id)) return;
    target.push(item);
  });
  if (!target.length) return false;
  target.sort((a, b) => (Number(b.ts) || Number(b.started) || 0) - (Number(a.ts) || Number(a.started) || 0));
  if (limit) target.splice(limit);
  localStorage.setItem(key, JSON.stringify(target.slice(0, limit || target.length)));
  return true;
}

function syncListsFromStorage() {
  let changed = false;
  [
    [plays, PLAYS],
    [requests, REQUESTS],
    [taxes, TAXES],
    [sessions, SESSIONS],
    [spends, SPENDS],
    [laws, LAWS],
    [orders, ORDERS],
    [activity, ACTIVITY],
    [loans, LOANS],
    [contracts, CONTRACTS],
    [assets, LISTED],
    [assetBuys, ASSET_BUYS],
  ].forEach(([list, key]) => {
    if (list.length) return;
    const saved = loadList(key);
    if (!saved.length) return;
    list.splice(0, list.length, ...saved);
    changed = true;
  });
  if (!sessionLive) {
    const live = loadSession();
    if (live) {
      sessionLive = live;
      changed = true;
    }
  }
  return changed;
}

function archivePayload() {
  return {
    v: 1,
    kind: "archive",
    ts: Date.now(),
    sessions: withoutGoneSessions(sessions).slice(0, 40),
    sessionLive: liveSessionAllowed(sessionLive) ? sessionLive : null,
    plays: plays.slice(0, 40),
    taxes: taxes.slice(0, 80),
    spends: spends.slice(0, 80),
    laws: laws.slice(0, 80),
    orders: orders.slice(0, 80),
    requests: historyPayloadRows(),
    activity: activity.slice(0, 80),
    loans: loans.slice(0, 40),
    contracts: contracts.slice(0, 40),
    assets: assets.slice(0, 40),
    assetBuys: assetBuys.slice(0, 40),
  };
}

function archiveListCount(bag) {
  if (!bag || typeof bag !== "object") return 0;
  return ["sessions", "plays", "taxes", "spends", "laws", "orders", "requests", "activity", "loans", "contracts", "assets", "assetBuys"]
    .reduce((sum, key) => sum + (Array.isArray(bag[key]) ? bag[key].length : 0), 0)
    + (bag.sessionLive ? 1 : 0);
}

const LIST_STORE = {
  sessions: SESSIONS,
  plays: PLAYS,
  taxes: TAXES,
  spends: SPENDS,
  laws: LAWS,
  orders: ORDERS,
  requests: REQUESTS,
  activity: ACTIVITY,
  loans: LOANS,
  contracts: CONTRACTS,
  assets: LISTED,
  assetBuys: ASSET_BUYS,
};

function keepArchiveList(previous, next, key) {
  const older = Array.isArray(previous && previous[key]) ? previous[key] : [];
  const newer = Array.isArray(next && next[key]) ? next[key] : [];
  const storeKey = LIST_STORE[key];
  if (!newer.length && older.length && !allowEmptyAccounts && localStorage.getItem(storeKey) !== "[]") return older;
  return key === "sessions" ? withoutGoneSessions(newer) : newer;
}

function mergeArchive(previous, next) {
  const bag = { v: 1, kind: "archive", ts: Date.now() };
  ["sessions", "plays", "taxes", "spends", "laws", "orders", "requests", "activity", "loans", "contracts", "assets", "assetBuys"].forEach((key) => {
    bag[key] = keepArchiveList(previous, next, key);
  });
  const nextLive = liveSessionAllowed(next && next.sessionLive) ? next.sessionLive : null;
  const prevLive = liveSessionAllowed(previous && previous.sessionLive) ? previous.sessionLive : null;
  bag.sessionLive = nextLive || (!allowEmptyAccounts && prevLive) || null;
  return bag;
}

function applyArchive(bag) {
  if (!bag || bag.kind !== "archive") return false;
  let changed = false;
  if (localStorage.getItem(SESSIONS) !== "[]" && fillEmptyList(sessions, withoutGoneSessions(bag.sessions), SESSIONS, 40)) changed = true;
  if (!sessionLive && liveSessionAllowed(bag.sessionLive)) {
    sessionLive = bag.sessionLive;
    localStorage.setItem(SESSION, JSON.stringify(sessionLive));
    changed = true;
  }
  if (fillEmptyList(plays, bag.plays, PLAYS, 40)) changed = true;
  if (fillEmptyList(taxes, bag.taxes, TAXES, 80)) changed = true;
  if (fillEmptyList(spends, bag.spends, SPENDS, 80)) changed = true;
  if (fillEmptyList(laws, upgradedLaws(bag.laws || []), LAWS, 80)) changed = true;
  if (fillEmptyList(orders, (bag.orders || []).map(cleanOrder).filter(Boolean), ORDERS, 80)) changed = true;
  if (fillEmptyList(requests, bag.requests, REQUESTS, REQUEST_KEEP)) {
    changed = true;
    saveRequests();
  }
  if (fillEmptyList(activity, bag.activity, ACTIVITY, 40)) changed = true;
  if (fillEmptyList(loans, bag.loans, LOANS, 40)) changed = true;
  if (fillEmptyList(contracts, bag.contracts, CONTRACTS, 40)) changed = true;
  if (fillEmptyList(assets, bag.assets, LISTED, 40)) changed = true;
  if (fillEmptyList(assetBuys, bag.assetBuys, ASSET_BUYS, 40)) changed = true;
  return changed;
}

function collectHistoryLists(rows) {
  const playMap = new Map();
  const requestMap = new Map();
  const taxMap = new Map();
  const deletedPlays = new Set();
  const deletedTaxes = new Set();
  let taxClearedAt = 0;
  const bodies = [];
  (rows || []).forEach((row) => {
    const body = decode(row && row.b);
    if (!body || body.v !== 1 || body.kind === "ping" || body.kind === "pong") return;
    bodies.push(body);
  });
  bodies.sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));
  bodies.forEach((body) => {
    if (body.kind === "activity" || body.kind === "sync") {
      (body.plays || []).forEach((item) => {
        if (item && typeof item.id === "string") playMap.set(item.id, { ...(playMap.get(item.id) || {}), ...item });
      });
      (body.requests || []).forEach((item) => {
        if (item && typeof item.id === "string") requestMap.set(item.id, { ...(requestMap.get(item.id) || {}), ...item });
      });
    }
    if (body.kind === "play" && typeof body.id === "string") {
      playMap.set(body.id, { ...(playMap.get(body.id) || {}), ...body });
    }
    if ((body.kind === "request" || body.kind === "transfer") && typeof body.id === "string") {
      requestMap.set(body.id, { ...(requestMap.get(body.id) || {}), ...body });
    }
    if (body.kind === "play-delete" && body.id) deletedPlays.add(body.id);
    if (body.kind === "tax" && typeof body.id === "string") taxMap.set(body.id, body);
    if (body.kind === "tax-sync") {
      (body.taxes || []).forEach((item) => {
        if (item && typeof item.id === "string") taxMap.set(item.id, { ...(taxMap.get(item.id) || {}), ...item });
      });
    }
    if (body.kind === "tax-delete" && body.id) deletedTaxes.add(body.id);
    if (body.kind === "tax-clear") taxClearedAt = Math.max(taxClearedAt, Number(body.ts) || 0);
  });
  deletedPlays.forEach((id) => playMap.delete(id));
  deletedTaxes.forEach((id) => taxMap.delete(id));
  const taxesFromHistory = [...taxMap.values()].filter((item) => (Number(item.ts) || 0) > taxClearedAt);
  return {
    plays: [...playMap.values()],
    requests: [...requestMap.values()],
    taxes: taxesFromHistory,
  };
}

let archiveTimer = 0;
let archiveBusy = false;
let cloudRecovering = false;
let archiveWiped = false;

function queueCloudArchive() {
  if (!cloudOn() || typeof cloud.saveArchive !== "function" || allowEmptyAccounts) return;
  clearTimeout(archiveTimer);
  archiveTimer = setTimeout(() => {
    saveCloudArchive().catch(() => {});
  }, 900);
}

async function saveCloudArchive() {
  if (!cloudOn() || typeof cloud.saveArchive !== "function" || archiveBusy || cloudRecovering) return false;
  archiveBusy = true;
  try {
    await readyHistory();
    await loadAllHistorySigns();
    const local = archivePayload();
    if (archiveWiped && !archiveListCount(local)) return false;
    if (archiveWiped) archiveWiped = false;
    const previousRaw = typeof cloud.loadArchive === "function" ? await cloud.loadArchive() : null;
    let previous = null;
    if (previousRaw && typeof previousRaw.b === "string") {
      previous = decode(previousRaw.b);
      if (!previous) {
        try { previous = JSON.parse(previousRaw.b); } catch { previous = null; }
      }
    }
    const next = mergeArchive(previous && previous.kind === "archive" ? previous : null, local);
    if (!archiveListCount(next) && !allowEmptyAccounts) return false;
    await cloud.saveArchive(JSON.stringify(next));
    return true;
  } catch {
    return false;
  } finally {
    archiveBusy = false;
  }
}

let applyingBank = false;
let bankTimer = 0;

function parseCloudBag(raw) {
  if (!raw) return null;
  if (typeof raw.b === "string") {
    return decode(raw.b) || (() => { try { return JSON.parse(raw.b); } catch { return null; } })();
  }
  return raw;
}

function bankPayload() {
  return {
    v: 1,
    kind: "bank",
    rev: state.rev,
    ts: Date.now(),
    accounts: state.accounts,
    settings: state.settings,
    plays: plays.slice(0, 40),
    requests: historyPayloadRows(),
    taxes: taxes.slice(0, 80),
    sessions: withoutGoneSessions(sessions).slice(0, 40),
    sessionLive: liveSessionAllowed(sessionLive) ? sessionLive : null,
    spends: spends.slice(0, 80),
    laws: laws.slice(0, 80),
    orders: orders.slice(0, 80),
    activity: activity.slice(0, 40),
    loans: loans.slice(0, 40),
    contracts: contracts.slice(0, 40),
    assets: assets.slice(0, 40),
    assetBuys: assetBuys.slice(0, 40),
    locked: terminalLocked,
    sessionNo: currentSessionLabel(),
  };
}

const BANK_TS = "gizbit-bank-ts";
let lastBankTs = Number(localStorage.getItem(BANK_TS)) || 0;

function noteBankTs(ts) {
  const next = Number(ts) || 0;
  if (next <= lastBankTs) return;
  lastBankTs = next;
  try { localStorage.setItem(BANK_TS, String(lastBankTs)); } catch { /* The in-memory mark still holds. */ }
}

function takeBankList(target, rows, key, limit) {
  if (!Array.isArray(rows)) return false;
  const next = rows.filter((item) => item && typeof item.id === "string");
  target.splice(0, target.length, ...next);
  if (limit) target.splice(limit);
  localStorage.setItem(key, JSON.stringify(target.slice(0, limit || target.length)));
  return true;
}

function mergeMissingBankLists(bag) {
  if (!bag) return false;
  let changed = false;
  if (!sessions.length && localStorage.getItem(SESSIONS) !== "[]" && Array.isArray(bag.sessions) && bag.sessions.length) {
    takeBankList(sessions, withoutGoneSessions(bag.sessions), SESSIONS, 40);
    changed = true;
  }
  if (!sessionLive && liveSessionAllowed(bag.sessionLive)) {
    sessionLive = bag.sessionLive;
    localStorage.setItem(SESSION, JSON.stringify(sessionLive));
    changed = true;
  }
  if (!plays.length && Array.isArray(bag.plays) && bag.plays.length) {
    takeBankList(plays, bag.plays, PLAYS, 40);
    changed = true;
  }
  if (!taxes.length && Array.isArray(bag.taxes) && bag.taxes.length) {
    takeBankList(taxes, bag.taxes, TAXES, 80);
    changed = true;
  }
  if (!requests.length && Array.isArray(bag.requests) && bag.requests.length) {
    takeBankList(requests, bag.requests, REQUESTS, REQUEST_KEEP);
    saveRequests();
    changed = true;
  }
  if (!spends.length && Array.isArray(bag.spends) && bag.spends.length) {
    takeBankList(spends, bag.spends, SPENDS, 80);
    changed = true;
  }
  if (!orders.length && Array.isArray(bag.orders) && bag.orders.length) {
    takeBankList(orders, bag.orders.map(cleanOrder).filter(Boolean), ORDERS, 80);
    changed = true;
  }
  return changed;
}

function applyServerBank(text, rev, ts) {
  const bag = typeof text === "string" ? (decode(text) || (() => { try { return JSON.parse(text); } catch { return null; } })()) : text;
  if (!bag || bag.kind !== "bank" || !Array.isArray(bag.accounts) || !bag.accounts.length) return false;
  // Never let a shared copy replace accounts that are already on this phone.
  if (state.accounts.length) return false;
  const bankRev = Number.isInteger(bag.rev) ? bag.rev : (Number(rev) || 0);
  const bankTs = Number(ts) || Number(bag.ts) || 0;
  if (state.accounts.length && bankTs && lastBankTs && bankTs < lastBankTs && bankRev <= state.rev) return false;
  const next = bag.accounts.map(sanitize).filter(Boolean);
  if (!next.length) return false;
  applyingBank = true;
  try {
    state.accounts = next;
    foldAccountPasswords().catch(() => {});
    if (bag.settings) state.settings = normalizeSettings(bag.settings);
    state.rev = Math.max(state.rev, bankRev);
    localStorage.setItem(STORAGE, JSON.stringify({ rev: state.rev, accounts: state.accounts, settings: state.settings }));
    if (Array.isArray(bag.plays) && bag.plays.length) takeBankList(plays, bag.plays, PLAYS, 40);
    if (Array.isArray(bag.requests) && bag.requests.length) {
      takeBankList(requests, bag.requests, REQUESTS, REQUEST_KEEP);
      saveRequests();
    }
    if (Array.isArray(bag.taxes) && bag.taxes.length) takeBankList(taxes, bag.taxes, TAXES, 80);
    if (localStorage.getItem(SESSIONS) !== "[]" && Array.isArray(bag.sessions) && bag.sessions.length) takeBankList(sessions, withoutGoneSessions(bag.sessions), SESSIONS, 40);
    if (Array.isArray(bag.spends) && bag.spends.length) takeBankList(spends, bag.spends, SPENDS, 80);
    if (Array.isArray(bag.laws) && bag.laws.length) {
      takeBankList(laws, upgradedLaws(bag.laws), LAWS, 80);
    }
    if (Array.isArray(bag.orders) && bag.orders.length) {
      takeBankList(orders, bag.orders.map(cleanOrder).filter(Boolean), ORDERS, 80);
    }
    if (Array.isArray(bag.activity) && bag.activity.length) takeBankList(activity, bag.activity, ACTIVITY, 40);
    if (Array.isArray(bag.loans) && bag.loans.length) takeBankList(loans, bag.loans, LOANS, 40);
    if (Array.isArray(bag.contracts) && bag.contracts.length) takeBankList(contracts, bag.contracts, CONTRACTS, 40);
    if (Array.isArray(bag.assets) && bag.assets.length) takeBankList(assets, bag.assets, LISTED, 40);
    if (Array.isArray(bag.assetBuys) && bag.assetBuys.length) takeBankList(assetBuys, bag.assetBuys, ASSET_BUYS, 40);
    if (liveSessionAllowed(bag.sessionLive)) {
      sessionLive = bag.sessionLive;
      localStorage.setItem(SESSION, JSON.stringify(sessionLive));
    }
    if (typeof bag.locked === "boolean") terminalLocked = bag.locked;
    noteBankTs(bankTs);
    mirrorData();
    try { render(); } catch { /* The bank is saved even if a section cannot paint. */ }
    try { fillSettings(); } catch { /* Settings fields refresh the next time that page opens. */ }
    return true;
  } finally {
    applyingBank = false;
  }
}

function queueCloudBank() {
  if (!cloudOn() || typeof cloud.saveBank !== "function" || applyingBank || allowEmptyAccounts) return;
  clearTimeout(bankTimer);
  bankTimer = setTimeout(() => {
    saveServerBank().catch(() => {});
  }, 700);
}

function keepSavedList(current, local, key) {
  const older = Array.isArray(current && current[key]) ? current[key] : [];
  const newer = Array.isArray(local && local[key]) ? local[key] : [];
  const storeKey = LIST_STORE[key];
  if (!newer.length && older.length && localStorage.getItem(storeKey) !== "[]") return older;
  return key === "sessions" ? withoutGoneSessions(newer) : newer;
}

function mergeBankForSave(current, local) {
  if (!current || current.kind !== "bank") return local;
  const bag = { ...local };
  ["plays", "requests", "taxes", "sessions", "spends", "activity", "loans", "contracts", "assets", "assetBuys"].forEach((key) => {
    bag[key] = keepSavedList(current, local, key);
  });
  if (!liveSessionAllowed(bag.sessionLive) && liveSessionAllowed(current.sessionLive)) bag.sessionLive = current.sessionLive;
  else if (!liveSessionAllowed(bag.sessionLive)) bag.sessionLive = null;
  return bag;
}

async function saveServerBank() {
  if (!cloudOn() || typeof cloud.saveBank !== "function" || applyingBank || !state.accounts.length) return false;
  const current = typeof cloud.loadBank === "function" ? await cloud.loadBank() : null;
  const currentBag = parseCloudBag(current);
  const currentRev = Number(current && current.rev) || Number(currentBag && currentBag.rev) || 0;
  if (currentBag && Array.isArray(currentBag.accounts) && currentBag.accounts.length > state.accounts.length + 1) return false;
  if (currentRev >= state.rev) state.rev = currentRev + 1;
  localStorage.setItem(STORAGE, JSON.stringify({ rev: state.rev, accounts: state.accounts, settings: state.settings }));
  await readyHistory();
  await loadAllHistorySigns();
  const bag = mergeBankForSave(currentBag, bankPayload());
  const saved = await cloud.saveBank(JSON.stringify(bag), bag.rev, lastBankTs);
  if (!saved) return false;
  const written = await cloud.loadBank();
  noteBankTs(Number(written && written.t) || Date.now());
  saveCloudLedger(ledgerPayload([], ""));
  return true;
}

async function syncServerBank() {
  if (!cloudOn() || typeof cloud.loadBank !== "function") return false;
  const raw = await cloud.loadBank();
  const bag = parseCloudBag(raw);
  const bankRev = Number(raw && raw.rev) || Number(bag && bag.rev) || 0;
  const bankTs = Number(raw && raw.t) || Number(bag && bag.ts) || 0;
  if (!state.accounts.length && bag && Array.isArray(bag.accounts) && bag.accounts.length) {
    applyServerBank(bag, bankRev, bankTs);
  }
  if (bag) mergeMissingBankLists(bag);
  if (state.accounts.length) await saveServerBank().catch(() => false);
  return Boolean(state.accounts.length);
}

async function recoverCloudHistory() {
  if (cloudRecovering) return false;
  cloudRecovering = true;
  await readyHistory();
  let changed = syncListsFromStorage();
  try {
    if (cloudOn() && typeof cloud.loadArchive === "function") {
      const raw = await cloud.loadArchive();
      const bag = raw && typeof raw.b === "string" ? (decode(raw.b) || (() => { try { return JSON.parse(raw.b); } catch { return null; } })()) : raw;
      if (applyArchive(bag)) changed = true;
    }
    if (cloudOn() && typeof cloud.history === "function") {
      const recovered = collectHistoryLists(await cloud.history());
      if (fillEmptyList(plays, recovered.plays, PLAYS, 40)) changed = true;
      if (fillEmptyList(requests, recovered.requests, REQUESTS, REQUEST_KEEP)) {
        changed = true;
        saveRequests();
      }
      if (fillEmptyList(taxes, recovered.taxes, TAXES, 80)) changed = true;
    }
    if (!changed) return false;
    mirrorData();
    try { render(); } catch { /* The lists are saved even if a section cannot paint. */ }
    toast("Restored saved records from Firebase");
    return true;
  } catch {
    return changed;
  } finally {
    cloudRecovering = false;
    if (changed) queueCloudArchive();
  }
}

function takeGaming(body) {
  if (!body || typeof body.id !== "string" || !remember(body.id)) return false;
  const account = state.accounts.find((item) => item.id === body.accountId);
  const amount = parseAmount(body.amount);
  if (!account || amount == null || body.ph !== account.ph) {
    publishReject(body.id, account ? "The password did not match." : "That account was removed.");
    return false;
  }
  if (BigInt(account.bal) < BigInt(amount)) {
    publishReject(body.id, "Not enough gizbits.");
    return false;
  }
  plays.unshift({
    id: body.id,
    accountId: account.id,
    name: account.name,
    amount,
    cashOut: "",
    status: "review",
    sign: cleanSign(body.sign),
    session: currentSessionLabel(),
    ts: Date.now(),
  });
  plays.splice(40);
  if (dropOrphanCasinoRequests()) saveRequests();
  savePlays();
  mirrorData();
  renderGaming();
  paintTabBadges();
  publishActivity();
  playCashIn();
  showIncoming(`${account.name} cashed in ${formatAmount(amount)} ₲. Tap to open it.`, "gaming");
  showSystemNote(body.id, `Cash in from ${account.name}`, `${formatAmount(amount)} ₲`);
  return true;
}

function disburseChips(id) {
  const play = plays.find((item) => item.id === id && item.status === "review");
  if (!play) return;
  const player = state.accounts.find((item) => item.id === play.accountId);
  const sink = state.accounts.find((item) => item.id === state.settings.gamingAccountId);
  const card = document.querySelector(`[data-play="${id}"] .game-error`);
  const fail = (text) => {
    if (card) card.textContent = text;
    else toast(text);
  };
  if (!player) {
    fail("That account is no longer on this phone.");
    return;
  }
  if (!sink) {
    fail("Choose the gaming account in Settings.");
    return;
  }
  if (sink.id === player.id) {
    fail("Choose a different account for gaming cash.");
    return;
  }
  const want = BigInt(play.amount);
  const available = BigInt(player.bal);
  const pay = available < want ? available : want;
  if (pay > 0n) {
    const nextSink = BigInt(sink.bal) + pay;
    if (nextSink > MAX) {
      fail("That gaming account cannot hold that much.");
      return;
    }
    player.bal = (available - pay).toString();
    sink.bal = nextSink.toString();
  }
  play.status = "chips";
  requests.unshift({
    id: play.id,
    accountId: player.id,
    name: player.name,
    op: "transfer",
    amount: play.amount,
    status: pay < want ? "pending-debt" : "done",
    applied: pay.toString(),
    toId: sink.id,
    toName: sink.name,
    memo: "Casino cash in",
    ts: Date.now(),
    sign: play.sign || [],
  });
  requests.splice(REQUEST_KEEP);
  saveAccounts();
  saveRequests();
  savePlays();
  mirrorData();
  render();
  if ($("play-sheet") && $("play-sheet").classList.contains("is-open")) fillPlaySheet(id);
  clearNotification(play.id);
  publishActivity();
  publishLedger([play.id]).catch(() => setStatus("Saved on this phone. The terminal will catch up when the connection is back."));
  publishPlay(play);
  toast("Chips disbursed");
}

function cashOutPlay(id, typedAmount) {
  const play = plays.find((item) => item.id === id && item.status === "chips");
  const input = document.querySelector(`[data-play="${id}"] input`);
  const card = document.querySelector(`[data-play="${id}"] .game-error`);
  const fail = (text) => {
    if (card) card.textContent = text;
    else if (text) toast(text);
  };
  if (!play || (!input && typedAmount == null)) return;
  if (card) card.textContent = "";
  const amount = moneyText(typedAmount != null ? typedAmount : input.value, false);
  if (amount == null) {
    fail("Enter how much they are cashing out.");
    return;
  }
  const player = state.accounts.find((item) => item.id === play.accountId);
  const sink = state.accounts.find((item) => item.id === state.settings.gamingAccountId);
  if (!player || !sink) {
    fail("That account is no longer on this phone.");
    return;
  }
  const gross = BigInt(amount);
  const stake = BigInt(play.amount || "0");
  const profit = gross > stake ? gross - stake : 0n;
  const tax = floorBillion(profit * BigInt(state.settings.gamingTax || DEFAULT_GAMING_TAX) / 100n);
  const net = gross - tax;
  const taxAccount = tax > 0n ? state.accounts.find((item) => item.id === state.settings.taxAccountId) : null;
  if (tax > 0n && !taxAccount) {
    fail("Choose the account that receives tax payments.");
    return;
  }
  if (taxAccount && (taxAccount.id === sink.id || taxAccount.id === player.id)) {
    fail("Choose a different account for tax payments.");
    return;
  }
  const tip = 0n;
  const playerNet = net;
  const nextPlayer = BigInt(player.bal) + playerNet;
  const nextTax = taxAccount ? BigInt(taxAccount.bal) + tax : 0n;
  const nextSink = BigInt(sink.bal) - gross;
  if (nextPlayer > MAX || nextTax > MAX || nextSink < -MAX) {
    fail("That account cannot hold that much.");
    return;
  }
  lastCasinoCashOut = {
    id: play.id,
    bals: state.accounts.map((item) => [item.id, item.bal]),
    play: {
      status: play.status,
      cashOut: play.cashOut || "",
      tax: play.tax || "",
      tip: play.tip || "",
      dealerId: play.dealerId || "",
      dealerName: play.dealerName || "",
      cut: play.cut || "",
      cutName: play.cutName || "",
    },
  };
  sink.bal = (BigInt(sink.bal) - gross).toString();
  player.bal = nextPlayer.toString();
  if (taxAccount) taxAccount.bal = nextTax.toString();
  play.status = "out";
  play.cashOut = amount;
  play.tax = tax.toString();
  play.tip = "0";
  play.dealerId = "";
  play.dealerName = "";
  if (playerNet > 0n) {
    requests.unshift({
      id: `${play.id}-out`,
      accountId: sink.id,
      name: sink.name,
      op: "transfer",
      amount: playerNet.toString(),
      status: "done",
      applied: net.toString(),
      toId: player.id,
      toName: player.name,
      memo: "Casino cash out",
      ts: Date.now(),
    });
  }
  if (tax > 0n && taxAccount) {
    requests.unshift({
      id: `${play.id}-tax`,
      accountId: sink.id,
      name: sink.name,
      op: "transfer",
      amount: tax.toString(),
      status: "done",
      applied: tax.toString(),
      toId: taxAccount.id,
      toName: taxAccount.name,
      memo: "Tax on gaming profits",
      ts: Date.now(),
    });
  }
  const house = stake > gross ? stake - gross : 0n;
  const cutRate = BigInt(state.settings.casinoCut || "0");
  const cutAccount = state.accounts.find((item) => item.id === state.settings.casinoCutAccountId);
  let cut = 0n;
  if (house > 0n && cutRate > 0n && cutAccount && cutAccount.id !== sink.id && cutAccount.id !== player.id) {
    cut = floorBillion(house * cutRate / 100n);
    // After cash-out, house remains in the casino — always pay the share from what is left.
    const canPay = cut <= BigInt(sink.bal) ? cut : BigInt(sink.bal);
    const room = MAX - BigInt(cutAccount.bal);
    const pay = canPay <= room ? canPay : (room > 0n ? room : 0n);
    if (pay > 0n) {
      sink.bal = (BigInt(sink.bal) - pay).toString();
      cutAccount.bal = (BigInt(cutAccount.bal) + pay).toString();
      play.cut = pay.toString();
      play.cutName = cutAccount.name;
      requests.unshift({
        id: `${play.id}-cut`,
        accountId: sink.id,
        name: sink.name,
        op: "transfer",
        amount: pay.toString(),
        status: "done",
        applied: pay.toString(),
        toId: cutAccount.id,
        toName: cutAccount.name,
        memo: "Casino profit share",
        ts: Date.now(),
      });
    }
  }
  if (playerNet > 0n || tax > 0n || tip > 0n || cut > 0n) {
    requests.splice(REQUEST_KEEP);
    saveRequests();
  }
  saveAccounts();
  savePlays();
  render();
  publishLedger([]).catch(() => setStatus("Saved on this phone. The terminal will catch up when the connection is back."));
  publishPlay(play);
  void house;
  if ($("play-sheet") && $("play-sheet").classList.contains("is-open")) fillPlaySheet(id);
  paintCasinoUndo();
  toast("Cash out saved");
}

function paintCasinoUndo() {
  const button = $("casino-undo");
  if (button) button.hidden = !lastCasinoCashOut;
}

function undoCasinoCashOut() {
  const snap = lastCasinoCashOut;
  if (!snap) return;
  const play = plays.find((item) => item.id === snap.id);
  if (!play) {
    lastCasinoCashOut = null;
    paintCasinoUndo();
    return;
  }
  snap.bals.forEach(([id, bal]) => {
    const account = state.accounts.find((item) => item.id === id);
    if (account) account.bal = bal;
  });
  Object.assign(play, snap.play);
  const drop = new Set([`${snap.id}-out`, `${snap.id}-tax`, `${snap.id}-cut`]);
  for (let index = requests.length - 1; index >= 0; index -= 1) {
    if (drop.has(requests[index].id)) requests.splice(index, 1);
  }
  for (let index = taxes.length - 1; index >= 0; index -= 1) {
    if (taxes[index].id === `${snap.id}-casino-tax`) taxes.splice(index, 1);
  }
  lastCasinoCashOut = null;
  saveAccounts();
  saveRequests();
  savePlays();
  saveTaxes();
  render();
  paintCasinoUndo();
  publishLedger([]).catch(() => {});
  publishActivity(true);
  toast("Cash out undone");
}

function fileCasinoTax(play) {
  const casino = state.accounts.find((item) => item.id === state.settings.gamingAccountId);
  if (!casino || !play) return;
  const id = `${play.id}-casino-tax`;
  if (taxes.some((item) => item.id === id)) return;
  const revenue = floorBillion(play.amount || "0");
  const cashOut = floorBillion(play.cashOut || "0");
  if (revenue <= 0n) return;
  const lines = [{ name: "Casino play", qty: "1", revenue: revenue.toString() }];
  const expenses = cashOut > 0n ? [{ name: "Cash out", note: cashOut.toString(), amount: cashOut.toString() }] : [];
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
    sign: roleAccountSign(casino.id),
    ts: Date.now(),
  };
  taxes.unshift(item);
  saveTaxes();
  const problem = payTax(item, totals, true);
  if (problem) {
    logActivity(`Casino tax was filed but not paid. ${problem}`);
    renderGovernment();
    return;
  }
  logActivity(`Diamond Resort Casino filed a tax return for ${formatAmount(totals.invoice)} ₲.`);
}

function deletePlay(id) {
  const index = plays.findIndex((item) => item.id === id);
  if (index < 0) return;
  plays.splice(index, 1);
  dropCasinoRequestsForPlay(id);
  savePlays();
  saveRequests();
  if (playOpenId === id) {
    playOpenId = "";
    setSide("play-sheet", false);
  }
  renderGaming();
  renderGovernment();
  publishActivity(true);
  publish("Play removed", { v: 1, kind: "play-delete", id, ts: Date.now() }).catch(() => {});
}

function moneyRow(label, value) {
  return factsRow(label, `${formatAmount(value)} ₲`);
}

function fillPlaySheet(id) {
  const play = plays.find((item) => item.id === id);
  const body = $("play-body");
  if (!play || !body) {
    playOpenId = "";
    setSide("play-sheet", false);
    return;
  }
  playOpenId = id;
  const casino = state.accounts.find((account) => account.id === state.settings.gamingAccountId);
  $("play-title").textContent = play.name || "Gaming";
  const pen = $("play-edit");
  if (pen) {
    pen.hidden = play.status === "review";
    pen.classList.toggle("is-on", playEdit);
  }
  body.dataset.play = play.id;
  body.replaceChildren();
  if (playEdit && play.status !== "review") {
    const innField = document.createElement("label");
    innField.className = "field";
    innField.innerHTML = `<span>Cashed in</span>`;
    const innInput = document.createElement("input");
    innInput.id = "play-edit-in";
    innInput.inputMode = "numeric";
    innInput.autocomplete = "off";
    innInput.value = formatFull(play.amount || "0");
    innInput.addEventListener("input", () => placeGroupedCaret(innInput));
    innField.append(innInput);
    body.append(innField);
    if (play.status === "out") {
      const outField = document.createElement("label");
      outField.className = "field";
      outField.innerHTML = `<span>Cashed out</span>`;
      const outInput = document.createElement("input");
      outInput.id = "play-edit-out";
      outInput.inputMode = "numeric";
      outInput.autocomplete = "off";
      outInput.value = formatFull(play.cashOut || "0");
      outInput.addEventListener("input", () => placeGroupedCaret(outInput));
      outField.append(outInput);
      body.append(outField);
    }
    const save = document.createElement("button");
    save.type = "button";
    save.className = "btn";
    save.textContent = "Save amounts";
    save.addEventListener("click", () => savePlayAmounts(play.id));
    body.append(save);
    const error = document.createElement("p");
    error.className = "game-error error";
    body.append(error);
    return;
  }
  const who = document.createElement("table");
  who.className = "facts-table play-table";
  const whoBody = document.createElement("tbody");
  [
    ["Name", play.name || ""],
    ["Time", sessionClockTime(play.ts || Date.now())],
    ["Date", sessionDateLong(play.ts || Date.now())],
    ["Session number", play.session || ""],
    ["Account", casino ? casino.name : ""],
  ].forEach(([label, value]) => whoBody.append(factsRow(label, value)));
  who.append(whoBody);
  body.append(who);
  const inn = BigInt(play.amount || "0");
  const out = BigInt(play.cashOut || "0");
  const tax = BigInt(play.tax || "0");
  const profit = out > inn ? out - inn : 0n;
  const figures = document.createElement("table");
  figures.className = "facts-table play-table";
  const figBody = document.createElement("tbody");
  figBody.append(moneyRow("Cashed in", inn.toString()));
  if (play.status === "out") {
    figBody.append(moneyRow("Cashed out", out.toString()));
    figBody.append(moneyRow("Profit", profit.toString()));
    figBody.append(factsRow("Tax on gaming profits", `${formatAmount(tax.toString())} ₲`, true));
    if (BigInt(play.tip || "0") > 0n) {
      figBody.append(moneyRow("Tip", play.tip));
      if (play.dealerName) figBody.append(factsRow("Dealer", play.dealerName));
    }
    if (BigInt(play.cut || "0") > 0n) {
      figBody.append(moneyRow("Profit share", play.cut));
      if (play.cutName) figBody.append(factsRow("Share paid to", play.cutName));
    }
  }
  figures.append(figBody);
  body.append(figures);
  if (play.status === "review") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn play-go play-cash-in";
    button.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Cash in</span>`;
    button.addEventListener("click", () => {
      setSide("play-sheet", false);
      disburseChips(play.id);
    });
    body.append(button);
  } else if (play.status === "chips") {
    const label = document.createElement("label");
    label.className = "field play-amount";
    const span = document.createElement("span");
    span.textContent = "Cash out";
    const input = document.createElement("input");
    input.id = "play-cash";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.placeholder = "Amount";
    input.addEventListener("input", () => placeGroupedCaret(input));
    label.append(span, input);
    const save = document.createElement("button");
    save.type = "button";
    save.className = "btn play-go";
    save.textContent = "Cash out";
    save.addEventListener("click", () => cashOutPlay(play.id));
    body.append(label, save);
    const strokes = cleanSign(play.sign);
    if (strokes.length) {
      const label = document.createElement("p");
      label.className = "tax-kicker";
      label.textContent = "Signature";
      const canvas = document.createElement("canvas");
      canvas.className = "sign-view";
      body.append(label, canvas);
      requestAnimationFrame(() => drawSignature(canvas, strokes));
    }
  } else if (play.status === "out") {
    const taxId = `casino-day-${isoDay(play.ts || Date.now())}-casino-tax`;
    const taxLink = document.createElement("button");
    taxLink.type = "button";
    taxLink.className = "btn play-tax-btn";
    taxLink.textContent = "Open casino tax return";
    taxLink.addEventListener("click", () => {
      setSide("play-sheet", false);
      if (taxes.some((item) => item.id === taxId)) openTaxSheet(taxId);
      else toast("The casino return is filed at midnight.");
    });
    body.append(taxLink);
    const strokes = cleanSign(play.sign);
    if (strokes.length) {
      const label = document.createElement("p");
      label.className = "tax-kicker";
      label.textContent = "Signature";
      const canvas = document.createElement("canvas");
      canvas.className = "sign-view";
      body.append(label, canvas);
      requestAnimationFrame(() => drawSignature(canvas, strokes));
    }
  }
  const error = document.createElement("p");
  error.className = "game-error error";
  body.append(error);
}

function openDealerPick(currentId, onPick) {
  const sheet = $("dealer-pick");
  const list = $("dealer-pick-list");
  if (!sheet || !list) return;
  list.replaceChildren();
  const others = state.accounts.filter((account) => (state.settings.dealerIds || []).includes(account.id) && account.id !== currentId);
  if (!others.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No other dealers are set.";
    list.append(empty);
  }
  others.forEach((account) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn";
    button.classList.add("is-person");
    paintPickerPerson(button, account.id, account.name);
    button.addEventListener("click", () => {
      sheet.hidden = true;
      onPick(account);
    });
    list.append(button);
  });
  sheet.hidden = false;
}

function openPlayDetail(id) {
  playEdit = false;
  fillPlaySheet(id);
  setSide("play-sheet", true);
}

function houseNet(play) {
  if (!play || play.status !== "out") return 0n;
  return looseBig(play.amount) - looseBig(play.cashOut);
}

function houseGross(play) {
  if (!play || play.status !== "out") return 0n;
  return houseNet(play) - looseBig(play.tax) - looseBig(play.cut);
}

function moneySize(amount) {
  return amount < 0n ? -amount : amount;
}

function renderResort() {
  const figure = $("resort-profit");
  const bar = $("resort-bar");
  const rows = $("resort-stats");
  const list = $("resort-list");
  const empty = $("resort-empty");
  if (!figure || !bar || !rows || !list || !empty) return;
  const finished = listedPlays().filter((play) => play.status === "out");
  const profit = finished.reduce((sum, play) => sum + houseGross(play), 0n);
  figure.textContent = `${formatFunds(profit)} ₲`;
  const byName = new Map();
  finished.forEach((play) => {
    const net = houseGross(play);
    if (net === 0n) return;
    const key = play.accountId || play.name;
    const current = byName.get(key) || { name: play.name || "Account", amount: 0n };
    current.amount += net;
    byName.set(key, current);
  });
  const slices = [...byName.values()].sort((a, b) => {
    const left = moneySize(a.amount);
    const right = moneySize(b.amount);
    if (left < right) return 1;
    if (left > right) return -1;
    return 0;
  });
  bar.replaceChildren();
  bar.hidden = false;
  if (slices.length) {
    const total = slices.reduce((sum, slice) => sum + moneySize(slice.amount), 0n);
    slices.forEach((slice, index) => {
      const seg = document.createElement("span");
      sizeBarPiece(seg, moneySize(slice.amount), total, slices.length === 1);
      seg.style.background = TAX_COLORS[index % TAX_COLORS.length];
      bar.append(seg);
    });
  } else if (finished.length) {
    const seg = document.createElement("span");
    seg.style.flex = "1 0 0";
    seg.style.width = "100%";
    seg.style.background = "#9fb4c8";
    bar.append(seg);
  }
  const disbursed = listedPlays().filter((play) => play.status === "chips" || play.status === "out").reduce((sum, play) => sum + looseBig(play.amount), 0n);
  const received = finished.reduce((sum, play) => sum + looseBig(play.cashOut), 0n);
  const tax = finished.reduce((sum, play) => sum + looseBig(play.tax), 0n);
  rows.className = "facts-table resort-stats";
  rows.replaceChildren();
  [
    ["Gross Revenue", disbursed],
    ["Gross Paid", received],
    ["Income Tax Paid", tax],
    ["Profit Shares Paid", finished.reduce((sum, play) => sum + looseBig(play.cut), 0n)],
  ].forEach(([label, amount]) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = withColon(label);
    const money = document.createElement("td");
    money.textContent = `${formatAmount(amount.toString())} ₲`;
    row.append(name, money);
    rows.append(row);
  });
  paintResortSessionStats();
  list.classList.toggle("is-bin", gamingBin);
  list.replaceChildren();
  const ordered = listedPlays().slice().sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0)).filter((play) => searchMatch(`${play.name} ${play.dealerName || ""}`, listSearch.casino));
  empty.hidden = ordered.length > 0;
  const groups = [];
  ordered.forEach((play) => {
    const key = dayKey(play.ts || Date.now());
    let group = groups.find((entry) => entry.key === key);
    if (!group) {
      group = { key, ts: play.ts || Date.now(), items: [] };
      groups.push(group);
    }
    group.items.push(play);
  });
  groups.forEach((group, index) => {
    const body = document.createElement("div");
    body.className = "day-body";
    const fold = document.createElement("div");
    fold.className = "day-fold";
    fold.append(body);
    const block = document.createElement("div");
    block.className = "day-group casino-day";
    const shut = dayVisitShut(index, group.key, closedCasinoDays, openedCasinoDays, listSearch.casino);
    if (shut) block.classList.add("is-shut");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "day-head";
    const label = document.createElement("span");
    label.textContent = dayLabel(group.ts);
    const total = document.createElement("span");
    total.className = "day-total";
    const net = group.items.reduce((sum, play) => {
      const cashIn = looseBig(play.amount);
      const cashOut = looseBig(play.cashOut);
      return sum + (play.status === "out" ? cashIn - cashOut : 0n);
    }, 0n);
    total.textContent = `${formatAmount(net.toString())} ₲`;
    toggle.append(label, total);
    toggle.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    const fillCasinoDay = (dayBody, items) => {
      items.forEach((play) => dayBody.append(resortPlayRow(play)));
    };
    toggle.addEventListener("click", () => {
      block.classList.toggle("is-shut");
      if (block.classList.contains("is-shut")) {
        closedCasinoDays.add(group.key);
        openedCasinoDays.delete(group.key);
      } else {
        closedCasinoDays.delete(group.key);
        openedCasinoDays.set(group.key, Date.now());
        fillDayBody(block, fillCasinoDay, group.items);
      }
    });
    block.append(toggle, fold);
    if (!shut) fillDayBody(block, fillCasinoDay, group.items);
    list.append(block);
  });
  paintCasinoUndo();
  paintTabBadges();
}

function resortPlayRow(play) {
  const swipe = document.createElement("div");
  swipe.className = "swipe";
  const actions = document.createElement("div");
  actions.className = "swipe-actions one";
  const bin = document.createElement("button");
  bin.type = "button";
  bin.className = "swipe-trash";
  bin.setAttribute("aria-label", `Delete ${play.name}`);
  bin.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  bin.addEventListener("click", () => deletePlay(play.id));
  actions.append(bin);
  const open = document.createElement("button");
  open.type = "button";
  open.className = play.status === "review" ? "log-row resort-row is-wait" : "log-row resort-row";
  const who = document.createElement("span");
  paintPersonLine(who, personAccount(play.accountId, play.name), play.name, listSearch.casino);
  const when = document.createElement("span");
  when.textContent = sessionClockTime(play.ts || Date.now());
  const money = document.createElement("strong");
  if (play.status === "out") {
    const delta = looseBig(play.cashOut) - looseBig(play.amount);
    if (delta > 0n) {
      money.textContent = `+${formatAmount(delta.toString())} ₲`;
      money.classList.add("is-win");
    } else if (delta < 0n) {
      money.textContent = `-${formatAmount((-delta).toString())} ₲`;
      money.classList.add("is-loss");
    } else money.textContent = "0 ₲";
  } else money.textContent = `${formatAmount(play.amount)} ₲`;
  open.append(who, when, money);
  open.addEventListener("click", () => {
    if (gamingBin) return;
    openPlayDetail(play.id);
  });
  swipe.append(actions, open);
  return swipe;
}

function openResortPie() {
  const pie = $("resort-pie-chart");
  const key = $("resort-pie-key");
  const empty = $("resort-pie-empty");
  if (!pie || !key || !empty) return;
  const byName = new Map();
  listedPlays().forEach((play) => {
    const net = houseGross(play);
    if (net === 0n) return;
    const id = play.accountId || play.name;
    const current = byName.get(id) || { name: play.name || "Account", amount: 0n };
    current.amount += net;
    byName.set(id, current);
  });
  const slices = [...byName.values()].sort((a, b) => {
    const left = moneySize(a.amount);
    const right = moneySize(b.amount);
    if (left < right) return 1;
    if (left > right) return -1;
    return 0;
  });
  key.replaceChildren();
  if (!slices.length) {
    pie.hidden = true;
    empty.hidden = false;
    setSide("resort-pie", true);
    return;
  }
  empty.hidden = true;
  pie.hidden = false;
  const percents = sharePercents(slices.map((slice) => moneySize(slice.amount)));
  let cursor = 0;
  const stops = [];
  slices.forEach((slice, index) => {
    const color = TAX_COLORS[index % TAX_COLORS.length];
    const next = cursor + percents[index];
    stops.push(`${color} ${cursor}% ${next}%`);
    cursor = next;
    const row = document.createElement("p");
    const swatch = document.createElement("i");
    swatch.style.background = color;
    const label = document.createElement("span");
    label.textContent = withColon(slice.name);
    const share = document.createElement("strong");
    share.textContent = `${formatFunds(slice.amount)} ₲`;
    row.append(swatch, label, share);
    key.append(row);
  });
  pie.style.background = `conic-gradient(${stops.join(", ")})`;
  setSide("resort-pie", true);
}

function renderGaming() {
  renderResort();
}

function showIncoming(text, dest) {
  showBanner(text, dest);
}

function noteStillOpen(id) {
  if (!id) return false;
  if (requests.some((item) => item.id === id && item.status === "pending")) return true;
  if (assetBuys.some((item) => item.id === id && item.status === "pending")) return true;
  if (plays.some((item) => item.id === id && item.status === "review")) return true;
  if (passNotes.some((item) => item.id === id)) return true;
  return false;
}

function showSystemNote(id, title, body) {
  if (!id) return;
  playSuccess();
  if (!("Notification" in window) || Notification.permission !== "granted" || !navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then((reg) => {
    if (!noteStillOpen(id)) return null;
    return reg.showNotification(title, {
      body,
      tag: id,
      renotify: true,
      data: { id },
    });
  }).then(() => {
    if (!noteStillOpen(id)) clearNotification(id);
  }).catch(() => {});
}

function notifyPending(item) {
  const verb = item.op === "withdraw" ? "withdrawal" : "deposit";
  showIncoming(`${item.name} sent a ${verb}. Tap to open it.`);
  const title = `Exchange pending from ${item.name}`;
  showSystemNote(item.id, title, `${item.op === "withdraw" ? "Withdrawal" : "Deposit"} of ${formatAmount(item.amount)} ₲`);
}

function closeMatchedNotes(notes, id) {
  notes.forEach((note) => {
    const dataId = note.data && note.data.id;
    const noteId = dataId || note.tag;
    if (id) {
      if (note.tag === id || dataId === id) note.close();
      return;
    }
    if (noteId && !noteStillOpen(noteId)) note.close();
  });
}

function clearNotification(id) {
  if (!navigator.serviceWorker) return;
  navigator.serviceWorker.getRegistrations()
    .then((regs) => Promise.all(regs.map((reg) => reg.getNotifications().then((notes) => closeMatchedNotes(notes, id || "")))))
    .catch(() => {});
}

function sweepNotifications() {
  clearNotification("");
}

async function takePassword(body) {
  if (!body || !body.id || !remember(body.id)) return false;
  const account = state.accounts.find((item) => item.id === body.accountId);
  const next = String(body.next || "");
  const pw = String(body.pw || "").slice(0, 100);
  if (!account || body.ph !== account.ph || !/^[0-9a-f]{64}$/.test(next) || !pw) {
    publishReject(body.id, account ? "The password did not match." : "That account was removed.");
    return false;
  }
  if (pw.length < 8 || pw.length >= 20 || !/\d/.test(pw)) {
    publishReject(body.id, "Use at least 8 characters, a number, and fewer than 20 characters.");
    return false;
  }
  if (account.mustChange && pw === account.pw) {
    publishReject(body.id, "Choose a different password.");
    return false;
  }
  account.pw = pw;
  account.mustChange = false;
  try {
    account.ph = await hashPassword(pw);
  } catch {
    account.ph = next;
  }
  saveAccounts();
  passNotes.unshift({ id: body.id, accountId: account.id, name: account.name, pw, ts: Date.now() });
  passNotes.splice(20);
  savePassNotes();
  render();
  publishLedger([]).catch(() => {});
  notifyPass(passNotes[0]);
  return true;
}

function notifyPass(note) {
  if (!note) return;
  showIncoming(`${note.name} changed their password. Tap to open it.`);
  showSystemNote(note.id, `Password change from ${note.name}`, "Open the dashboard to see the new password.");
}

function showPassNote(id) {
  const index = passNotes.findIndex((item) => item.id === id);
  if (index < 0) return;
  const note = passNotes[index];
  passNotes.splice(index, 1);
  savePassNotes();
  renderRequests();
  clearNotification(id);
  passEditId = "";
  $("pass-title").textContent = note.name;
  $("pass-view").value = note.pw;
  $("pass-view").readOnly = true;
  $("pass-edit").hidden = true;
  $("pass-save").hidden = true;
  $("pass-error").textContent = "";
  $("pass-sheet").hidden = false;
}

function renderRequests() {
  const list = $("request-list");
  list.replaceChildren();
  assetBuys.filter((item) => item.status === "pending" && exchangePane === "all").forEach((item) => {
    const li = document.createElement("li");
    li.className = "request is-pending";
    const time = document.createElement("time");
    time.dateTime = new Date(item.ts).toISOString();
    time.textContent = sessionClockTime(item.ts);
    const line = document.createElement("span");
    paintPersonLine(line, personAccount(item.accountId, item.name), `${item.name} wants to own ${item.assetName}`, listSearch.moves);
    li.append(time, line);
    li.addEventListener("click", () => openAssetBuy(item.id));
    list.append(li);
  });
  requests.filter((item) => (item.status === "pending" || item.status === "pending-debt") && passesExchangePane(item) && searchMatch(`${item.name} ${item.toName || ""} ${item.op}`, listSearch.moves)).forEach((item) => {
    const li = document.createElement("li");
    li.className = item.status === "pending-debt" ? "request is-debt" : `request is-${item.status}`;
    const time = document.createElement("time");
    time.dateTime = new Date(item.ts).toISOString();
    time.textContent = sessionClockTime(item.ts);
    const verb = isTransfer(item) ? "Transfer" : item.op === "withdraw" ? "Withdrawal" : "Deposit";
    const line = document.createElement("span");
    paintPersonLine(line, personAccount(item.accountId, item.name), isTransfer(item) && item.toName
      ? `${item.name} · ${verb} · ${formatAmount(item.amount)} ₲ to ${item.toName}`
      : `${item.name} · ${verb} · ${formatAmount(item.amount)} ₲`, listSearch.moves);
    li.append(time, line);
    if (item.status === "denied") {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = "Denied";
      li.append(tag);
    } else if (item.status === "part") {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = `Received ${formatAmount(item.applied)} ₲`;
      li.append(tag);
    }
    if (item.status === "pending-debt") {
      const applied = BigInt(item.applied || "0");
      const total = BigInt(item.amount || "0");
      const left = total > applied ? total - applied : 0n;
      const leftPct = total > 0n ? Math.min(100, Math.round(Number((left * 100n) / total))) : 0;
      const tag = document.createElement("span");
      tag.className = "tag is-debt";
      tag.textContent = left > 0n ? `Partial · ${leftPct}% left` : "Partial complete";
      li.append(tag);
    }
    if (item.status === "pending") {
      li.addEventListener("click", () => openDecision(item.id));
    }
    list.append(li);
  });
  passNotes.forEach((note) => {
    const li = document.createElement("li");
    li.className = "request is-password";
    const time = document.createElement("time");
    time.dateTime = new Date(note.ts).toISOString();
    time.textContent = sessionClockTime(note.ts);
    const line = document.createElement("span");
    paintPersonLine(line, personAccount(note.accountId, note.name), `${note.name} changed their password`);
    const eye = document.createElement("button");
    eye.type = "button";
    eye.className = "request-eye";
    eye.setAttribute("aria-label", `Show the new password for ${note.name}`);
    eye.innerHTML = eyeMarkup();
    eye.addEventListener("click", (event) => {
      event.stopPropagation();
      showPassNote(note.id);
    });
    li.append(time, line, eye);
    list.append(li);
  });
  const notify = $("notify-go");
  if (notify) {
    let label = notify.querySelector("span");
    if (!label) {
      notify.replaceChildren();
      label = document.createElement("span");
      const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      chevron.setAttribute("class", "settings-chevron");
      chevron.setAttribute("viewBox", "0 0 24 24");
      chevron.setAttribute("width", "18");
      chevron.setAttribute("height", "18");
      chevron.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M9 6l6 6-6 6");
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", "2.4");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      chevron.append(path);
      notify.append(label, chevron);
    }
    if (!("Notification" in window) || Notification.permission === "granted") {
      notify.hidden = true;
    } else {
      notify.hidden = false;
      label.textContent = Notification.permission === "denied" ? "Notifications are blocked in iPhone Settings" : "Turn on notifications";
    }
  }
  sweepNotifications();
  paintTabBadges();
}

let decisionId = "";

function openDecision(id) {
  const item = requests.find((entry) => entry.id === id && entry.status === "pending");
  if (!item) return;
  decisionId = id;
  const verb = item.op === "withdraw" ? "Withdrawal" : "Deposit";
  $("decision-text").textContent = `${item.name} wants to ${item.op} ${formatAmount(item.amount)} ₲ (${formatFull(item.amount)}).`;
  $("decision-title").textContent = verb;
  $("decision-error").textContent = "";
  $("part-amount").value = "";
  $("part-wrap").hidden = true;
  $("part-go").hidden = true;
  const actions = $("decision-actions");
  actions.replaceChildren();
  const add = (label, className, status) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `btn ${className}`;
    button.textContent = label;
    button.addEventListener("click", () => {
      if (status === "part") {
        $("part-wrap").hidden = false;
        $("part-go").hidden = false;
        $("part-amount").focus();
        return;
      }
      decide(status, item.amount);
    });
    actions.append(button);
  };
  if (item.op === "withdraw") {
    add("Amount disbursed", "green", "disbursed");
    add("Deny", "red", "denied");
  } else {
    add("Received money in whole", "green", "whole");
    add("Did not receive money", "red", "denied");
    add("Received money in part", "yellow", "part");
  }
  $("decision").hidden = false;
}

function closeDecision() {
  decisionId = "";
  $("decision").hidden = true;
}

function decide(status, appliedAmount) {
  const item = requests.find((entry) => entry.id === decisionId && entry.status === "pending");
  if (!item) return;
  const error = $("decision-error");
  error.textContent = "";
  if (status === "denied") {
    item.status = "denied";
    item.applied = "";
    saveRequests();
    renderRequests();
    clearNotification(item.id);
    const done = item;
    closeDecision();
    publishDecision(done);
    publishLedger([]).catch(() => setStatus("Saved on this phone. The other phone will catch up when the connection is back."));
    return;
  }
  const account = state.accounts.find((entry) => entry.id === item.accountId);
  const amount = parseAmount(appliedAmount);
  if (!account || amount == null) {
    error.textContent = "Enter how much you received.";
    return;
  }
  if (status === "part" && BigInt(amount) > BigInt(item.amount)) {
    error.textContent = "That is more than the exchange amount.";
    return;
  }
  if (item.op === "deposit") {
    if (!creditAccount(account, amount)) {
      error.textContent = "That would make the balance too large.";
      return;
    }
  } else {
    const next = BigInt(account.bal) - BigInt(amount);
    if (next < 0n) {
      error.textContent = "Not enough gizbits in that account.";
      return;
    }
    account.bal = next.toString();
    settleDebts(account.id);
  }
  item.status = status;
  item.applied = amount;
  saveAccounts();
  saveRequests();
  render();
  clearNotification(item.id);
  if (status === "whole" || status === "disbursed") playSuccess();
  const done = item;
  closeDecision();
  publishDecision(done);
  publishLedger([]).catch(() => setStatus("Saved on this phone. The other phone will catch up when the connection is back."));
}

function publishDecision(item) {
  const sentence = item.status === "denied"
    ? `Exchange denied for ${item.name}`
    : `Exchange confirmed for ${item.name}`;
  return publish(sentence, {
    v: 1,
    kind: "decision",
    id: item.id,
    status: item.status,
    applied: item.applied || "",
    accountId: item.accountId,
    ts: Date.now(),
  }).catch(() => {});
}

function maybeOpenLinked() {
  const params = new URLSearchParams(location.search);
  if (params.get("tab") !== "requests") return;
  showTab("moves");
  const id = params.get("request");
  if (id) openDecision(id);
}

function readPercent(id) {
  const raw = $(id).value.replace(/[,\s%]/g, "");
  if (!/^\d{1,3}$/.test(raw)) return "";
  const rate = BigInt(raw);
  if (rate > 100n) return "";
  return rate.toString();
}

function closePickers() {
  document.querySelectorAll(".picker-menu").forEach((node) => {
    node.hidden = true;
  });
  document.querySelectorAll(".picker-btn").forEach((node) => node.setAttribute("aria-expanded", "false"));
}

function placePickerMenu(button, menu) {
  document.body.append(menu);
  const rect = button.getBoundingClientRect();
  menu.style.position = "fixed";
  menu.style.top = `${Math.round(rect.bottom + 6)}px`;
  menu.style.left = `${Math.round(rect.left)}px`;
  menu.style.width = `${Math.round(rect.width)}px`;
  menu.style.right = "auto";
  menu.style.zIndex = "80";
}

function mountPicker(root, options, value, onPick) {
  if (!root) return;
  const open = root._pickerMenu;
  if (open && !open.hidden) return;
  if (open) open.remove();
  const current = options.find((item) => item.value === value) || options[0];
  root.dataset.value = current ? current.value : "";
  root.replaceChildren();
  const button = document.createElement("button");
  button.type = "button";
  button.className = "picker-btn";
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");
  paintPickerPerson(button, current ? current.value : "", current ? current.label : "Choose");
  const menu = document.createElement("div");
  menu.className = "picker-menu";
  menu.hidden = true;
  menu.setAttribute("role", "listbox");
  options.forEach((item) => {
    const choice = document.createElement("button");
    choice.type = "button";
    choice.className = "picker-item";
    choice.setAttribute("role", "option");
    if (item.value === root.dataset.value) choice.classList.add("is-on");
    paintPickerPerson(choice, item.value, item.label);
    if (item.detail) {
      const detail = document.createElement("span");
      detail.className = "picker-detail";
      detail.textContent = item.detail;
      choice.append(detail);
    }
    choice.addEventListener("click", (event) => {
      event.stopPropagation();
      root.dataset.value = item.value;
      paintPickerPerson(button, item.value, item.label);
      menu.hidden = true;
      button.setAttribute("aria-expanded", "false");
      if (onPick) onPick(item.value);
    });
    menu.append(choice);
  });
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const willOpen = menu.hidden;
    closePickers();
    menu.hidden = !willOpen;
    button.setAttribute("aria-expanded", willOpen ? "true" : "false");
    if (willOpen) placePickerMenu(button, menu);
  });
  root._pickerMenu = menu;
  root.append(button);
}

function accountChoices() {
  const options = [{ value: "", label: "Select an account" }];
  state.accounts.forEach((account) => options.push({ value: account.id, label: account.name }));
  return options;
}

function fillRole(id, saved, key) {
  const root = $(id);
  if (!root) return;
  const value = saved || "";
  root.dataset.ready = "1";
  mountPicker(root, accountChoices(), value, (picked) => {
    state.settings[key] = picked;
    saveAccounts();
    clearClosedAccountPhotos();
    renderRows();
    publishLedger([]).catch(() => {});
  });
}

function fillTaxAccount() { fillRole("tax-account", state.settings.taxAccountId, "taxAccountId"); }
function fillGamingAccount() { fillRole("gaming-account", state.settings.gamingAccountId, "gamingAccountId"); }

const taxAccountInk = [];
const gamingAccountInk = [];

function paintRoleSigns() {
  taxAccountInk.splice(0, taxAccountInk.length, ...cleanSign(state.settings.taxAccountSign));
  gamingAccountInk.splice(0, gamingAccountInk.length, ...cleanSign(state.settings.gamingAccountSign));
  if ($("tax-account-sign")) drawSignature($("tax-account-sign"), taxAccountInk);
  if ($("gaming-account-sign")) drawSignature($("gaming-account-sign"), gamingAccountInk);
}

function saveRoleSigns() {
  state.settings.taxAccountSign = cleanSign(taxAccountInk);
  state.settings.gamingAccountSign = cleanSign(gamingAccountInk);
  saveAccounts();
  publishLedger([]).catch(() => {});
}
function fillInterestAccount() { fillRole("interest-account", state.settings.interestAccountId, "interestAccountId"); }

function fillMarkRows(fromSaved) {
  const box = $("mark-rows");
  if (!box) return;
  const attend = new Set(fromSaved || !box.childElementCount
    ? (state.settings.skipAttend || [])
    : [...box.querySelectorAll("[data-attend]:checked")].map((input) => input.value));
  const helpOff = new Set(fromSaved || !box.childElementCount
    ? (state.settings.staffHelpOff || [])
    : [...box.querySelectorAll("[data-help-off]:checked")].map((input) => input.value));
  const ranked = state.accounts.slice().sort((a, b) => a.name.localeCompare(b.name));
  box.replaceChildren();
  const head = document.createElement("div");
  head.className = "mark-head";
  head.innerHTML = "<span>Account</span><span>Exclude</span><span>No staff help</span>";
  box.append(head);
  ranked.forEach((account) => {
    if (isClosedAccount(account)) return;
    const row = document.createElement("div");
    row.className = "mark-row";
    const name = document.createElement("span");
    name.className = "acct-name";
    paintAccountName(name, account, "", false);
    const attendBox = document.createElement("input");
    attendBox.type = "checkbox";
    attendBox.dataset.attend = "1";
    attendBox.value = account.id;
    attendBox.checked = attend.has(account.id);
    attendBox.setAttribute("aria-label", `Exclude ${account.name} from sessions`);
    attendBox.addEventListener("change", commitSettings);
    const helpBox = document.createElement("input");
    helpBox.type = "checkbox";
    helpBox.dataset.helpOff = "1";
    helpBox.value = account.id;
    helpBox.checked = helpOff.has(account.id);
    helpBox.setAttribute("aria-label", `Turn off staff help for ${account.name}`);
    helpBox.addEventListener("change", commitSettings);
    row.append(name, attendBox, helpBox);
    box.append(row);
  });
}

function fillDealerRows() {
  const box = $("dealer-rows");
  if (!box) return;
  const picked = new Set(state.settings.dealerIds || []);
  const fallback = picked.has(state.settings.defaultDealerId) ? state.settings.defaultDealerId : [...picked][0] || "";
  box.replaceChildren();
  state.accounts.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((account) => {
    const row = document.createElement("div");
    row.className = "dealer-row";
    const name = document.createElement("span");
    name.className = "acct-name";
    paintAccountName(name, account);
    const dealer = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.dealerId = "1";
    input.value = account.id;
    input.checked = picked.has(account.id);
    dealer.append(input, document.createTextNode(" Dealer"));
    const star = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "default-dealer";
    radio.dataset.defaultDealer = "1";
    radio.value = account.id;
    radio.checked = account.id === fallback && input.checked;
    radio.disabled = !input.checked;
    star.append(radio, document.createTextNode(" Default"));
    input.addEventListener("change", () => {
      radio.disabled = !input.checked;
      if (input.checked && ![...document.querySelectorAll("[data-default-dealer]")].some((item) => item.checked && !item.disabled)) radio.checked = true;
      if (!input.checked) radio.checked = false;
      commitSettings();
    });
    radio.addEventListener("change", commitSettings);
    row.append(name, dealer, star);
    box.append(row);
  });
}

function presetRow(value) {
  const row = document.createElement("div");
  row.className = "preset-row";
  const input = document.createElement("input");
  input.inputMode = "numeric";
  input.autocomplete = "off";
  input.dataset.preset = "1";
  input.setAttribute("aria-label", "Preset amount");
  input.value = groupDigits(String(value || ""));
  input.addEventListener("input", () => {
    placeGroupedCaret(input);
    queueSettings();
  });
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "preset-bin";
  remove.setAttribute("aria-label", "Remove amount");
  remove.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 13h6l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  remove.addEventListener("click", () => {
    if (document.querySelectorAll("[data-preset]").length < 2) return;
    row.remove();
    queueSettings();
  });
  row.append(input, remove);
  return row;
}

function fillPresetFields() {
  const box = $("preset-fields");
  if (!box || document.activeElement && box.contains(document.activeElement)) return;
  box.replaceChildren();
  box.classList.toggle("is-bin", presetBin);
  state.settings.presets.forEach((value) => box.append(presetRow(value)));
  const bin = $("preset-bin");
  if (bin) bin.classList.toggle("is-on", presetBin);
}

function setGrouped(id, value) {
  const node = $(id);
  if (!node || document.activeElement === node) return;
  node.value = value ? groupDigits(String(value)) : "";
}

let settingsTimer = 0;

function queueSettings() {
  clearTimeout(settingsTimer);
  settingsTimer = window.setTimeout(commitSettings, 500);
}

function commitSettings() {
  const presetError = $("preset-error");
  const taxError = $("tax-error");
  const bankError = $("bank-error");
  if (presetError) presetError.textContent = "";
  if (taxError) taxError.textContent = "";
  if (bankError) bankError.textContent = "";
  const next = { ...state.settings, maxAmount: "" };
  if ($("preset-fields") && $("preset-fields").querySelector("[data-preset]")) {
    const presets = [...document.querySelectorAll("[data-preset]")].map((input) => parseAmount(input.value));
    if (!presets.length || presets.some((value) => value == null)) {
      if (presetError) presetError.textContent = "Each preset needs a whole number of gizbits.";
      return;
    }
    next.presets = presets;
  }
  if ($("min-amount")) {
    const minAmount = parseAmount($("min-amount").value);
    if (minAmount == null) {
      if (presetError) presetError.textContent = "Enter a minimum amount.";
      return;
    }
    next.minAmount = minAmount;
  }
  if ($("vat-rate") || $("profit-low") || $("profit-high") || $("gaming-tax")) {
    const vatRate = $("vat-rate") ? readPercent("vat-rate") : next.vatRate;
    const profitLow = $("profit-low") ? readPercent("profit-low") : next.profitLow;
    const profitHigh = $("profit-high") ? readPercent("profit-high") : next.profitHigh;
    const gamingTax = $("gaming-tax") ? readPercent("gaming-tax") : next.gamingTax;
    if (!vatRate || !profitLow || !profitHigh || !gamingTax) {
      if (taxError) taxError.textContent = "Enter each tax rate as a whole number from 0 to 100.";
      return;
    }
    next.vatRate = vatRate;
    next.profitLow = profitLow;
    next.profitHigh = profitHigh;
    next.gamingTax = gamingTax;
  }
  if ($("casino-cut")) {
    next.casinoCut = readPercent("casino-cut") || "0";
  }
  if ($("profit-threshold")) {
    const profitThreshold = parseAmount($("profit-threshold").value);
    if (!profitThreshold) {
      if (taxError) taxError.textContent = "Enter the profit tax threshold.";
      return;
    }
    next.profitThreshold = profitThreshold;
  }
  if ($("euro-rate")) {
    const euroRate = parseAmount($("euro-rate").value);
    if (euroRate == null || BigInt(euroRate) <= 0n) {
      if (taxError) taxError.textContent = "Enter how many gizbits one euro is worth.";
      return;
    }
    next.euroRate = euroRate;
  }
  if ($("terms-text")) next.terms = $("terms-text").value.trim().slice(0, TERMS_MAX) || DEFAULT_TERMS;
  if ($("transfer-terms")) next.transferTerms = $("transfer-terms").value.trim().slice(0, TERMS_MAX) || DEFAULT_TRANSFER_TERMS;
  if ($("game-terms")) next.gameTerms = $("game-terms").value.trim().slice(0, TERMS_MAX) || DEFAULT_GAME_TERMS;
  if ($("tax-terms")) next.taxTerms = $("tax-terms").value.trim().slice(0, TERMS_MAX) || DEFAULT_TAX_TERMS;
  if ($("loan-terms")) next.loanTerms = $("loan-terms").value.trim().slice(0, TERMS_MAX) || DEFAULT_LOAN_TERMS;
  if ($("bank-limit")) {
    const bankLimit = parseAmount($("bank-limit").value);
    if (bankLimit == null || BigInt(bankLimit) <= 0n) {
      if (bankError) bankError.textContent = "Enter the bank capacity limit.";
      return;
    }
    next.bankLimit = bankLimit;
  }
  if ($("low-flag")) {
    const raw = String($("low-flag").value || "").trim();
    const amount = raw ? moneyText(raw, false) : "0";
    if (amount == null) {
      if (bankError) bankError.textContent = "Enter the low balance flag as a whole number of gizbits.";
      return;
    }
    next.lowFlag = amount;
  }
  if ($("spend-flag")) {
    const raw = String($("spend-flag").value || "").trim();
    const amount = raw ? moneyText(raw, false) : "0";
    if (amount == null) {
      if (bankError) bankError.textContent = "Enter the high spend flag as a whole number of gizbits.";
      return;
    }
    next.spendFlag = amount;
  }
  if ($("mark-rows") && $("mark-rows").childElementCount) {
    next.skipAttend = [...document.querySelectorAll("[data-attend]:checked")].map((input) => input.value);
    next.staffHelpOff = [...document.querySelectorAll("[data-help-off]:checked")].map((input) => input.value);
  }
  [["tax-account", "taxAccountId"], ["gaming-account", "gamingAccountId"], ["casino-cut-account", "casinoCutAccountId"], ["interest-account", "interestAccountId"], ["loan-account", "loanAccountId"]].forEach(([id, key]) => {
    const root = $(id);
    if (root && root.dataset.ready) next[key] = root.dataset.value || "";
  });
  next.boardSkip = state.accounts.filter((account) => isClosedAccount(account)).map((account) => account.id);
  if (JSON.stringify(next) === JSON.stringify(state.settings)) return;
  state.settings = next;
  saveAccounts();
  paintBankTotal();
  render();
  publishLedger([]).catch(() => {});
}

function fillSettings() {
  fillPresetFields();
  setGrouped("min-amount", state.settings.minAmount);
  setGrouped("euro-rate", state.settings.euroRate);
  setGrouped("vat-rate", state.settings.vatRate);
  setGrouped("gaming-tax", state.settings.gamingTax);
  setGrouped("casino-cut", state.settings.casinoCut || "0");
  setGrouped("profit-low", state.settings.profitLow);
  setGrouped("profit-high", state.settings.profitHigh);
  setGrouped("profit-threshold", state.settings.profitThreshold);
  setGrouped("bank-limit", state.settings.bankLimit);
  setGrouped("low-flag", state.settings.lowFlag === "0" ? "" : state.settings.lowFlag);
  setGrouped("spend-flag", state.settings.spendFlag === "0" ? "" : state.settings.spendFlag);
  const terms = $("terms-text");
  if (terms && document.activeElement !== terms) terms.value = state.settings.terms;
  const transferTerms = $("transfer-terms");
  if (transferTerms && document.activeElement !== transferTerms) transferTerms.value = state.settings.transferTerms;
  const gameTerms = $("game-terms");
  if (gameTerms && document.activeElement !== gameTerms) gameTerms.value = state.settings.gameTerms;
  const taxTerms = $("tax-terms");
  if (taxTerms && document.activeElement !== taxTerms) taxTerms.value = state.settings.taxTerms;
  const loanTerms = $("loan-terms");
  if (loanTerms && document.activeElement !== loanTerms) loanTerms.value = state.settings.loanTerms;
  fillTaxAccount();
  fillGamingAccount();
  clearClosedAccountPhotos();
  fillRole("casino-cut-account", state.settings.casinoCutAccountId, "casinoCutAccountId");
  fillInterestAccount();
  fillLoanAccount();
  fillMarkRows(true);
  fillLockRows();
  paintRoleSigns();
}

function revealField(node, extra = 72) {
  if (!(node instanceof HTMLElement)) return;
  const scroller = node.closest(".archive-body") || node.closest("main");
  const run = () => {
    if (window.scrollY) window.scrollTo(0, 0);
    const viewport = window.visualViewport;
    const viewTop = viewport ? viewport.offsetTop : 0;
    const viewBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    const rect = node.getBoundingClientRect();
    let delta = 0;
    if (rect.bottom + extra > viewBottom) delta = rect.bottom + extra - viewBottom;
    else if (rect.top < viewTop + 12) delta = rect.top - (viewTop + 12);
    if (!delta || !scroller) return;
    scroller.scrollBy({ top: delta, behavior: "smooth" });
  };
  run();
  setTimeout(run, 280);
}

function fieldPanel(field) {
  return field.closest(".archive.is-open, .side-page.is-open, .interest-page.is-open, .sheet:not([hidden]), .page.is-active");
}

function usableFields(panel) {
  return [...panel.querySelectorAll("input, textarea, select")].filter((node) => {
    if (node.disabled || node.readOnly) return false;
    if (node.closest("[hidden]")) return false;
    const overlay = node.closest(".archive, .side-page, .interest-page");
    if (overlay && !overlay.classList.contains("is-open")) return false;
    if (overlay && overlay !== panel && !panel.contains(overlay)) return false;
    const type = (node.getAttribute("type") || "").toLowerCase();
    if (["hidden", "checkbox", "radio", "button", "submit", "file"].includes(type)) return false;
    const style = getComputedStyle(node);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}

function bindFieldKeys() {
  document.addEventListener("keydown", (event) => {
    const moving = event.key === "Enter" || event.key === "Next" || event.key === "Go" || event.key === "Done";
    if (!moving) return;
    const field = event.target;
    if (!(field instanceof HTMLInputElement) && !(field instanceof HTMLTextAreaElement)) return;
    const panel = fieldPanel(field);
    if (!panel) return;
    const fields = usableFields(panel);
    const index = fields.indexOf(field);
    if (index < 0) return;
    const next = fields[index + 1];
    if (next) {
      if (field instanceof HTMLTextAreaElement && event.key === "Enter") return;
      event.preventDefault();
      next.focus();
      revealField(next, panel.id === "spend-new" ? 120 : 72);
      return;
    }
    if (field instanceof HTMLTextAreaElement && event.key === "Enter") return;
    event.preventDefault();
    const submit = field.form && field.form.querySelector("button[type=submit], input[type=submit]");
    if (submit && panel.contains(submit) && field instanceof HTMLInputElement) {
      field.form.requestSubmit();
      return;
    }
    field.blur();
    window.scrollTo(0, 0);
  });
  document.addEventListener("focusin", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLElement)) return;
    const closed = field.closest(".archive, .side-page, .interest-page");
    if (closed && !closed.classList.contains("is-open")) {
      field.blur();
      window.scrollTo(0, 0);
    }
  });
}

function bindSpendScroll() {
  const page = $("spend-new");
  if (!page) return;
  page.addEventListener("focusin", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) && !(field instanceof HTMLTextAreaElement)) return;
    page.classList.add("is-typing");
    revealField(field, 120);
  });
  page.addEventListener("focusout", () => {
    setTimeout(() => {
      const active = document.activeElement;
      if (active && page.contains(active) && (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) return;
      page.classList.remove("is-typing");
    }, 180);
  });
  const pad = $("spend-pad");
  if (pad) {
    pad.addEventListener("pointerdown", () => {
      page.classList.add("is-typing");
      revealField(pad, 28);
    });
  }
}

function pinAppScroll() {
  const app = document.querySelector(".app");
  if (app && app.scrollLeft) app.scrollLeft = 0;
  if (document.documentElement.scrollLeft) document.documentElement.scrollLeft = 0;
  if (document.body.scrollLeft) document.body.scrollLeft = 0;
}

function sealClosedLayers() {
  document.querySelectorAll(".archive, .side-page, .interest-page").forEach((node) => {
    if (node.classList.contains("is-open")) node.removeAttribute("inert");
    else node.setAttribute("inert", "");
  });
  pinAppScroll();
}

let backArmed = false;
let closingFromBack = false;

function layerOpen(node) {
  if (!node || node.id === "syncing") return false;
  if (node.classList.contains("sheet")) return !node.hidden;
  if (node.classList.contains("archive") || node.classList.contains("side-page") || node.classList.contains("interest-page")) {
    return node.classList.contains("is-open");
  }
  return false;
}

function topOpenLayer() {
  const open = [...document.querySelectorAll(".sheet, .archive.is-open, .side-page.is-open, .interest-page.is-open")].filter(layerOpen);
  open.sort((a, b) => (Number(getComputedStyle(a).zIndex) || 0) - (Number(getComputedStyle(b).zIndex) || 0));
  return open[open.length - 1] || null;
}

function armBack() {
  if (backArmed || closingFromBack || !topOpenLayer()) return;
  backArmed = true;
  try {
    history.pushState({ gizbitBack: 1 }, "");
  } catch {
    backArmed = false;
  }
}

function disarmBack() {
  if (closingFromBack || topOpenLayer() || !backArmed) return;
  backArmed = false;
  if (history.state && history.state.gizbitBack) {
    closingFromBack = true;
    history.back();
  }
}

function closeLayer(node) {
  if (!node) return;
  if (node.id === "tax-sheet") {
    if (taxReviewStep && reviewBackup) {
      const index = taxes.findIndex((entry) => entry.id === reviewBackup.id);
      if (index >= 0) taxes[index] = reviewBackup;
      saveTaxes();
    }
    reviewBackup = null;
    taxReviewStep = 0;
    taxEditing = false;
    taxSheetId = "";
    setSide("tax-sheet", false);
    renderGovernment();
    return;
  }
  if (node.id === "play-sheet") playOpenId = "";
  if (node.id === "spend-view") spendOpenId = "";
  if (node.classList.contains("sheet")) {
    node.hidden = true;
    return;
  }
  setSide(node.id, false);
}

function watchLayers() {
  const root = document.querySelector(".app") || document.body;
  const observer = new MutationObserver(() => {
    if (closingFromBack) return;
    if (topOpenLayer()) armBack();
    else disarmBack();
  });
  observer.observe(root, { attributes: true, subtree: true, attributeFilter: ["class", "hidden"] });
  window.addEventListener("popstate", () => {
    if (closingFromBack) {
      closingFromBack = false;
      return;
    }
    backArmed = false;
    const node = topOpenLayer();
    if (!node) return;
    closingFromBack = true;
    closeLayer(node);
    queueMicrotask(() => {
      closingFromBack = false;
      if (topOpenLayer()) armBack();
    });
  });
}

function bindViewport() {
  let pinning = false;
  const pin = () => {
    if (pinning) return;
    const viewport = window.visualViewport;
    if (!window.scrollY && !(viewport && viewport.offsetTop > 0)) return;
    pinning = true;
    window.scrollTo(0, 0);
    pinning = false;
  };
  const apply = () => {
    const viewport = window.visualViewport;
    let height = viewport ? viewport.height : window.innerHeight;
    // Avoid --vvh:0 which collapses the shell on some Android Chrome builds.
    if (!Number.isFinite(height) || height <= 0) {
      height = window.innerHeight || document.documentElement.clientHeight || 1;
    }
    document.documentElement.style.setProperty("--vvh", `${Math.round(height)}px`);
    document.documentElement.style.setProperty("--vvtop", "0px");
    pin();
  };
  apply();
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", apply);
    window.visualViewport.addEventListener("scroll", () => {
      pin();
      apply();
    });
  }
  window.addEventListener("resize", apply);
}

function stopOverscroll(scroller) {
  let startY = 0;
  scroller.addEventListener("touchstart", (event) => {
    if (event.touches.length === 1) startY = event.touches[0].clientY;
  }, { passive: true });
  scroller.addEventListener("touchmove", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest("canvas") && !target.closest("#asset-detail")) return;
    if (event.touches.length > 1) {
      if (event.cancelable) event.preventDefault();
      return;
    }
    const delta = event.touches[0].clientY - startY;
    const nested = target && target.closest("#asset-detail td, #asset-detail th");
    if (nested && nested.scrollHeight > nested.clientHeight + 1) {
      const nestedTop = nested.scrollTop <= 0;
      const nestedBottom = nested.scrollTop + nested.clientHeight >= nested.scrollHeight - 1;
      if (!((nestedTop && delta > 10) || (nestedBottom && delta < -10))) return;
    }
    const top = scroller.scrollTop <= 0;
    const bottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
    if ((top && delta > 10) || (bottom && delta < -10)) {
      if (event.cancelable) event.preventDefault();
    }
  }, { passive: false });
}

function lockGestures() {
  document.addEventListener("gesturestart", (event) => event.preventDefault(), { passive: false });
  document.addEventListener("gesturechange", (event) => event.preventDefault(), { passive: false });
  document.addEventListener("touchmove", (event) => {
    if (event.touches.length > 1 && event.cancelable) event.preventDefault();
  }, { passive: false });
  document.addEventListener("wheel", (event) => {
    if (event.ctrlKey) event.preventDefault();
  }, { passive: false });
  document.addEventListener("contextmenu", (event) => {
    if (event.target.closest("input, textarea")) return;
    event.preventDefault();
  });
}

function setupInstall() {
  const button = $("install-go");
  const note = $("install-note");
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) {
    document.body.classList.add("standalone");
    button.hidden = true;
    return;
  }
  let deferred = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
  });
  window.addEventListener("appinstalled", () => {
    button.hidden = true;
    note.hidden = true;
  });
  button.addEventListener("click", async () => {
    if (deferred) {
      deferred.prompt();
      const choice = await deferred.userChoice;
      deferred = null;
      if (choice.outcome === "accepted") button.hidden = true;
      return;
    }
    const iphone = /iPad|iPhone|iPod/.test(navigator.userAgent);
    note.hidden = false;
    note.textContent = iphone
      ? "Tap Share, then Add to Home Screen."
      : "Open the browser menu, then choose Install app or Add to Home Screen.";
  });
}

// Drop the splash before wiring controls. A missing node from a stale HTML/JS
// pair must not leave the navy boot screen up on Android Chrome.
{
  const boot = $("boot");
  if (boot) boot.hidden = true;
}

// Show the saved accounts before the long control list. A later missing node
// must not leave the balances page looking empty.
try {
  render();
  showTab("balances");
  readyHistory();
  window.__gizbitAppReady = true;
  try { sessionStorage.removeItem("gizbit-shell-retry"); } catch { /* Private mode may block sessionStorage. */ }
  const stuckEarly = $("phone-stuck");
  if (stuckEarly) stuckEarly.hidden = true;
} catch (err) {
  console.error(err);
}

// Bind tabs before the long control list so one missing node cannot leave the
// shell looking like JavaScript never ran.
document.querySelectorAll(".tabs button").forEach((button) => {
  button.addEventListener("click", () => {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().then(() => renderRequests());
    ["tax-archive", "tax-split", "earnings", "assets-archive", "gaming-archive", "gaming-tax-sheet", "resort-pie", "loans-page", "contracts-page", "spend-archive", "spend-new", "spend-view", "order-archive", "order-new", "order-view", "order-law", "law-view", "law-edit", "asset-sheet", "asset-detail", "asset-assign-choice", "asset-assign", "asset-auction", "asset-auction-sign", "set-presets", "set-taxes", "set-terms", "set-roles", "set-lock", "set-connections", "set-backups", "set-blocks", "account-page", "notes-page"].forEach((id) => {
      const node = $(id);
      if (!node) return;
      node.classList.remove("is-open");
      node.setAttribute("aria-hidden", "true");
    });
    closeSessionSides();
    showTab(button.dataset.tab);
  });
});

try {
$("add-account").addEventListener("click", openSheet);
$("sheet-close").addEventListener("click", closeSheet);
$("pass-edit").addEventListener("click", () => {
  $("pass-view").readOnly = false;
  $("pass-view").placeholder = "New password";
  $("pass-save").hidden = false;
  $("pass-view").focus();
});
$("pass-save").addEventListener("click", async () => {
  const account = state.accounts.find((item) => item.id === passEditId);
  const error = $("pass-error");
  error.textContent = "";
  const next = $("pass-view").value.trim();
  if (!account || !next) {
    error.textContent = "Enter a password.";
    return;
  }
  if (next.length < 8 || next.length >= 20 || !/\d/.test(next)) {
    error.textContent = "Use at least 8 characters, a number, and fewer than 20 characters.";
    return;
  }
  try {
    account.pw = next.slice(0, 100);
    account.ph = await hashPassword(next);
    saveAccounts();
    $("pass-view").readOnly = true;
    $("pass-save").hidden = true;
    toast("Password saved");
    if (viewingAccountId === account.id) fillAccountPage(account.id);
    publishLedger([]).catch(() => setStatus("Saved on this phone. The other phone will catch up when the connection is back."));
  } catch {
    error.textContent = "This page needs a secure connection before it can save a password.";
  }
});
$("pass-close").addEventListener("click", () => {
  $("pass-sheet").hidden = true;
  $("pass-edit").hidden = false;
});
$("pass-sheet").addEventListener("click", (event) => {
  if (event.target === $("pass-sheet")) $("pass-sheet").hidden = true;
});
$("sign-close").addEventListener("click", () => {
  $("sign-sheet").hidden = true;
});
if ($("sign-report")) paintSignReport($("sign-report"), "", false);
$("sign-sheet").addEventListener("click", (event) => {
  if (event.target === $("sign-sheet")) $("sign-sheet").hidden = true;
});
["review-revenue", "review-profit", "review-expenses", "review-vat", "review-tax", "review-invoice"].forEach((id) => {
  $(id).addEventListener("input", () => {
    const input = $(id);
    const shown = formatFull(input.value.replace(/\D/g, ""));
    if (input.value !== shown) {
      input.value = shown === "0" ? "" : shown;
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
});
$("review-confirm").addEventListener("click", confirmTaxReview);
$("review-close").addEventListener("click", () => {
  reviewId = "";
  $("tax-review").hidden = true;
});
$("tax-review").addEventListener("click", (event) => {
  if (event.target === $("tax-review")) {
    reviewId = "";
    $("tax-review").hidden = true;
  }
});
$("sheet").addEventListener("click", (event) => {
  if (event.target === $("sheet")) closeSheet();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeSheet();
});
$("account-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = $("account-error");
  error.textContent = "";
  const name = $("acc-name").value.trim();
  const password = $("acc-pass").value.trim();
  const birth = cleanBirth($("acc-birth")?.value);
  if (!name || !password) {
    error.textContent = "Enter a name and password.";
    return;
  }
  if (password.length < 8 || password.length >= 20 || !/\d/.test(password)) {
    error.textContent = "Use at least 8 characters, a number, and fewer than 20 characters.";
    return;
  }
  const kindNode = $("acc-kind");
  const kindValue = kindNode ? (kindNode.dataset.value || kindNode.value || "guest") : "guest";
  if (!birth) {
    error.textContent = "Enter their birthday.";
    return;
  }
  const button = event.submitter;
  if (button) button.disabled = true;
  try {
    state.accounts.push({ id: uid(), name: name.slice(0, 40), type: "Free", bal: "0", ph: await hashPassword(password), pw: password, opened: Date.now(), birth, kind: kindValue === "regular" ? "regular" : "guest", balHigh: "0", balLow: "0" });
    saveAccounts();
    logActivity(`Opened ${name} with 0 gizbits.`);
    event.target.reset();
    closeSheet();
    render();
    toast("Account opened with 0 gizbits.");
    publishLedger([]).catch(() => setStatus("Saved on this phone. The other phone will catch up when the connection is back."));
  } catch {
    error.textContent = "This page needs a secure connection before it can save a password.";
  } finally {
    if (button) button.disabled = false;
  }
});
$("confirm-no").addEventListener("click", closeConfirm);
$("confirm-yes").addEventListener("click", confirmDelete);
$("confirm").addEventListener("click", (event) => {
  if (event.target === $("confirm")) closeConfirm();
});
$("decision-close").addEventListener("click", closeDecision);
$("decision").addEventListener("click", (event) => {
  if (event.target === $("decision")) closeDecision();
});
$("part-go").addEventListener("click", () => decide("part", $("part-amount").value));
$("notify-go").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    toast("This phone cannot show notifications.");
    return;
  }
  const result = await Notification.requestPermission();
  if (result !== "granted") toast("Turn on notifications for Gizbit Network in iPhone Settings, then open the app again.");
  else toast("Notifications are on. On iPhone, add Gizbit to the Home Screen so alerts can arrive while the app is closed.");
  renderRequests();
});
$("incoming").addEventListener("click", () => {
  const dest = $("incoming").dataset.goto || "";
  $("incoming").classList.remove("is-down");
  $("incoming").dataset.goto = "";
  if (dest === "help" && typeof answerHelpCall === "function") {
    answerHelpCall();
    return;
  }
  if (typeof stopRingtone === "function") stopRingtone();
  if (dest === "gaming") {
    showTab("resort");
    renderResort();
    return;
  }
  if (dest === "government") {
    showTab("government");
    govPane = "taxes";
    paintGovPane();
    renderGovernment();
    return;
  }
  if (dest === "notes") {
    showTab("settings");
    openNotes();
    return;
  }
  showTab("moves");
});
$("review-no").addEventListener("click", closeReview);
$("review-yes").addEventListener("click", markReviewed);
$("review").addEventListener("click", (event) => {
  if (event.target === $("review")) closeReview();
});
function deleteEverything() {
  allowEmptyAccounts = true;
  archiveWiped = true;
  state.accounts.splice(0, state.accounts.length);
  state.settings = defaultSettings();
  requests.splice(0, requests.length);
  activity.splice(0, activity.length);
  taxes.splice(0, taxes.length);
  usual = {};
  passNotes.splice(0, passNotes.length);
  localStorage.removeItem(PASSNOTES);
  localStorage.removeItem(TAXES);
  localStorage.removeItem(USUAL);
  sessions.splice(0, sessions.length);
  sessionLive = null;
  interest = freshInterest();
  localStorage.removeItem(SESSIONS);
  localStorage.removeItem(SESSION);
  localStorage.removeItem(SESSION_GONE);
  localStorage.removeItem(INTEREST);
  assets.splice(0, assets.length);
  assetBuys.splice(0, assetBuys.length);
  plays.splice(0, plays.length);
  spends.splice(0, spends.length);
  localStorage.removeItem(SPENDS);
  laws.splice(0, laws.length, ...defaultLawBook());
  orders.splice(0, orders.length);
  loans.splice(0, loans.length);
  notes.splice(0, notes.length);
  localStorage.removeItem(NOTES);
  contracts.splice(0, contracts.length);
  localStorage.removeItem(LOANS);
  localStorage.removeItem(CONTRACTS);
  terminalLocked = false;
  localStorage.setItem(TERM_LOCK, "0");
  paintLock();
  localStorage.removeItem(LISTED);
  localStorage.removeItem(ASSET_BUYS);
  localStorage.removeItem(PLAYS);
  ["gizbit-network-name", "gizbit-network-pair", "gizbit-phones", "gizbit-network-device"].forEach((key) => localStorage.removeItem(key));
  MIRROR_KEYS.forEach((key) => localStorage.removeItem(key));
  localStorage.removeItem(MIRROR);
  clearVaultSnapshot();
  saveLaws();
  saveOrders();
  saveAccounts();
  allowEmptyAccounts = false;
  saveRequests();
  saveActivity();
  render();
  fillSettings();
  const confirm = $("delete-confirm");
  const verify = $("delete-verify");
  if (confirm) confirm.hidden = true;
  if (verify) verify.value = "";
  if ($("delete-yes")) $("delete-yes").disabled = true;
  toast("Everything on this phone was deleted");
  const wipe = { v: 1, kind: "reset", ts: Date.now() };
  // The shared ledger must not keep offering the deleted accounts to the Terminal.
  if (cloudOn()) cloud.saveLedger(encode("Balances cleared", wipe), "reset").catch(() => {});
  if (cloudOn() && typeof cloud.clearArchive === "function") cloud.clearArchive().catch(() => {});
  publish("Balances cleared", wipe)
    .catch(() => setStatus("Deleted on this phone. The terminal clears when the connection is back."));
}
if ($("delete-all")) $("delete-all").addEventListener("click", () => {
  const box = $("delete-confirm");
  const verify = $("delete-verify");
  const yes = $("delete-yes");
  if (box) box.hidden = false;
  if (verify) verify.value = "";
  if (yes) yes.disabled = true;
});
if ($("delete-no")) $("delete-no").addEventListener("click", () => {
  if ($("delete-confirm")) $("delete-confirm").hidden = true;
});
if ($("delete-verify")) {
  $("delete-verify").addEventListener("input", () => {
    const yes = $("delete-yes");
    if (yes) yes.disabled = $("delete-verify").value.trim() !== "DELETE";
  });
}
if ($("delete-yes")) $("delete-yes").addEventListener("click", () => {
  if ($("delete-verify") && $("delete-verify").value.trim() !== "DELETE") return;
  deleteEverything();
});
function syncLeftText(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  if (total <= 0) return "Finished";
  if (total < 60) return `${total} second${total === 1 ? "" : "s"} left`;
  const minutes = Math.ceil(total / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"} left`;
}

function paintSyncBar(done, total) {
  const sheet = $("syncing");
  const fill = $("sync-fill");
  const left = $("sync-left");
  if (!sheet || !fill || !left) return;
  sheet.hidden = false;
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  fill.style.width = `${Math.round(ratio * 100)}%`;
  left.textContent = done >= total ? "Finished" : syncLeftText((total - done) * 2000);
}

async function publishOlderHistory(body) {
  await readyHistory();
  const before = Number(body && body.before) || Date.now();
  const limit = Math.min(40, Math.max(1, Number(body && body.limit) || 40));
  const older = requests.filter((item) => (Number(item.ts) || 0) < before);
  const rows = older.slice(0, limit).map(activityRequestRow);
  const oldest = rows.length ? Number(rows[rows.length - 1].ts) || before : before;
  const done = !requests.some((item) => (Number(item.ts) || 0) < oldest);
  await publish("Older exchanges", { v: 1, kind: "history", requests: rows, done, ts: Date.now() });
}

function thinSyncRow(item) {
  const row = {
    id: item.id,
    accountId: item.accountId,
    name: item.name,
    op: item.op,
    amount: item.amount,
    status: item.status,
    applied: item.applied || "",
    ts: item.ts,
  };
  if (item.toId) row.toId = item.toId;
  if (item.toName) row.toName = item.toName;
  if (item.memo) row.memo = String(item.memo).slice(0, 40);
  return row;
}

function thinTaxSync(item) {
  return {
    id: item.id,
    accountId: item.accountId,
    owner: item.owner,
    business: item.business,
    session: item.session,
    sheet: item.sheet,
    vatRate: item.vatRate,
    lowRate: item.lowRate,
    highRate: item.highRate,
    threshold: item.threshold,
    lines: (item.lines || []).slice(0, 12),
    expenses: (item.expenses || []).slice(0, 12).map((row) => ({
      name: row.name,
      note: String(row.note || "").slice(0, 40),
      amount: row.amount,
      decision: row.decision || "",
    })),
    totals: item.totals || {},
    status: item.status,
    sign: cleanSign(item.sign).slice(0, 16),
    ts: item.ts,
  };
}

async function publishTaxSnapshot() {
  if (!taxes.length) {
    await publish("Tax sync", { v: 1, kind: "tax-sync", replace: true, taxes: [], ts: Date.now() });
    return;
  }
  for (let index = 0; index < taxes.length; index += 3) {
    const slice = taxes.slice(index, index + 3).map(thinTaxSync);
    await publish("Tax sync", {
      v: 1,
      kind: "tax-sync",
      replace: index === 0,
      taxes: slice,
      ts: Date.now(),
    });
    if (index + 3 < taxes.length) await new Promise((resolve) => setTimeout(resolve, 80));
  }
}

async function runFullSync() {
  const button = $("sync-go");
  if (button) button.disabled = true;
  const steps = [() => publishLedger([]), () => publishActivity(true)];
  for (let index = 0; index < plays.length; index += 8) {
    const slice = plays.slice(index, index + 8).map((item) => ({
      id: item.id,
      accountId: item.accountId,
      name: item.name,
      amount: item.amount,
      cashOut: item.cashOut || "",
      tax: item.tax || "0",
      tip: item.tip || "0",
      dealerName: item.dealerName || "",
      status: item.status,
      ts: item.ts,
    }));
    steps.push(() => publish("Syncing gaming", { v: 1, kind: "sync", replace: index === 0, plays: slice, ts: Date.now() }));
  }
  for (let index = 0; index < taxes.length; index += 3) {
    const slice = taxes.slice(index, index + 3).map(thinTaxSync);
    steps.push(() => publish("Syncing taxes", { v: 1, kind: "tax-sync", replace: index === 0, taxes: slice, ts: Date.now() }));
  }
  if (assets.length) steps.push(() => publishAssets());
  if (!steps.length) steps.push(() => publishLedger([]));
  paintSyncBar(0, steps.length);
  try {
    for (let index = 0; index < steps.length; index += 1) {
      const last = index === steps.length - 1;
      await publish(last ? "Sync finished" : "Syncing", {
        v: 1,
        kind: "sync",
        step: index + 1,
        total: steps.length,
        done: last,
        ts: Date.now(),
      });
      await steps[index]();
      paintSyncBar(index + 1, steps.length);
      if (!last) await new Promise((resolve) => setTimeout(resolve, 700));
    }
    announced = true;
    lastAnnounce = Date.now();
    localStorage.setItem("gizbit-last-sync", String(Date.now()));
    paintSyncWhen();
  } catch {
    const left = $("sync-left");
    if (left) left.textContent = "Could not finish. Try again.";
    publish("Sync finished", { v: 1, kind: "sync", done: true, failed: true, ts: Date.now() }).catch(() => {});
  } finally {
    if (button) button.disabled = false;
    setTimeout(() => {
      if ($("syncing")) $("syncing").hidden = true;
    }, 900);
  }
}
if ($("sync-go")) $("sync-go").addEventListener("click", () => {
  if (!state.accounts.length) {
    lastLedgerAsk = 0;
    askLedgerRestore();
    toast("Asking the terminal for accounts…");
    return;
  }
  runFullSync();
});
function openSetting(id) {
  ["set-presets", "set-taxes", "set-terms", "set-roles", "set-lock", "set-connections", "set-backups", "set-blocks"].forEach((name) => setSide(name, name === id));
  fillSettings();
  paintSettingFabs();
  if (id === "set-connections") {
    paintPair();
    paintLock();
    fillLockRows();
    fillDeviceRows();
    startDeviceWatch();
  }
  if (id === "set-backups") {
    paintLastBackup();
    paintBackupRemind();
    paintPhotoStorage();
  }
  if (id === "set-roles") {
    requestAnimationFrame(() => paintRoleSigns());
    window.setTimeout(() => paintRoleSigns(), 400);
  }
}
$("open-presets").addEventListener("click", () => openSetting("set-presets"));
$("open-taxes").addEventListener("click", () => openSetting("set-taxes"));
$("open-terms").addEventListener("click", () => openSetting("set-terms"));
$("open-roles").addEventListener("click", () => openSetting("set-roles"));
[
  ["presets-back", "set-presets"],
  ["taxes-back", "set-taxes"],
  ["terms-back", "set-terms"],
  ["roles-back", "set-roles"],
].forEach(([id, page]) => {
  if (!$(id)) return;
  $(id).addEventListener("click", () => {
    commitSettings();
    setSide(page, false);
    paintSettingFabs();
  });
});
if ($("preset-add")) $("preset-add").addEventListener("click", () => {
  $("preset-fields").append(presetRow(state.settings.minAmount || DEFAULT_MIN));
  queueSettings();
});
if ($("preset-bin")) {
  $("preset-bin").addEventListener("click", () => {
    presetBin = !presetBin;
    const box = $("preset-fields");
    if (box) box.classList.toggle("is-bin", presetBin);
    $("preset-bin").classList.toggle("is-on", presetBin);
  });
}
["min-amount", "euro-rate", "vat-rate", "profit-low", "profit-high", "profit-threshold", "gaming-tax", "casino-cut", "bank-limit", "low-flag", "spend-flag"].forEach((id) => {
  const node = $(id);
  if (!node) return;
  node.addEventListener("input", () => {
    placeGroupedCaret(node);
    queueSettings();
  });
  node.addEventListener("change", commitSettings);
});
["terms-text", "transfer-terms", "game-terms", "tax-terms", "loan-terms"].forEach((id) => {
  const node = $(id);
  if (!node) return;
  node.addEventListener("input", queueSettings);
  node.addEventListener("change", commitSettings);
});
let tapPress = null;
document.addEventListener("pointerdown", (event) => {
  unlockAppSounds();
  const node = event.target && event.target.closest ? event.target : event.target && event.target.parentElement;
  const hit = node && node.closest ? node.closest("button, .settings-row, .tabs button") : null;
  if (!hit || hit.disabled) {
    tapPress = null;
    return;
  }
  tapPress = { id: event.pointerId, x: event.clientX, y: event.clientY };
  buzz(36);
}, true);
document.addEventListener("pointerup", (event) => {
  if (!tapPress || event.pointerId !== tapPress.id) return;
  tapPress = null;
}, true);
document.addEventListener("pointercancel", () => {
  tapPress = null;
}, true);
function openArchive(id) {
  closeSessionSides();
  closeAssetSides();
  taxSheetId = "";
  taxReviewStep = 0;
  playOpenId = "";
  setSide("tax-sheet", false);
  setSide("play-sheet", false);
  // Use setSide so opening clears inert. Leaving inert on made Tax returns
  // look open while Back and every return card ignored taps.
  ["tax-archive", "earnings", "assets-archive", "gaming-archive", "spend-archive", "order-archive", "order-law"].forEach((name) => {
    setSide(name, name === id);
  });
  setSide("law-view", false);
  setSide("law-edit", false);
  paintFabs();
}
if ($("view-expenses")) $("view-expenses").addEventListener("click", () => {
  renderGovernment();
  openArchive("spend-archive");
});
if ($("view-assets")) $("view-assets").addEventListener("click", () => {
  renderGovernment();
  openArchive("assets-archive");
});
$("view-taxes").addEventListener("click", () => {
  renderGovernment();
  openArchive("tax-archive");
});
function closeGovSheets() {
  spendOpenId = "";
  closeAssetSides();
  ["spend-new", "spend-view", "order-new", "order-view", "order-law", "law-view", "law-edit", "asset-sheet"].forEach((id) => setSide(id, false));
  paintFabs();
}
if ($("gov-tab-dash")) $("gov-tab-dash").addEventListener("click", () => {
  buzz(12);
  govPane = "dash";
  closeGovSheets();
  renderGovernment();
  $("main").scrollTop = 0;
});
if ($("gov-tab-taxes")) $("gov-tab-taxes").addEventListener("click", () => {
  buzz(12);
  govPane = "taxes";
  closeGovSheets();
  renderGovernment();
  $("main").scrollTop = 0;
});
if ($("spend-add")) $("spend-add").addEventListener("click", () => openSpendForm());
if ($("spend-view-edit")) $("spend-view-edit").addEventListener("click", () => {
  if (spendOpenId) openSpendForm(spendOpenId);
});
if ($("spend-new-back")) $("spend-new-back").addEventListener("click", () => setSide("spend-new", false));
if ($("spend-confirm")) $("spend-confirm").addEventListener("click", confirmSpend);
if ($("spend-clear")) $("spend-clear").addEventListener("click", () => {
  spendInk = [];
  const pad = $("spend-pad");
  if (pad) drawSignature(pad, spendInk);
});
if ($("spend-amount")) $("spend-amount").addEventListener("input", () => placeGroupedCaret($("spend-amount")));
if ($("spend-hourly")) $("spend-hourly").addEventListener("input", () => {
  placeGroupedCaret($("spend-hourly"));
  paintSalaryPay();
});
if ($("spend-hours")) $("spend-hours").addEventListener("input", paintSalaryPay);
if ($("hide-automated")) {
  $("hide-automated").checked = hideAutomated;
  $("hide-automated").addEventListener("change", () => {
    hideAutomated = $("hide-automated").checked;
    localStorage.setItem("gizbit-hide-automated", hideAutomated ? "1" : "0");
    renderRequests();
    renderActivity();
  });
}
if ($("exchange-switch")) {
  const box = $("exchange-switch");
  let dragging = false;
  box.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-pane]");
    if (!button) return;
    setExchangePane(button.dataset.pane || "all");
  });
  box.addEventListener("pointerdown", (event) => {
    if (event.button && event.button !== 0) return;
    dragging = true;
    box.setPointerCapture?.(event.pointerId);
    setExchangePane(exchangePaneFromX(box, event.clientX));
  });
  box.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    setExchangePane(exchangePaneFromX(box, event.clientX));
  });
  const stopDrag = () => { dragging = false; };
  box.addEventListener("pointerup", stopDrag);
  box.addEventListener("pointercancel", stopDrag);
}
if ($("spend-archive-bin")) $("spend-archive-bin").addEventListener("click", () => {
  spendBin = !spendBin;
  renderSpendArchive();
});
if ($("spend-archive-back")) $("spend-archive-back").addEventListener("click", () => openArchive(""));
if ($("tax-bin")) $("tax-bin").addEventListener("click", () => {
  taxBin = !taxBin;
  renderGovernment();
});
if ($("assets-archive-back")) $("assets-archive-back").addEventListener("click", () => openArchive(""));
if ($("spend-view-back")) $("spend-view-back").addEventListener("click", () => {
  spendOpenId = "";
  setSide("spend-view", false);
});
if ($("gov-tab-assets")) $("gov-tab-assets").addEventListener("click", () => {
  buzz(12);
  govPane = "assets";
  closeGovSheets();
  renderGovernment();
  $("main").scrollTop = 0;
});
if ($("gov-tab-order")) $("gov-tab-order").addEventListener("click", () => {
  buzz(12);
  govPane = "order";
  closeGovSheets();
  renderGovernment();
  $("main").scrollTop = 0;
});
if ($("order-add")) $("order-add").addEventListener("click", openOrderForm);
if ($("order-new-back")) $("order-new-back").addEventListener("click", () => setSide("order-new", false));
if ($("order-charge-fine")) $("order-charge-fine").addEventListener("input", () => placeGroupedCaret($("order-charge-fine")));
if ($("order-add-charge")) $("order-add-charge").addEventListener("click", addOrderCharge);
if ($("order-photo-add")) $("order-photo-add").addEventListener("click", () => $("order-photos")?.click());
if ($("order-photos")) $("order-photos").addEventListener("change", (event) => {
  addOrderPhotos(event.target.files).finally(() => {
    event.target.value = "";
  });
});
if ($("order-confirm")) $("order-confirm").addEventListener("click", confirmOrder);
if ($("view-charges")) $("view-charges").addEventListener("click", () => {
  renderGovernment();
  openArchive("order-archive");
});
if ($("edit-order-law")) $("edit-order-law").addEventListener("click", () => {
  renderGovernment();
  openArchive("order-law");
});
if ($("order-archive-back")) $("order-archive-back").addEventListener("click", () => openArchive(""));
if ($("order-law-back")) $("order-law-back").addEventListener("click", () => openArchive(""));
if ($("order-view-back")) $("order-view-back").addEventListener("click", () => {
  orderOpenId = "";
  setSide("order-view", false);
});
if ($("order-view-edit")) $("order-view-edit").addEventListener("click", () => openOrderForm(orderOpenId));
if ($("order-save-charge")) $("order-save-charge").addEventListener("click", addOrderCharge);
if ($("law-add")) $("law-add").addEventListener("click", () => openLawEdit(""));
if ($("law-add-degree")) $("law-add-degree").addEventListener("click", () => {
  lawDraftDegrees = readLawDegreeDraft().map((row) => ({
    id: row.id,
    name: row.name,
    note: row.note,
    fine: row.fineRaw === "" || row.fineRaw === "0" ? "0" : (parseAmount(row.fineRaw) || "0"),
    minutes: /^\d+$/.test(row.minutesRaw) ? Number(row.minutesRaw) : 0,
  }));
  if (lawDraftDegrees.length >= 12) return;
  lawDraftDegrees.push(blankLawDegree());
  renderLawDegreeForm();
});
if ($("law-view-back")) $("law-view-back").addEventListener("click", () => {
  lawOpenId = "";
  setSide("law-view", false);
  paintFabs();
});
if ($("law-view-edit")) $("law-view-edit").addEventListener("click", () => openLawEdit(lawOpenId));
if ($("law-edit-back")) $("law-edit-back").addEventListener("click", () => {
  const reopen = lawOpenId;
  setSide("law-edit", false);
  if (reopen) openLawView(reopen);
  else paintFabs();
});
if ($("order-archive-bin")) $("order-archive-bin").addEventListener("click", () => {
  orderBin = !orderBin;
  renderOrderArchive();
});
if ($("order-law-bin")) $("order-law-bin").addEventListener("click", () => {
  lawBin = !lawBin;
  renderLawBook();
});
if ($("law-save")) $("law-save").addEventListener("click", saveLaw);
if ($("order-comp-amount")) $("order-comp-amount").addEventListener("input", () => placeGroupedCaret($("order-comp-amount")));
if ($("order-comp-add")) $("order-comp-add").addEventListener("click", addOrderCompPay);
$("tax-archive-back").addEventListener("click", () => openArchive(""));
$("tax-sheet-back").addEventListener("click", () => {
  if (taxReviewStep) {
    if (reviewBackup) {
      const index = taxes.findIndex((entry) => entry.id === reviewBackup.id);
      if (index >= 0) taxes[index] = reviewBackup;
      saveTaxes();
    }
    reviewBackup = null;
    taxReviewStep = 0;
    taxEditing = false;
    taxSheetId = "";
    setSide("tax-sheet", false);
    renderGovernment();
    return;
  }
  if (taxEditing && !commitTaxEdit()) return;
  taxEditing = false;
  taxSheetId = "";
  setSide("tax-sheet", false);
});
$("tax-sheet-edit").addEventListener("click", () => {
  if (!taxSheetId) return;
  const item = taxes.find((entry) => entry.id === taxSheetId);
  if (item && isCasinoFiledTax(item)) return;
  if (taxEditing) {
    if (!commitTaxEdit()) return;
    taxEditing = false;
  } else {
    taxEditing = true;
  }
  const button = $("tax-sheet-edit");
  button.classList.toggle("is-on", taxEditing);
  button.setAttribute("aria-pressed", taxEditing ? "true" : "false");
  const msg = $("tax-sheet-msg");
  if (msg && taxEditing) msg.textContent = "";
  fillTaxSheet();
});
$("tax-sheet-sign").addEventListener("click", () => {
  const item = taxes.find((entry) => entry.id === taxSheetId);
  if (item) showSignature(item);
});
$("earnings-back").addEventListener("click", () => openArchive(""));
$("gaming-tax-back").addEventListener("click", () => setSide("gaming-tax-sheet", false));
$("resort-profit").addEventListener("click", openResortPie);
$("resort-pie-back").addEventListener("click", () => setSide("resort-pie", false));
$("gaming-bin").addEventListener("click", () => {
  gamingBin = !gamingBin;
  $("gaming-bin").classList.toggle("is-on", gamingBin);
  $("gaming-bin").setAttribute("aria-pressed", gamingBin ? "true" : "false");
  renderGaming();
});
if ($("session-trash")) $("session-trash").addEventListener("click", () => {
  showSessionTrash = !showSessionTrash;
  paintSessions();
});
$("play-back").addEventListener("click", () => {
  playOpenId = "";
  playEdit = false;
  setSide("play-sheet", false);
});
if ($("play-edit")) $("play-edit").addEventListener("click", () => {
  if (!playOpenId) return;
  playEdit = !playEdit;
  fillPlaySheet(playOpenId);
});
$("tax-review-next").addEventListener("click", taxReviewNext);
$("tax-review-approve-sign").addEventListener("click", () => {
  taxReviewStep = 5;
  fillTaxSheet();
});
$("tax-review-done").addEventListener("click", finishReview);
$("tax-review-clear").addEventListener("click", () => {
  reviewInk = [];
  const pad = $("tax-review-pad");
  if (pad) drawSignature(pad, reviewInk);
});
bindReviewPad();
bindSpendPad();
bindSignPad($("tax-account-sign"), taxAccountInk, () => drawSignature($("tax-account-sign"), taxAccountInk));
bindSignPad($("gaming-account-sign"), gamingAccountInk, () => drawSignature($("gaming-account-sign"), gamingAccountInk));
$("tax-account-sign")?.addEventListener("pointerup", saveRoleSigns);
$("gaming-account-sign")?.addEventListener("pointerup", saveRoleSigns);
$("tax-account-sign")?.addEventListener("pointercancel", saveRoleSigns);
$("gaming-account-sign")?.addEventListener("pointercancel", saveRoleSigns);
if ($("tax-account-sign-clear")) $("tax-account-sign-clear").addEventListener("click", () => {
  taxAccountInk.splice(0, taxAccountInk.length);
  drawSignature($("tax-account-sign"), taxAccountInk);
  saveRoleSigns();
});
if ($("gaming-account-sign-clear")) $("gaming-account-sign-clear").addEventListener("click", () => {
  gamingAccountInk.splice(0, gamingAccountInk.length);
  drawSignature($("gaming-account-sign"), gamingAccountInk);
  saveRoleSigns();
});
bindSignPad($("asset-luke-pad"), assetLukeInk, () => drawSignature($("asset-luke-pad"), assetLukeInk));
bindSignPad($("asset-buyer-pad"), assetBuyerInk, () => drawSignature($("asset-buyer-pad"), assetBuyerInk));
bindSignPad($("asset-auction-luke-pad"), auctionLukeInk, () => drawSignature($("asset-auction-luke-pad"), auctionLukeInk));
bindSignPad($("asset-auction-buyer-pad"), auctionBuyerInk, () => drawSignature($("asset-auction-buyer-pad"), auctionBuyerInk));
$("list-asset").addEventListener("click", () => {
  $("asset-error").textContent = "";
  $("asset-form").reset();
  assetPhotos = [];
  renderAssetPhotoList("asset-photo-list", assetPhotos, true, "asset");
  closeAssetSides();
  setSide("asset-sheet", true);
  $("asset-name").focus();
});
if ($("asset-photo-add")) $("asset-photo-add").addEventListener("click", () => $("asset-photos")?.click());
if ($("asset-photos")) $("asset-photos").addEventListener("change", (event) => {
  addAssetPhotos(event.target.files, "asset");
  event.target.value = "";
});
if ($("asset-edit-photo-add")) $("asset-edit-photo-add").addEventListener("click", () => $("asset-edit-photos")?.click());
if ($("asset-edit-photos")) $("asset-edit-photos").addEventListener("change", (event) => {
  addAssetPhotos(event.target.files, "asset-edit");
  event.target.value = "";
});
if ($("asset-detail-back")) $("asset-detail-back").addEventListener("click", () => {
  assetEdit = false;
  setSide("asset-detail", false);
});
if ($("asset-edit")) $("asset-edit").addEventListener("click", () => {
  if (!assetDetailId) return;
  assetEdit = !assetEdit;
  openAssetDetail(assetDetailId);
});
if ($("asset-edit-form")) $("asset-edit-form").addEventListener("submit", saveAssetEdit);
if ($("asset-edit-price")) $("asset-edit-price").addEventListener("input", () => placeGroupedCaret($("asset-edit-price")));
if ($("assets-archive-bin")) $("assets-archive-bin").addEventListener("click", () => {
  assetBin = !assetBin;
  renderAssetsArchive();
});
if ($("account-trash")) $("account-trash").addEventListener("click", () => {
  showAccountTrash = !showAccountTrash;
  renderRows();
});
if ($("asset-assign-go")) $("asset-assign-go").addEventListener("click", openAssetAssignForm);
if ($("asset-assign-choice-back")) $("asset-assign-choice-back").addEventListener("click", () => setSide("asset-assign-choice", false));
if ($("asset-assign-account")) $("asset-assign-account").addEventListener("click", openAssetAssignForm);
if ($("asset-assign-back")) $("asset-assign-back").addEventListener("click", () => setSide("asset-assign", false));
if ($("asset-assign-confirm")) $("asset-assign-confirm").addEventListener("click", confirmAssetAssign);
if ($("asset-transfer-go")) $("asset-transfer-go").addEventListener("click", openAssetTransfer);
if ($("asset-transfer-back")) $("asset-transfer-back").addEventListener("click", () => setSide("asset-transfer", false));
if ($("asset-transfer-confirm")) $("asset-transfer-confirm").addEventListener("click", confirmAssetTransfer);
bindSignPad($("asset-transfer-from-pad"), assetTransferFromInk, () => drawSignature($("asset-transfer-from-pad"), assetTransferFromInk));
bindSignPad($("asset-transfer-to-pad"), assetTransferToInk, () => drawSignature($("asset-transfer-to-pad"), assetTransferToInk));
if ($("asset-transfer-from-clear")) $("asset-transfer-from-clear").addEventListener("click", () => {
  assetTransferFromInk.splice(0, assetTransferFromInk.length);
  drawSignature($("asset-transfer-from-pad"), assetTransferFromInk);
});
if ($("asset-transfer-to-clear")) $("asset-transfer-to-clear").addEventListener("click", () => {
  assetTransferToInk.splice(0, assetTransferToInk.length);
  drawSignature($("asset-transfer-to-pad"), assetTransferToInk);
});
if ($("asset-luke-clear")) $("asset-luke-clear").addEventListener("click", () => {
  assetLukeInk.splice(0, assetLukeInk.length);
  drawSignature($("asset-luke-pad"), assetLukeInk);
});
if ($("asset-buyer-clear")) $("asset-buyer-clear").addEventListener("click", () => {
  assetBuyerInk.splice(0, assetBuyerInk.length);
  drawSignature($("asset-buyer-pad"), assetBuyerInk);
});
if ($("asset-auction-back")) $("asset-auction-back").addEventListener("click", () => {
  stopAuctionTimer();
  setSide("asset-auction", false);
});
if ($("asset-auction-begin")) $("asset-auction-begin").addEventListener("click", startAssetAuction);
if ($("asset-auction-bid")) $("asset-auction-bid").addEventListener("click", raiseAuctionBid);
if ($("asset-auction-sign-back")) $("asset-auction-sign-back").addEventListener("click", () => setSide("asset-auction-sign", false));
if ($("asset-auction-luke-clear")) $("asset-auction-luke-clear").addEventListener("click", () => {
  auctionLukeInk.splice(0, auctionLukeInk.length);
  drawSignature($("asset-auction-luke-pad"), auctionLukeInk);
});
if ($("asset-auction-buyer-clear")) $("asset-auction-buyer-clear").addEventListener("click", () => {
  auctionBuyerInk.splice(0, auctionBuyerInk.length);
  drawSignature($("asset-auction-buyer-pad"), auctionBuyerInk);
});
if ($("asset-auction-confirm")) $("asset-auction-confirm").addEventListener("click", confirmAuctionAward);
$("asset-cancel").addEventListener("click", () => {
  setSide("asset-sheet", false);
});
$("asset-form").addEventListener("submit", listAsset);
$("asset-buy-close").addEventListener("click", closeAssetBuy);
$("asset-buy-confirm").addEventListener("click", confirmAssetBuy);
$("asset-buy-deny").addEventListener("click", denyAssetBuy);
$("asset-buy").addEventListener("click", (event) => {
  if (event.target === $("asset-buy")) closeAssetBuy();
});
$("start-session").addEventListener("click", openAttendance);
$("attend-back").addEventListener("click", () => setSide("session-attend", false));
$("attend-start").addEventListener("click", startSession);
$("session-back").addEventListener("click", closeSessionSides);
if ($("session-close")) $("session-close").addEventListener("click", closeSessionSides);
if ($("session-exchanges-go")) $("session-exchanges-go").addEventListener("click", openSessionExchanges);
$("session-books-go").addEventListener("click", openSessionBooks);
$("books-back").addEventListener("click", () => setSide("session-books", false));
$("end-session").addEventListener("click", openEndSessionSheet);
if ($("end-now")) $("end-now").addEventListener("click", endSession);
if ($("end-session-cancel")) $("end-session-cancel").addEventListener("click", closeEndSessionSheet);
if ($("end-earlier-open")) $("end-earlier-open").addEventListener("click", () => {
  const box = $("end-earlier-box");
  if (box) box.hidden = !box.hidden;
  const err = $("end-session-error");
  if (err) err.textContent = "";
});
if ($("end-earlier-go")) $("end-earlier-go").addEventListener("click", endSessionEarlier);
if ($("end-session-sheet")) $("end-session-sheet").addEventListener("click", (event) => {
  if (event.target === $("end-session-sheet")) closeEndSessionSheet();
});
$("session-edit").addEventListener("click", () => {
  const record = viewingSession ? sessionById(viewingSession) : null;
  if (!record) return;
  sessionPlaceEdit = !sessionPlaceEdit;
  fillSessionFacts(record);
  if (sessionPlaceEdit) $("session-place-edit")?.focus();
});
if ($("session-place-edit")) {
  $("session-place-edit").addEventListener("change", saveSessionPlace);
  $("session-place-edit").addEventListener("blur", saveSessionPlace);
}
function saveSessionPlace() {
  const record = viewingSession ? sessionById(viewingSession) : null;
  const input = $("session-place-edit");
  if (!record || !input) return;
  const place = String(input.value || "").trim().slice(0, 40);
  const stored = sessionSource(record.id);
  if (!stored) return;
  stored.place = place;
  if (sessionLive && sessionLive.id === record.id) saveSession();
  else saveSessions();
  const location = $("session-location");
  if (location) location.textContent = place || state.settings.defaultPlace || "Not set";
}
function openRoster() {
  const record = viewingSession ? sessionById(viewingSession) : null;
  if (!record) return;
  rosterEdit = false;
  fillRoster(record);
  setSide("session-roster", true);
}
$("show-present").addEventListener("click", () => openRoster());
$("roster-back").addEventListener("click", () => {
  rosterEdit = false;
  setSide("session-roster", false);
});
if ($("roster-edit")) $("roster-edit").addEventListener("click", () => {
  const record = viewingSession ? sessionById(viewingSession) : null;
  if (!record || !sessionLive || sessionLive.id !== record.id) return;
  rosterEdit = !rosterEdit;
  fillRoster(record);
});
$("session-menu").addEventListener("click", (event) => {
  if (event.target === $("session-menu")) closeSessionMenu();
});
$("session-menu-edit").addEventListener("click", () => {
  const id = menuSessionId;
  closeSessionMenu();
  openSessionView(id);
  sessionPlaceEdit = true;
  const record = sessionById(id);
  if (record) fillSessionFacts(record);
});
$("session-menu-delete").addEventListener("click", () => {
  const id = menuSessionId;
  closeSessionMenu();
  deleteSession(id);
});
bindSessionMenu();
if ($("contracts-back")) $("contracts-back").addEventListener("click", () => setSide("contracts-page", false));
if ($("contract-make")) $("contract-make").addEventListener("click", makeContract);
if ($("contract-amount")) $("contract-amount").addEventListener("input", () => placeGroupedCaret($("contract-amount")));
function paintLock() {
  const button = $("lock-go");
  if (button) {
    button.classList.toggle("is-locked", terminalLocked);
    button.setAttribute("aria-label", "Terminal locks");
    const text = $("lock-label");
    if (text) text.textContent = "Terminal locks";
  }
  const phone = $("lock-phone");
  if (phone) phone.textContent = terminalLocked ? "Unlock entire phone" : "Lock entire phone";
}

function lockedAccountIds() {
  return Array.isArray(state.settings.lockedAccounts) ? state.settings.lockedAccounts : [];
}

function fillLockRows() {
  const box = $("lock-rows");
  if (!box) return;
  box.replaceChildren();
  const locked = new Set(lockedAccountIds());
  const ranked = state.accounts.slice().sort((a, b) => a.name.localeCompare(b.name));
  ranked.forEach((account) => {
    if (isClosedAccount(account)) return;
    const row = document.createElement("div");
    row.className = "lock-row";
    const name = document.createElement("span");
    name.className = "acct-name";
    paintAccountName(name, account, "", false);
    const toggle = document.createElement("button");
    toggle.type = "button";
    const on = locked.has(account.id);
    toggle.classList.toggle("is-locked", on);
    toggle.classList.add("icon-lock");
    toggle.setAttribute("aria-label", on ? `Unlock ${account.name}` : `Lock ${account.name}`);
    toggle.innerHTML = lockIcon(on);
    toggle.addEventListener("click", () => setAccountLock(account.id, !on));
    row.append(name, toggle);
    box.append(row);
  });
}

function lockPayload(locked) {
  return {
    v: 1,
    kind: "lock",
    locked: Boolean(locked),
    lockedAccounts: lockedAccountIds(),
    lockedDevices: state.settings.lockedDevices || [],
    ts: Date.now(),
  };
}

function publishLockState() {
  return publish(terminalLocked ? "Terminal locked" : "Terminal unlocked", lockPayload(terminalLocked), true).catch(() => {});
}

function setPhoneLock(next) {
  const previous = terminalLocked;
  terminalLocked = next;
  localStorage.setItem(TERM_LOCK, next ? "1" : "0");
  playVaultLock(next);
  paintLock();
  publish(next ? "Terminal locked" : "Terminal unlocked", lockPayload(next), true).catch(() => {
    terminalLocked = previous;
    localStorage.setItem(TERM_LOCK, previous ? "1" : "0");
    paintLock();
    toast("The terminal could not be reached.");
  });
}

function setAccountLock(id, on) {
  const next = new Set(lockedAccountIds());
  if (on) next.add(id);
  else next.delete(id);
  state.settings.lockedAccounts = [...next];
  saveAccounts();
  fillLockRows();
  publishLockState();
}

const CALL_ICE = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
let callId = "";
let callPc = null;
let callStream = null;
let callOffer = "";
let callIce = [];

function stopRingtone() {
  const audio = $("ringtone");
  if (!audio) return;
  audio.pause();
  audio.currentTime = 0;
}

function playRingtone() {
  const audio = $("ringtone");
  if (!audio) return;
  audio.muted = false;
  audio.volume = 1;
  audio.loop = true;
  audio.currentTime = 0;
  const played = audio.play();
  if (played && typeof played.catch === "function") played.catch(() => {});
}

function showCall(which) {
  const incoming = $("call-incoming");
  const live = $("call-live");
  if (incoming) incoming.hidden = which !== "incoming";
  if (live) live.hidden = which !== "live";
}

function closeCallMedia() {
  if (callPc) callPc.close();
  callPc = null;
  if (callStream) callStream.getTracks().forEach((track) => track.stop());
  callStream = null;
  callIce = [];
  const remote = $("call-remote");
  if (remote) remote.srcObject = null;
}

function endNetworkCall(tell) {
  const id = callId;
  stopRingtone();
  closeCallMedia();
  showCall("");
  callId = "";
  callOffer = "";
  if (tell && id) {
    publish("Call ended", { v: 1, kind: "call", from: "network", phase: "hangup", id, ts: Date.now() }).catch(() => {});
  }
}

async function flushCallIce() {
  if (!callPc || !callPc.remoteDescription) return;
  const queued = callIce.splice(0);
  for (const candidate of queued) {
    try {
      await callPc.addIceCandidate(candidate);
    } catch {
      /* A late candidate can be ignored. */
    }
  }
}

async function openCallMedia() {
  if (callPc) return callPc;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  callStream = stream;
  callPc = new RTCPeerConnection(CALL_ICE);
  stream.getTracks().forEach((track) => callPc.addTrack(track, stream));
  callPc.ontrack = (event) => {
    const remote = $("call-remote");
    if (!remote) return;
    remote.srcObject = event.streams[0];
    remote.play().catch(() => {});
  };
  callPc.onicecandidate = (event) => {
    if (!event.candidate || !callId) return;
    publish("Call", {
      v: 1,
      kind: "call",
      from: "network",
      phase: "ice",
      id: callId,
      candidate: event.candidate.toJSON(),
      ts: Date.now(),
    }).catch(() => {});
  };
  return callPc;
}

async function answerCall() {
  if (!callId || !callOffer) return;
  stopRingtone();
  try {
    const pc = await openCallMedia();
    await pc.setRemoteDescription({ type: "offer", sdp: callOffer });
    await flushCallIce();
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await publish("Call answered", {
      v: 1,
      kind: "call",
      from: "network",
      phase: "answer",
      id: callId,
      sdp: answer.sdp,
      ts: Date.now(),
    });
    showCall("live");
  } catch {
    endNetworkCall(true);
    toast("Couldn't answer the call.");
  }
}

function takeCall(body) {
  if (!body || body.from !== "terminal" || typeof body.id !== "string") return;
  if (body.phase === "offer") {
    if (!body.sdp || !remember(`call-offer:${body.id}`)) return;
    if (callId && callId !== body.id) {
      publish("Call declined", { v: 1, kind: "call", from: "network", phase: "decline", id: body.id, ts: Date.now() }).catch(() => {});
      return;
    }
    callId = body.id;
    callOffer = body.sdp;
    showCall("incoming");
    playRingtone();
    return;
  }
  if (body.id !== callId) return;
  if (body.phase === "hangup") {
    endNetworkCall(false);
    return;
  }
  if (body.phase === "ice" && body.candidate) {
    callIce.push(body.candidate);
    flushCallIce();
  }
}

if ($("lock-go")) $("lock-go").addEventListener("click", () => {
  openSetting("set-lock");
  paintLock();
  fillLockRows();
});
if ($("lock-phone")) $("lock-phone").addEventListener("click", () => setPhoneLock(!terminalLocked));
$("tax-collected").addEventListener("click", () => openTaxSplit("total"));
$("tax-split-back").addEventListener("click", () => setSide("tax-split", false));
if ($("gov-funds")) $("gov-funds").addEventListener("click", openFundsSplit);
if ($("funds-split-back")) $("funds-split-back").addEventListener("click", () => setSide("funds-split", false));
if ($("open-notes")) $("open-notes").addEventListener("click", openNotes);
if ($("notes-back")) $("notes-back").addEventListener("click", () => setSide("notes-page", false));
if ($("account-page-back")) $("account-page-back").addEventListener("click", () => {
  viewingAccountId = "";
  setSide("account-page", false);
});
if ($("account-view-pass")) $("account-view-pass").addEventListener("click", () => {
  if (viewingAccountId) openPassword(viewingAccountId);
});
if ($("account-print")) $("account-print").addEventListener("click", openAccountStatement);
if ($("asset-print-go")) $("asset-print-go").addEventListener("click", printAssetCertificate);
if ($("asset-switch")) $("asset-switch").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || !button.dataset.pane) return;
  assetPane = button.dataset.pane;
  renderAssetsArchive();
});
if ($("exchange-print-go")) $("exchange-print-go").addEventListener("click", printExchanges);
window.addEventListener("afterprint", () => {
  document.body.classList.remove("print-statement");
  document.body.classList.remove("print-exchanges");
  document.body.classList.remove("print-taxes");
  document.body.classList.remove("print-asset");
  setTaxPrintPageRule(false);
  const sheet = $("account-statement");
  if (sheet) sheet.hidden = true;
  const exchanges = $("exchange-print");
  if (exchanges) exchanges.hidden = true;
  const taxesPrint = $("tax-print");
  if (taxesPrint) taxesPrint.hidden = true;
  const assetPrint = $("asset-print");
  if (assetPrint) assetPrint.hidden = true;
});
if ($("notes-bin")) $("notes-bin").addEventListener("click", () => {
  notesBin = !notesBin;
  renderNotes();
});
if ($("tax-tab-income")) $("tax-tab-income").addEventListener("click", () => {
  taxPane = "income";
  renderGovernment();
});
if ($("tax-tab-gaming")) $("tax-tab-gaming").addEventListener("click", () => {
  taxPane = "gaming";
  renderGovernment();
});
if ($("hide-auto-taxes")) $("hide-auto-taxes").addEventListener("change", () => {
  hideAutoTaxes = Boolean($("hide-auto-taxes").checked);
  renderGovernment();
});
if ($("dealer-pick-close")) $("dealer-pick-close").addEventListener("click", () => {
  $("dealer-pick").hidden = true;
});
if ($("dealer-pick")) $("dealer-pick").addEventListener("click", (event) => {
  if (event.target === $("dealer-pick")) $("dealer-pick").hidden = true;
});
if ($("loan-formula")) $("loan-formula").addEventListener("click", saveLoanFormula);
if ($("loan-add")) $("loan-add").addEventListener("click", () => {
  const box = $("loan-bands");
  const row = document.createElement("div");
  row.className = "loan-band";
  ["min", "max", "rate", "count"].forEach((key) => {
    const input = document.createElement("input");
    input.dataset.band = key;
    input.inputMode = "numeric";
    input.autocomplete = "off";
    if (key === "min" || key === "max") input.addEventListener("input", () => placeGroupedCaret(input));
    row.append(input);
  });
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn slim";
  remove.textContent = "Remove";
  remove.addEventListener("click", () => row.remove());
  row.append(remove);
  box.append(row);
});
$("asset-price").addEventListener("input", () => placeGroupedCaret($("asset-price")));
if ($("filter-min")) $("filter-min").addEventListener("input", () => placeGroupedCaret($("filter-min")));
if ($("filter-max")) $("filter-max").addEventListener("input", () => placeGroupedCaret($("filter-max")));
function paintExchangeTrash() {
  const button = $("exchange-trash");
  if (!button) return;
  button.classList.toggle("is-on", showExchangeTrash);
  button.setAttribute("aria-pressed", showExchangeTrash ? "true" : "false");
  document.body.classList.toggle("show-exchange-trash", showExchangeTrash);
}

$("exchange-trash").addEventListener("click", () => {
  showExchangeTrash = !showExchangeTrash;
  paintExchangeTrash();
  renderActivity();
  if (viewingSession && $("session-view").classList.contains("is-open")) fillSessionView(viewingSession);
});
  // Async functions declared inside this block stay hidden from the rest of the app.
  window.publishTaxSnapshot = publishTaxSnapshot;
  window.runFullSync = runFullSync;
  window.publishLockState = publishLockState;
  window.setPhoneLock = setPhoneLock;
  window.flushCallIce = flushCallIce;
  window.openCallMedia = openCallMedia;
  window.answerCall = answerCall;
  document.addEventListener("input", queuePlace);
  document.addEventListener("change", queuePlace);
  window.addEventListener("pagehide", savePlace);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") savePlace();
  });
} catch (err) {
  console.error(err);
}

setInterval(() => {
  paintSessionClock();
}, 1000);

try {
  bindViewport();
  sealClosedLayers();
  bindFieldKeys();
  bindSpendScroll();
  watchLayers();
  const appRoot = document.querySelector(".app");
  if (appRoot) {
    appRoot.addEventListener("scroll", () => {
      if (appRoot.scrollLeft) appRoot.scrollLeft = 0;
    }, { passive: true });
  }
  window.addEventListener("scroll", pinAppScroll, { passive: true });
  const main = $("main");
  if (main) stopOverscroll(main);
  const sheetCard = document.querySelector(".sheet-card");
  if (sheetCard) stopOverscroll(sheetCard);
  const assetBody = document.querySelector("#asset-detail .archive-body");
  if (assetBody) stopOverscroll(assetBody);
  lockGestures();
  setupInstall();
  fillSettings();
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".picker, .picker-menu")) closePickers();
  });
  document.addEventListener("scroll", (event) => {
    if (event.target instanceof Element && event.target.closest(".picker-menu")) return;
    closePickers();
  }, true);
  bindBalanceColumn();
  ["gizbit-network-name", "gizbit-network-pair", "gizbit-phones", "gizbit-network-device"].forEach((key) => localStorage.removeItem(key));
  const versionNode = $("app-version");
  if (versionNode) versionNode.textContent = VERSION;
  paintLock();
  absorbStoredSigns();
  ["network-gov-funds.png", "network-gov-tax.png", "network-gov-safe.png", "network-gov-law.png"].forEach((src) => {
    const img = new Image();
    img.src = src;
    if (img.decode) img.decode().catch(() => {});
  });
  applyColorMode();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (colorModeChoice(state.settings.colorMode) === "system") applyColorMode("system");
  });
  render();
  showTab("balances");
  restorePlace();
  maybeOpenLinked();
  foldAccountPasswords().catch(() => {});
} catch (err) {
  console.error(err);
  try { render(); } catch { /* Keep going so restore can still run. */ }
  try { showTab("balances"); } catch { /* Inline tabs still work. */ }
}

window.__gizbitAppReady = true;
try { sessionStorage.removeItem("gizbit-shell-retry"); } catch { /* Private mode may block sessionStorage. */ }
{
  const stuck = $("phone-stuck");
  if (stuck) stuck.hidden = true;
}

function versionParts(value) {
  return String(value || "").split(".").map((part) => Number(part) || 0);
}

function versionIsNewer(next, current) {
  const a = versionParts(next);
  const b = versionParts(current);
  const len = Math.max(a.length, b.length);
  for (let index = 0; index < len; index += 1) {
    if ((a[index] || 0) > (b[index] || 0)) return true;
    if ((a[index] || 0) < (b[index] || 0)) return false;
  }
  return false;
}

function reloadFreshShell() {
  const url = new URL("./", location.href);
  url.searchParams.set("fresh", String(Date.now()));
  location.replace(url.href);
}

function refreshAppShell() {
  // Snapshot balances first, then clear Cache API + SW only — never wipe localStorage/IndexedDB data.
  mirrorData();
  const snapshot = saveVaultSnapshot();
  const wipeCaches = ("caches" in window)
    ? caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
    : Promise.resolve();
  const dropWorkers = ("serviceWorker" in navigator)
    ? navigator.serviceWorker.getRegistrations().then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
    : Promise.resolve();
  return snapshot.then(() => Promise.all([wipeCaches, dropWorkers])).then(() => Promise.all(
    ["./", "./network.html", "./network.js", "./network-features.js", "./network.css", "./network-sw.js", "./network-link.js"].map((url) => fetch(url, { cache: "reload" }).catch(() => null))
  )).catch(() => {});
}

function bindShellUpdates() {
  if (!("serviceWorker" in navigator)) return;
  let hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  const reloadOnce = () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  };
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // First control after install should not bounce; later swaps mean a new release is ready.
    if (!hadController) {
      hadController = true;
      return;
    }
    reloadOnce();
  });
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type !== "open-request") return;
    showTab("moves");
    if (assetBuys.some((item) => item.id === event.data.id && item.status === "pending")) openAssetBuy(event.data.id);
    else openDecision(event.data.id);
  });
  const checkUpdate = () => {
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      reg.update().catch(() => {});
      if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
    }).catch(() => {});
  };
  const pullFreshShell = () => {
    fetch("./network.js", { cache: "no-store" }).then((res) => (res.ok ? res.text() : "")).then((text) => {
      const match = /const VERSION = "([^"]+)"/.exec(text || "");
      if (!match || !match[1] || !versionIsNewer(match[1], VERSION)) return;
      try {
        if (sessionStorage.getItem("gizbit-shell-pull") === match[1]) return;
        sessionStorage.setItem("gizbit-shell-pull", match[1]);
      } catch { /* A blocked store still allows one refresh. */ }
      refreshAppShell().finally(() => reloadFreshShell());
    }).catch(() => {});
  };
  navigator.serviceWorker.register("./network-sw.js", { updateViaCache: "none" })
    .then(() => checkUpdate())
    .catch(() => {});
  pullFreshShell();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkUpdate();
      pullFreshShell();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      checkUpdate();
      pullFreshShell();
    }
  });
}

bindShellUpdates();
if ($("repair-phone")) {
  $("repair-phone").addEventListener("click", () => {
    refreshAppShell().finally(() => reloadFreshShell());
  });
}
if ($("backup-export")) {
  $("backup-export").addEventListener("click", () => {
    buzz(12);
    downloadBackupFile();
  });
}
if ($("backup-import")) {
  $("backup-import").addEventListener("click", () => {
    buzz(12);
    const input = $("backup-file");
    if (input) input.click();
  });
}
if ($("backup-file")) {
  $("backup-file").addEventListener("change", () => {
    const input = $("backup-file");
    const file = input && input.files && input.files[0];
    importBackupFile(file).finally(() => {
      if (input) input.value = "";
    });
  });
}


const DEVICE_SEEN = "gizbit-device-seen";
const DEVICE_NAMES = "gizbit-device-names";
let deviceWatchOn = false;

function loadDeviceMap(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "{}");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function saveDeviceMap(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function noteDevice(id, appName, accountId) {
  if (!/^[a-z0-9]{16}$/.test(id || "")) return;
  const kicked = state.settings.kickedDevices || [];
  if (kicked.includes(id) && !(pairInvite && pairInvite.exp > Date.now())) return;
  if (kicked.includes(id)) {
    state.settings.kickedDevices = kicked.filter((item) => item !== id);
    saveAccounts();
  }
  const seen = loadDeviceMap(DEVICE_SEEN);
  const account = state.accounts.find((item) => item.id === accountId);
  const loggedOut = accountId === "";
  seen[id] = {
    t: Date.now(),
    app: String(appName || seen[id]?.app || "Terminal").slice(0, 24),
    accountId: loggedOut ? "" : (account ? account.id : (seen[id]?.accountId || "")),
    accountName: loggedOut ? "" : (account ? account.name : (seen[id]?.accountName || "")),
  };
  saveDeviceMap(DEVICE_SEEN, seen);
  if ($("set-connections") && $("set-connections").classList.contains("is-open")) fillDeviceRows();
}

function startDeviceWatch() {
  if (deviceWatchOn || !cloud || !cloud.watchDevices) return;
  deviceWatchOn = true;
  cloud.watchDevices((rows) => {
    rows.forEach((row) => noteDevice(row.id, "Terminal", undefined));
  });
}

function deviceName(id, index) {
  const names = loadDeviceMap(DEVICE_NAMES);
  if (typeof names[id] === "string" && names[id].trim()) return names[id].trim();
  const seen = loadDeviceMap(DEVICE_SEEN);
  const app = seen[id]?.app || "Terminal";
  return `${app} ${index + 1}`;
}

function fillDeviceRows() {
  const box = $("device-rows");
  if (!box) return;
  box.replaceChildren();
  const kicked = new Set(state.settings.kickedDevices || []);
  const locked = new Set(state.settings.lockedDevices || []);
  const seen = loadDeviceMap(DEVICE_SEEN);
  const ids = Object.keys(seen).filter((id) => !kicked.has(id)).sort((a, b) => (seen[b].t || 0) - (seen[a].t || 0));
  if (!ids.length) {
    const empty = document.createElement("p");
    empty.className = "quiet";
    empty.textContent = cloudOn() ? "No Terminal has checked in yet. Tap + to show a pairing code." : "Pair a Terminal to see it here.";
    box.append(empty);
    return;
  }
  ids.forEach((id, index) => {
    const row = document.createElement("div");
    row.className = "device-row";
    const name = document.createElement("button");
    name.type = "button";
    name.className = "device-name";
    name.textContent = deviceName(id, index);
    name.addEventListener("click", () => {
      const next = window.prompt("Name this phone", deviceName(id, index));
      if (next == null) return;
      const names = loadDeviceMap(DEVICE_NAMES);
      names[id] = String(next).trim().slice(0, 32);
      saveDeviceMap(DEVICE_NAMES, names);
      fillDeviceRows();
    });
    const seenAt = Number(seen[id].t) || 0;
    const status = document.createElement("span");
    status.className = Date.now() - seenAt < 90000 ? "device-status is-on" : "device-status";
    status.textContent = seenAt ? `Last seen ${lastSeenText(seenAt)}` : "Last seen —";
    const login = document.createElement("span");
    login.className = "device-login";
    if (seen[id]?.accountName) paintPersonLine(login, personAccount(seen[id].accountId, seen[id].accountName), `Logged in as ${seen[id].accountName}`);
    else login.textContent = "Not logged in";
    const sync = document.createElement("button");
    sync.type = "button";
    sync.className = "device-sync";
    sync.textContent = "Sync";
    sync.addEventListener("click", () => {
      if (!state.accounts.length) {
        lastLedgerAsk = 0;
        askLedgerRestore();
        toast("Asking the terminal for accounts…");
        return;
      }
      runFullSync();
    });
    const on = locked.has(id) || terminalLocked;
    const lock = document.createElement("button");
    lock.type = "button";
    lock.className = on ? "icon-lock is-locked" : "icon-lock";
    lock.setAttribute("aria-label", on ? `Unlock ${deviceName(id, index)}` : `Lock ${deviceName(id, index)}`);
    lock.innerHTML = lockIcon(on);
    lock.addEventListener("click", () => setDeviceLock(id, !on));
    const drop = document.createElement("button");
    drop.type = "button";
    drop.className = "device-drop";
    drop.setAttribute("aria-label", `Remove ${deviceName(id, index)}`);
    drop.innerHTML = trashMarkup();
    drop.addEventListener("click", () => removeDevice(id));
    const meta = document.createElement("div");
    meta.className = "device-meta";
    meta.append(name, status, login);
    row.append(meta, sync, lock, drop);
    box.append(row);
  });
}

function setDeviceLock(id, on) {
  const next = new Set(state.settings.lockedDevices || []);
  if (on) next.add(id);
  else next.delete(id);
  state.settings.lockedDevices = [...next];
  saveAccounts();
  fillDeviceRows();
  publishLockState();
}

function removeDevice(id) {
  const names = loadDeviceMap(DEVICE_NAMES);
  const seen = loadDeviceMap(DEVICE_SEEN);
  const ids = Object.keys(seen);
  const label = deviceName(id, Math.max(0, ids.indexOf(id)));
  if (!window.confirm(`Remove ${label} from this Network?`)) return;
  const kicked = new Set(state.settings.kickedDevices || []);
  kicked.add(id);
  state.settings.kickedDevices = [...kicked];
  state.settings.lockedDevices = (state.settings.lockedDevices || []).filter((item) => item !== id);
  delete seen[id];
  saveDeviceMap(DEVICE_SEEN, seen);
  saveAccounts();
  if (cloud && cloud.dropDevice) cloud.dropDevice(id);
  publishLedger([]).catch(() => {});
  fillDeviceRows();
}

function fillBlockRows() {
  const box = $("block-rows");
  if (!box) return;
  box.replaceChildren();
  const blocked = new Set(state.settings.blockedMessages || []);
  state.accounts.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((account) => {
    const row = document.createElement("div");
    row.className = "lock-row";
    const name = document.createElement("span");
    name.className = "acct-name";
    paintAccountName(name, account);
    const toggle = document.createElement("button");
    toggle.type = "button";
    const on = blocked.has(account.id);
    toggle.className = on ? "icon-msg is-blocked" : "icon-msg";
    toggle.setAttribute("aria-label", on ? `Unblock messages from ${account.name}` : `Block messages from ${account.name}`);
    toggle.setAttribute("aria-pressed", on ? "true" : "false");
    toggle.innerHTML = messageIcon(on);
    toggle.addEventListener("click", () => {
      const next = new Set(state.settings.blockedMessages || []);
      if (on) next.delete(account.id);
      else next.add(account.id);
      state.settings.blockedMessages = [...next];
      saveAccounts();
      publishLedger([]).catch(() => {});
      fillBlockRows();
    });
    row.append(name, toggle);
    box.append(row);
  });
}

function paintSettingFabs() {
  const connections = $("set-connections") && $("set-connections").classList.contains("is-open");
  const backups = $("set-backups") && $("set-backups").classList.contains("is-open");
  const presets = $("set-presets") && $("set-presets").classList.contains("is-open");
  if ($("pair-add")) $("pair-add").hidden = !connections;
  if ($("backup-export")) $("backup-export").hidden = !backups;
  if ($("backup-import")) $("backup-import").hidden = !backups;
  if ($("preset-add")) $("preset-add").hidden = !presets;
}

// Pairing: this phone shows a short code once, the Terminal types it, and both move to the Firebase link.
let pairInvite = null;
let pairExpiry = 0;

function bindListSearch(id, key, paint) {
  const input = $(id);
  if (!input) return;
  const apply = () => {
    listSearch[key] = input.value || "";
    paint();
  };
  input.addEventListener("input", () => {
    apply();
    paintSearchClear(input);
  });
  input.addEventListener("search", () => {
    apply();
    paintSearchClear(input);
    if (!input.value) input.blur();
  });
  input.addEventListener("focus", () => paintSearchClear(input));
  input.addEventListener("blur", () => {
    window.setTimeout(() => paintSearchClear(input), 0);
  });
  const clear = input.closest(".pull-search")?.querySelector(".search-clear");
  if (clear) {
    clear.addEventListener("mousedown", (event) => event.preventDefault());
    clear.addEventListener("click", () => {
      input.value = "";
      apply();
      paintSearchClear(input);
      input.focus();
    });
  }
  paintSearchClear(input);
}

function bindPullSearch() {
  const roots = [$("main"), ...document.querySelectorAll(".archive-body, .side-page")];
  roots.forEach((root) => {
    if (!root) return;
    let startY = 0;
    let startTop = 0;
    const reveal = (host) => {
      const box = host && host.querySelector(".pull-search");
      if (box) box.classList.add("is-open");
    };
    root.addEventListener("touchstart", (event) => {
      startY = event.touches[0]?.clientY || 0;
      startTop = root.scrollTop || 0;
    }, { passive: true });
    root.addEventListener("touchend", (event) => {
      if (startTop > 8) return;
      const endY = event.changedTouches[0]?.clientY || 0;
      if (endY - startY < 42) return;
      reveal(event.target.closest(".page, .archive, .side-page") || document.querySelector(".page.is-active"));
    }, { passive: true });
    root.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch") return;
      startY = event.clientY || 0;
      startTop = root.scrollTop || 0;
    });
    root.addEventListener("pointerup", (event) => {
      if (event.pointerType === "touch") return;
      if (startTop > 8) return;
      if ((event.clientY || 0) - startY < 42) return;
      reveal(event.target.closest(".page, .archive, .side-page") || document.querySelector(".page.is-active"));
    });
  });
}

function openPhotoZoom(src) {
  const box = $("photo-zoom");
  const img = $("photo-zoom-img");
  if (!box || !img || !src) return;
  img.src = src;
  box.hidden = false;
}

function photoBytes() {
  let chars = 0;
  state.accounts.forEach((account) => { chars += String(account.photo || "").length; });
  assets.forEach((item) => { (item.photos || []).forEach((src) => { chars += String(src).length; }); });
  orders.forEach((item) => { (item.photos || []).forEach((src) => { chars += String(src).length; }); });
  return Math.round(chars * 0.75);
}

function appStorageBytes() {
  let chars = 0;
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index) || "";
      chars += key.length + String(localStorage.getItem(key) || "").length;
    }
  } catch { /* A blocked store still reports photo bytes. */ }
  try {
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index) || "";
      chars += key.length + String(sessionStorage.getItem(key) || "").length;
    }
  } catch { /* Session storage can be blocked. */ }
  return Math.max(photoBytes(), chars * 2);
}

async function measuredStorageBytes() {
  let bytes = appStorageBytes();
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      if (estimate && Number(estimate.usage) > 0) return Number(estimate.usage);
    }
  } catch { /* The browser may hide the storage estimate. */ }
  try {
    if (window.caches) {
      const names = await caches.keys();
      for (const name of names) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        for (const request of keys) {
          const response = await cache.match(request);
          if (!response) continue;
          const blob = await response.clone().blob();
          bytes += blob.size;
        }
      }
    }
  } catch { /* Cache sizes stay out of the total if the cache cannot be read. */ }
  return bytes;
}

function paintPhotoStorage() {
  const line = $("photo-storage");
  if (!line) return;
  const show = (bytes) => {
    const text = bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    line.textContent = `Total storage used: ${bytes ? text : "0 KB"}`;
  };
  show(appStorageBytes());
  measuredStorageBytes().then(show).catch(() => {});
}

function recompressDataUrl(src, edge, limit) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, edge / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
      canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(src); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let quality = 0.62;
      let data = canvas.toDataURL("image/jpeg", quality);
      while (data.length > limit && quality > 0.35) {
        quality -= 0.08;
        data = canvas.toDataURL("image/jpeg", quality);
      }
      resolve(data.length < src.length ? data : src);
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

async function compressOldPhotos() {
  let count = 0;
  for (const account of state.accounts) {
    if (!account.photo) continue;
    const next = cleanAccountPhoto(await recompressDataUrl(account.photo, ACCOUNT_PHOTO_EDGE, ACCOUNT_PHOTO_CHARS));
    if (next && next !== account.photo) { account.photo = next; count += 1; }
  }
  for (const item of assets.concat(orders)) {
    if (!Array.isArray(item.photos)) continue;
    const next = [];
    for (const src of item.photos) {
      const packed = await recompressDataUrl(src, 720, 120000);
      if (packed !== src) count += 1;
      next.push(packed);
    }
    item.photos = cleanOrderPhotos(next);
  }
  if (count) {
    saveAccounts();
    saveAssets();
    if (typeof saveOrders === "function") saveOrders();
  }
  return count;
}

let photoAccountId = "";

function askAccountPhoto(accountId) {
  const account = state.accounts.find((item) => item.id === accountId);
  if (!account || isGovernmentAccount(account)) return;
  photoAccountId = accountId;
  $("account-photo-file")?.click();
}

const photoCrop = {
  accountId: "",
  img: null,
  scale: 1,
  minScale: 1,
  x: 0,
  y: 0,
  pointers: new Map(),
  pinch: 0,
  drag: null,
};

function paintPhotoCrop() {
  const img = $("photo-crop-img");
  if (!img || !photoCrop.img) return;
  img.style.width = `${photoCrop.img.width}px`;
  img.style.height = `${photoCrop.img.height}px`;
  img.style.transform = `translate(-50%, -50%) translate(${photoCrop.x}px, ${photoCrop.y}px) scale(${photoCrop.scale})`;
  const zoom = $("photo-crop-zoom");
  if (zoom) zoom.value = String(photoCrop.scale / photoCrop.minScale);
}

function clampPhotoCrop() {
  const stage = $("photo-crop-stage");
  if (!stage || !photoCrop.img) return;
  const box = stage.getBoundingClientRect();
  const w = photoCrop.img.width * photoCrop.scale;
  const h = photoCrop.img.height * photoCrop.scale;
  const maxX = Math.max(0, (w - box.width) / 2);
  const maxY = Math.max(0, (h - box.height) / 2);
  photoCrop.x = Math.max(-maxX, Math.min(maxX, photoCrop.x));
  photoCrop.y = Math.max(-maxY, Math.min(maxY, photoCrop.y));
}

function setPhotoCropScale(next) {
  const stage = $("photo-crop-stage");
  if (!stage || !photoCrop.img) return;
  const box = stage.getBoundingClientRect();
  photoCrop.minScale = Math.max(box.width / photoCrop.img.width, box.height / photoCrop.img.height);
  photoCrop.scale = Math.max(photoCrop.minScale, Math.min(photoCrop.minScale * 3, next));
  clampPhotoCrop();
  paintPhotoCrop();
}

function closePhotoCrop() {
  const box = $("photo-crop");
  if (box) box.hidden = true;
  photoCrop.accountId = "";
  photoCrop.img = null;
  photoCrop.pointers.clear();
  photoCrop.drag = null;
}

function openPhotoCrop(src, accountId) {
  const box = $("photo-crop");
  const img = $("photo-crop-img");
  if (!box || !img || !src || !accountId) return;
  const picture = new Image();
  picture.onload = () => {
    photoCrop.accountId = accountId;
    photoCrop.img = picture;
    photoCrop.x = 0;
    photoCrop.y = 0;
    img.src = src;
    box.hidden = false;
    requestAnimationFrame(() => {
      setPhotoCropScale(0);
    });
  };
  picture.onerror = () => toast("That picture could not be saved.");
  picture.src = src;
}

function croppedAccountPhoto() {
  const stage = $("photo-crop-stage");
  if (!stage || !photoCrop.img) return "";
  const box = stage.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  canvas.width = ACCOUNT_PHOTO_EDGE;
  canvas.height = ACCOUNT_PHOTO_EDGE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const view = ACCOUNT_PHOTO_EDGE / box.width;
  const drawW = photoCrop.img.width * photoCrop.scale * view;
  const drawH = photoCrop.img.height * photoCrop.scale * view;
  const dx = (ACCOUNT_PHOTO_EDGE - drawW) / 2 + photoCrop.x * view;
  const dy = (ACCOUNT_PHOTO_EDGE - drawH) / 2 + photoCrop.y * view;
  ctx.fillStyle = "#1f4d76";
  ctx.fillRect(0, 0, ACCOUNT_PHOTO_EDGE, ACCOUNT_PHOTO_EDGE);
  ctx.drawImage(photoCrop.img, dx, dy, drawW, drawH);
  let quality = 0.72;
  let data = canvas.toDataURL("image/jpeg", quality);
  while (data.length > ACCOUNT_PHOTO_CHARS && quality > 0.4) {
    quality -= 0.08;
    data = canvas.toDataURL("image/jpeg", quality);
  }
  return cleanAccountPhoto(data);
}

async function setAccountPhotoFrom(input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = "";
  const accountId = photoAccountId || viewingAccountId;
  photoAccountId = "";
  if (!file || !accountId) return;
  try {
    const raw = await compressOrderPhoto(file);
    openPhotoCrop(raw, accountId);
  } catch {
    toast("That picture could not be saved.");
  }
}

function saveAccountPhoto(photo, accountId) {
  const account = state.accounts.find((item) => item.id === (accountId || viewingAccountId));
  if (!account || isGovernmentAccount(account)) return;
  if (photo) account.photo = photo;
  else delete account.photo;
  saveAccounts();
  if (viewingAccountId === account.id) fillAccountPage(account.id);
  renderRows();
  paintPhotoStorage();
  publishLedger([]).catch(() => {});
}

function paintSyncWhen() {
  const line = $("sync-when");
  if (!line) return;
  const ts = Number(localStorage.getItem("gizbit-last-sync") || "0");
  line.textContent = ts ? `Last sync: ${formatWhen(ts)}` : "Last sync: —";
}

function paintPair() {
  const on = cloudOn();
  const fresh = Boolean(pairInvite && pairInvite.exp > Date.now());
  const code = $("pair-code");
  if (code) {
    code.hidden = !fresh;
    code.textContent = fresh ? `${pairInvite.code.slice(0, 4)} ${pairInvite.code.slice(4)}` : "";
  }
  const again = $("pair-new");
  if (again) again.hidden = true;
  const add = $("pair-add");
  if (add) add.setAttribute("aria-label", fresh ? "Show a new pairing code" : on ? "Pair another Terminal" : "Add a terminal");
  const label = $("pair-label");
  if (label) label.textContent = "Connections";
}

async function makePairCode() {
  if (!cloud) return;
  const button = $("pair-add") || $("pair-new");
  const error = $("pair-error");
  if (error) error.textContent = "";
  if (button) button.disabled = true;
  try {
    pairInvite = await cloud.invite();
    clearTimeout(pairExpiry);
    pairExpiry = setTimeout(paintPair, Math.max(1000, pairInvite.exp - Date.now() + 500));
  } catch {
    if (error) error.textContent = "Could not reach the pairing service. Check this phone is online, then try again.";
  } finally {
    if (button) button.disabled = false;
    paintPair();
  }
}

function leaveCloud() {
  if (!cloud) return;
  const ok = window.confirm("Go back to the old link? Do the same on the Terminal phone, or the two phones will not reach each other.");
  if (!ok) return;
  cloud.unpair();
  pairInvite = null;
  streamOpen = false;
  announced = false;
  listen();
  catchUp().catch(() => {});
  paintPair();
  paintLink();
}

if ($("pair-go")) {
  $("pair-go").addEventListener("click", () => {
    buzz(12);
    if ($("pair-error")) $("pair-error").textContent = "";
    openSetting("set-connections");
  });
}
if ($("connections-back")) $("connections-back").addEventListener("click", () => {
  setSide("set-connections", false);
  paintSettingFabs();
});
if ($("open-backups")) $("open-backups").addEventListener("click", () => openSetting("set-backups"));
if ($("backups-back")) $("backups-back").addEventListener("click", () => {
  setSide("set-backups", false);
  paintSettingFabs();
});
if ($("backup-remind")) $("backup-remind").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-pane]");
  if (!button) return;
  state.settings.backupRemind = button.dataset.pane || "5";
  saveAccounts();
  paintBackupRemind();
});
if ($("photo-compress")) $("photo-compress").addEventListener("click", () => {
  compressOldPhotos().then((count) => {
    paintPhotoStorage();
    toast(count ? `Compressed ${count} photos` : "Photos are already small");
  }).catch(() => toast("Could not compress the photos"));
});
if ($("casino-undo")) $("casino-undo").addEventListener("click", undoCasinoCashOut);
if ($("account-exchanges-back")) $("account-exchanges-back").addEventListener("click", returnToAccountFromExchanges);
if ($("account-view-transfers")) $("account-view-transfers").addEventListener("click", openAccountTransfers);
if ($("account-birth")) $("account-birth").addEventListener("blur", saveAccountBirth);
if ($("exchange-add")) $("exchange-add").addEventListener("click", openNetworkExchange);
if ($("network-exchange-back")) $("network-exchange-back").addEventListener("click", () => {
  setSide("network-exchange", false);
  paintFabs();
});
if ($("network-exchange-go")) $("network-exchange-go").addEventListener("click", runNetworkExchange);
if ($("network-agree")) $("network-agree").addEventListener("change", paintNetworkExchangeSign);
if ($("network-sign-clear")) $("network-sign-clear").addEventListener("click", () => {
  networkExchangeInk.splice(0, networkExchangeInk.length);
  drawSignature($("network-sign"), networkExchangeInk);
});
if ($("network-sign-warn-ok")) $("network-sign-warn-ok").addEventListener("click", () => { $("network-sign-warn").hidden = true; });
bindSignPad($("network-sign"), networkExchangeInk, () => drawSignature($("network-sign"), networkExchangeInk));
if ($("statement-page-back")) $("statement-page-back").addEventListener("click", () => setSide("statement-page", false));
if ($("statement-from")) $("statement-from").addEventListener("change", paintStatementPage);
if ($("statement-to")) $("statement-to").addEventListener("change", paintStatementPage);
if ($("statement-from")) $("statement-from").addEventListener("blur", paintStatementPage);
if ($("statement-to")) $("statement-to").addEventListener("blur", paintStatementPage);
if ($("statement-print")) $("statement-print").addEventListener("click", printAccountStatement);
if ($("statement-share")) $("statement-share").addEventListener("click", () => {
  if (typeof window.shareStatement === "function") window.shareStatement();
});
if ($("network-amount")) $("network-amount").addEventListener("input", () => placeGroupedCaret($("network-amount")));
document.addEventListener("input", (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  if (input.inputMode !== "numeric") return;
  if (input.type === "search" || input.type === "password" || input.type === "tel") return;
  if (/birth|date|hours|rate|pin|code|phone/i.test(`${input.id} ${input.name} ${input.placeholder} ${input.dataset.kind || ""}`)) return;
  placeGroupedCaret(input);
});
function hushFields(root) {
  const scope = root || document;
  const fields = scope.matches?.("input, textarea") ? [scope] : [...scope.querySelectorAll("input, textarea")];
  fields.forEach((field) => {
    if (field.dataset.hushed) return;
    field.dataset.hushed = "1";
    field.setAttribute("autocomplete", "off");
    field.setAttribute("autocorrect", "off");
    field.setAttribute("autocapitalize", "off");
    field.setAttribute("spellcheck", "false");
    if (field.type === "password") {
      field.setAttribute("autocomplete", "new-password");
      field.setAttribute("data-lpignore", "true");
      field.setAttribute("data-1p-ignore", "true");
    }
  });
}
hushFields(document);
new MutationObserver((records) => {
  records.forEach((record) => {
    record.addedNodes.forEach((node) => {
      if (node.nodeType === 1) hushFields(node);
    });
  });
}).observe(document.body, { childList: true, subtree: true });
document.querySelectorAll("#network-exchange-slider button").forEach((button) => {
  button.addEventListener("click", () => {
    networkExchangeOp = button.dataset.op === "transfer" ? "transfer" : "withdraw";
    paintNetworkExchange();
  });
});
if ($("photo-zoom-close")) $("photo-zoom-close").addEventListener("click", () => { $("photo-zoom").hidden = true; });
if ($("account-photo")) $("account-photo").addEventListener("click", () => {
  const account = state.accounts.find((item) => item.id === viewingAccountId);
  if (!account || isGovernmentAccount(account)) return;
  if (account.photo) openPhotoZoom(account.photo);
  else askAccountPhoto(viewingAccountId);
});
if ($("account-photo-edit")) $("account-photo-edit").addEventListener("click", () => askAccountPhoto(viewingAccountId));
if ($("account-photo-file")) $("account-photo-file").addEventListener("change", () => setAccountPhotoFrom($("account-photo-file")));
if ($("account-photo-camera")) $("account-photo-camera").addEventListener("change", () => setAccountPhotoFrom($("account-photo-camera")));
if ($("photo-crop-cancel")) $("photo-crop-cancel").addEventListener("click", closePhotoCrop);
if ($("photo-crop-save")) $("photo-crop-save").addEventListener("click", () => {
  const packed = croppedAccountPhoto();
  const accountId = photoCrop.accountId;
  closePhotoCrop();
  if (!packed || !accountId) {
    toast("That picture could not be saved.");
    return;
  }
  saveAccountPhoto(packed, accountId);
});
if ($("photo-crop-zoom")) $("photo-crop-zoom").addEventListener("input", () => {
  const zoom = Number($("photo-crop-zoom").value) || 1;
  setPhotoCropScale(photoCrop.minScale * zoom);
});
if ($("photo-crop-stage")) {
  const stage = $("photo-crop-stage");
  stage.addEventListener("pointerdown", (event) => {
    stage.setPointerCapture(event.pointerId);
    photoCrop.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (photoCrop.pointers.size === 1) photoCrop.drag = { x: event.clientX, y: event.clientY, ox: photoCrop.x, oy: photoCrop.y };
    if (photoCrop.pointers.size === 2) {
      const pts = [...photoCrop.pointers.values()];
      photoCrop.pinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      photoCrop.drag = null;
    }
  });
  stage.addEventListener("pointermove", (event) => {
    if (!photoCrop.pointers.has(event.pointerId)) return;
    photoCrop.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (photoCrop.pointers.size === 2) {
      const pts = [...photoCrop.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (photoCrop.pinch) setPhotoCropScale(photoCrop.scale * (dist / photoCrop.pinch));
      photoCrop.pinch = dist;
      return;
    }
    if (!photoCrop.drag) return;
    photoCrop.x = photoCrop.drag.ox + (event.clientX - photoCrop.drag.x);
    photoCrop.y = photoCrop.drag.oy + (event.clientY - photoCrop.drag.y);
    clampPhotoCrop();
    paintPhotoCrop();
  });
  const endPointer = (event) => {
    photoCrop.pointers.delete(event.pointerId);
    photoCrop.pinch = 0;
    if (photoCrop.pointers.size === 1) {
      const pt = [...photoCrop.pointers.values()][0];
      photoCrop.drag = { x: pt.x, y: pt.y, ox: photoCrop.x, oy: photoCrop.y };
    } else photoCrop.drag = null;
  };
  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);
  stage.addEventListener("wheel", (event) => {
    event.preventDefault();
    setPhotoCropScale(photoCrop.scale * (event.deltaY < 0 ? 1.06 : 0.94));
  }, { passive: false });
}
bindListSearch("account-search", "accounts", renderRows);
bindListSearch("session-search", "sessions", paintSessions);
bindListSearch("exchange-search", "moves", () => { renderRequests(); renderActivity(); });
bindListSearch("casino-search", "casino", renderResort);
bindListSearch("tax-search", "taxes", renderGovernment);
bindListSearch("asset-search", "assets", renderAssetsArchive);
bindListSearch("charge-search", "charges", renderOrderArchive);
bindListSearch("spend-search", "spends", renderSpendArchive);
bindPullSearch();
paintPhotoStorage();
paintCasinoUndo();
if ($("pair-add")) $("pair-add").addEventListener("click", () => {
  makePairCode();
  const code = $("pair-code");
  if (code) code.scrollIntoView({ block: "center" });
});
if ($("pair-new")) $("pair-new").addEventListener("click", makePairCode);
if ($("pair-off")) $("pair-off").addEventListener("click", leaveCloud);
if ($("pair-close")) {
  $("pair-close").addEventListener("click", () => {
    $("pair-sheet").hidden = true;
  });
}
if ($("pair-sheet")) {
  $("pair-sheet").addEventListener("click", (event) => {
    if (event.target === $("pair-sheet")) $("pair-sheet").hidden = true;
  });
}
try {
  paintPair();
  // A code was shown before this visit: keep watching for the Terminal to type it.
  if (cloud && cloud.pending()) cloud.start();
} catch {
  /* Pairing can wait; the phone must still start. */
}

catchUp()
  .catch(() => setStatus("Saved on this phone. The other phone connects when this one is online."))
  .finally(async () => {
    if (!state.accounts.length) {
      const restored = await restoreFromVault();
      if (restored) {
        toast("Restored from on-phone vault");
        location.reload();
        return;
      }
      askLedgerRestore();
    } else {
      await recoverCloudHistory().catch(() => {});
      saveVaultSnapshot();
      queueCloudArchive();
    }
    if (!state.accounts.length) await recoverCloudHistory().catch(() => {});
    maybeOpenLinked();
    listen();
  });

let syncDepth = 0;

function showSyncing() {
  syncDepth += 1;
  const sheet = $("syncing");
  if (sheet) sheet.hidden = false;
}

function hideSyncing() {
  syncDepth = Math.max(0, syncDepth - 1);
  if (syncDepth) return;
  const sheet = $("syncing");
  if (sheet) sheet.hidden = true;
}

function bindSessionMenu() {
  const card = $("session-menu-card");
  if (!card) return;
  let startY = 0;
  let dragging = false;
  card.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    dragging = true;
    startY = event.clientY;
    card.setPointerCapture(event.pointerId);
  });
  card.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const dy = Math.max(0, event.clientY - startY);
    card.style.transform = `translateY(${dy}px)`;
  });
  const finish = (event) => {
    if (!dragging) return;
    dragging = false;
    const dy = event.clientY - startY;
    if (dy > 70) closeSessionMenu();
    else card.style.transform = "";
  };
  card.addEventListener("pointerup", finish);
  card.addEventListener("pointercancel", finish);
}

function bindBalanceColumn() {
  const head = $("bal-head");
  if (!head) return;
  let timer = 0;
  let startX = 0;
  let startY = 0;
  head.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    startX = event.clientX;
    startY = event.clientY;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = 0;
      balanceEdit = !balanceEdit;
      renderRows();
      setBalanceHead();
    }, 400);
  });
  head.addEventListener("pointermove", (event) => {
    if (!timer) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (dx * dx + dy * dy > 100) {
      clearTimeout(timer);
      timer = 0;
    }
  });
  const cancel = () => {
    clearTimeout(timer);
    timer = 0;
  };
  head.addEventListener("pointerup", cancel);
  head.addEventListener("pointercancel", cancel);
  head.addEventListener("contextmenu", (event) => event.preventDefault());
}

function wakeLink() {
  if (cloudOn()) {
    cloud.wake();
    catchUp().catch(() => {});
    paintLink();
    return;
  }
  if (source && source.readyState === EventSource.OPEN && Date.now() - lastStream < 90000) {
    paintLink();
    return;
  }
  listen();
  return catchUp().catch(() => setStatus("Reconnecting…"));
}

function beatLink() {
  if (document.visibilityState !== "visible") return;
  if (!state.accounts.length) return;
  publishPong("beat");
}

setInterval(() => {
  if (document.visibilityState !== "visible") return;
  wakeLink();
  beatLink();
  paintLink();
}, 25000);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  wakeLink();
  syncServerBank().catch(() => {});
});
