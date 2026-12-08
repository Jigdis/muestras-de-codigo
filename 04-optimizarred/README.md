# OptimizarRed · No diagnosticar a ciegas

Una conexión lenta no revela por sí sola si el problema está en el equipo, la malla Wi-Fi o el proveedor. Esta muestra conserva tres módulos completos de procesamiento de evidencias. No abre sockets, ejecuta comandos, conecta con routers ni cambia configuración.

| Leer | Decisión |
| --- | --- |
| [Construcción de topología](build-topology.ts) · [pruebas](topology.test.ts) | Representar la relación observada, configurada o inferida. Un vecino de la tabla local no demuestra que allí termine la conexión. |
| [Motor de hallazgos](evaluate.ts) · [pruebas](optimization.test.ts) | Usar mediciones y observaciones concretas; si falta una prueba, pedirla en lugar de atribuir la causa. Las reglas informan, no aplican cambios. |
| [Ventanas de métricas](bucketize.ts) · [pruebas](bucketize.test.ts) | Alinear el promedio al reloj y conservar el número de muestras de cada ventana. |

```mermaid
flowchart LR
  A["Observaciones de prueba"] --> B["Construir topología"]
  A --> C["Evaluar evidencia"]
  A --> D["Agrupar series"]
  B --> E["Nodos y relaciones con confianza"]
  C --> F["Hallazgos y evidencia faltante"]
  D --> G["Promedios y recuento"]
```

Los cuerpos de los tres módulos son originales. Los imports se cambiaron para esta carpeta; los tipos se proyectaron, el catálogo de fabricantes se redujo y las pruebas emplean identificadores, direcciones y equipos ficticios. No contiene configuraciones, lecturas ni credenciales de la red real. El constructor usa una heurística /24 en esta versión, no pretende reconstruir todas las subredes posibles. Estas pruebas verifican la lógica, no la precisión de una medición de campo.

**Ejecutar desde la raíz**, Node 24, sin dependencias: `node --test 04-optimizarred/*.test.ts`. **14 pruebas verificadas**.
