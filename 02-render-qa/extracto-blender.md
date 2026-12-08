# Blender · Nodos de ilustración y control de deformación

Extractos originales del trabajo 3D de Rutli: **cómo se arma el acabado ilustrado y cómo se comprueba la animación**. No se distribuyen el personaje, el rig, los modelos, las texturas ni las rutas del proyecto.

## 1. Material NPR: de luz difusa a planos de color

El grupo usa luz difusa, `ShaderToRGB` en EEVEE y una rampa de luminancia. Los tonos producen planos separados de sombra, medio tono y luz. El grano se calcula en coordenadas del objeto, no se proyecta como una imagen sobre el render.

```python
def node(tree, kind, name, x, y):
    n = tree.nodes.new(kind)
    n.name = n.label = name
    n.location = (x, y)
    return n


def shader_group():
    if bpy.data.node_groups.get(GROUP) is not None:
        raise RuntimeError("El maestro ya contiene " + GROUP)
    tree = bpy.data.node_groups.new(GROUP, "ShaderNodeTree")
    tree.interface.new_socket(name="Palette", in_out="INPUT", socket_type="NodeSocketColor")
    strength = tree.interface.new_socket(name="Paint amount", in_out="INPUT", socket_type="NodeSocketFloat")
    strength.default_value = 0.0
    strength.min_value = 0.0
    strength.max_value = 0.6
    edge = tree.interface.new_socket(name="Edge amount", in_out="INPUT", socket_type="NodeSocketFloat")
    edge.default_value = 0.0
    edge.min_value = 0.0
    edge.max_value = 1.0
    relief = tree.interface.new_socket(name="Shadow relief", in_out="INPUT", socket_type="NodeSocketFloat")
    relief.default_value = 0.0
    relief.min_value = 0.0
    relief.max_value = 1.0
    brush = tree.interface.new_socket(name="Brush scale", in_out="INPUT", socket_type="NodeSocketVector")
    brush.default_value = (2.4, 2.4, .85)
    tree.interface.new_socket(name="Shader", in_out="OUTPUT", socket_type="NodeSocketShader")
    l = tree.links
    inp = node(tree, "NodeGroupInput", "Paleta original", -720, 300)
    diffuse = node(tree, "ShaderNodeBsdfDiffuse", "Luz sin reflejos", -720, 20)
    diffuse.inputs["Color"].default_value = (1, 1, 1, 1)
    diffuse.inputs["Roughness"].default_value = 0.0
    rgb = node(tree, "ShaderNodeShaderToRGB", "Luz a color (EEVEE)", -490, 20)
    bw = node(tree, "ShaderNodeRGBToBW", "Luminancia", -290, 20)
    ramp = node(tree, "ShaderNodeValToRGB", "Planos cromaticos de ilustracion", -90, 20)
    ramp.color_ramp.interpolation = "LINEAR"
    # Narrow transitions between three broad graphic planes; no glossy response.
    shadow = (.43, .32, .48, 1)
    mid = (.82, .73, .80, 1)
    light = (1.23, 1.16, 1.10, 1)
    stops = [(0.0, shadow), (.24, shadow), (.43, mid),
             (.51, mid), (.72, light), (1.0, light)]
    elems = ramp.color_ramp.elements
    elems[0].position, elems[0].color = stops[0][0], stops[0][1]
    elems[1].position, elems[1].color = stops[-1][0], stops[-1][1]
    for p, v in stops[1:-1]:
        elems.new(p).color = v
    l.new(diffuse.outputs["BSDF"], rgb.inputs["Shader"])
    l.new(rgb.outputs["Color"], bw.inputs["Color"])
    # Light threshold is perturbed by object-space pigment below.
    tone = node(tree, "ShaderNodeMixRGB", "Paleta por tono", 180, 300)
    tone.blend_type = "MULTIPLY"
    tone.inputs[0].default_value = 1
    l.new(inp.outputs["Palette"], tone.inputs[1])
    soften = node(tree, "ShaderNodeMixRGB", "Contraste segun superficie", 40, 120)
    soften.blend_type = "MIX"
    soften.inputs[2].default_value = (1.0, .96, .92, 1)
    l.new(inp.outputs["Shadow relief"], soften.inputs[0])
    l.new(ramp.outputs["Color"], soften.inputs[1])
    l.new(soften.outputs[0], tone.inputs[2])
    # Broad directional pigment, not displacement, bump or a projected PNG.
    tex = node(tree, "ShaderNodeTexCoord", "Coordenadas del modelo", -720, -310)
    scale = node(tree, "ShaderNodeVectorMath", "Grano direccional", -490, -310)
    scale.operation = "MULTIPLY"
    l.new(inp.outputs["Brush scale"], scale.inputs[1])
    noise = node(tree, "ShaderNodeTexNoise", "Grano de pintura", -290, -310)
    noise.inputs["Scale"].default_value = 17
    noise.inputs["Detail"].default_value = 2.0
    noise.inputs["Roughness"].default_value = .62
    noise.inputs["Distortion"].default_value = .32
    grain = node(tree, "ShaderNodeValToRGB", "Contraste de grano", -90, -310)
    grain.color_ramp.elements[0].position = .27
    grain.color_ramp.elements[0].color = (.64, .53, .59, 1)
    grain.color_ramp.elements[1].position = .74
    grain.color_ramp.elements[1].color = (1.65, 1.42, 1.27, 1)
    grain.color_ramp.elements.new(.52).color = (1.0, 1.0, 1.0, 1)
    l.new(tex.outputs["Generated"], scale.inputs[0])
    l.new(scale.outputs["Vector"], noise.inputs["Vector"])
    l.new(noise.outputs["Fac"], grain.inputs["Fac"])
    offset = node(tree, "ShaderNodeMath", "Borde de sombra pintado", -290, -110)
    offset.operation = "MULTIPLY_ADD"
    offset.inputs[1].default_value = .075
    offset.inputs[2].default_value = -.0375
    l.new(noise.outputs["Fac"], offset.inputs[0])
    threshold = node(tree, "ShaderNodeMath", "Luz con ruptura pictorica", -180, 120)
    threshold.operation = "ADD"
    l.new(bw.outputs["Val"], threshold.inputs[0])
    l.new(offset.outputs[0], threshold.inputs[1])
    l.new(threshold.outputs[0], ramp.inputs["Fac"])
    paint = node(tree, "ShaderNodeMixRGB", "Variacion de pigmento", 410, 300)
    paint.blend_type = "MULTIPLY"
    l.new(inp.outputs["Paint amount"], paint.inputs[0])
    l.new(tone.outputs[0], paint.inputs[1])
    l.new(grain.outputs["Color"], paint.inputs[2])
    emit = node(tree, "ShaderNodeEmission", "Color ilustrado", 630, 300)
    emit.inputs["Strength"].default_value = 1
    # Tinted grazing-edge accents, stronger on fur/clothing than facial features.
    layer = node(tree, "ShaderNodeLayerWeight", "Angulo de borde", 160, -300)
    layer.inputs["Blend"].default_value = .5
    rim = node(tree, "ShaderNodeValToRGB", "Acento de silueta entintada", 380, -300)
    rim.color_ramp.elements[0].position = .24
    rim.color_ramp.elements[0].color = (1, 1, 1, 1)
    rim.color_ramp.elements[1].position = .48
    rim.color_ramp.elements[1].color = (.18, .12, .23, 1)
    l.new(layer.outputs["Fresnel"], rim.inputs["Fac"])
    edge_mix = node(tree, "ShaderNodeMixRGB", "Pigmento en el borde", 630, 20)
    edge_mix.blend_type = "MULTIPLY"
    l.new(inp.outputs["Edge amount"], edge_mix.inputs[0])
    l.new(paint.outputs[0], edge_mix.inputs[1])
    l.new(rim.outputs["Color"], edge_mix.inputs[2])
    l.new(edge_mix.outputs[0], emit.inputs["Color"])
    out = node(tree, "NodeGroupOutput", "Salida NPR", 850, 300)
    l.new(emit.outputs[0], out.inputs["Shader"])
    assert len(l) == 23, "Unexpected NPR group wiring"
    return tree
```

**Qué observar:** las entradas permiten controlar cantidad de pigmento, relieve de sombras y bordes por superficie. El grupo verifica el número de conexiones al terminar. Es código del material, no un juicio de calidad visual.

## 2. Rig: comprobar movimiento antes de mirar la imagen

El verificador evalúa una malla deformada, no sólo la posición de los huesos. Comprueba que cambien la postura y la piel donde corresponde, y que el pie que debería quedar apoyado no se deslice.

```python
def update():
    bpy.context.view_layer.update()


def coord(n):
    return rig.pose.bones[n].head.copy()


def base():
    scene.frame_set(0)
    for pb in rig.pose.bones:
        pb.location=(0,0,0)
        pb.rotation_quaternion=(1,0,0,0)
    for name in list(keys.keys())[1:]:
        keys[name].value=0
    update()


def point_from_skin(obj,group):
    g=obj.vertex_groups[group].index
    return next(v.index for v in obj.data.vertices if any(x.group==g and x.weight>.73 for x in v.groups))


def vertex(obj,index):
    return obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices[index].co.copy()


def axis_change(name,axis,theta):
    rig.pose.bones[name].rotation_quaternion=Quaternion(axis,theta)
    update()


base()
foot0=coord("Pie.R")
pelvis0=coord("Pelvis")
left=rig.pose.bones["Pelvis"]
left.location=left.bone.matrix_local.to_quaternion().inverted()@Vector((-.145,0,-.082))
update()
foot_error=(foot0-coord("Pie.R")).length
assert (pelvis0-coord("Pelvis")).length>.12, "Pelvis did not move"
assert foot_error<.016, f"Planted foot drifted {foot_error:.6f}"
base()
arm_index=point_from_skin(body,"Antebrazo.L")
v0=vertex(body,arm_index)
arm0=coord("Muneca.L")
axis_change("Brazo.L",(0,0,1),.8)
up=coord("Muneca.L")
axis_change("Antebrazo.L",(1,0,0),.41)
elbow=coord("Muneca.L")
axis_change("Muneca.L",(0,1,0),.44)
assert (up-arm0).length>.18 and (elbow-up).length>.05
assert (vertex(body,arm_index)-v0).length>.10, "Pose did not deform skin"
```

## 3. Animación: medir durante todo el gesto

Medir sólo los cuadros inicial y final podría esconder deslizamiento intermedio. El recorrido mide el máximo entre cuadros, revisa que las transformaciones sean finitas y comprueba el regreso al reposo. Los umbrales aplican a esta escena.

```python
data=rig.animation_data
strip=data.nla_tracks["Saludo"].strips[0]
act=strip.action
curves=act.layers[0].strips[0].channelbag(strip.action_slot).fcurves
path='pose.bones["Muneca.L"].rotation_quaternion'
values=[]
motion=[curves.find(path,index=i) for i in range(4)]
for c in motion:
    point=next(p for p in c.keyframe_points if abs(p.co.x-51)<1e-4)
    values.append(point.co.y)
before_after=json.loads((args.out/"edicion-muneca.json").read_text(encoding="utf-8"))
assert sum(abs(x-y) for x,y in zip(values,before_after["after"]))<1e-5
angle=math.degrees(Quaternion(before_after["before"]).rotation_difference(Quaternion(values)).angle)
assert abs(angle-32)<.05, angle
scene.frame_set(190)
f190=coord("Muneca.L")
scene.frame_set(240)
f240=coord("Muneca.L")
assert (f240-f190).length>.5
assert keys["Sonrisa"].value>.8 and keys["Parpado.L"].value>.2
maximum_drift=0
scene.frame_set(190)
foot_start=coord("Pie.R")
for f in range(190,287,2):
    scene.frame_set(f)
    maximum_drift=max(maximum_drift,(coord("Pie.R")-foot_start).length)
    assert all(math.isfinite(x) for bone in rig.pose.bones for row in bone.matrix for x in row)
assert maximum_drift<.016, maximum_drift
scene.frame_set(286)
assert (coord("Muneca.L")-f190).length<.015 and keys["Sonrisa"].value<.012
```

## 4. Una comprobación distinta: la procedencia de la entrega

El archivo exportado también debe corresponder a la revisión y la receta esperadas. Eso está descrito en la [muestra reconstruida de revisión](review.py) y en [sus pruebas](test_review.py). Ni el hash ni un check del rig sustituyen una revisión artística.

[Volver al caso](README.md) · [Índice del portafolio](../README.md)
