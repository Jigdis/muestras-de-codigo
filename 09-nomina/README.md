# Descargador personal de nómina · revisión técnica de módulos .NET

Proyecto ya público, MIT. Se enlaza el código existente en la revisión [1b54a47](https://github.com/Jigdis/nomina-downloader-pei-gto/commit/1b54a4726616eac9d32982363fe90104e708c420), sin duplicar el repositorio ni incorporar credenciales, documentos o datos reales.

## Flujo para explorar

| Módulo | Responsabilidad | Pruebas existentes |
| --- | --- | --- |
| [PeriodInfo](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/src/NominaDownloaderPEIGTO.Domain/ValueObjects/PeriodInfo.cs) | Identidad y límites de un periodo; admite periodo cero en su constructor principal. | [Pruebas](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/tests/NominaDownloaderPEIGTO.Tests/Domain/ValueObjects/PeriodInfoTests.cs) |
| [DownloadSnapshot](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/src/NominaDownloaderPEIGTO.Domain/Entities/DownloadSnapshot.cs) | Captura estado inicial de carpetas y detecta periodos sin nombres nuevos. | [Pruebas](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/tests/NominaDownloaderPEIGTO.Tests/Domain/Entities/DownloadSnapshotTests.cs) |
| [PeriodTask](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/src/NominaDownloaderPEIGTO.Domain/Entities/PeriodTask.cs) | Estado de la descarga, intentos y duración. | [Pruebas](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/tests/NominaDownloaderPEIGTO.Tests/Domain/Entities/PeriodTaskTests.cs) |
| [ErrorRecoverySession](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/src/NominaDownloaderPEIGTO.Domain/Entities/ErrorRecoverySession.cs) | Registro de fallos e intentos por periodo; presupuesto de reintento. | [Pruebas](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/tests/NominaDownloaderPEIGTO.Tests/Domain/Entities/ErrorRecoverySessionTests.cs) |
| [FileValidationService](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/src/NominaDownloaderPEIGTO.Infrastructure/Services/FileValidationService.cs) | Metadatos, tamaño, extensión y huella MD5. | [Pruebas](https://github.com/Jigdis/nomina-downloader-pei-gto/blob/1b54a4726616eac9d32982363fe90104e708c420/tests/NominaDownloaderPEIGTO.Tests/Infrastructure/Services/FileValidationServiceTests.cs) |

La separación de identidad del periodo, estado, observación del sistema de archivos y recuperación permite examinar cada responsabilidad sin acceder a un portal. El flujo describe la relación entre módulos, no afirma que se haya ejecutado una descarga real.

## Límites observados en revisión estática

- Un periodo con intento exitoso todavía puede cumplir el presupuesto de reintento; los registros de fallos no se deduplican automáticamente.
- El snapshot compara nombres de archivo; no distingue reemplazos con el mismo nombre y omite carpetas inexistentes en su detección de vacías.
- El servicio de archivos usa MD5 como huella, no como prueba criptográfica de autenticidad; clasifica extensiones desconocidas como PDF.
- El handler de recuperación conserva una simulación. No acredita recuperación real.
- No se ejecutaron pruebas .NET en esta revisión: el SDK no está disponible y el entorno no puede descargarlo. Los enlaces son pruebas existentes, no resultados nuevos. No se alteró el proyecto original.
