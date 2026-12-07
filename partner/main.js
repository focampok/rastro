// The partner origin boots its own published network, just like any agentic site.
// Rastro can also load this network from its origin (spec §6).

const status = document.getElementById("partner-status");

try {
  // The runtime is vendored in public/ and loaded by URL at runtime.
  const runtimeUrl = `${location.origin}/runtime/index.js`;
  const { boot } = await import(/* @vite-ignore */ runtimeUrl);
  await boot("#agent-app", {
    originUrl: new URL("./", location.href).href,
    sandboxWorkerUrl: "/runtime/sandbox-worker.js",
  });
  status.textContent = "Red simulada cargada. Datos de demostración.";
} catch (error) {
  console.error("Partner runtime boot failed", error);
  status.textContent = `No se pudo cargar la red simulada: ${error?.message || error}`;
}
