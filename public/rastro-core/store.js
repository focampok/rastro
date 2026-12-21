// IndexedDB persistence for identities, ledger entries, witness receipts and
// demo bookkeeping. The logger receives this store by injection, so the same
// logger code runs in the browser and in Node (with store-memory.js).
//
// Stores:
//   agents  — one record per agent: did, public key, non-extractable private
//             CryptoKey, seq, head.
//   entries — one signed entry per record, keyed by "did|seq".
//   witness — issued/held rastro-receipt-v1 documents.
//   meta    — demo backups, nonces and small markers.

const DB_NAME = "rastro-ledger";
const DB_VERSION = 3;
const STORES = { agents: "agents", entries: "entries", witness: "witness", meta: "meta" };

export function entryKey(entry) {
  return `${entry.did}|${String(entry.seq).padStart(10, "0")}`;
}

function stripKey(record) {
  if (!record) return null;
  const { key, ...entry } = record;
  void key;
  return entry;
}

/**
 * Create an IndexedDB-backed store.
 *
 * @param {{dbName?: string, version?: number}} [options]
 * @returns {object} Store interface.
 */
export function createIndexedDbStore({ dbName = DB_NAME, version = DB_VERSION } = {}) {
  let databasePromise = null;
  const localLocks = new Map();

  function openDatabase() {
    if (typeof indexedDB === "undefined") {
      return Promise.reject(new Error("IndexedDB is not available in this environment."));
    }
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName, version);
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(STORES.agents)) {
            database.createObjectStore(STORES.agents, { keyPath: "id" });
          }
          if (!database.objectStoreNames.contains(STORES.entries)) {
            const entries = database.createObjectStore(STORES.entries, { keyPath: "key" });
            entries.createIndex("did", "did", { unique: false });
          }
          if (!database.objectStoreNames.contains(STORES.witness)) {
            const witness = database.createObjectStore(STORES.witness, { keyPath: "key" });
            witness.createIndex("kind", "kind", { unique: false });
          }
          if (!database.objectStoreNames.contains(STORES.meta)) {
            database.createObjectStore(STORES.meta, { keyPath: "key" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    return databasePromise;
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

  async function withLock(name, fn) {
    if (globalThis.navigator?.locks?.request) {
      return globalThis.navigator.locks.request(name, fn);
    }
    const previous = localLocks.get(name) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    localLocks.set(name, previous.then(() => current));
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  return {
    withLock,

    putAgent(record) {
      return write(STORES.agents, (store) => store.put(record));
    },
    getAgent(id) {
      return read(STORES.agents, (store) => store.get(id)).then((record) => record ?? null);
    },
    getAllAgents() {
      return read(STORES.agents, (store) => store.getAll()).then((records) => records ?? []);
    },

    addEntry(entry) {
      return write(STORES.entries, (store) => store.add({ ...entry, key: entryKey(entry) }));
    },
    putEntry(entry) {
      return write(STORES.entries, (store) => store.put({ ...entry, key: entryKey(entry) }));
    },
    getEntry(did, seq) {
      return read(STORES.entries, (store) => store.get(entryKey({ did, seq }))).then(stripKey);
    },
    async getEntries(did) {
      if (typeof IDBKeyRange === "undefined") {
        throw new Error("IndexedDB key ranges are not available.");
      }
      const records = await read(STORES.entries, (store) =>
        store.index("did").getAll(IDBKeyRange.only(did)),
      );
      return (records ?? []).map(stripKey).sort((left, right) => left.seq - right.seq);
    },
    async getLastEntry(did) {
      const entries = await this.getEntries(did);
      return entries.length ? entries[entries.length - 1] : null;
    },
    async countEntries(did) {
      if (typeof IDBKeyRange === "undefined") {
        throw new Error("IndexedDB key ranges are not available.");
      }
      return read(STORES.entries, (store) => store.index("did").count(IDBKeyRange.only(did)));
    },
    async deleteEntries(did) {
      if (typeof IDBKeyRange === "undefined") return;
      const database = await openDatabase();
      await new Promise((resolve, reject) => {
        const transaction = database.transaction(STORES.entries, "readwrite");
        const index = transaction.objectStore(STORES.entries).index("did");
        const cursor = index.openCursor(IDBKeyRange.only(did));
        cursor.onsuccess = () => {
          const current = cursor.result;
          if (!current) return;
          current.delete();
          current.continue();
        };
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error || new Error("Transaction aborted."));
      });
    },

    putWitness(kind, id, receipt) {
      return write(STORES.witness, (store) =>
        store.put({ key: `${kind}:${id}`, kind, id, receipt }),
      );
    },
    listWitness() {
      return read(STORES.witness, (store) => store.getAll()).then((records) => records ?? []);
    },
    async deleteWitnessByKind(kind) {
      if (typeof IDBKeyRange === "undefined") return;
      const database = await openDatabase();
      await new Promise((resolve, reject) => {
        const transaction = database.transaction(STORES.witness, "readwrite");
        const index = transaction.objectStore(STORES.witness).index("kind");
        const cursor = index.openCursor(IDBKeyRange.only(kind));
        cursor.onsuccess = () => {
          const current = cursor.result;
          if (!current) return;
          current.delete();
          current.continue();
        };
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error || new Error("Transaction aborted."));
      });
    },
    async clearWitness() {
      await write(STORES.witness, (store) => store.clear());
    },

    setMeta(key, value) {
      return write(STORES.meta, (store) => store.put({ key, value }));
    },
    getMeta(key) {
      return read(STORES.meta, (store) => store.get(key)).then((record) => record?.value ?? null);
    },
    deleteMeta(key) {
      return write(STORES.meta, (store) => store.delete(key));
    },
  };
}
