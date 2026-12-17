"""Build the concert grand in metres. Run with Blender 4.3 in background mode:
blender -b --factory-startup -P scripts/grand-piano.py -- /workspace/scratch/raw.glb
npx @gltf-transform/cli@4.5.1 meshopt /workspace/scratch/raw.glb public/piano/grand.glb --level medium
X across the keys, Y towards the tail, Z up. glTF converts this to Y up.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

bpy.ops.wm.read_factory_settings(use_empty=True)
objects = {}
stage = "frame"


def material(name, color, metal=0, rough=0.35):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.metallic = metal
    m.roughness = rough
    return m


black = material("Ebony lacquer", (.004, .004, .005), .18, .135)
matte = material("Satin", (.012, .011, .011), 0, .45)
leather = material("Leather", (.015, .013, .012), 0, .32)
brass = material("Polished brass", (.94, .54, .13), .86, .19)
plate = material("Bronze", (.71, .365, .088), .63, .34)
steel = material("Steel", (.59, .54, .47), .85, .26)
copper = material("Copper", (.7, .3, .09), .8, .28)
wood = material("Spruce", (.52, .261, .085), .04, .48)
maple = material("Maple", (.22, .063, .016), 0, .35)
ivory = material("Ivory", (.92, .875, .75), .02, .24)
felt = material("Felt", (.35, .009, .014), 0, .86)


def mesh(verts, faces, mat, bevel=0, name=None, pivot=(0, 0, 0)):
    name = name or stage
    data = bpy.data.meshes.new(name)
    data.from_pydata([Vector(v) - Vector(pivot) for v in verts], [], faces)
    data.materials.append(mat)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel:
        creases = [edge for edge in bm.edges if edge.calc_face_angle(0) > .65]
        bmesh.ops.bevel(bm, geom=creases, offset=bevel, segments=3,
                       affect="EDGES", clamp_overlap=True)
    # Smooth the bent rim, preserving crisp edges on the flats.
    if len(verts) > 70:
        bm.normal_update()
        for edge in bm.edges:
            edge.smooth = edge.calc_face_angle(0) < .37
        for face in bm.faces:
            face.smooth = True
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    obj.location = pivot
    bpy.context.collection.objects.link(obj)
    objects.setdefault(name, []).append(obj)
    return obj


def slab(path, bottom, top, mat, bevel=0, **kw):
    n = len(path)
    verts = [(x, y, z) for z in (bottom, top) for x, y in path]
    faces = [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)]
    for tri in tessellate_polygon([[Vector((x, y, 0)) for x, y in path]]):
        faces.extend([tri, tuple(i+n for i in tri)])
    return mesh(verts, faces, mat, bevel, **kw)


def box(x, y, z, w, d, h, mat=black, bevel=.002, taper=1, **kw):
    verts = [(x+i*w*s/2, y+j*d*s/2, z+k*h/2)
             for k, s in [(-1, taper), (1, 1)]
             for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    faces = [(0, 1, 2, 3), (4, 5, 6, 7)]
    faces.extend((i, (i+1)%4, (i+1)%4+4, i+4) for i in range(4))
    return mesh(verts, faces, mat, bevel, **kw)


def rod(a, b, radius, mat=brass, n=12, **kw):
    axis = Vector(b)-Vector(a)
    u = axis.orthogonal().normalized()*radius
    v = axis.normalized().cross(u)
    ring = [u*math.cos(i*math.tau/n)+v*math.sin(i*math.tau/n) for i in range(n)]
    verts = [Vector(p)+offset for p in [a, b] for offset in ring]
    faces = [tuple(range(n)), tuple(range(n, 2*n))]
    faces.extend((i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n))
    return mesh(verts, faces, mat, **kw)


def arc(a, b, c, d):
    for i in range(1, 33):
        t = i/32
        s = 1-t
        yield tuple(s**3*w+3*s*s*t*x+3*s*t*t*y+t**3*z for w,x,y,z in zip(a,b,c,d))


# Bent rim. Offset the curve along its normals to keep the wall thickness.
curve = [(-.785, .27), (-.785, 2.245)]
curve.extend(arc(curve[-1], (-.785, 2.97), (.23, 2.93), (.274, 2.23)))
curve.extend(arc(curve[-1], (.34, 1.25), (.785, 1.48), (.785, .77)))
curve.append((.785, .27))


def inset(size):
    path = []
    for i, p in enumerate(curve):
        tangent = Vector(curve[min(i+1,len(curve)-1)])-Vector(curve[max(0,i-1)])
        x, y = tangent.normalized()
        path.append((p[0]+size*y, p[1]-size*x))
    return path


def band(a, b):
    return inset(a)+inset(b)[::-1]


slab(inset(.028), .666, .71, wood)
slab(band(.012, .067), .633, .765, maple)
box(0, .235, .64, 1.56, .52, .064, matte, .006)
for x, y in [(-.693, .218), (.693, .218), (-.278, 2.502)]:
    box(x, y, .376, .102, .102, .509, black, .005, .60)
    box(x, y, .579, .125, .125, .102, black, .007)
    box(x, y, .53, .134, .134, .015)
    box(x, y, .142, .076, .076, .051, brass, .005)
    box(x, y, .171, .078, .078, .008, brass)
    rod((x, y, .073), (x, y, .12), .02)
    for dx in [-.027, .027]:
        rod((x+dx-.012, y, .044), (x+dx+.012, y, .044), .044, brass, 28)
        rod((x+dx-.014, y, .044), (x+dx+.014, y, .044), .024, plate, 24)

stage = "strings"
slab(band(.074, .147), .715, .822, plate, .004)
slab(band(.087, .103), .821, .83, brass, .002)
box(0, .589, .763, 1.397, .338, .092, plate, .009)
box(0, .542, .809, 1.32, .021, .008, felt)
for x, y, end in [(-.648, 2.34, -.60), (-.266, 2.57, -.127),
                  (.097, 2.37, .166), (.38, 1.356, .376), (.64, .91, .639)]:
    rod((x, .554, .842), (end, y, .842), .022, plate, 18)
    rod((x, .554, .864), (end, y, .864), .003, brass)
for i in range(6):
    x = -.497 + i*.182
    rod((x, .668, .805), (x, .668, .814), .064, brass, 32)
    rod((x, .668, .814), (x, .668, .816), .051, matte, 32)
for i in range(88):
    x = (i-43.5)*.01425
    bass = i < 26
    length = 1.931 * .972**max(i-22, 0)
    end = x + (.382 if bass else -.28) * min(1, length)
    z = .835 if bass else .818
    for j in range(1 if i < 9 else 2 if bass else 3):
        dx = (j-1)*.0039
        y = .447 + j*.026 + (i%2)*.012
        rod((x+dx, y, z-.031), (x+dx, y, z+.016), .004, steel, 8)
        rod((x+dx, y, z), (end+dx, .591+length, z),
            .00165 if bass else .00079, copper if bass else steel, 5)
    box(end, .591+length, z-.023, .025, .039, .044, maple, 0)
    if i < 65:
        box(x, .571, z+.019, .012, .094, .029, matte, .001)

stage = "action"
box(0, .205, .685, 1.297, .41, .026)
box(0, .162, .737, 1.24, .009, .019, felt)
box(0, .22, .792, 1.317, .093, .192, black, .009)
box(0, .168, .758, 1.31, .007, .007, brass)
box(0, .17, .879, 1.326, .015, .017, black, .004)
for side in [-1, 1]:
    box(side*.647, .083, .715, .051, .188, .087, black, .007)
    rod((side*.647, .037, .754), (side*.647, .037, .762), .011)

# Each key turns around its own balance pin. MIDI 21 through 108.
pitch = .0238
white = 0
def is_sharp(midi):
    return midi % 12 in (1, 3, 6, 8, 10)


for midi in range(21,109):
    sharp = is_sharp(midi)
    x = (white-26)*pitch
    if sharp:
        box(x, .119, .746, .0129, .097, .031, black, .0015, .97,
            name=f"key{midi}", pivot=(x, .187, .714))
    else:
        x += pitch/2
        white += 1
        left = x - pitch/2 + .00042
        right = x + pitch/2 - .00042
        profile = [(left,-.002), (right,-.002)]
        if is_sharp(midi+1):
            profile.extend([(right,.069), (right-.0069,.069)])
        profile.extend([(profile[-1][0],.17), (left+.0069*is_sharp(midi-1),.17)])
        if is_sharp(midi-1):
            profile.extend([(left+.0069,.069), (left,.069)])
        slab(profile, .691, .733, ivory, .00048,
             name=f"key{midi}", pivot=(x, .187, .714))
    if midi < 88:
        box(x, .338, .801, .011, .123, .016, wood, 0)
        box(x, .396, .824, .011, .024, .036, ivory, .003)

stage = "case"
slab(band(0, .048), .603, .977, black, .005)
slab(band(.048, .063), .77, .961, maple, .002)
slab(band(.048, .054), .962, .968, brass)
box(0, .30, .837, 1.53, .077, .279, black, .005)
box(0, .255, .941, 1.5, .007, .004, brass)
box(0, .009, .639, 1.55, .057, .064, black, .006)
for side in [-1, 1]:
    box(side*.731, .136, .699, .108, .29, .19, black, .008)
    box(side*.731, .227, .86, .108, .098, .212, black, .009)
    box(side*.731, .136, .609, .113, .285, .015)
    box(side*.731, .159, .772, .105, .052, .025, brass)

# Lid hinge on the straight (bass) side. The folded fly leaf rides on top.
pivot = (-.786, .27, .984)
slab(inset(-.014), .984, 1.011, black, .004, name="lid", pivot=pivot)
box(0, .438, 1.025, 1.59, .325, .027, black, .005, name="lid", pivot=pivot)
for x in [-.68, -.34, 0, .34, .68]:
    rod((x-.048,.272,1.011), (x+.048,.272,1.011), .006, brass, name="lid", pivot=pivot)
for y in [.44,1.19,2.014]:
    rod((-.79,y,.982), (-.79,y+.104,.982), .008)
    box(-.786, y+.052, .959, .006, .105, .036, brass)
# Prop swings inwards to store beneath the lid.
foot = (.694, .792, .921)
rod(foot, (.694, .792, 1.775), .013, black, name="prop", pivot=foot)
rod(foot, (.694, .792, .965), .018, brass, name="prop", pivot=foot)

stage = "finish"
box(0, .243, .581, .32, .178, .065, black, .008)
box(0, .106, .14, .279, .138, .092, black, .012)
for side in [-1, 1]:
    rod((side*.103,.107,.165), (side*.119,.211,.568), .017, black)
    rod((side*.092,.144,.154), (side*.092,.567,.655), .008, brass)
for x in [-.064, 0, .064]:
    rod((x,.093,.117), (x,.217,.566), .005)
    box(x, .025, .126, .032, .167, .025, brass, .01)
    box(x, -.055, .126, .04, .076, .021, brass, .01)

# Tufted concert bench.
box(0, -.445, .41, .632, .364, .087, black, .01)
box(0, -.445, .461, .645, .373, .046, leather, .013)
# A single leather cushion pulled down into the button wells.
verts, faces = [], []
for i in range(73):
    for j in range(37):
        u, v = i/12, j/12
        dist = (u-round(u))**2 + (v-round(v))**2
        piping = .005 * (math.sin(math.pi*u)**2 + math.sin(math.pi*v)**2)
        z = .492 + piping - .015*math.exp(-dist*42)
        verts.append(((u-3)*.105, -.445+(v-1.5)*.119, z))
        if i and j:
            k = i*37+j
            faces.append((k-38,k-1,k,k-37))
mesh(verts, faces, leather)
for i in range(-2,3):
    for j in [-.5,.5]:
        y = -.445+j*.119
        rod((i*.105,y,.484), (i*.105,y,.487), .008, matte)
for side in [-1,1]:
    rod((side*.306, -.445, .418), (side*.349, -.445, .418), .033, black, 24)
    rod((side*.349, -.445, .418), (side*.353, -.445, .418), .015, brass, 24)
    for y in [-.582, -.308]:
        box(side*.272, y, .194, .051, .051, .388, black, .004, .73)
        box(side*.272, y, .012, .04, .04, .024, brass)

# Join static parts per milestone, preserving the origins of moving pieces.
for name, parts in objects.items():
    if len(parts) > 1:
        with bpy.context.temp_override(active_object=parts[0], selected_editable_objects=parts):
            bpy.ops.object.join()
    obj = parts[0]
    obj.name = name
    # Mesh quantisation can re-centre geometry. Keep hinges as empty parents.
    if name.startswith("key") or name in ("lid", "prop"):
        obj.name = name + "Mesh"
        pivot = bpy.data.objects.new(name, None)
        bpy.context.collection.objects.link(pivot)
        pivot.location = obj.location
        obj.parent = pivot
        obj.location = (0, 0, 0)

path = Path(__file__).resolve().parents[1] / "public/piano/grand.glb"
if "--" in sys.argv:
    path = Path(sys.argv[sys.argv.index("--")+1])
bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_texcoords=False)
