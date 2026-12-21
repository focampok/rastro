// In-memory store with the same interface as store.js. Used by Vitest and by
// the e2e handshake test, without a DOM or IndexedDB.

import { entryKey } from "./store.js";

/**
 * Create an in-memory store.
 *
 * @param {{label?: string}} [options]
 * @returns {object} Store interface.
 */
export function createMemoryStore({ label = "memory" } = {}) {
  const agents = new Map();
  const entries = new Map();
  const witness = new Map();
  const meta = new Map();
  const locks = new Map();

  async function withLock(name, fn) {
    const previous = locks.get(name) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    locks.set(name, previous.then(() => current));
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  async function getEntries(did) {
    return [...entries.values()]
      .filter((entry) => entry.did === did)
      .map(({ key, ...entry }) => {
        void key;
        return { ...entry };
      })
      .sort((left, right) => left.seq - right.seq);
  }

  return {
    label,
    withLock,

    async putAgent(record) {
      agents.set(record.id, record);
    },
    async getAgent(id) {
      return agents.get(id) ?? null;
    },
    async getAllAgents() {
      return [...agents.values()];
    },

    async addEntry(entry) {
      const key = entryKey(entry);
      if (entries.has(key)) throw new Error(`duplicate entry ${key}`);
      entries.set(key, { ...entry, key });
    },
    async putEntry(entry) {
      entries.set(entryKey(entry), { ...entry, key: entryKey(entry) });
    },
    async getEntry(did, seq) {
      const record = entries.get(entryKey({ did, seq }));
      if (!record) return null;
      const { key, ...entry } = record;
      void key;
      return { ...entry };
    },
    getEntries,
    async getLastEntry(did) {
      const list = await getEntries(did);
      return list.length ? list[list.length - 1] : null;
    },
    async countEntries(did) {
      return [...entries.values()].filter((entry) => entry.did === did).length;
    },
    async deleteEntries(did) {
      for (const [key, entry] of entries) if (entry.did === did) entries.delete(key);
    },

    async putWitness(kind, id, receipt) {
      witness.set(`${kind}:${id}`, { key: `${kind}:${id}`, kind, id, receipt });
    },
    async listWitness() {
      return [...witness.values()];
    },
    async deleteWitnessByKind(kind) {
      for (const [key, record] of witness) if (record.kind === kind) witness.delete(key);
    },
    async clearWitness() {
      witness.clear();
    },

    async setMeta(key, value) {
      meta.set(key, value);
    },
    async getMeta(key) {
      return meta.has(key) ? meta.get(key) : null;
    },
    async deleteMeta(key) {
      meta.delete(key);
    },
  };
}
