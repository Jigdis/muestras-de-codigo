# Blender · Una animación que también se puede comprobar

Este fragmento es de un **validador real** del proyecto 3D personal. Corre sobre el rig reabierto en Blender. No incluye el modelo, texturas, archivos de sesión ni configuraciones del proyecto.

## Invariante: el pie plantado no debe deslizarse

Durante un saludo es fácil mirar la mano y no notar que el pie se movió. El verificador recorre cuadros de la animación, mide el mayor desplazamiento del pie desde el inicio y rechaza transformaciones no finitas.

```python
maximum_drift=0
scene.frame_set(190)
foot_start=coord("Pie.R")
for f in range(190,287,2):
    scene.frame_set(f)
    maximum_drift=max(maximum_drift,(coord("Pie.R")-foot_start).length)
    assert all(math.isfinite(x) for bone in rig.pose.bones for row in bone.matrix for x in row)
assert maximum_drift<.016, maximum_drift
```

**Qué mirar:** medir el máximo durante el tramo, no sólo la diferencia entre sus extremos. El umbral pertenece a la escala de esta escena; no es una tolerancia universal.

## Dos comprobaciones distintas

1. **Animación:** las transformaciones son finitas y se conserva el apoyo.
2. **Entrega:** la salida pertenece a la revisión y receta esperadas y los archivos coinciden con el manifiesto. Véase la [reconstrucción de esa frontera](review.py).

Una validación técnica no acredita que el acabado artístico esté aprobado.

**English:** An original Blender QA excerpt checks maximum planted-foot drift across frames rather than only comparing endpoints.
