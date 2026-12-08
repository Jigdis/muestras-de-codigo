# Rutli · Recuperación de aportes sin duplicados

> ¿Qué pasa si la base confirma una aportación, pero el teléfono nunca recibe la respuesta?

Un reintento automático no debe crear otra aportación. Tampoco debe devolver el resultado de una operación distinta si alguien reutiliza la clave por error.

## Código original del piloto

[Leer los extractos de TypeScript: recuperación móvil y transacción PostgreSQL](extractos-del-piloto.md).

## Reconstrucción reproducible: qué mirar en el código

| Decisión | Ver en el código |
| --- | --- |
| La identidad pertenece al actor y al intento, no al último toque del usuario. | [Clave única y huella](registro.py#L22-L50) |
| La aportación y el registro de reintento se guardan juntos, o no se guarda ninguno. | [Escrituras y rollback](registro.py#L54-L83) |
| Un reintento equivalente devuelve el resultado original; un cambio de contenido es un conflicto. | [Lectura del registro](registro.py#L54-L72) |

```mermaid
flowchart LR
    A["Aporte con clave estable"] --> B["Transacción"]
    B --> C{"¿Existe el intento?"}
    C -->|No| D["Guardar aporte y registro"]
    C -->|Misma huella| E["Devolver resultado original"]
    C -->|Huella distinta| F["Rechazar conflicto"]
    D --> G["Confirmar juntos"]
```

## Qué comprueban las pruebas

- **Pérdida de respuesta:** una conexión nueva recupera el mismo identificador.
- **Concurrencia:** cuatro reintentos en paralelo conservan una sola aportación.
- **Conflicto:** la misma clave no se puede usar para otro texto.
- **Falla entre escrituras:** no queda una aportación huérfana; el reintento posterior puede continuar.

[Leer las pruebas de base de datos](test_registro.py) · [Comparar con el boceto en memoria](idempotencia.mjs)

Muestra reconstruida con SQLite y datos sintéticos. No es el código ni el esquema de Rutli. Se centra en el contrato de almacenamiento; autenticación, expiración de claves y sincronización móvil quedan fuera de esta muestra.

**English:** A transactional reconstruction of retry-safe contributions, with tests for replay after reconnect, concurrent submissions, payload conflicts, and rollback after a partial write.
