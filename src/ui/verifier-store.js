// The verifier's own storage: last head seen per did:key and witness receipts
// used as anchors. Separate from the site ledger database. Clearing site data
// clears both, which is the honest limit of tamper-evidence without a server.

const DB_NAME = "rastro-verifier";
const DB_VERSION = 3;
const HEADS = "heads";
const RECEIPTS = "receipts";

let databasePromise = null;

function openDatabase() {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available in this environment."));
  }
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(HEADS)) {
          database.createObjectStore(HEADS, { keyPath: "did" });
        }
        if (!database.objectStoreNames.contains(RECEIPTS)) {
          const store = database.createObjectStore(RECEIPTS, { keyPath: "id" });
          store.createIndex("issuerDid", "issuerDid", { unique: false });
          store.createIndex("counterpartyDid", "counterpartyDid", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return databasePromise;
}

function readAll(storeName) {
  return openDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, "readonly");
        const request = transaction.objectStore(storeName).getAll();
        request.onsuccess = () => resolve(request.result ?? []);
        request.onerror = () => reject(request.error);
      }),
  );
}

function write(storeName, action) {
  return openDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, "readwrite");
        try {
          action(transaction.objectStore(storeName));
        } catch (error) {
          reject(error);
          return;
        }
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error || new Error("Transaction aborted."));
      }),
  );
}

/**
 * Read every stored head as a Map keyed by did.
 *
 * @returns {Promise<Map<string, {head: string, seq: number, seenAt: string}>>}
 */
export async function getLastSeenMap() {
  const records = await readAll(HEADS);
  return new Map(records.map((record) => [record.did, record]));
}

/**
 * Read every stored head as an array, newest first.
 *
 * @returns {Promise<Array<{did: string, head: string, seq: number, seenAt: string}>>}
 */
export async function getAllSeen() {
  const map = await getLastSeenMap();
  return [...map.values()].sort((left, right) =>
    String(right.seenAt).localeCompare(String(left.seenAt)),
  );
}

/**
 * Remember a head after a successful verification.
 *
 * @param {{did: string, head: string, seq: number}} update
 * @returns {Promise<void>}
 */
export function saveHead(update) {
  return write(HEADS, (store) => store.put({ ...update, seenAt: new Date().toISOString() }));
}

/**
 * Read every anchored receipt.
 *
 * @returns {Promise<Array<object>>} Receipt objects.
 */
export async function getAllReceipts() {
  const records = await readAll(RECEIPTS);
  return records.filter((record) => record.independent === true).map((record) => record.receipt);
}

/**
 * Save anchored receipts.
 *
 * @param {Array<{id: string, receipt: object}>} entries Receipt ids and values.
 * @returns {Promise<void>}
 */
export function saveReceipts(entries) {
  return write(RECEIPTS, (store) => {
    for (const { id, receipt, independentAnchor = false } of entries) {
      store.put({
        id,
        receipt,
        issuerDid: receipt?.issuer?.did || "",
        counterpartyDid: receipt?.seenHead?.did || receipt?.counterparty?.did || "",
        independent: Boolean(independentAnchor),
        seenAt: new Date().toISOString(),
      });
    }
  });
}

/** Forget every head this verifier remembers. */
export function clearSeenHeads() {
  return write(HEADS, (store) => store.clear());
}

/** Forget every anchored receipt. */
export function clearReceipts() {
  return write(RECEIPTS, (store) => store.clear());
}

/** Forget heads and receipts (demo: a brand-new verifier). */
export async function clearAll() {
  await clearSeenHeads();
  await clearReceipts();
}
