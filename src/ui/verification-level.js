/**
 * A cross-origin witness is independent only when both logs are loaded and
 * the receipt's issuer and counterparty origins differ. Locally bundled
 * receipts alone can establish internal consistency, never strong coverage.
 */
export function verificationLevel(result) {
  const crossWitnesses = new Map();
  const localCoverage = (result?.coverage || []).map((item) => ({
    ...item,
    crossOriginTo: -1,
  }));
  const byDid = new Map(localCoverage.map((item) => [item.did, item]));
  if (!result?.ok) return { level: "invalid", crossWitnesses, coverage: localCoverage };

  const loadedDids = new Set(
    (result.logs || []).flatMap((log) => (log.agents || []).filter((agent) => agent.ok).map((agent) => agent.did)),
  );
  for (const item of result.receipts || []) {
    const receipt = item?.receipt;
    if (!item?.ok || item.checks?.seenHead !== true) continue;
    if (!receipt?.issuer?.did || !receipt?.seenHead?.did || receipt.issuer.origin === receipt.counterparty?.origin) continue;
    const issuerIsLoaded = loadedDids.has(receipt.issuer.did) && item.checks?.issuerHead === true;
    if (!issuerIsLoaded && !item.independentAnchor) continue;
    if (!loadedDids.has(receipt.seenHead.did)) continue;
    const did = receipt.seenHead.did;
    const seq = receipt.seenHead.seq;
    crossWitnesses.set(did, Math.max(crossWitnesses.get(did) ?? -1, seq));
  }
  for (const [did, seq] of crossWitnesses) {
    const item = byDid.get(did);
    if (item) item.crossOriginTo = Math.max(item.crossOriginTo, seq);
  }
  return {
    level: crossWitnesses.size ? "strong" : "bounded",
    crossWitnesses,
    coverage: localCoverage,
  };
}
