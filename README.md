<img width="100%" alt="JIDIS: cuaderno de ingeniería. Problema, decisión, código y pruebas." src="./portada.svg">

## Cuaderno de ingeniería

Soy Ismael Díaz. Aquí puedes leer **código de mis proyectos propios** y ver qué problema resuelve cada parte. Marco qué es un extracto original y qué se reconstruyó con datos ficticios. No hay que instalar la app para recorrer los casos.

### 01 · Rutli: recupera un envío sin duplicarlo

**Código original · TypeScript, Android y PostgreSQL**  
Si se pierde la respuesta, la app conserva la solicitud exacta y la misma clave. El servidor procesa el cambio dentro de una transacción. Lo interesante es cómo ambas partes cooperan para que el reintento no sea un segundo aporte.

**[Leer flujo completo: cliente, reglas, base y pruebas →](01-rutli/extractos-del-piloto.md)** · [Ver reconstrucción y pruebas →](01-rutli/)

### 02 · Blender: detectar un defecto que puede pasar inadvertido

**Código original · Python y Blender**  
Un render puede verse bien al final del gesto y aun así tener un pie que se desliza entre cuadros. La comprobación mide el desplazamiento máximo durante el saludo. La verificación de archivos es otra prueba: una corrida exitosa no garantiza que corresponda a la revisión esperada.

**[Leer shader NPR y verificador del rig →](02-render-qa/extracto-blender.md)** · [Ver revisión de exportaciones →](02-render-qa/)

### 03 · Conciliación: explicar por qué no cuadra

**Reconstrucción con datos ficticios · Python**  
Si el detalle del mes cuadra pero el saldo inicial no coincide con el cierre anterior, hay dos preguntas distintas. El código separa ambas diferencias y distingue un cero comprobado de evidencia que falta.

**[Leer el caso →](03-conciliacion/)** · [Ver reglas y pruebas →](03-conciliacion/periods.py)

### 04 · OptimizarRed: distinguir observaciones de suposiciones

**Tres módulos completos · TypeScript**  
Topología, reglas de diagnóstico y agregación de series. El mismo dato puede ser una medición directa, una inferencia o algo que todavía falta comprobar.

**[Leer módulos, decisiones y pruebas →](04-optimizarred/)**

### 05 · Operion: versionar archivos por organización

**Dos clases completas · TypeScript y Node**  
Una revisión nueva no borra las anteriores. El servicio separa el historial de los bytes e incluye pruebas de lectura cruzada entre organizaciones.

**[Explorar el servicio, el adaptador y las pruebas →](05-operion/)**

### 06 · Rutli: compilar solo cuando haga falta

**Cinco archivos de GitHub Actions · YAML**  
Reutilización verificada de APK, filtro conservador de impacto y PostGIS efímero. Se separa la evidencia de las optimizaciones que siguen como experimentos.

**[Ver los workflows y la comparación de tiempos →](06-ci-cd/)**

### 07 · SpatialyX: procesar trabajos sin confundir estados

**Tres módulos originales completos · TypeScript**  
Cola determinista, transiciones de dominio y persistencia en memoria. Cinco pruebas locales nuevas con datos ficticios: éxito, fallo, orden, duplicados, aislamiento y transiciones inválidas.

**[Leer el flujo y las pruebas →](07-spatialyx/)**

### 08 · Herramientas personales: comprobar documentación e ingesta estructurada

**Python · Dos scripts completos y pruebas**  
Comprobación de paridad bilingüe y extracción de una solicitud estructurada desde un evento sintético. 11/11 pruebas locales, sin CV ni solicitudes reales.

**[Ver código y pruebas →](08-profile-tooling/)**

### 09 · Descargador de nómina: estado, snapshots y recuperación

**C# / .NET · Código público existente, revisión estática**  
Recorrido de cinco módulos completos y sus pruebas existentes. Se distinguen las limitaciones del prototipo y las pruebas no ejecutadas en esta revisión.

**[Leer el recorrido de módulos →](09-nomina/)**

### Otro proyecto propio, ya público

- **[Descargador de nómina](https://github.com/Jigdis/nomina-downloader-pei-gto)** · C#/.NET. El handler de recuperación tiene una parte simulada; no acredita descargas reales. [prueba de archivos sintéticos](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/tests/NominaDownloaderPEIGTO.Tests/Infrastructure/Services/FileValidationServiceTests.cs#L101-L119).

### Contribución independiente a código abierto (no es un proyecto propio)

**[dumbtv · política de recuperación](contribuciones/dumbtv/)** · clase introducida por Jigdis bajo MIT; 16/16 comprobaciones locales. No se atribuye el proyecto original.

---

[GitHub · Jigdis](https://github.com/Jigdis) · [LinkedIn](https://www.linkedin.com/in/jidis/)

<details>
<summary>English summary</summary>

A code-first casebook: transit recovery, Blender QA, reconciliation with synthetic data, full network evidence modules, organization-scoped artifact versioning, documented CI/CD references, SpatialyX processing-job modules, and personal documentation and structured-input tooling. Each case links to the implementation, the decision behind it, and the tests or checks. Full private repositories, employer code, real data, and credentials are not included.

</details>
