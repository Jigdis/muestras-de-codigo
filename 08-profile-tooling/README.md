# Herramientas personales · revisión de documentación e ingesta estructurada

Mantener un perfil bilingüe exige detectar archivos sin traducción y enlaces rotos antes de publicar. La preparación de solicitudes también necesita separar el texto recibido de una entrada estructurada y autorizada.

## Código original completo

- [Comprobación de paridad](scripts/check_bilingual.py): recorre ambos árboles Markdown, compara rutas y verifica destinos relativos dentro del proyecto.
- [Extractor de solicitudes](scripts/issue_vacancy.py): exige contexto privado, propietario, etiquetas esperadas y un único bloque JSON; escribe JSON a disco, sin ejecutar el contenido recibido.
- [Pruebas originales del extractor](scripts/test_issue_vacancy.py): seis escenarios con datos inventados, incluido texto parecido a un comando.
- [Pruebas nuevas de paridad](scripts/test_bilingual.py): cinco escenarios sobre directorios temporales.

Son archivos íntegros de una herramienta personal; se conservaron los contratos originales. Las pruebas nuevas son una adaptación aislada para el cuaderno. No se incluyen CV reales, perfiles, solicitudes reales, workflows operativos ni conexiones externas.

## Comprobar el flujo

Desde esta carpeta, con Python 3.10 o superior:

```sh
python -m unittest discover -s scripts -v
```

Resultado local (2026-12-08): 11/11 pruebas aprobadas. La prueba crea documentación ficticia, ejecuta el validador como proceso y comprueba el código de salida; la segunda suite entrega eventos sintéticos al extractor y comprueba rechazo o aceptación.

## Límites

La paridad de rutas no valida el significado de una traducción ni todos los formatos de enlaces Markdown. El extractor presupone un evento confiable de GitHub y no autentica por sí mismo una petición HTTP; tampoco sustituye un esquema completo de vacante. Un JSON aceptado no autoriza enviar una postulación. Los checks locales no acreditan la validación ATS ni una ejecución en GitHub Actions.
