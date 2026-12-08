# Rutli · CI/CD con menos recompilaciones

El objetivo no era hacer que el check apareciera verde más rápido a costa de probar menos. Era **evitar trabajo duplicado y probar el mismo binario**. Estos cinco YAML salen de los workflows de Rutli. Están fuera de `.github/workflows`: son archivos de referencia, no jobs activos. Los identificadores operativos privados se reemplazaron por marcadores; las credenciales de ejemplo en localhost son ficticias. Los scripts y configuraciones privadas a los que apuntan no se publican, así que no son archivos listos para copiar y activar.

| Archivo | Qué vale la pena revisar |
| --- | --- |
| [CI móvil](ci-mobile.yml) | Cancela corridas obsoletas en la misma ref. Clasifica impacto conservadoramente y mantiene TypeScript, ESLint y Vitest cuando hay cambios funcionales. |
| [CI API](ci-api.yml) | Mantiene manifiesto de migraciones, integración PostGIS desechable y checks estáticos. Docker comprueba ejecución sin root sin publicar imagen. La caché de capas es optativa y tiene respaldo sin caché. |
| [QA Android P2](p2-android-qa.yml) | Comprueba ambiente y fuentes antes de tareas caras. Reutiliza un APK identificado por digest; conserva emulador, PostgreSQL aislado y la prueba de pérdida de respuesta. |
| [Acción compuesta de APK](qa-packaged-android.action.yml) | Calcula identidad de build, restaura solo la coincidencia exacta y vuelve a verificar digest, firma, ABI y fuente. En MISS hace build; en HIT comprobado no usa Gradle. |
| [Pruebas de tooling](product-tooling-tests.yml) | Acota disparadores a entradas relevantes y evita que un PR obsoleto consuma otra ejecución de tooling. |

```mermaid
flowchart LR
  A["Fuentes y toolchain fijados"] --> B{"¿Coincidencia exacta?"}
  B -->|Sí| C["Verificar APK restaurado"]
  B -->|No| D["Compilar y registrar identidad"]
  D --> C
  C --> E["Prueba real en emulador"]
  E --> F["Resultados y tiempos por etapa"]
```

## Qué se midió

| Muestra | Resultado | Qué no demuestra |
| --- | --- | --- |
| Acción compuesta en QA de accesibilidad, corrida aprobada | El paso de restaurar o construir el APK exacto duró **5 s** con HIT; Gradle no se ejecutó. El job completo duró **7 min 31 s**. | Un HIT no garantiza que TalkBack funcione en todas las corridas; otra corrida con restauración igual de corta falló en preparación. |
| P2 Android, corrida aprobada | Job **8 min 55 s**; SDK/AVD **39 s** y paso de recuperación en Android **7 min 15 s**. El APK debug provenía de un artefacto existente, distinto del mecanismo HIT/MISS de la acción anterior. | El cuello de botella ya no era la preparación del APK en esa muestra. Estos tiempos son lecturas puntuales de logs, no promedios ni SLA. |
| Experimentos de caché SDK/Metro, snapshots y preparación paralela | Quedaron explícitamente aislados u optativos; no se les atribuye ahorro de punta a punta. | Tampoco se acredita el ahorro de Docker cache o de reducir capturas solo por tener una implementación o una estimación. |

No se recurrió a bajar cobertura, cachear estado de usuario del emulador ni activar despliegues. Para medir una mejora real se compara el mismo escenario aprobado en frío y en caliente, con tiempos de restauración, verificación, guardado y job completo.

## Guía para revisar el diseño

- **Antes de compilar:** el filtro de impacto debe fallar de forma conservadora ante cambios desconocidos. Cancelar una revisión obsoleta no autoriza cancelar los checks de la revisión vigente.
- **Identidad y verificación:** la identidad de build y la integridad del archivo son preguntas distintas. Un HIT solo evita Gradle después de verificar digest, firma, ABI e identidad de fuentes. No atribuir al caché la ejecución del escenario funcional: la prueba del emulador sigue siendo necesaria.
- **Checks preservados:** typecheck, lint y Vitest cuando hay impacto funcional; manifiesto e integración PostGIS en API; pruebas Android pertinentes, incluida pérdida de respuesta. Los YAML son referencias inactivas; no se incluyen scripts operativos ni secretos.
- **Medición:** registrar revisión, escenario, frío/caliente, resultado final y tiempos separados por restauración, verificación, build y ejecución. No comparar un fallo con una ejecución aprobada como si fueran equivalentes. Los 5 s, 7 min 31 s, 8 min 55 s, 39 s y 7 min 15 s de arriba son mediciones históricas puntuales documentadas, no una nueva ejecución de esta revisión. No hay una estimación cuantitativa fiable de ahorro sin un par comparable; TalkBack, SDK y Metro no se declaran resueltos.
