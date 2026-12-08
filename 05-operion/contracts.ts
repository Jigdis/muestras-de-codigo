// Adaptación pública: interfaz de contexto reducida y errores de dominio locales.
export type TenantContext = {tenantId:string;subject:string;scopes:readonly string[]};
export class BadRequestError extends Error {}
export class NotFoundError extends Error {}
export class ConflictError extends Error { constructor(_details: unknown, message: string) {super(message);} }

/** Estado de un Artifact (FS-051 FR-001). */
export type ArtifactStatus = "active" | "archived";

/** Entidad de metadata de un Artifact (FS-051 FR-001). */
export interface Artifact {
  id: string;
  tenantId: string;
  name: string;
  contentType: string;
  size: number;
  storageKey: string;
  checksum: string;
  metadata: Record<string, unknown>;
  status: ArtifactStatus;
  currentVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Una versión inmutable de un Artifact (FS-051 FR-001). */
export interface ArtifactVersion {
  id: string;
  artifactId: string;
  tenantId: string;
  version: number;
  storageKey: string;
  checksum: string;
  size: number;
  changelog: string | null;
  createdAt: Date;
}

/** Input para crear un Artifact (FS-051 FR-001). */
export interface ArtifactInput {
  name: string;
  contentType: string;
  metadata?: Record<string, unknown>;
}

/** Patch para actualizar metadata de un Artifact (FS-051 FR-001). */
export interface ArtifactPatch {
  name?: string;
  metadata?: Record<string, unknown>;
  status?: ArtifactStatus;
}

/**
 * Port de almacenamiento de bytes (FS-051 FR-001/FR-002).
 * Los adapters (S3, local) implementan esta interfaz.
 * Las keys son namespaced por tenant ({tenantId}/{artifactId}/v{version}).
 */
export interface ArtifactStore {
  /** Sube bytes al store bajo la key dada. */
  upload(tenantId: string, key: string, body: Buffer, contentType: string): Promise<void>;
  /** Descarga bytes del store. Lanza NotFoundError si la key no existe. */
  download(tenantId: string, key: string): Promise<Buffer>;
  /** Elimina un objeto del store. Idempotente. */
  delete(tenantId: string, key: string): Promise<void>;
  /** Genera una URL firmada de descarga con expiración configurable. */
  getSignedUrl(tenantId: string, key: string, expiresInMs?: number): Promise<string>;
}

/** Contracto de servicio de Artifacts (FS-051). FR-001/002/003. */
export interface ArtifactService {
  list(context: TenantContext): Promise<readonly Artifact[]>;
  get(context: TenantContext, id: string): Promise<Artifact>;
  create(context: TenantContext, input: ArtifactInput, body: Buffer): Promise<Artifact>;
  update(context: TenantContext, id: string, patch: ArtifactPatch): Promise<Artifact>;
  remove(context: TenantContext, id: string): Promise<void>;
  uploadVersion(context: TenantContext, id: string, body: Buffer, changelog?: string): Promise<ArtifactVersion>;
  versions(context: TenantContext, id: string): Promise<readonly ArtifactVersion[]>;
  download(context: TenantContext, id: string, version?: number): Promise<{ body: Buffer; artifact: Artifact }>;
  getSignedUrl(context: TenantContext, id: string, expiresInMs?: number): Promise<string>;
}
