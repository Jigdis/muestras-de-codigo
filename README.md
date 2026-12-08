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

### Otros proyectos propios, ya públicos

- **[Descargador de nómina](https://github.com/Jigdis/nomina-downloader-pei-gto)** · C#/.NET. [Reintento por periodo](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/src/NominaDownloaderPEIGTO.Application/Handlers/StartErrorRecoveryHandler.cs#L46-L59) y [prueba de archivos sintéticos](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/tests/NominaDownloaderPEIGTO.Tests/Infrastructure/Services/FileValidationServiceTests.cs#L101-L119).
- **[Weather CLI](https://github.com/Jigdis/02-weather)** · TypeScript/Bun. [Búsqueda de coordenadas](https://github.com/Jigdis/02-weather/blob/6f3b91690e0286f2d8f0735e280c7b129a47f79f/api.ts#L22-L35) y [recuperación del estado local](https://github.com/Jigdis/02-weather/blob/6f3b91690e0286f2d8f0735e280c7b129a47f79f/storage.ts#L5-L18).

---

[GitHub · Jigdis](https://github.com/Jigdis) · [LinkedIn](https://www.linkedin.com/in/jidis/)

<details>
<summary>English summary</summary>

A code-first casebook: transit recovery, Blender QA, reconciliation with synthetic data, full network evidence modules, organization-scoped artifact versioning, and documented CI/CD references. Each case links to the implementation, the decision behind it, and the tests or checks. Full private repositories, employer code, real data, and credentials are not included.

</details>
