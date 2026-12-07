// The verifier's own storage of the last head hash seen per did:key.
//
// This is separate from the ledger database: the verifier must remember what it
// saw even if the ledger is cleared or rewritten. A complete rewrite that is
// internally valid is detected by comparing against these heads.

const DB_NAME = "rastro-verifier";
const DB_VERSION = 1;
const STORE = "heads";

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
        if (!database.objectStoreNames.contains(STORE)) {
          database.createObjectStore(STORE, { keyPath: "did" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return databasePromise;
}

/**
 * Read every stored head as a Map keyed by did.
 *
 * @returns {Promise<Map<string, {head: string, seq: number, seenAt: string}>>}
 */
export async function getLastSeenMap() {
  const records = await new Promise((resolve, reject) => {
    openDatabase()
      .then((database) => {
        const transaction = database.transaction(STORE, "readonly");
        const request = transaction.objectStore(STORE).getAll();
        request.onsuccess = () => resolve(request.result ?? []);
        request.onerror = () => reject(request.error);
      })
      .catch(reject);
  });
  return new Map(records.map((record) => [record.did, record]));
}

/**
 * Read every stored head as an array, newest first.
 *
 * @returns {Promise<Array<{did: string, head: string, seq: number, seenAt: string}>>}
 */
export async function getAllSeen() {
  const map = await getLastSeenMap();
  return [...map.values()].sort((left, right) => String(right.seenAt).localeCompare(String(left.seenAt)));
}

/**
 * Remember a head after a successful verification.
 *
 * @param {{did: string, head: string, seq: number}} update
 * @returns {Promise<void>}
 */
export function saveHead(update) {
  return openDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE, "readwrite");
        transaction.objectStore(STORE).put({ ...update, seenAt: new Date().toISOString() });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error || new Error("Transaction aborted."));
      }),
  );
}

/**
 * Forget every head this verifier remembers (demo reset).
 *
 * @returns {Promise<void>}
 */
export function clearSeenHeads() {
  return openDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE, "readwrite");
        transaction.objectStore(STORE).clear();
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error || new Error("Transaction aborted."));
      }),
  );
}
