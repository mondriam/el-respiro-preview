import bpy, math, random, sys
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
rng = random.Random(703)

def material(name, color, roughness):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=roughness
    return m

green=[material('Hoja '+str(i),c,.29) for i,c in enumerate([
    (.022,.13,.075),(.035,.21,.099),(.105,.28,.12),(.023,.10,.061)])]
vein=material('Nervadura',(.115,.25,.10),.48)
rock=material('Basalto húmedo',(.027,.037,.040),.42)
moss=material('Musgo',(.067,.102,.027),.89)
orange=material('Heliconia coral',(.59,.062,.026),.44)
tip=material('Heliconia ámbar',(.57,.24,.025),.42)

def mesh(name, vertices, faces, mat):
    data=bpy.data.meshes.new(name);data.from_pydata(vertices,[],faces);data.update()
    o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
    for p in data.polygons:p.use_smooth=True
    return o

def stem(name,points,radius,mat):
    data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D';data.bevel_depth=radius;data.bevel_resolution=1
    spline=data.splines.new('POLY');spline.points.add(len(points)-1)
    for point, v in zip(spline.points, points):point.co=(*v,1)
    o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.data.materials.append(mat)

for i in range(12):
    angle=i*2.39996; length=rng.uniform(.85,1.65); breadth=rng.uniform(.13,.24)
    direction=Vector((math.cos(angle),math.sin(angle),0))
    across=Vector((-math.sin(angle),math.cos(angle),0))
    start=Vector((0,0,.16+rng.random()*.34))
    vertices=[];faces=[];path=[]
    n=22
    for j in range(n+1):
        t=j/n
        center=start+direction*(length*t)+Vector((0,0,math.sin(t*2.2)*length*.55))
        path.append(center+Vector((0,0,.006)))
        for k in range(7):
            s=(k-3)/3
            w=breadth*(.006+math.sin(math.pi*t)**.7)*(1+.07*math.sin(t*45+i))
            vertices.append(center+across*(s*w)+Vector((0,0,-s*s*w*.55+math.sin(t*43+s)*w*.09)))
            if j and k:
                a=j*7+k;faces.append((a-8,a-7,a,a-1))
    mesh('Lámina tropical',vertices,faces,green[i%4])
    stem('Nervadura central',path[::2],.004,vein)

for j in range(2):
    x=(-.32,.28)[j]; y=(-.17,.18)[j]; top=(1.17,1.50)[j]
    stem('Tallo',[(x,y,0),(x+.03,y,top)],.018,vein)
    for i in range(5):
        z=top-.09-i*.11
        dx=(1 if i%2 else -1)*(.15+i*.024)
        mesh('Bráctea',[(x,y,z-.025),(x+dx*.6,y-.06,z-.032),(x+dx,y,z+.125),
            (x+dx*.6,y+.06,z-.032),(x+dx*.59,y,z+.018)],
            [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],orange if i%2 else tip)

for i, (x,y,sx,sy,sz) in enumerate(((-.31,.13,.63,.42,.23),(.38,-.18,.40,.35,.18))):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,location=(x,y,sz*.28))
    o=bpy.context.object;o.name='Roca ribereña'
    for v in o.data.vertices:
        v.co*=rng.uniform(.78,1.15)
        v.co.x*=sx;v.co.y*=sy;v.co.z*=sz
    o.data.materials.append(rock);o.data.materials.append(moss)
    for face in o.data.polygons:
        face.use_smooth=True
        face.material_index=int(face.normal.z>.32 and rng.random()>.32)

bpy.ops.export_scene.gltf(filepath=sys.argv[sys.argv.index('--')+1],export_format='GLB',export_yup=True)

