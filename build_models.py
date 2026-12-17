# blender -b -P build_models.py  → models/village.glb
# 程序化低多邊形：村民身體/頭、狼頭、帽子、圍巾、鬍子、圓桌、房子、樹、墓碑
import bpy, os

bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "village.glb")
os.makedirs(os.path.dirname(OUT), exist_ok=True)

def mat(name, col, emit=0.0, rough=0.85):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*col, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m

M = dict(
    Cloak=mat("Cloak", (0.5, 0.06, 0.06)), Skin=mat("Skin", (0.85, 0.55, 0.38)),
    Eye=mat("Eye", (0.02, 0.02, 0.02)), Hair=mat("Hair", (0.12, 0.06, 0.03)),
    Hat=mat("Hat", (0.18, 0.1, 0.05)), Scarf=mat("Scarf", (0.7, 0.55, 0.12)),
    Beard=mat("Beard", (0.85, 0.85, 0.82)), Fur=mat("Fur", (0.28, 0.28, 0.3)),
    WolfEye=mat("WolfEye", (1, 0.05, 0.02), emit=6), Nose=mat("Nose", (0.03, 0.03, 0.03)),
    Wood=mat("Wood", (0.25, 0.12, 0.05)), Wax=mat("Wax", (0.9, 0.85, 0.7)),
    Flame=mat("Flame", (1, 0.45, 0.08), emit=12), Stone=mat("Stone", (0.35, 0.35, 0.38)),
    Wall=mat("Wall", (0.55, 0.45, 0.33)), Roof=mat("Roof", (0.3, 0.08, 0.06)),
    Door=mat("Door", (0.12, 0.06, 0.03)), Window=mat("Window", (1, 0.7, 0.25), emit=5),
    Pine=mat("Pine", (0.04, 0.16, 0.08)), Bark=mat("Bark", (0.15, 0.08, 0.04)),
)

def prim(kind, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), **kw):
    getattr(bpy.ops.mesh, f"primitive_{kind}_add")(location=loc, rotation=rot, **kw)
    o = bpy.context.object
    o.scale = scale
    o.data.materials.append(M[m])
    return o

def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o

PI = 3.14159265
# 正面朝 Blender -Y（匯出 glTF 後為 +Z）
join([prim("cone", "Cloak", (0, 0, 0.55), vertices=10, radius1=0.42, radius2=0.17, depth=1.1),
      prim("uv_sphere", "Cloak", (0, 0, 1.08), (1, 1, 0.5), segments=10, ring_count=6, radius=0.22)], "VBody")
join([prim("uv_sphere", "Skin", (0, 0, 1.35), segments=14, ring_count=9, radius=0.26),
      prim("uv_sphere", "Hair", (0, 0.05, 1.47), (1, 1, 0.55), segments=14, ring_count=9, radius=0.27),
      prim("uv_sphere", "Eye", (0.09, -0.235, 1.37), segments=6, ring_count=4, radius=0.035),
      prim("uv_sphere", "Eye", (-0.09, -0.235, 1.37), segments=6, ring_count=4, radius=0.035),
      prim("uv_sphere", "Skin", (0, -0.26, 1.31), segments=6, ring_count=4, radius=0.04)], "VHead")
join([prim("cylinder", "Hat", (0, 0, 1.6), vertices=14, radius=0.4, depth=0.03),
      prim("cylinder", "Hat", (0, 0, 1.72), vertices=14, radius=0.21, depth=0.24)], "AccHat")
join([prim("torus", "Scarf", (0, 0, 1.08), major_radius=0.2, minor_radius=0.07, major_segments=12, minor_segments=6)], "AccScarf")
join([prim("cone", "Beard", (0, -0.2, 1.17), rot=(PI, 0, 0), vertices=8, radius1=0.16, depth=0.32)], "AccBeard")
join([prim("uv_sphere", "Fur", (0, 0, 1.38), (1, 1.05, 0.95), segments=12, ring_count=8, radius=0.3),
      prim("cone", "Fur", (0, -0.33, 1.3), rot=(PI / 2, 0, 0), vertices=8, radius1=0.15, radius2=0.06, depth=0.34),
      prim("cone", "Fur", (0.16, 0.02, 1.68), vertices=4, radius1=0.1, depth=0.26),
      prim("cone", "Fur", (-0.16, 0.02, 1.68), vertices=4, radius1=0.1, depth=0.26),
      prim("uv_sphere", "WolfEye", (0.11, -0.25, 1.45), segments=6, ring_count=4, radius=0.045),
      prim("uv_sphere", "WolfEye", (-0.11, -0.25, 1.45), segments=6, ring_count=4, radius=0.045),
      prim("uv_sphere", "Nose", (0, -0.5, 1.33), segments=6, ring_count=4, radius=0.05)], "WolfHead")
join([prim("cylinder", "Wood", (0, 0, 0.75), vertices=20, radius=1.5, depth=0.12),
      prim("cylinder", "Wood", (0, 0, 0.37), vertices=10, radius=0.18, depth=0.75),
      prim("cylinder", "Wood", (0, 0, 0.03), vertices=10, radius=0.6, depth=0.06),
      prim("cylinder", "Wax", (0, 0, 0.94), vertices=10, radius=0.08, depth=0.26),
      prim("cone", "Flame", (0, 0, 1.14), vertices=8, radius1=0.05, depth=0.15)], "Table")
join([prim("cube", "Stone", (0, 0, 0.42), (0.32, 0.1, 0.42)),
      prim("cylinder", "Stone", (0, 0, 0.84), rot=(PI / 2, 0, 0), vertices=14, radius=0.32, depth=0.2),
      prim("cube", "Stone", (0, -0.05, 0.03), (0.45, 0.3, 0.04))], "Grave")
join([prim("cube", "Wall", (0, 0, 0.8), (1, 1, 0.8)),
      prim("cone", "Roof", (0, 0, 2.2), rot=(0, 0, PI / 4), vertices=4, radius1=1.65, depth=1.2),
      prim("cube", "Door", (0, -1.0, 0.5), (0.22, 0.04, 0.5)),
      prim("cube", "Window", (0.6, -1.01, 1.0), (0.16, 0.03, 0.16)),
      prim("cube", "Window", (-0.6, -1.01, 1.0), (0.16, 0.03, 0.16))], "House")
join([prim("cylinder", "Bark", (0, 0, 0.4), vertices=6, radius=0.15, depth=0.8),
      prim("cone", "Pine", (0, 0, 1.3), vertices=7, radius1=1.0, depth=1.4),
      prim("cone", "Pine", (0, 0, 2.0), vertices=7, radius1=0.75, depth=1.2),
      prim("cone", "Pine", (0, 0, 2.6), vertices=7, radius1=0.5, depth=1.0)], "Tree")

# ── 村民骨架：Villager(腳底) → BodyPivot → HeadPivot(脖子)，用物件動畫（不需蒙皮）──
def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    return o

root = empty("Villager", (0, 0, 0))
bp = empty("BodyPivot", (0, 0, 0), root)
hp = empty("HeadPivot", (0, 0, 1.12), bp)
bpy.context.view_layer.update()
vb, vh = bpy.data.objects["VBody"], bpy.data.objects["VHead"]
vb.parent = bp
vh.parent = hp
vh.matrix_parent_inverse = hp.matrix_world.inverted()

def anim(obj, clip, tracks):
    """tracks: {屬性: [(影格, 值), ...]} → 一條名為 clip 的 NLA track"""
    ad = obj.animation_data_create()
    act = bpy.data.actions.new(f"{clip}_{obj.name}")
    ad.action = act
    rest = {p: tuple(getattr(obj, p)) for p in tracks}
    for p, keys in tracks.items():
        for f, v in keys:
            setattr(obj, p, v)
            obj.keyframe_insert(p, frame=f)
    tr = ad.nla_tracks.new()
    tr.name = clip
    tr.strips.new(clip, 1, act)
    ad.action = None
    for p, v in rest.items(): setattr(obj, p, v)

R0 = (0, 0, 0)
anim(bp, "Idle", {"scale": [(1, (1, 1, 1)), (25, (0.98, 0.98, 1.03)), (49, (1, 1, 1))]})
anim(hp, "Idle", {"rotation_euler": [(1, R0), (25, (0.04, 0.05, 0.1)), (49, R0)]})
anim(hp, "Talk", {"rotation_euler": [(1, R0), (5, (0.22, 0, 0.05)), (9, (0, 0, -0.05)), (13, R0)]})
anim(bp, "Talk", {"scale": [(1, (1, 1, 1)), (5, (1.02, 1.02, 0.97)), (13, (1, 1, 1))]})
anim(bp, "Vote", {"rotation_euler": [(1, R0), (8, (0.38, 0, 0)), (20, (0.38, 0, 0)), (28, R0)]})
anim(hp, "Vote", {"rotation_euler": [(1, R0), (8, (-0.25, 0, 0)), (20, (-0.25, 0, 0)), (28, R0)]})
anim(root, "Die", {"rotation_euler": [(1, R0), (6, (0.18, 0, 0)), (22, (-1.5, 0, 0)), (25, (-1.42, 0, 0))]})
anim(hp, "Howl", {"rotation_euler": [(1, R0), (10, (-0.75, 0, 0)), (30, (-0.75, 0, 0.08)), (38, R0)]})
anim(bp, "Howl", {"rotation_euler": [(1, R0), (10, (-0.15, 0, 0)), (30, (-0.15, 0, 0)), (38, R0)]})
anim(root, "Cheer", {"location": [(1, R0), (8, (0, 0, 0.45)), (15, R0), (17, R0)]})
anim(bp, "Cheer", {"scale": [(1, (1.05, 1.05, 0.9)), (8, (0.95, 0.95, 1.08)), (15, (1.05, 1.05, 0.9)), (17, (1.05, 1.05, 0.9))]})

bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_animation_mode="NLA_TRACKS")
print("WROTE", OUT, os.path.getsize(OUT))

# artifact 不收 .glb：轉成內嵌 buffer 的 glTF JSON（village.json），GLTFLoader 照樣讀
import json, struct, base64
b = open(OUT, "rb").read()
jl = struct.unpack_from("<I", b, 12)[0]
gj = json.loads(b[20:20 + jl])
bl = struct.unpack_from("<I", b, 20 + jl)[0]
gj["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(b[28 + jl:28 + jl + bl]).decode()
J = OUT.replace(".glb", ".json")
json.dump(gj, open(J, "w"), separators=(",", ":"))
print("WROTE", J, os.path.getsize(J))
