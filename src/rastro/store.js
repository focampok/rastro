// IndexedDB persistence for identities and ledger entries.
//
// Stores:
//   agents  — one record per agent: did, public key, private CryptoKey, seq, head.
//   entries — one record per signed entry, keyed by "did|seq".
//   meta    — demo bookkeeping (tamper backup).
//
// Private keys live only here. They are never exported, logged or rendered.

const DB_NAME = "rastro-ledger";
const DB_VERSION = 1;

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
        if (!database.objectStoreNames.contains("agents")) {
          database.createObjectStore("agents", { keyPath: "id" });
        }
        if (!database.objectStoreNames.contains("entries")) {
          const entries = database.createObjectStore("entries", { keyPath: "key" });
          entries.createIndex("did", "did", { unique: false });
        }
        if (!database.objectStoreNames.contains("meta")) {
          database.createObjectStore("meta", { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return databasePromise;
}

function entryKey(entry) {
  return `${entry.did}|${String(entry.seq).padStart(10, "0")}`;
}

function stripKey(record) {
  if (!record) return null;
  const { key, ...entry } = record;
  void key;
  return entry;
}

function write(storeName, action) {
  return openDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, "readwrite");
        const store = transaction.objectStore(storeName);
        try {
          action(store);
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

function read(storeName, action) {
  return openDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, "readonly");
        const store = transaction.objectStore(storeName);
        let request;
        try {
          request = action(store);
        } catch (error) {
          reject(error);
          return;
        }
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

/** Save (or update) an agent record. */
export function putAgent(record) {
  return write("agents", (store) => store.put(record));
}

/** Read an agent record by its stable id. */
export function getAgent(id) {
  return read("agents", (store) => store.get(id)).then((record) => record ?? null);
}

/** Read every agent record. */
export function getAllAgents() {
  return read("agents", (store) => store.getAll()).then((records) => records ?? []);
}

/** Save an entry. Re-saving the same did+seq replaces it (used by the tamper demo). */
export function putEntry(entry) {
  return write("entries", (store) => store.put({ ...entry, key: entryKey(entry) }));
}

/** Read one entry. */
export function getEntry(did, seq) {
  return read("entries", (store) => store.get(entryKey({ did, seq }))).then(stripKey);
}

/** Read all entries for a DID, oldest first. */
export async function getEntries(did) {
  if (typeof IDBKeyRange === "undefined") {
    throw new Error("IndexedDB key ranges are not available.");
  }
  const records = await read("entries", (store) =>
    store.index("did").getAll(IDBKeyRange.only(did)),
  );
  return (records ?? [])
    .map(stripKey)
    .sort((left, right) => left.seq - right.seq);
}

/** Count the entries of a DID. */
export function countEntries(did) {
  if (typeof IDBKeyRange === "undefined") {
    return Promise.reject(new Error("IndexedDB key ranges are not available."));
  }
  return read("entries", (store) => store.index("did").count(IDBKeyRange.only(did)));
}

/** Save a small metadata value. */
export function setMeta(key, value) {
  return write("meta", (store) => store.put({ key, value }));
}

/** Read a small metadata value. */
export function getMeta(key) {
  return read("meta", (store) => store.get(key)).then((record) => record?.value ?? null);
}

/** Delete a small metadata value. */
export function deleteMeta(key) {
  return write("meta", (store) => store.delete(key));
}
