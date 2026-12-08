# Rutli · Extractos del piloto integrado

Estos bloques **sí vienen del código del piloto de Rutli**. Son extractos de lectura: se muestran las funciones importantes, sin copiar la aplicación, esquemas, configuraciones de conexión, rutas internas de los servicios ni datos de operación. Los tipos y dependencias que no forman parte del fragmento se omiten intencionalmente.

## Móvil · Guardar primero, transmitir después

**Archivos privados siguen privados.** La operación persiste la solicitud con su clave antes de enviarla. Si la respuesta se pierde, conserva esa misma solicitud; un formulario nuevo no puede reemplazar el intento pendiente. Si cambió la sesión mientras se escribía, el envío no sale.

```ts
// One in-flight operation per scope across screens in this app process.
// The server's idempotency receipt remains the cross-process authority.
const active = new Set<string>();
export async function sendRecoverably<T>(scopeKey: string, storage: RecoveryStorage,
  proposed: PendingContribution | null, assertActor: () => void,
  transmit: (pending: PendingContribution) => Promise<T>): Promise<T> {
  if (active.has(scopeKey)) throw new Error('Contribution is already being processed');
  active.add(scopeKey);
  try {
    assertActor();
    const saved = decodePending(await storage.read());
    assertActor();
    // A newly composed form must never overwrite or silently transmit an
    // earlier uncertain submission. Recovery is always an explicit action.
    if (saved && proposed) throw new Error('Recover the prior contribution first');
    const pending = saved ?? proposed;
    if (!pending) throw new Error('No pending contribution');
    if (!saved) {
      const encoded = JSON.stringify(pending);
      decodePending(encoded);
      await storage.write(encoded);
    }
    assertActor();
    const result = await transmit(pending);
    // Successful HTTP response is the only automatic removal condition.
    // A deletion error leaves the original key available for safe replay.
    await storage.remove();
    return result;
  } finally { active.delete(scopeKey); }
}
```

**Qué mirar:** la secuencia `storage.write` → `transmit` → `storage.remove`. El bloqueo en memoria evita dobles envíos dentro del proceso, pero no reemplaza el recibo persistente del servidor.

## Servidor · Serializar el cambio sobre PostgreSQL

En el piloto de QA, las operaciones escriben sobre un agregado **acotado y sintético**, no sobre el catálogo de producción. Se bloquea la fila, se valida el estado antes y después y sólo se escribe si cambió. El ayudante de transacción (omitido) confirma o revierte el cambio.

```ts
  async transact<T>(operation: (snapshot: PilotSnapshot) => { snapshot: PilotSnapshot; result: T }): Promise<T> {
    return this.inTransaction(async (client) => {
      const loaded = await client.query<{ snapshot: unknown }>(
        'SELECT snapshot FROM ' + this.table + ' WHERE id = 1 AND marker = $1 FOR UPDATE', ['rutli-p2-synthetic-v1']);
      const row = loaded.rows[0];
      if (!row || loaded.rowCount !== 1) throw new Error('P2 state not initialized');
      const original = snapshotSchema.parse(row.snapshot);
      const baseline = JSON.stringify(original);
      const next = operation(original);
      const validated = snapshotSchema.parse(next.snapshot);
      if (baseline !== JSON.stringify(validated)) {
        const updated = await client.query('UPDATE ' + this.table + ' SET snapshot = $1::jsonb WHERE id = 1 AND marker = $2',
          [JSON.stringify(validated), 'rutli-p2-synthetic-v1']);
        if (updated.rowCount !== 1) throw new Error('P2 state update failed');
      }
      return next.result;
    });
  }
```

**Qué mirar:** `FOR UPDATE` protege el estado mientras se procesa el cambio; el recibo y la aportación se conservan en el mismo agregado. No hay que extrapolar ese almacenamiento a la escala de producción.

## Cómo se verificó

- La prueba integrada del piloto pierde la respuesta después del envío, recupera el intento en Android y verifica el mismo recibo y una sola aportación en PostgreSQL.
- Las pruebas del cliente cubren almacenamiento fallido, cambio de sesión e intentos simultáneos.
- Para probar las invariantes sin acceso a Rutli, este repositorio incluye [una reconstrucción con SQLite](registro.py) y [sus pruebas](test_registro.py). **No es el código anterior ejecutado en otro motor.**

**English:** Original excerpts from the private Rutli QA pilot. The client persists the exact attempt before sending; PostgreSQL serializes updates with a row lock. The standalone SQLite sample is a separate reconstruction.
