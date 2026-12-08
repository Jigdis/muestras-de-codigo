# Producción 3D · Verificar antes de aceptar una exportación

**El problema.** Una ejecución remota puede terminar y entregar archivos que faltan o pertenecen a otra revisión.

**Código original:** [verificador de animación en Blender](extracto-blender.md). **Muestra reconstruida:** lo que sigue verifica la procedencia del resultado y sus archivos.

**La decisión.** Separar dos comprobaciones: **¿se procesaron los insumos correctos?** y **¿el resultado tiene todos los archivos esperados?** Primero confronto revisión y receta con el recibo de la ejecución. Después valido presencia, longitud y SHA-256. Que los bytes coincidan no convierte una corrida obsoleta en válida.

- [Comprobación de revisión y receta](review.py) · [Pruebas de salida obsoleta y manifiesto incompleto](test_review.py).
- [Validador](manifest.py): verificación independiente del motor de render.
- [Pruebas](test_manifest.py): salida íntegra, archivo faltante, alteración del mismo tamaño y rutas fuera del directorio.

Muestra reconstruida a partir de trabajo personal con Blender. No incluye modelos, rigs, renders, rutas privadas ni infraestructura.

**English:** Verify expected render artifacts against a manifest without assuming that a completed job produced valid outputs.
