# Operion · Versionar archivos sin mezclar organizaciones

El problema no es solo guardar bytes. Cada organización necesita leer la revisión exacta de su archivo, identificar cambios y evitar que los archivos de otras organizaciones aparezcan en listados o descargas.

- [Servicio y almacenamiento completos](artifact-service.ts): `InMemoryArtifactService` y `InMemoryArtifactStore`. Incluye alta, actualización, archivado, descarga de una versión explícita, historial y SHA-256.
- [Contratos](contracts.ts): el servicio separa los metadatos del adaptador de bytes. Los tipos originales de artefactos se mantienen; el contexto y los errores se redujeron para aislar la muestra.
- [Pruebas](artifact-service.test.ts): nombres duplicados, lectura entre organizaciones rechazada, versiones anterior y actual, archivado y ausencia de URLs firmadas en memoria.

```mermaid
flowchart LR
  A["Archivo + organización"] --> B["Validar datos"]
  B --> C["SHA-256 + clave por organización y versión"]
  C --> D["Puerto de almacenamiento"]
  C --> E["Registro de revisiones"]
```

Código original del adaptador de prueba y su servicio de dominio, con imports locales. Usa exclusivamente datos ficticios. No incluye conectores externos, autenticación, base, ni configuración productiva. No pretende demostrar durabilidad, transacciones concurrentes ni aislamiento de un despliegue real.

**Ejecutar desde la raíz**, Node 24, sin dependencias: `node --test 05-operion/*.test.ts`. **6 pruebas verificadas**.
