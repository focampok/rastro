# Formato de Rastro / Rastro format

## Español

### Bitácora `rastro-log-v1`

El documento exportado incluye `format`, `exportedAt`, `agents[]` y `witness`. Cada agente declara `did`, `publicKey`, `head` y `entries`. Cada entrada contiene `did`, `seq` (desde 0, consecutivo), `timestamp` UTC, `what`, `permission`, `dataRef`, `why`, `prev`, `hash` y `signature`. El contenido sensible se redacta antes de guardar; no se exportan llaves privadas, claves BYOK, tokens, contraseñas, prompts ni resultados crudos.

El hash y la firma se calculan sobre el payload sin `hash` ni `signature`, serializado con JSON canónico RFC 8785 (JCS), SHA-256 y Ed25519. `prev` enlaza con la entrada anterior; génesis usa 64 ceros. La identidad `did:key` codifica la clave pública Ed25519 con multicodec y multibase. La clave privada se genera en WebCrypto como no extraíble.

### Recibos `rastro-receipt-v1`

Un recibo firmado declara `issuer`, `counterparty`, `interaction`, `head`, `nonce`, `issuedAt` y opcionalmente `seenHead`. `id` es SHA-256 del payload canónico sin `signature`; la firma Ed25519 cubre ese payload. El recibo acredita que su emisor declaró ese head en ese momento. No certifica la verdad del contenido ni protege entradas posteriores al head.

### Almacenamiento y guardia

IndexedDB guarda identidades, entradas y recibos por origen. El verificador local mantiene cabezas vistas y anclas. La política pública tiene `default: "deny"`; las reglas de denegación prevalecen. Los estados son `active` (motor y auditoría disponibles), `deny-all` (política/manifiesto/auditoría no disponibles: la envoltura deniega), e `inactive` (el motor no se pudo envolver o el plan cambió de forma: controles propios protegidos deshabilitados).

### Verificación

El verificador devuelve códigos estables (`format`, `agent`, `entry`, `head`, `rewrite`, `witness`, `receipt`) junto con parámetros. La UI traduce los códigos al idioma elegido. Un resultado no verde es inválido. El nivel fuerte exige un recibo verificado con ambos heads coincidentes: el DID observado y el DID emisor deben tener sus bitácoras cargadas, y los orígenes del emisor y de la contraparte deben ser distintos. Un recibo incluido solo en la exportación de su propio origen no cuenta como testigo cruzado. También cuenta un ancla independiente guardada por el verificador si cumple las mismas comprobaciones. El nivel acotado indica que la cadena es internamente válida, pero no cumple ese criterio. La cobertura se informa por DID y distingue la parte respaldada por testigo cruzado de los recibos locales.

Casos de referencia: **A sola → acotada** (aunque A incluya recibos); **A + B → fuerte** cuando los recibos coinciden y ambas bitácoras están cargadas; **A reescrita sola → acotada** si la cadena re-firmada es internamente válida; **A reescrita + B → inválida** cuando el recibo independiente de B contradice el head reescrito de A.

## English

### `rastro-log-v1` ledger

An export contains `format`, `exportedAt`, `agents[]`, and `witness`. Each agent declares `did`, `publicKey`, `head`, and `entries`. An entry contains `did`, consecutive `seq` starting at 0, UTC `timestamp`, `what`, `permission`, `dataRef`, `why`, `prev`, `hash`, and `signature`. Sensitive values are redacted before storage. Private keys, BYOK keys, tokens, passwords, raw prompts, and raw results are excluded.

Hashing and signing cover the payload without `hash` and `signature`, serialized with RFC 8785 canonical JSON (JCS), SHA-256, and Ed25519. `prev` links to the prior entry; genesis uses 64 zeroes. `did:key` encodes the Ed25519 public key with multicodec and multibase. WebCrypto creates the private key as non-extractable.

### `rastro-receipt-v1` receipts

A signed receipt declares `issuer`, `counterparty`, `interaction`, `head`, `nonce`, `issuedAt`, and optional `seenHead`. `id` is SHA-256 of the canonical payload without `signature`; Ed25519 signs that payload. The receipt proves its issuer declared a head at that time. It does not establish content truth or cover entries after that head.

### Storage and permission guard

IndexedDB stores identities, entries, and receipts per origin. The local verifier stores seen heads and receipt anchors. Public policy uses `default: "deny"`; deny rules take precedence. States are `active` (engine and audit storage available), `deny-all` (policy, manifest, or audit unavailable, so the wrapper denies), and `inactive` (engine wrapping failed or plan shape changed, so protected page controls are disabled).

### Verification

The verifier returns stable codes (`format`, `agent`, `entry`, `head`, `rewrite`, `witness`, `receipt`) with parameters. UI text is translated to the selected language. A non-green result is invalid. The strong level requires a verified receipt with both heads matching: the observed DID and the issuer DID must have their ledgers loaded, and the issuer and counterparty origins must differ. A receipt bundled only with its own origin's export does not count as a cross-origin witness. A verifier-saved independent anchor also counts when it meets the same checks. The bounded level means the chain is internally valid but does not meet that criterion. Coverage is reported per DID and distinguishes the portion backed by a cross-origin witness from local receipts.

Reference cases: **A alone → bounded** (even when A includes receipts); **A + B → strong** when receipts match and both ledgers are loaded; **rewritten A alone → bounded** when the re-signed chain is internally valid; **rewritten A + B → invalid** when B's independent receipt contradicts A's rewritten head.
