# Rutli · De la aportación pendiente a su recibo

Extractos originales del **piloto aislado de QA**. Esta lectura une cliente, reglas de negocio, transacción y pruebas. Se omiten infraestructura privada, configuraciones, datos, rutas de servicios y modelos generados. Los bloques son para leer, no para copiar como una aplicación independiente.

## Ruta de lectura

1. [Cliente: valida el borrador y conserva su identidad](#1-cliente-valida-el-borrador-y-conserva-su-identidad)
2. [Dominio: diferencia reintento, duplicado y corrección](#2-dominio-diferencia-reintento-duplicado-y-corrección)
3. [Persistencia: serializa la modificación](#3-persistencia-serializa-la-modificación)
4. [Pruebas: qué falla y qué debería sobrevivir](#4-pruebas-qué-falla-y-qué-debería-sobrevivir)

## 1. Cliente: valida el borrador y conserva su identidad

El registro local incluye una versión, la clave original y el cuerpo que se envía. Si hay datos corruptos, falla en vez de adivinar. Si el envío queda incierto, el formulario nuevo no puede sobrescribirlo. El borrador se elimina sólo después de una respuesta exitosa. `Claim` y los tipos de almacenamiento pertenecen al proyecto privado y se omiten aquí.

```ts
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function bounded(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}
function coordinate(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= max;
}
function isClaim(value: unknown): value is Claim {
  if (!isObject(value) || Object.keys(value).some((key) =>
    !['point', 'kind', 'observedOn', 'routeId', 'direction', 'stopId', 'replacesId'].includes(key))) return false;
  const point = value.point;
  return isObject(point) && Object.keys(point).length === 3 && bounded(point.name, 80)
    && coordinate(point.latitude, 90) && coordinate(point.longitude, 180)
    && (value.kind === 'boarding_point' || value.kind === 'route_passage')
    && typeof value.observedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.observedOn)
    && ['routeId', 'direction', 'stopId', 'replacesId'].every((key) =>
      value[key] === undefined || bounded(value[key], 100));
}
export function decodePending(raw: string | null): PendingContribution | null {
  if (raw === null) return null;
  const value: unknown = JSON.parse(raw);
  if (!isObject(value) || Object.keys(value).length !== 3 || value.version !== 1 ||
    !bounded(value.key, 100) || !isClaim(value.body)) throw new Error('Pending contribution cannot be read');
  return { version: 1, key: value.key, body: value.body };
}
```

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

## 2. Dominio: diferencia reintento, duplicado y corrección

La misma clave con el mismo contenido recupera el registro ya aceptado. Una clave reutilizada con otro contenido reporta conflicto. Una observación parecida no es automáticamente la misma operación: se distingue de una segunda observación y de una corrección de un hecho anterior.

```ts
  snapshot(): PilotSnapshot {
    return structuredClone({ version: 1, claims: [...this.claims.values()].map((entry) =>
      ({ ...entry, observations: [...entry.observations.entries()] })), receipts: [...this.receipts.entries()] });
  }

  create(actor: string, input: CreateClaim, key?: string): Contribution {
    const day = this.day();
    this.assertDate(input.observedOn, day);
    const candidate = this.candidate(input);
    const replacesId = input.replacesId ?? null;
    const fingerprint = JSON.stringify([candidate, input.observedOn, replacesId]);
    const receiptKey = key ? JSON.stringify([actor, key]) : undefined;
    const receipt = receiptKey && this.receipts.get(receiptKey);
    if (receipt) {
      if (receipt.fingerprint !== fingerprint) this.conflict('Idempotency key belongs to a different submission');
      return this.view(this.get(receipt.id), day);
    }

    const matched = [...this.claims.values()].find((entry) =>
      !entry.superseded && !entry.duplicateOf && entry.status !== 'rejected' &&
      entry.replacesId === replacesId && this.sameFact(entry.candidate, candidate));
    if (matched?.author === actor) {
      if (receiptKey) {
        if (this.receipts.size >= MAX_RECEIPTS) this.capacity();
        this.receipts.set(receiptKey, { id: matched.candidate.id, fingerprint });
      }
      return this.view(matched, day);
    }
    if (replacesId) {
      const prior = this.get(replacesId);
      const before = prior.candidate;
      if (prior.superseded || prior.duplicateOf || !prior.everConfirmed ||
        before.kind !== candidate.kind || before.routeId !== candidate.routeId || before.direction !== candidate.direction ||
        before.stopId !== candidate.stopId || this.sameFact(before, candidate)) {
        this.invalid('Correction must preserve the earlier claim identity and change its point');
      }
    }
    if (this.claims.size >= MAX_CLAIMS || (receiptKey && this.receipts.size >= MAX_RECEIPTS)) this.capacity();
    const id = this.makeId();
    if (!id || this.claims.has(id)) throw new RutliError('RUTLI_INTERNAL_ERROR', 500, 'Pilot identifier unavailable');
    const entry: Entry = { author: actor, candidate: { ...candidate, id }, observedOn: input.observedOn,
      status: matched ? 'needs_evidence' : 'pending', reason: matched ? 'duplicate' : null,
      duplicateOf: matched?.candidate.id ?? null, replacesId, superseded: false,
      observations: new Map([[actor, { day: input.observedOn, verdict: 'corroborate' }]]),
      reviewedDates: [], everConfirmed: false, audit: [],
    };
    this.claims.set(id, entry);
    if (receiptKey) this.receipts.set(receiptKey, { id, fingerprint });
    return this.view(entry, day);
  }
```

## 3. Persistencia: serializa la modificación

El piloto lee y bloquea un agregado sintético. Comprueba el esquema antes y después de aplicar la lógica. El ayudante de transacción, que no se publica aquí, confirma o revierte toda la operación. La técnica no describe el esquema que usaría el catálogo de producción.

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

## 4. Pruebas: qué falla y qué debería sobrevivir

Los siguientes casos son código de pruebas del cliente. Los ayudantes y los datos sintéticos no se incluyen. Las pruebas de integración del piloto, separadas de estos fragmentos, verificaron la recuperación en Android y la unicidad del registro en PostgreSQL. Son evidencia de QA, no de tráfico real ni despliegue.

```ts
  it('retains exact request on uncertain failure and resumes only on explicit retry', async () => {
    const storage = memory();
    const send = vi.fn().mockRejectedValueOnce(new Error('lost response')).mockResolvedValueOnce({ id: 'existing' });
    await expect(sendRecoverably('scope', storage, proposal, () => {}, send)).rejects.toThrow('lost response');
    expect(decodePending(await storage.read())).toEqual(proposal);
    await expect(sendRecoverably('scope', storage, { ...proposal, key: 'other' }, () => {}, send)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
    expect(await sendRecoverably('scope', storage, null, () => {}, send)).toEqual({ id: 'existing' });
    expect(send.mock.calls[1]?.[0]).toEqual(proposal);
    expect(await storage.read()).toBeNull();
  });
  it('does not transmit when storage is unavailable or actor changes during persistence', async () => {
    const storage = memory();
    const send = vi.fn();
    const broken = { ...storage, write: async () => { throw new Error('storage failed'); } };
    await expect(sendRecoverably('scope', broken, proposal, () => {}, send)).rejects.toThrow();
    let allowed = true;
    const switching = { ...storage, write: async (value: string) => { await storage.write(value); allowed = false; } };
    await expect(sendRecoverably('scope', switching, proposal, () => {
      if (!allowed) throw new Error('actor changed');
    }, send)).rejects.toThrow('actor changed');
    expect(send).not.toHaveBeenCalled();
    expect(decodePending(await storage.read())).toEqual(proposal);
  });
```

La [reconstrucción ejecutable](registro.py) usa SQLite y [pruebas propias](test_registro.py) para mostrar las invariantes en un repositorio abierto. No ejecuta los extractos anteriores.

[Volver al caso](README.md) · [Índice del portafolio](../README.md)
