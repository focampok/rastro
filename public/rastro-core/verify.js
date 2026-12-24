// Verification of exported Rastro ledgers and witness receipts.
//
// Log checks, per agent:
//   1. the public key matches the did:key;
//   2. every entry's did, seq and prev;
//   3. the SHA-256 hash of the canonical payload;
//   4. the Ed25519 signature;
//   5. the declared head equals the last entry's hash;
//   6. against heads this verifier saw before: a different head is only
//      accepted when the previously seen head still appears in the chain at the
//      same sequence (a normal extension). Otherwise it is a rewrite.
//
// Receipt checks:
//   - the receipt signature and shape;
//   - the issuer's declared head against the issuer's loaded chain;
//   - the issuer's seenHead against the counterparty's loaded chain.
// A receipt about a chain that is not loaded is kept as an anchor.

import { canonicalPayload, GENESIS_PREV, hashPayload } from "./chain.js";
import {
  didFromPublicKey,
  fromHex,
  parsePublicKey,
  publicKeyFromDid,
  verifyBytes,
} from "./id.js";
import { isReceipt, receiptId, verifyReceipt } from "./receipts.js";

const encoder = new TextEncoder();

function failure(kind, reason, extra = {}) {
  return { ok: false, kind, code: kind, params: extra, reason, ...extra };
}

async function verifyAgent(agent, lastSeen) {
  const did = agent?.did;
  if (typeof did !== "string" || !did) {
    const firstBreak = failure("agent", "The agent record has no did.");
    return { ok: false, did: null, entries: 0, firstBreak, rewrite: false, headUpdate: null };
  }

  let rawPublicKey;
  try {
    rawPublicKey = agent.publicKey ? parsePublicKey(agent.publicKey) : publicKeyFromDid(did);
  } catch (error) {
    const firstBreak = failure("agent", `The public key cannot be read: ${error.message}`, { did });
    return { ok: false, did, entries: 0, firstBreak, rewrite: false, headUpdate: null };
  }
  try {
    if (didFromPublicKey(rawPublicKey) !== did) {
      throw new Error("The public key does not match the did:key.");
    }
  } catch (error) {
    const firstBreak = failure("agent", error.message, { did });
    return { ok: false, did, entries: 0, firstBreak, rewrite: false, headUpdate: null };
  }

  const entries = Array.isArray(agent.entries) ? agent.entries : null;
  if (!entries) {
    const firstBreak = failure("agent", "The agent record has no entries array.", { did });
    return { ok: false, did, entries: 0, firstBreak, rewrite: false, headUpdate: null };
  }

  let previousHash = GENESIS_PREV;
  let expectedSeq = 0;
  let verified = 0;
  let firstBreak = null;

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const breakAt = (reason) => {
      firstBreak = failure("entry", reason, {
        did,
        index,
        seq: Number.isInteger(entry?.seq) ? entry.seq : null,
      });
    };
    try {
      if (entry?.did !== did) {
        breakAt("The entry belongs to a different did.");
        break;
      }
      if (entry.seq !== expectedSeq) {
        breakAt(`Expected seq ${expectedSeq}, found ${entry.seq}.`);
        break;
      }
      if (entry.prev !== previousHash) {
        breakAt("The prev hash does not match the previous entry.");
        break;
      }
      const recomputed = await hashPayload(entry);
      if (entry.hash !== recomputed) {
        breakAt("The entry hash does not match its content.");
        break;
      }
      const signature = fromHex(entry.signature || "");
      const valid = await verifyBytes(
        rawPublicKey,
        signature,
        encoder.encode(canonicalPayload(entry)),
      );
      if (!valid) {
        breakAt("The signature is not valid for this entry.");
        break;
      }
    } catch (error) {
      breakAt(`The entry cannot be verified: ${error.message}`);
      break;
    }
    previousHash = entry.hash;
    expectedSeq += 1;
    verified += 1;
  }

  if (!firstBreak && verified !== entries.length) {
    firstBreak = failure("entry", "The chain stopped before the last entry.", {
      did,
      index: verified,
      seq: entries[verified]?.seq ?? null,
    });
  }

  const computedHead = entries.length ? entries[entries.length - 1].hash : GENESIS_PREV;
  if (!firstBreak && agent.head !== computedHead) {
    firstBreak = failure("head", "The declared head does not match the last entry hash.", {
      did,
      index: entries.length,
      seq: entries.length ? entries[entries.length - 1].seq : null,
    });
  }

  let rewrite = null;
  if (!firstBreak && lastSeen?.has(did)) {
    const seen = lastSeen.get(did);
    const headChanged = seen && seen.head && seen.head !== computedHead;
    const priorEntries = seen && (seen.seq > 0 || seen.head !== GENESIS_PREV);
    if (headChanged && priorEntries) {
      const stillPresent = entries.some(
        (entry) => entry.hash === seen.head && entry.seq === seen.seq,
      );
      if (!stillPresent) {
        rewrite = failure(
          "rewrite",
          "la cadena actual no contiene el head visto",
          { did, index: seen.seq, seq: seen.seq, seenHead: seen.head },
        );
        firstBreak = rewrite;
      }
    }
  }

  return {
    ok: !firstBreak,
    did,
    entries: entries.length,
    head: computedHead,
    firstBreak,
    rewrite: Boolean(rewrite),
    headUpdate: firstBreak ? null : { did, head: computedHead, seq: entries.length ? entries.length - 1 : -1 },
  };
}

/**
 * Verify a rastro-log-v1 document.
 *
 * @param {object} log Parsed export.
 * @param {Map<string, {head: string, seq: number}>} [lastSeen] Heads this verifier saw before.
 * @returns {Promise<object>} Result with overall status and per-agent details.
 */
export async function verifyLog(log, lastSeen = new Map()) {
  const checkedAt = new Date().toISOString();
  if (!log || typeof log !== "object" || Array.isArray(log)) {
    return {
      ok: false,
      checkedAt,
      agents: [],
      firstBreak: failure("format", "The file is not a JSON object."),
    };
  }
  if (log.format !== "rastro-log-v1") {
    return {
      ok: false,
      checkedAt,
      agents: [],
      firstBreak: failure("format", `Unknown format: ${String(log.format)}.`),
    };
  }
  if (!Array.isArray(log.agents) || log.agents.length === 0) {
    return {
      ok: false,
      checkedAt,
      agents: [],
      firstBreak: failure("format", "The export contains no agents."),
    };
  }

  const agents = [];
  for (const agent of log.agents) {
    agents.push(await verifyAgent(agent, lastSeen));
  }
  const failed = agents.find((agent) => !agent.ok);
  const headUpdates = agents.filter((agent) => agent.headUpdate).map((agent) => agent.headUpdate);
  return {
    ok: agents.every((agent) => agent.ok),
    checkedAt,
    agents,
    firstBreak: failed?.firstBreak ?? null,
    headUpdates,
  };
}

/**
 * Verify one or more ledgers plus witness receipts.
 *
 * @param {Array<object>} documents Ledgers and receipts.
 * @param {{lastSeen?: Map, anchors?: Array<object>}} [options]
 * @returns {Promise<object>} Combined result, first break, anchors to persist and coverage.
 */
export async function verifyDocuments(documents, { lastSeen = new Map(), anchors = [] } = {}) {
  const checkedAt = new Date().toISOString();
  const logs = [];
  const receipts = [];
  const standaloneReceipts = new Set();
  const inputBreaks = [];

  if (!Array.isArray(documents)) {
    return {
      ok: false,
      checkedAt,
      logs: [],
      receipts: [],
      firstBreak: failure("format", "The verifier expects an array of documents."),
      anchors: [],
      coverage: [],
    };
  }

  for (const document of documents) {
    if (isReceipt(document)) {
      receipts.push(document);
      standaloneReceipts.add(document);
      continue;
    }
    if (document && typeof document === "object" && document.format === "rastro-log-v1") {
      logs.push(document);
      // Receipts travel inside the export's witness object (issued + held).
      for (const receipt of [
        ...(document.witness?.issued || []),
        ...(document.witness?.held || []),
      ]) {
        if (isReceipt(receipt)) receipts.push(receipt);
      }
      continue;
    }
    inputBreaks.push(
      failure("format", "Unsupported document: expected rastro-log-v1 or rastro-receipt-v1."),
    );
  }

  const logResults = [];
  for (const log of logs) logResults.push(await verifyLog(log, lastSeen));

  // Keep the entries lists (verifyLog returns counts, not the source arrays).
  const sourceByDid = new Map();
  for (const log of logs) {
    for (const agent of log.agents || []) {
      sourceByDid.set(agent.did, {
        publicKey: agent.publicKey,
        head: agent.head,
        entries: Array.isArray(agent.entries) ? agent.entries : [],
      });
    }
  }
  const logIndex = new Map();
  for (const [did, source] of sourceByDid) {
    logIndex.set(did, {
      ...source,
      bySeq: new Map(source.entries.map((entry) => [entry.seq, entry])),
    });
  }

  const candidates = [...anchors, ...receipts];
  const independentAnchors = new Set([...anchors, ...standaloneReceipts]);
  const seenIds = new Set();
  const receiptResults = [];
  const verifiedReceipts = [];
  let witnessBreak = null;

  for (const receipt of candidates) {
    const verified = await verifyReceipt(receipt);
    if (!verified.ok) {
      receiptResults.push({ ok: false, error: verified.error, receipt });
      if (!witnessBreak) {
        witnessBreak = failure("receipt", verified.error, { receiptId: null });
      }
      continue;
    }
    if (seenIds.has(verified.id)) continue;
    seenIds.add(verified.id);
    const checks = { issuerHead: null, seenHead: null };

    const issuerLog = logIndex.get(receipt.issuer.did);
    if (issuerLog) {
      const target = issuerLog.bySeq.get(receipt.head.seq);
      checks.issuerHead = Boolean(target && target.hash === receipt.head.hash);
      if (!checks.issuerHead && !witnessBreak) {
        witnessBreak = failure(
          "witness",
          `reescritura detectada por el testigo ${receipt.issuer.did} (${receipt.issuer.origin}), recibo ${verified.id}, seq ${receipt.head.seq}`,
          {
            did: receipt.issuer.did,
            seq: receipt.head.seq,
            receiptId: verified.id,
            witness: receipt.issuer.did,
            witnessOrigin: receipt.issuer.origin,
            chain: "issuer",
          },
        );
      }
    }

    if (receipt.seenHead) {
      const counterpartyDid = receipt.seenHead.did || receipt.counterparty.did;
      const counterpartyLog = counterpartyDid ? logIndex.get(counterpartyDid) : null;
      if (counterpartyLog) {
        const target = counterpartyLog.bySeq.get(receipt.seenHead.seq);
        checks.seenHead = Boolean(target && target.hash === receipt.seenHead.hash);
        if (!checks.seenHead && !witnessBreak) {
          witnessBreak = failure(
            "witness",
            `reescritura detectada por el testigo ${receipt.issuer.did} (${receipt.issuer.origin}), recibo ${verified.id}, seq ${receipt.seenHead.seq}`,
            {
              did: counterpartyDid,
              seq: receipt.seenHead.seq,
              receiptId: verified.id,
              witness: receipt.issuer.did,
              witnessOrigin: receipt.issuer.origin,
              chain: "counterparty",
            },
          );
        }
      }
    }

    if (checks.issuerHead !== false && checks.seenHead !== false) verifiedReceipts.push(receipt);
    receiptResults.push({
      ok: checks.issuerHead !== false && checks.seenHead !== false,
      id: verified.id,
      receipt,
      independentAnchor: independentAnchors.has(receipt),
      issuer: receipt.issuer,
      checks,
    });
  }

  const logBreak = logResults.find((result) => !result.ok)?.firstBreak || null;
  const firstBreak = logBreak || inputBreaks[0] || witnessBreak || null;

  const coverage = [];
  for (const did of logIndex.keys()) {
    let own = -1;
    let witnessed = -1;
    for (const receipt of verifiedReceipts) {
      if (receipt.issuer.did === did) own = Math.max(own, receipt.head.seq);
      if (receipt.seenHead?.did === did) witnessed = Math.max(witnessed, receipt.seenHead.seq);
    }
    coverage.push({ did, protectedTo: Math.max(own, witnessed), own, witnessed });
  }

  return {
    ok: !firstBreak,
    checkedAt,
    logs: logResults,
    receipts: receiptResults,
    firstBreak,
    anchors: verifiedReceipts,
    coverage,
  };
}
