# SpatialyX · trabajos de procesamiento con estados explícitos

Proyecto personal: preparar modelos 3D para experiencias web. El problema es que una entrada repetida, un resultado parcial o un fallo del procesador no deben confundirse con un trabajo completado.

**Originales completos:** [dominio](domain/processing-job.ts), [cola](infrastructure/in-memory-processing-job-queue.ts) y [repositorio](infrastructure/in-memory-repository.ts). Los tres blobs se cotejaron con la revisión personal del proyecto. **Adaptación:** [puertos mínimos](application/ports.ts), configuración TypeScript y [pruebas nuevas](flow.test.cjs) con identificadores ficticios. No se reproduce el repositorio original.

## Decisión

Ordenar por fecha de creación y, en empate, ID; deduplicar entradas activas; separar persistencia y transiciones puras. Un trabajo terminal no puede volver a procesarse mediante las operaciones de dominio. Los errores públicos tienen mensajes fijos. El repositorio devuelve copias defensivas.

## Cómo seguir el flujo

1. Crear y guardar dos trabajos ficticios.
2. Registrarlos en la cola; verificar orden y rechazo de una entrada duplicada.
3. Retirar la siguiente entrada y persistir `PROCESSING`.
4. Registrar un resultado ficticio o `FAILED` con un mensaje público estable.
5. Verificar estados terminales y que una lectura no muta el repositorio.

## Comprobar

Requiere Node.js 22 y TypeScript disponible localmente. Desde esta carpeta:

```sh
tsc -p tsconfig.json
node --test flow.test.cjs
```

Validación local 2026-12-08: compilación estricta y 5/5 pruebas de este extracto. No equivale a pruebas de toda la plataforma. Fuera de alcance: scheduler, Blender CLI, almacenamiento persistente, HTTP, recuperación tras reinicio y garantías distribuidas de ejecución única. Los resultados de Blender de las pruebas son ficticios. Se conserva la semántica original, incluidos sus límites: la cola deduplica solo mientras la entrada existe y los timestamps se comparan como cadenas ISO normalizadas; no es una cola durable.
