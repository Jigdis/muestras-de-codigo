import { randomUUID, createHash } from "node:crypto";
import { BadRequestError, ConflictError, NotFoundError, type Artifact, type ArtifactInput, type ArtifactPatch, type ArtifactService, type ArtifactStore, type ArtifactVersion, type TenantContext } from "./contracts.ts";

/** Valida y normaliza el input de un Artifact (FS-051 FR-001). */
export function validateArtifactInput(input: ArtifactInput): { name: string; contentType: string; metadata: Record<string, unknown> } {
  if (!input || typeof input !== "object") throw new BadRequestError("Artifact input is required");
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 255) throw new BadRequestError("Artifact name must be 1-255 characters");
  const contentType = typeof input.contentType === "string" ? input.contentType.trim() : "";
  if (!contentType || contentType.length > 200) throw new BadRequestError("Artifact contentType is required (max 200 chars)");
  const metadata = input.metadata && typeof input.metadata === "object" ? { ...input.metadata } : {};
  return { name, contentType, metadata };
}

const cloneArtifact = (a: Artifact): Artifact => ({ ...a, metadata: { ...a.metadata }, createdAt: new Date(a.createdAt), updatedAt: new Date(a.updatedAt) });
const cloneVersion = (v: ArtifactVersion): ArtifactVersion => ({ ...v, createdAt: new Date(v.createdAt) });

/** Calcula un checksum SHA-256 estable a partir de bytes (FS-051 FR-001). */
export function sha256(body: Buffer): string {
  return createHash("sha256").update(body).digest("hex");
}

/** InMemory ArtifactStore (FS-051 FR-002) — para tests y modo fake. */
export class InMemoryArtifactStore implements ArtifactStore {
  private readonly buckets = new Map<string, Buffer>();
  async upload(tenantId: string, key: string, body: Buffer, _contentType?: string): Promise<void> {
    this.buckets.set(`${tenantId}:${key}`, Buffer.from(body));
  }
  async download(tenantId: string, key: string): Promise<Buffer> {
    const data = this.buckets.get(`${tenantId}:${key}`);
    if (!data) throw new NotFoundError("Artifact bytes not found");
    return Buffer.from(data);
  }
  async delete(tenantId: string, key: string): Promise<void> {
    this.buckets.delete(`${tenantId}:${key}`);
  }
  async getSignedUrl(): Promise<string> {
    throw new BadRequestError("Signed URLs are not available for local storage");
  }
}

/** Claves de almacenamiento namespaced por tenant (FS-051 FR-003 / TEN-001). */
export function storageKey(tenantId: string, artifactId: string, version: number): string {
  return `${tenantId}/${artifactId}/v${version}`;
}

/**
 * Servicio en memoria de Artifacts (FS-051) para tests y modo fake.
 * Implementa ArtifactService con metadata transaccional + ArtifactStore port
 * para bytes y autorización por tenant namespace (FR-003).
 */
export class InMemoryArtifactService implements ArtifactService {
  readonly artifacts = new Map<string, Artifact>();
  readonly versionRecords = new Map<string, ArtifactVersion[]>();
  readonly store: ArtifactStore;

  constructor(store: ArtifactStore = new InMemoryArtifactStore()) {
    this.store = store;
  }

  private getArtifact(context: TenantContext, id: string): Artifact {
    const artifact = this.artifacts.get(id);
    if (!artifact || artifact.tenantId !== context.tenantId) throw new NotFoundError("Artifact not found");
    return artifact;
  }

  async list(context: TenantContext): Promise<readonly Artifact[]> {
    return [...this.artifacts.values()].filter((a) => a.tenantId === context.tenantId && a.status === "active").map(cloneArtifact);
  }
  async get(context: TenantContext, id: string): Promise<Artifact> {
    return cloneArtifact(this.getArtifact(context, id));
  }
  async create(context: TenantContext, input: ArtifactInput, body: Buffer): Promise<Artifact> {
    const { name, contentType, metadata } = validateArtifactInput(input);
    const now = new Date();
    const id = randomUUID();
    const tenantId = context.tenantId;
    const checksum = sha256(body);
    const key = storageKey(tenantId, id, 1);
    const duplicate = [...this.artifacts.values()].some((a) => a.tenantId === tenantId && a.name === name && a.status !== "archived");
    if (duplicate) throw new ConflictError(undefined, "Artifact with this name already exists for the tenant");
    await this.store.upload(tenantId, key, body, contentType);
    const artifact: Artifact = { id, tenantId, name, contentType, size: body.length, storageKey: key, checksum, metadata, status: "active", currentVersion: 1, createdAt: now, updatedAt: now };
    this.artifacts.set(id, artifact);
    const version: ArtifactVersion = { id: randomUUID(), artifactId: id, tenantId, version: 1, storageKey: key, checksum, size: body.length, changelog: null, createdAt: now };
    this.versionRecords.set(id, [version]);
    return cloneArtifact(artifact);
  }
  async update(context: TenantContext, id: string, patch: ArtifactPatch): Promise<Artifact> {
    const current = this.getArtifact(context, id);
    if (current.status === "archived" && patch.status !== "active") throw new ConflictError(undefined, "Archived artifacts cannot be modified");
    const name = patch.name === undefined ? current.name : (() => { const v = patch.name!.trim(); if (!v || v.length > 255) throw new BadRequestError("Artifact name must be 1-255 characters"); const dup = [...this.artifacts.values()].some((a) => a.tenantId === context.tenantId && a.id !== id && a.name === v && a.status !== "archived"); if (dup) throw new ConflictError(undefined, "Artifact with this name already exists for the tenant"); return v; })();
    const metadata = patch.metadata === undefined ? current.metadata : { ...patch.metadata };
    const status = patch.status ?? current.status;
    const next: Artifact = { ...current, name, metadata, status, updatedAt: new Date() };
    this.artifacts.set(id, next);
    return cloneArtifact(next);
  }
  async remove(context: TenantContext, id: string): Promise<void> {
    const current = this.getArtifact(context, id);
    this.artifacts.set(id, { ...current, status: "archived", updatedAt: new Date() });
  }
  async uploadVersion(context: TenantContext, id: string, body: Buffer, changelog?: string): Promise<ArtifactVersion> {
    const current = this.getArtifact(context, id);
    if (current.status === "archived") throw new ConflictError(undefined, "Archived artifacts cannot be versioned");
    const versionNum = current.currentVersion + 1;
    const key = storageKey(context.tenantId, id, versionNum);
    const checksum = sha256(body);
    await this.store.upload(context.tenantId, key, body, current.contentType);
    const version: ArtifactVersion = { id: randomUUID(), artifactId: id, tenantId: context.tenantId, version: versionNum, storageKey: key, checksum, size: body.length, changelog: changelog ?? null, createdAt: new Date() };
    const existing = this.versionRecords.get(id) ?? [];
    this.versionRecords.set(id, [...existing, version]);
    this.artifacts.set(id, { ...current, currentVersion: versionNum, storageKey: key, updatedAt: new Date() });
    return cloneVersion(version);
  }
  async versions(context: TenantContext, id: string): Promise<readonly ArtifactVersion[]> {
    this.getArtifact(context, id);
    return (this.versionRecords.get(id) ?? []).map(cloneVersion);
  }
  async download(context: TenantContext, id: string, version?: number): Promise<{ body: Buffer; artifact: Artifact }> {
    const artifact = this.getArtifact(context, id);
    if (artifact.status === "archived") throw new BadRequestError("Archived artifacts cannot be downloaded");
    let key = artifact.storageKey;
    if (version !== undefined) {
      const v = (this.versionRecords.get(id) ?? []).find((x) => x.version === version);
      if (!v) throw new NotFoundError("Artifact version not found");
      key = v.storageKey;
    } else {
      // Sin versión explícita: descargar la última versión (currentVersion).
      const latest = (this.versionRecords.get(id) ?? []).find((x) => x.version === artifact.currentVersion);
      if (latest) key = latest.storageKey;
    }
    const body = await this.store.download(context.tenantId, key);
    return { body, artifact: cloneArtifact(artifact) };
  }
  async getSignedUrl(context: TenantContext, id: string): Promise<string> {
    const artifact = this.getArtifact(context, id);
    if (artifact.status === "archived") throw new BadRequestError("Archived artifacts cannot be downloaded");
    return this.store.getSignedUrl(context.tenantId, artifact.storageKey);
  }
}
