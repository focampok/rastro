const TEXT = {
  es: {
    title: "Reporte de evidencia técnica de trazabilidad",
    unavailable: "no disponible",
    simulated: "El escenario de demostración usa datos simulados.",
    disclaimer: "Este reporte es evidencia técnica de trazabilidad; no es asesoría legal ni certificación.",
    verification: "Verificación", strong: "Verificada con testigo cruzado", bounded: "Internamente válida (sin testigo cruzado)", invalid: "No válida",
    map: "Correspondencia técnica orientativa", eu: "EU AI Act art. 12: registros de eventos", iso: "ISO/IEC 42001: registros y trazabilidad del sistema de gestión",
    no: "No disponible",
  },
  en: {
    title: "Technical traceability evidence report",
    unavailable: "not available",
    simulated: "The demo scenario uses simulated data.",
    disclaimer: "This report is technical traceability evidence, not legal advice or certification.",
    verification: "Verification", strong: "Verified with cross-origin witness", bounded: "Internally valid (no cross-origin witness)", invalid: "Invalid",
    map: "Indicative technical mapping", eu: "EU AI Act art. 12: event records", iso: "ISO/IEC 42001: management system records and traceability",
    no: "Not available",
  },
};

export function generateEvidenceReport({ ledger, verification, policy, policyHash, origin, language = "en", agentInfo = [] }) {
  const t = TEXT[language] || TEXT.en;
  const agents = Array.isArray(ledger?.agents) ? ledger.agents : [];
  const entries = agents.flatMap((agent) => (agent.entries || []).map((entry) => ({ ...entry, did: agent.did })));
  const byDid = new Map(agentInfo.map((item) => [item.did, item]));
  const eventCounts = {};
  const decisions = { allowed: {}, blocked: {} };
  for (const entry of entries) {
    const kind = String(entry.what || "unknown").split(/[ :]/)[0] || "unknown";
    eventCounts[kind] = (eventCounts[kind] || 0) + 1;
    const outcome = String(entry.what || "").startsWith("action allowed") ? "allowed" : String(entry.what || "").startsWith("action blocked") ? "blocked" : null;
    if (outcome) {
      const match = String(entry.permission || "").match(/(?:^|; )rule=([^;]+)/);
      const key = match?.[1] || t.unavailable;
      decisions[outcome][key] = (decisions[outcome][key] || 0) + 1;
    }
  }
  const stamps = entries.map((entry) => entry.timestamp).filter((value) => typeof value === "string").sort();
  const coverage = verification?.coverage || [];
  const primary = coverage[0];
  const level = verification?.ok ? (primary?.protectedTo >= 0 ? "strong" : "bounded") : "invalid";
  const report = {
    format: "rastro-evidence-report-v1",
    generatedAt: new Date().toISOString(),
    language,
    title: t.title,
    inventory: agents.map((agent) => ({
      did: agent.did || t.unavailable,
      name: byDid.get(agent.did)?.agent || t.unavailable,
      network: byDid.get(agent.did)?.network || t.unavailable,
      origin: byDid.get(agent.did)?.origin || origin || t.unavailable,
    })),
    period: { first: stamps[0] || t.unavailable, last: stamps.at(-1) || t.unavailable },
    eventCounts,
    policy: policy ? { id: policy.network || t.unavailable, default: policy.default || t.unavailable, rules: policy.rules || [], sha256: policyHash || t.unavailable } : t.unavailable,
    decisions,
    witnessCoverage: coverage.map((item) => ({ did: item.did, protectedTo: item.protectedTo >= 0 ? item.protectedTo : t.unavailable })),
    verification: {
      ok: Boolean(verification?.ok),
      level: t[level],
      firstBreak: verification?.firstBreak ? {
        code: verification.firstBreak.code || verification.firstBreak.kind || t.unavailable,
        did: verification.firstBreak.did || t.unavailable,
        index: Number.isInteger(verification.firstBreak.index) ? verification.firstBreak.index : t.unavailable,
        seq: Number.isInteger(verification.firstBreak.seq) ? verification.firstBreak.seq : t.unavailable,
        receiptId: verification.firstBreak.receiptId || t.unavailable,
      } : t.unavailable,
    },
    technicalMapping: { [t.eu]: "Recorded event timeline and types are available for review; legal sufficiency depends on the system context and governance." , [t.iso]: "Ledger records and witness references can support traceability review; this does not establish conformity." },
    notices: [t.simulated, t.disclaimer],
  };
  const safeReport = redact(report);
  return { json: safeReport, markdown: toMarkdown(safeReport, t) };
}

function toMarkdown(report, t) {
  const firstBreak = typeof report.verification.firstBreak === "string"
    ? report.verification.firstBreak
    : `${report.verification.firstBreak.code}; did=${report.verification.firstBreak.did}; index=${report.verification.firstBreak.index}; seq=${report.verification.firstBreak.seq}; receipt=${report.verification.firstBreak.receiptId}`;
  const lines = [`# ${report.title}`, "", `Generated: ${report.generatedAt}`, "", ...report.notices.map((notice) => `> ${notice}`), "", `## ${t.verification}`, "", `- Status: ${report.verification.level}`, `- First break: ${firstBreak}`, "", "## Agent inventory", ""];
  for (const item of report.inventory) lines.push(`- ${item.name} — ${item.did} — ${item.network} — ${item.origin}`);
  lines.push("", "## Period", "", `- First: ${report.period.first}`, `- Last: ${report.period.last}`, "", "## Event counts", "", ...Object.entries(report.eventCounts).map(([kind, count]) => `- ${kind}: ${count}`), "", "## Policy", "", `- ID: ${typeof report.policy === "object" ? report.policy.id : t.unavailable}`, `- Default: ${typeof report.policy === "object" ? report.policy.default : t.unavailable}`, `- SHA-256: ${typeof report.policy === "object" ? report.policy.sha256 : t.unavailable}`, "", "## Decision counts", "");
  for (const outcome of ["allowed", "blocked"]) lines.push(`### ${outcome}`, "", ...Object.entries(report.decisions[outcome]).map(([rule, count]) => `- ${rule}: ${count}`));
  lines.push("", "## Witness coverage", "", ...report.witnessCoverage.map((item) => `- ${item.did}: ${item.protectedTo}`), "", `## ${t.map}`, "", ...Object.entries(report.technicalMapping).map(([heading, note]) => `### ${heading}\n\n${note}`));
  return lines.join("\n");
}
import { redact } from "../../public/rastro-core/redact.js";
