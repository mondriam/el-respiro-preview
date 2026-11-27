"""Export the site's conceptual model from the project Blender file."""

import base64
import gzip
import random
import sys
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector

output = Path(sys.argv[sys.argv.index("--") + 1])
vertices = defaultdict(list)
faces = defaultdict(list)
destinations = {
    "Copa": "Arbolado",
    "Cubiertas contexto": "Contexto",
    "Terreno": "Terreno",
}

tree_instances = []

for collection in bpy.context.scene.collection.children:
    if not collection.name.startswith(("01", "02", "03", "04", "05")):
        continue
    for obj in collection.all_objects:
        if obj.type != "MESH":
            continue
        if obj.name.startswith('Árbol indicativo'):
            tree_instances.append((obj, obj.matrix_world.translation.copy(), 1.0))
            continue
        mesh = obj.data
        indices = {}
        for polygon in mesh.polygons:
            material = mesh.materials[polygon.material_index] if mesh.materials else None
            name = material.name if material else "Contexto"
            for prefix, destination in destinations.items():
                if name.startswith(prefix):
                    name = destination
                    break
            indices.setdefault(name, {})
            remap = indices[name]
            face = []
            for index in polygon.vertices:
                if index not in remap:
                    remap[index] = len(vertices[name])
                    coordinate = obj.matrix_world @ mesh.vertices[index].co
                    vertices[name].append(tuple(coordinate / 100))
                face.append(remap[index])
            faces[name].append(face)

# Add small groups around existing trees, only on unobstructed terrain.
rng = random.Random(42)
scene = bpy.context.scene
depsgraph = bpy.context.evaluated_depsgraph_get()
trees = [obj for obj in scene.objects if obj.type == "MESH" and obj.name.startswith("Árbol indicativo")]
origins = [obj.matrix_world.translation.copy() for obj in trees]
added = 0
for tree in rng.sample(trees, len(trees)):
    if added >= 180:
        break
    origin = tree.matrix_world.translation
    offset = Vector((rng.uniform(-6, 6), rng.uniform(-6, 6), 0))
    candidate = origin + offset
    if any((p.xy - candidate.xy).length < 2.2 for p in origins):
        continue
    hit, point, normal, _, surface, _ = scene.ray_cast(
        depsgraph, candidate + Vector((0, 0, 35)), Vector((0, 0, -1)), distance=70,
    )
    if not hit or not surface.name.startswith("Terreno interpolado") or normal.z < 0.72:
        continue
    origins.append(point.copy())
    scale = rng.uniform(0.72, 1.03)
    tree_instances.append((tree, point.copy(), scale))
    added += 1

# Clear most of the trees around the row of existing roofs between the river bends.
source = [index for index, (_, point, _) in enumerate(tree_instances)
          if -230 < point.x < -145 and -239 < point.y < -48]
rng.shuffle(source)
moving = source[:round(len(source) * 0.84)]
moving_set = set(moving)
occupied = [point for index, (_, point, _) in enumerate(tree_instances) if index not in moving_set]
# Plant on both sides of El Nido and extend east beneath the offices.
planting_areas = [(54, 108, 48, 115), (150, 209, 48, 120), (105, 175, -35, 48)]
moved = 0
for index in moving:
    tree, original, scale = tree_instances[index]
    for attempt in range(150):
        x0, x1, y0, y1 = planting_areas[(moved + attempt) % len(planting_areas)]
        candidate = Vector((rng.uniform(x0, x1), rng.uniform(y0, y1), 0))
        if any((p.xy - candidate.xy).length < 4.0 for p in occupied):
            continue
        samples = [(0, 0), (1.5, 0), (-1.5, 0), (0, 1.5), (0, -1.5)]
        for dx, dy in samples:
            hit, point, normal, _, surface, _ = scene.ray_cast(
                depsgraph, candidate + Vector((dx, dy, 150)), Vector((0, 0, -1)), distance=250,
            )
            if not hit or not surface.name.startswith("Terreno interpolado") or normal.z < 0.65:
                break
            if dx == dy == 0:
                base = point.copy()
        else:
            tree_instances[index] = (tree, base, scale)
            occupied.append(base)
            moved += 1
            break
    else:
        occupied.append(original)

# Fill the lower office slope between the river and the pedestrian path.
slope_trees = 0
for attempt in range(3500):
    if slope_trees >= 120:
        break
    y = rng.uniform(-155, 87)
    # The outlined bank is on the river-facing side of the office row.
    lower_x = 65 + max(0, -y) * 0.40
    upper_x = 170 + max(0, -y) * 0.34
    candidate = Vector((rng.uniform(lower_x, upper_x), y, 150))
    if any((p.xy - candidate.xy).length < 4.6 for p in occupied):
        continue
    for dx, dy in [(0, 0), (2, 0), (-2, 0), (0, 2), (0, -2)]:
        hit, point, normal, _, surface, _ = scene.ray_cast(
            depsgraph, candidate + Vector((dx, dy, 0)), Vector((0, 0, -1)), distance=250,
        )
        if not hit or not surface.name.startswith("Terreno interpolado") or normal.z < 0.65:
            break
        if dx == dy == 0:
            base = point.copy()
    else:
        occupied.append(base)
        tree_instances.append((rng.choice(trees), base, rng.uniform(0.78, 1.12)))
        slope_trees += 1
print(f"Árboles nuevos en la ladera: {slope_trees}")

for tree, point, scale in tree_instances:
    origin = tree.matrix_world.translation
    indices = {}
    for polygon in tree.data.polygons:
        material = tree.data.materials[polygon.material_index]
        name = "Arbolado" if material.name.startswith("Copa") else material.name
        remap = indices.setdefault(name, {})
        for index in polygon.vertices:
            if index not in remap:
                remap[index] = len(vertices[name])
                delta = tree.matrix_world @ tree.data.vertices[index].co - origin
                vertices[name].append(tuple((point + delta * scale) / 100))
        faces[name].append([remap[index] for index in polygon.vertices])
print(f"Árboles trasladados: {moved} de {len(source)}; total: {len(tree_instances)}")

export_collection = bpy.data.collections.new("Web")
bpy.context.scene.collection.children.link(export_collection)
bpy.ops.object.select_all(action="DESELECT")
for name, points in vertices.items():
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces[name])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    export_collection.objects.link(obj)
    obj.select_set(True)
    if name in {"Terreno", "Río Torres", "Arbolado"}:
        for polygon in mesh.polygons:
            polygon.use_smooth = True
    if name == "Terreno":
        bpy.context.view_layer.objects.active = obj
        modifier = obj.modifiers.new("Simplificación web", "DECIMATE")
        modifier.ratio = 0.46
        bpy.ops.object.modifier_apply(modifier=modifier.name)

raw = output.with_suffix(".glb")
bpy.ops.export_scene.gltf(
    filepath=str(raw), export_format="GLB", use_selection=True,
    export_materials="NONE", export_animations=False, export_cameras=False,
)
encoded = base64.b64encode(gzip.compress(raw.read_bytes(), compresslevel=7, mtime=0)).decode("ascii")
output.write_text(f'window.elRespiroModel = "{encoded}";\n', encoding="ascii")
raw.unlink()
