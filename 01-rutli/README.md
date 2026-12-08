# Rutli · Reintentos sin duplicar aportes

**El problema.** Si una aportación se guardó y el teléfono perdió la respuesta, reenviarla no debe crear una segunda aportación.

**La decisión.** Una clave estable, asociada al actor y a una solicitud canónica, recupera el resultado original. La misma clave no puede reutilizarse para otro contenido.

- [Implementación reducida](idempotencia.mjs): identidad del intento, comparación de contenido y recuperación del resultado.
- [Pruebas](idempotencia.test.mjs): reintento, conflicto y alcance por actor.

Muestra reconstruida. Usa memoria local y operaciones síncronas; en una API real, una restricción única y una transacción deben proteger altas concurrentes y reinicios. Los datos de prueba no representan rutas reales.

**English:** A minimal in-memory illustration of retry identity, conflict detection, and actor scoping; not Rutli production code.
