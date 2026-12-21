// Firebase link between Gizbit Network and Gizbit Terminal. Both apps load this file.
// Nothing here touches the network until a phone is paired, and every failure leaves
// the app on the old relay. It never reads or writes balances — only the pair and cursor keys.
(function () {
  "use strict";

  // These values identify the project. They are meant to be public; the database rules
  // and the secret pair id are what keep other people out.
  const CONFIG = {
    apiKey: "AIzaSyDYrhw_R-fUJkKfZNdl5gYjU-PVB5VCEuo",
    authDomain: "gizbit-3a90e.firebaseapp.com",
    databaseURL: "https://gizbit-3a90e-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "gizbit-3a90e",
    appId: "1:582415183834:web:392e6a9ca622c7e1005ae3",
  };
  const VENDOR = ["firebase-app-compat.js", "firebase-auth-compat.js", "firebase-database-compat.js"];
  const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const ID_LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";
  const INVITE_MS = 10 * 60 * 1000;
  const KEEP_MS = 48 * 60 * 60 * 1000;
  const REPLAY_MS = 20000;

  let opts = null;
  let pair = null;
  let device = "";
  let sdk = null;
  let base = null;
  let signing = null;
  let db = null;
  let connected = false;
  let offset = 0;
  let query = null;
  let firstLoad = Promise.resolve();
  let chain = Promise.resolve();
  let ledgerRef = null;
  let bankRef = null;
  let shotsRef = null;
  let joinRef = null;
  const SHOT_KEEP = 40;
  const SHOT_MAX = 140000;
  let retryTimer = 0;
  let pruneTimer = 0;
  let savedStamp = "";
  const seen = new Map();
  const onlineWaiters = new Set();

  function fail(code) {
    const err = new Error(code);
    err.code = code;
    return err;
  }

  function withTimeout(promise, ms, code) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(fail(code || "timeout")), ms);
      Promise.resolve(promise).then((value) => {
        clearTimeout(timer);
        resolve(value);
      }, (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function randomText(length, letters) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    let out = "";
    // Both alphabets divide 256 unevenly by at most a few values; reject those to stay unbiased.
    const limit = 256 - (256 % letters.length);
    for (let index = 0; out.length < length; index += 1) {
      if (index >= bytes.length) {
        crypto.getRandomValues(bytes);
        index = 0;
      }
      if (bytes[index] < limit) out += letters[bytes[index] % letters.length];
    }
    return out;
  }

  function readJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  }

  function loadPair() {
    const saved = readJson(opts.pairKey);
    if (!saved || typeof saved.pair !== "string" || !/^[a-z0-9]{40,64}$/.test(saved.pair)) return null;
    return { pair: saved.pair, active: saved.active === true };
  }

  function savePair() {
    try {
      if (pair) localStorage.setItem(opts.pairKey, JSON.stringify(pair));
      else localStorage.removeItem(opts.pairKey);
    } catch {
      /* Private mode keeps the pair for this visit only. */
    }
  }

  function loadCursor() {
    const saved = readJson(opts.cursorKey);
    if (!saved || saved.pair !== (pair && pair.pair) || !Number.isFinite(saved.t)) return { t: 0, keys: [] };
    return { t: saved.t, keys: Array.isArray(saved.keys) ? saved.keys.filter((row) => Array.isArray(row) && typeof row[0] === "string") : [] };
  }

  function noteCursor(key, t) {
    if (!Number.isFinite(t)) return;
    seen.set(key, t);
    let top = 0;
    seen.forEach((value) => {
      if (value > top) top = value;
    });
    // Only keys inside the replay window can come round again on the next start.
    const floor = top - REPLAY_MS - 5000;
    const keys = [];
    seen.forEach((value, id) => {
      if (value < floor) seen.delete(id);
      else keys.push([id, value]);
    });
    try {
      localStorage.setItem(opts.cursorKey, JSON.stringify({ pair: pair.pair, t: top, keys }));
    } catch {
      /* A full disk only means a few messages replay, and every handler tolerates that. */
    }
  }

  function serverNow() {
    return Date.now() + offset;
  }

  function path(leaf) {
    return `pairs/${pair.pair}/${leaf}`;
  }

  function stamp() {
    return window.firebase.database.ServerValue.TIMESTAMP;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const node = document.createElement("script");
      node.src = src;
      node.async = false;
      node.onload = () => resolve();
      node.onerror = () => {
        node.remove();
        reject(fail("sdk-load"));
      };
      document.head.append(node);
    });
  }

  function loadSdk() {
    const fb = window.firebase;
    if (fb && fb.database && fb.auth) return Promise.resolve();
    if (!sdk) {
      sdk = VENDOR.reduce((done, file) => done.then(() => loadScript(`${opts.base}vendor/${file}`)), Promise.resolve())
        .catch((err) => {
          sdk = null;
          throw err;
        });
    }
    return sdk;
  }

  function tellLink() {
    try {
      if (opts.onLink) opts.onLink(connected);
    } catch {
      /* Painting the status must never break the link. */
    }
  }

  function bindInfo() {
    db.ref(".info/connected").on("value", (snap) => {
      connected = snap.val() === true;
      if (connected) {
        onlineWaiters.forEach((wake) => wake());
        onlineWaiters.clear();
      }
      tellLink();
    });
    db.ref(".info/serverTimeOffset").on("value", (snap) => {
      offset = Number(snap.val()) || 0;
    });
  }

  function loadBase() {
    if (!base) {
      base = loadSdk().then(() => {
        const fb = window.firebase;
        if (!fb.apps.length) fb.initializeApp(CONFIG);
        db = fb.database();
        bindInfo();
        const auth = fb.auth();
        // Wait for the saved sign-in to load before deciding a new one is needed.
        return new Promise((resolve) => {
          const timer = setTimeout(resolve, 4000);
          const stop = auth.onAuthStateChanged(() => {
            clearTimeout(timer);
            stop();
            resolve();
          });
        });
      }).catch((err) => {
        base = null;
        throw err;
      });
    }
    return base;
  }

  function ready() {
    return loadBase().then(() => {
      const auth = window.firebase.auth();
      if (auth.currentUser) return null;
      if (!signing) {
        signing = auth.signInAnonymously().then(() => {
          signing = null;
        }, (err) => {
          signing = null;
          throw err;
        });
      }
      return signing;
    });
  }

  function waitOnline(ms) {
    if (connected) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const wake = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        onlineWaiters.delete(wake);
        reject(fail("offline"));
      }, ms);
      onlineWaiters.add(wake);
    });
  }

  function retrySoon() {
    if (retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = 0;
      start();
    }, 5000);
  }

  function take(snap) {
    const key = snap.key;
    const value = snap.val();
    if (!key || !value || typeof value.b !== "string") return;
    if (value.f === device || seen.has(key)) return;
    const t = Number(value.t);
    seen.set(key, Number.isFinite(t) ? t : 0);
    chain = chain.then(async () => {
      try {
        // The old cursor is for the old relay, so no time is passed and it stays untouched.
        // The age lets the app tell a message sent just now from one replayed after being away.
        const age = Number.isFinite(t) && t > 0 ? Math.max(0, serverNow() - t) : 0;
        const work = Promise.resolve(opts.onMessage({ event: "message", id: key, message: value.b, age }));
        await Promise.race([work, new Promise((resolve) => setTimeout(resolve, 30000))]);
      } catch {
        /* One bad message must not stop the ones behind it. */
      }
      noteCursor(key, t);
    });
  }

  function attach() {
    if (query || !paired()) return;
    const cursor = loadCursor();
    cursor.keys.forEach((row) => seen.set(row[0], Number(row[1]) || 0));
    const from = cursor.t ? cursor.t - REPLAY_MS : serverNow() - 60000;
    const live = db.ref(path("msgs")).orderByChild("t").startAt(from);
    query = live;
    live.on("child_added", take, () => {
      // The server dropped the listener (sign-in expired or rules changed). Start again.
      if (query === live) query = null;
      retrySoon();
    });
    firstLoad = withTimeout(live.once("value"), 15000, "slow").then(() => chain, () => chain);
    if (opts.onLedger) {
      ledgerRef = db.ref(path("ledger"));
      const ref = ledgerRef;
      ref.on("value", (snap) => {
        const value = snap.val();
        if (!value || typeof value.b !== "string") return;
        try {
          opts.onLedger(value.b);
        } catch {
          /* The app keeps the ledger it already has. */
        }
      }, () => {
        if (ledgerRef === ref) ledgerRef = null;
        retrySoon();
      });
    }
    if (opts.onBank) {
      bankRef = db.ref(path("bank"));
      const ref = bankRef;
      ref.on("value", (snap) => {
        const value = snap.val();
        if (!value || typeof value.b !== "string") return;
        try {
          opts.onBank(value.b, Number(value.rev) || 0, Number(value.t) || 0);
        } catch {
          /* The app keeps the bank copy it already has. */
        }
      }, () => {
        if (bankRef === ref) bankRef = null;
        retrySoon();
      });
    }
    if (opts.onShot && !shotsRef) {
      shotsRef = db.ref(path("shots"));
      const ref = shotsRef;
      ref.on("child_added", (snap) => {
        const row = cleanShot(snap.val());
        if (!row) return;
        try {
          opts.onShot(row, "add");
        } catch {
          /* A bad picture must not stop the gallery. */
        }
      }, () => {
        if (shotsRef === ref) shotsRef = null;
        retrySoon();
      });
      ref.on("child_removed", (snap) => {
        try {
          opts.onShot({ id: snap.key }, "remove");
        } catch {
          /* The gallery can drop a missing picture on the next open. */
        }
      });
    }
    if (opts.prune && !pruneTimer) {
      setTimeout(prune, 20000);
      pruneTimer = setInterval(prune, 60 * 60 * 1000);
    }
  }

  function detach() {
    if (query) {
      query.off("child_added", take);
      query = null;
    }
    if (ledgerRef) {
      ledgerRef.off();
      ledgerRef = null;
    }
    if (bankRef) {
      bankRef.off();
      bankRef = null;
    }
    if (shotsRef) {
      shotsRef.off();
      shotsRef = null;
    }
    if (joinRef) {
      joinRef.off();
      joinRef = null;
    }
    if (pruneTimer) {
      clearInterval(pruneTimer);
      pruneTimer = 0;
    }
  }

  // Old messages are only history: balances live on the Network phone and in the ledger node.
  function prune() {
    if (!paired() || !connected || !db) return;
    const msgs = db.ref(path("msgs"));
    msgs.orderByChild("t").endAt(serverNow() - KEEP_MS).limitToFirst(400).once("value").then((snap) => {
      const gone = {};
      snap.forEach((row) => {
        gone[row.key] = null;
      });
      if (Object.keys(gone).length) return msgs.update(gone);
      return null;
    }).catch(() => {});
    // Pings are only useful while a phone is listening. Drop the old ones so the saved history stays readable.
    msgs.orderByChild("t").endAt(serverNow() - 15 * 60 * 1000).limitToFirst(400).once("value").then((snap) => {
      const gone = {};
      snap.forEach((row) => {
        const value = row.val();
        if (value && noiseMessage(value.b)) gone[row.key] = null;
      });
      if (Object.keys(gone).length) return msgs.update(gone);
      return null;
    }).catch(() => {});
  }

  function watchJoin() {
    if (joinRef || !pair || pair.active) return;
    joinRef = db.ref(path("joined"));
    const ref = joinRef;
    ref.on("value", (snap) => {
      if (!snap.val() || !pair || pair.active) return;
      ref.off();
      if (joinRef === ref) joinRef = null;
      pair.active = true;
      savePair();
      start();
      try {
        if (opts.onPaired) opts.onPaired();
      } catch {
        /* The link is up even if the app could not repaint. */
      }
    }, () => {
      if (joinRef === ref) joinRef = null;
    });
  }

  function paired() {
    return Boolean(pair && pair.active);
  }

  function pending() {
    return Boolean(pair && !pair.active);
  }

  function start() {
    if (!opts || !pair) return Promise.resolve(false);
    return ready().then(() => {
      if (paired()) attach();
      else watchJoin();
      return true;
    }).catch(() => {
      retrySoon();
      return false;
    });
  }

  function caughtUp() {
    if (!paired()) return Promise.resolve();
    return start().then((ok) => (ok ? firstLoad : null));
  }

  function noiseMessage(text) {
    const raw = String(text || "");
    if (/"kind"\s*:\s*"(ping|pong)"/.test(raw)) return true;
    return /^(Still here|Checking accounts)\b/.test(raw.trim());
  }

  // Useful saved messages only. Pings and pongs are ignored so restore reads the real records.
  function history() {
    if (!paired()) return Promise.resolve([]);
    return ready().then(() => db.ref(path("msgs")).once("value")).then((snap) => {
      const rows = [];
      snap.forEach((child) => {
        const value = child.val();
        if (!value || typeof value.b !== "string" || noiseMessage(value.b)) return;
        rows.push({ b: value.b, t: Number(value.t) || 0 });
      });
      return rows;
    }).catch(() => []);
  }

  function bagFromText(text) {
    const raw = String(text || "").trim();
    if (!raw) return null;
    try {
      const direct = JSON.parse(raw);
      if (direct && typeof direct === "object") return direct;
    } catch {
      /* The human sentence sits on the first line. */
    }
    const line = raw.split("\n").map((part) => part.trim()).reverse().find((part) => part.startsWith("{"));
    if (!line) return null;
    try {
      return JSON.parse(line);
    } catch {
      return null;
    }
  }

  function accountCount(text) {
    const bag = bagFromText(text);
    return bag && Array.isArray(bag.accounts) ? bag.accounts.length : 0;
  }

  function saveBank(text, rev, baseT) {
    if (!paired() || !text) return Promise.resolve(false);
    const nextRev = Number(rev) || 0;
    const seenT = Number(baseT) || 0;
    const nextCount = accountCount(text);
    if (!nextCount) return Promise.resolve(false);
    return ready().then(() => db.ref(path("bank")).transaction((current) => {
      if (current && Number(current.rev) > nextRev) return;
      // Another Network wrote after this phone last read the bank. Keep that newer copy.
      if (current && seenT && Number(current.t) > seenT && Number(current.rev) >= nextRev) return;
      // A poorer copy must not drop several saved accounts at once.
      if (current && accountCount(current.b) > nextCount + 1) return;
      return { b: text, rev: nextRev, t: stamp() };
    })).then((result) => Boolean(result && result.committed));
  }

  function loadBank() {
    if (!paired()) return Promise.resolve(null);
    return ready().then(() => db.ref(path("bank")).once("value")).then((snap) => snap.val() || null).catch(() => null);
  }

  // Full lists that messages do not keep: sessions, tax returns, spends, and the rest.
  function saveArchive(text) {
    if (!paired() || !text) return Promise.resolve(false);
    return ready().then(() => db.ref(path("archive")).set({ b: text, t: stamp() })).then(() => true);
  }

  function loadArchive() {
    if (!paired()) return Promise.resolve(null);
    return ready().then(() => db.ref(path("archive")).once("value")).then((snap) => snap.val() || null).catch(() => null);
  }

  function clearArchive() {
    if (!paired()) return Promise.resolve(false);
    return ready().then(() => db.ref(path("archive")).remove()).then(() => true).catch(() => false);
  }

  function cleanShot(value) {
    if (!value || typeof value !== "object") return null;
    const id = typeof value.id === "string" ? value.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) : "";
    const img = typeof value.img === "string" ? value.img : "";
    if (!id || !/^data:image\/(jpeg|jpg|png|webp);base64,/.test(img) || img.length > SHOT_MAX) return null;
    return {
      id,
      t: Number(value.t) || 0,
      d: String(value.d || "").slice(0, 24),
      a: String(value.a || "Action").slice(0, 60),
      img,
    };
  }

  function pruneShots() {
    if (!paired() || !db) return Promise.resolve();
    return db.ref(path("shots")).once("value").then((snap) => {
      const rows = [];
      snap.forEach((child) => {
        const value = child.val() || {};
        rows.push({ key: child.key, t: Number(value.t) || 0 });
      });
      rows.sort((a, b) => b.t - a.t);
      const gone = {};
      rows.slice(SHOT_KEEP).forEach((row) => {
        gone[row.key] = null;
      });
      if (Object.keys(gone).length) return db.ref(path("shots")).update(gone);
      return null;
    }).catch(() => null);
  }

  function saveShot(shot) {
    const row = cleanShot(shot);
    if (!paired() || !row) return Promise.resolve(false);
    return withTimeout(ready(), 9000, "offline")
      .then(() => waitOnline(5000))
      .then(() => withTimeout(db.ref(path("shots") + "/" + row.id).set({
        id: row.id,
        t: stamp(),
        d: row.d,
        a: row.a,
        img: row.img,
        f: device,
      }), 20000, "timeout"))
      .then(() => pruneShots())
      .then(() => true);
  }

  function loadShots() {
    if (!paired()) return Promise.resolve([]);
    return ready().then(() => db.ref(path("shots")).once("value")).then((snap) => {
      const rows = [];
      snap.forEach((child) => {
        const row = cleanShot(child.val());
        if (row) rows.push(row);
      });
      rows.sort((a, b) => b.t - a.t);
      return rows.slice(0, SHOT_KEEP);
    }).catch(() => []);
  }

  function clearShots() {
    if (!paired()) return Promise.resolve(false);
    return ready().then(() => db.ref(path("shots")).remove()).then(() => true).catch(() => false);
  }

  function deleteShot(id) {
    const key = String(id || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
    if (!paired() || !key) return Promise.resolve(false);
    return ready().then(() => db.ref(path("shots") + "/" + key).remove()).then(() => true).catch(() => false);
  }

  function publish(text) {
    if (!paired()) return Promise.reject(fail("not-paired"));
    return withTimeout(ready(), 9000, "offline")
      .then(() => {
        attach();
        return waitOnline(5000);
      })
      .then(() => withTimeout(db.ref(path("msgs")).push().set({ b: text, t: stamp(), f: device }), 12000, "timeout"));
  }

  // Network keeps the newest accounts here so Terminal can read them while Network is closed.
  function saveLedger(text, mark) {
    if (!paired() || !text) return Promise.resolve(false);
    if (mark && mark === savedStamp) return Promise.resolve(false);
    if (mark === "reset") {
      return ready().then(() => db.ref(path("ledger")).set({ b: text, t: stamp() })).then(() => {
        savedStamp = mark;
        return true;
      });
    }
    const nextCount = accountCount(text);
    if (!nextCount) return Promise.resolve(false);
    return ready().then(() => db.ref(path("ledger")).transaction((current) => {
      if (current && accountCount(current.b) > nextCount + 1) return;
      return { b: text, t: stamp() };
    })).then((result) => {
      if (result && result.committed) savedStamp = mark || "";
      return Boolean(result && result.committed);
    });
  }

  function cleanCode(text) {
    return String(text || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  // Network: make a short code the Terminal types once.
  async function invite() {
    await withTimeout(ready(), 12000, "offline");
    await waitOnline(8000);
    // Keep the existing private pair so extra Terminals join this Network, not a new one.
    if (!pair) {
      pair = { pair: randomText(48, ID_LETTERS), active: false };
      savePair();
    }
    const code = randomText(8, CODE_LETTERS);
    const exp = serverNow() + INVITE_MS;
    await withTimeout(db.ref(`invites/${code}`).set({ pair: pair.pair, exp }), 12000, "timeout");
    watchJoin();
    return { code, exp: Date.now() + INVITE_MS };
  }

  // Terminal: trade the short code for the pair, once.
  async function join(text) {
    const code = cleanCode(text);
    if (code.length !== 8) throw fail("bad-code");
    await withTimeout(ready(), 12000, "offline");
    await waitOnline(8000);
    const ref = db.ref(`invites/${code}`);
    const snap = await withTimeout(ref.once("value"), 12000, "timeout");
    const found = snap.val();
    if (!found || typeof found.pair !== "string" || !/^[a-z0-9]{40,64}$/.test(found.pair)) throw fail("no-code");
    if (!(Number(found.exp) > serverNow())) throw fail("expired");
    const next = { pair: found.pair, active: true };
    await withTimeout(db.ref(`pairs/${next.pair}/joined`).set(stamp()), 12000, "timeout");
    detach();
    seen.clear();
    pair = next;
    savePair();
    ref.remove().catch(() => {});
    await start();
    return true;
  }

  function unpair() {
    try {
      detach();
    } catch {
      /* Nothing was attached. */
    }
    seen.clear();
    savedStamp = "";
    pair = null;
    savePair();
    try {
      localStorage.removeItem(opts.cursorKey);
    } catch {
      /* Nothing to clear. */
    }
  }

  function wake() {
    if (!pair) return;
    try {
      if (db) db.goOnline();
    } catch {
      /* The next start reconnects. */
    }
    if (paired() ? !query : !joinRef) start();
  }

  function setup(options) {
    opts = options;
    try {
      device = localStorage.getItem(opts.deviceKey) || "";
      if (!/^[a-z0-9]{16}$/.test(device)) {
        device = randomText(16, ID_LETTERS);
        localStorage.setItem(opts.deviceKey, device);
      }
    } catch {
      device = randomText(16, ID_LETTERS);
    }
    pair = loadPair();
    window.addEventListener("online", wake);
    return api;
  }

  const api = {
    setup,
    start,
    paired,
    pending,
    online: () => connected,
    caughtUp,
    history,
    saveArchive,
    loadArchive,
    clearArchive,
    saveBank,
    loadBank,
    publish,
    saveShot,
    loadShots,
    deleteShot,
    clearShots,
    saveLedger,
    invite,
    join,
    unpair,
    wake,
    cleanCode,
  };

  window.GizbitLink = api;
})();
