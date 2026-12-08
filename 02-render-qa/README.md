# Producción 3D · Verificar antes de aceptar una exportación

**El problema.** Una ejecución remota puede terminar y entregar archivos que faltan o pertenecen a otra revisión.

**La decisión.** Comparar cada salida con un manifiesto de archivos esperados: presencia, longitud y SHA-256. Una salida fallida no se declara utilizable.

- [Validador](manifest.py): verificación independiente del motor de render.
- [Pruebas](test_manifest.py): salida íntegra, archivo faltante, alteración del mismo tamaño y rutas fuera del directorio.

Muestra reconstruida a partir de trabajo personal con Blender. No incluye modelos, rigs, renders, rutas privadas ni infraestructura.

**English:** Verify expected render artifacts against a manifest without assuming that a completed job produced valid outputs.
