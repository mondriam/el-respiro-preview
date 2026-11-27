import bpy, math, random, sys
from mathutils import Vector
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
rng=random.Random(114)
def mat(name,c):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*c,1)
    m.use_nodes=True
    shader=m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=(*c,1)
    shader.inputs["Roughness"].default_value=.55
    return m
leaves=[mat("Hoja de bejuco",c) for c in ((.021,.090,.028),(.039,.131,.036),(.014,.063,.027))]
bark=mat("Bejuco",(.086,.065,.029))
def curve(name,points,radius):
    cu=bpy.data.curves.new(name,"CURVE");cu.dimensions="3D";cu.resolution_u=4;cu.bevel_depth=radius;cu.bevel_resolution=2
    sp=cu.splines.new("POLY");sp.points.add(len(points)-1)
    for p,v in zip(sp.points,points):p.co=(*v,1)
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);cu.materials.append(bark)
def leaf(origin,side,size,j):
    along=Vector((side*.80,rng.uniform(-.58,.58),-.46)).normalized()
    across=along.cross(Vector((.1,-1,.2))).normalized()
    verts=[];faces=[]
    for row in range(9):
        t=row/8
        bend=Vector((0,-math.sin(t*math.pi)*size*.13,-t*t*size*.23))
        for col in range(5):
            u=(col-2)/2
            width=(.015+math.sin(t*math.pi)**.83)*size*.34
            verts.append(origin+along*t*size+across*u*width+bend+Vector((0,abs(u)*width*.26,0)))
            if row and col:
                i=row*5+col;faces.append((i-6,i-5,i,i-1))
    data=bpy.data.meshes.new("Lámina acanalada");data.from_pydata(verts,[],faces);data.update()
    o=bpy.data.objects.new("Hoja",data);bpy.context.collection.objects.link(o)
    data.materials.append(leaves[j%3])
    for p in data.polygons:p.use_smooth=True
for i in range(4):
    length=(1.64,1.24,.84,1.48)[i]
    x=(.04,.26,.47,-.13)[i]
    def path(t):
        return Vector((x-.19*t+math.sin(t*6.7+i)*.105, .13*math.sin(t*4.4+i), -length*t))
    curve("Liana",[path(j/48) for j in range(49)],.011 if i%2 else .016)
    for j in range(10):
        t=.09+j*.089
        leaf(path(t),1 if j%2 else -1,rng.uniform(.16,.33)*(1-t*.39),j+i)
bpy.ops.export_scene.gltf(filepath=sys.argv[sys.argv.index("--")+1],export_format="GLB")

