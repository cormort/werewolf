# blender -b -P build_models.py  → models/village.glb & models/village.json
# 程序化低多邊形 3D 村莊與角色模型（含四肢骨架、多款髮型/飾品、桌具、燈柱與動作）
import bpy, os, math, json, struct, base64

bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "village.glb")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
PI = math.pi


def mat(name, col, emit=0.0, rough=0.82, metal=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough
    if "Metallic" in b.inputs:
        b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*col, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


M = dict(
    Cloak=mat("Cloak", (0.52, 0.12, 0.14), rough=0.88),
    Trim=mat("Trim", (0.76, 0.58, 0.24), rough=0.55, metal=0.25),
    Belt=mat("Belt", (0.16, 0.10, 0.06), rough=0.72),
    Boot=mat("Boot", (0.12, 0.08, 0.06), rough=0.78),
    Skin=mat("Skin", (0.88, 0.64, 0.48), rough=0.76),
    EyeWhite=mat("EyeWhite", (0.95, 0.94, 0.92), rough=0.25),
    Eye=mat("Eye", (0.03, 0.03, 0.04), rough=0.15),
    Brow=mat("Brow", (0.15, 0.09, 0.06), rough=0.85),
    Hair=mat("Hair", (0.16, 0.09, 0.05), rough=0.82),
    Hat=mat("Hat", (0.20, 0.12, 0.08), rough=0.84),
    HatBand=mat("HatBand", (0.78, 0.58, 0.20), rough=0.5, metal=0.2),
    Scarf=mat("Scarf", (0.74, 0.52, 0.16), rough=0.9),
    Beard=mat("Beard", (0.84, 0.83, 0.80), rough=0.9),
    Metal=mat("Metal", (0.78, 0.64, 0.26), rough=0.35, metal=0.75),
    Iron=mat("Iron", (0.16, 0.17, 0.20), rough=0.45, metal=0.7),
    Fur=mat("Fur", (0.24, 0.24, 0.27), rough=0.92),
    FurLight=mat("FurLight", (0.44, 0.43, 0.46), rough=0.92),
    WolfEye=mat("WolfEye", (1.0, 0.08, 0.04), emit=7.0, rough=0.15),
    Fang=mat("Fang", (0.96, 0.94, 0.88), rough=0.35),
    Nose=mat("Nose", (0.03, 0.03, 0.03), rough=0.35),
    Wood=mat("Wood", (0.28, 0.15, 0.07), rough=0.78),
    WoodDark=mat("WoodDark", (0.16, 0.08, 0.04), rough=0.82),
    Paper=mat("Paper", (0.88, 0.81, 0.66), rough=0.9),
    Wax=mat("Wax", (0.92, 0.87, 0.74), rough=0.65),
    Flame=mat("Flame", (1.0, 0.52, 0.12), emit=14.0, rough=0.2),
    Stone=mat("Stone", (0.36, 0.37, 0.41), rough=0.92),
    StoneDark=mat("StoneDark", (0.22, 0.23, 0.27), rough=0.95),
    Moss=mat("Moss", (0.15, 0.28, 0.14), rough=0.95),
    Wall=mat("Wall", (0.58, 0.50, 0.39), rough=0.9),
    Roof=mat("Roof", (0.32, 0.10, 0.09), rough=0.85),
    Door=mat("Door", (0.15, 0.08, 0.04), rough=0.82),
    Window=mat("Window", (1.0, 0.72, 0.28), emit=5.5, rough=0.2),
    LanternGlow=mat("LanternGlow", (1.0, 0.68, 0.25), emit=9.0, rough=0.15),
    Pine=mat("Pine", (0.05, 0.19, 0.10), rough=0.9),
    PineLight=mat("PineLight", (0.08, 0.24, 0.13), rough=0.9),
    Bark=mat("Bark", (0.16, 0.09, 0.04), rough=0.92),
)


def prim(kind, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), **kw):
    getattr(bpy.ops.mesh, f"primitive_{kind}_add")(location=loc, rotation=rot, **kw)
    o = bpy.context.object
    o.scale = scale
    o.data.materials.append(M[m])
    return o


def join(objs, name, origin=(0, 0, 0)):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.context.scene.cursor.location = origin
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    if origin == (0, 0, 0):
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    else:
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


# ── 1. 村民身體 + 左右手臂（正面朝 Blender -Y，匯出 glTF 後為 +Z）──
join([
    # 斗篷下擺與主體
    prim("cone", "Cloak", (0, 0, 0.56), vertices=12, radius1=0.41, radius2=0.18, depth=1.02),
    # 底部滾邊
    prim("torus", "Trim", (0, 0, 0.07), major_radius=0.39, minor_radius=0.032, major_segments=14, minor_segments=6),
    # 腰帶與金屬扣
    prim("cylinder", "Belt", (0, 0, 0.56), vertices=12, radius=0.295, depth=0.085),
    prim("cube", "Metal", (0, -0.30, 0.56), (0.065, 0.025, 0.055)),
    # 披肩與領口
    prim("cone", "Cloak", (0, 0, 0.98), vertices=12, radius1=0.33, radius2=0.17, depth=0.26),
    prim("uv_sphere", "Cloak", (0, 0, 1.07), (1.05, 0.92, 0.48), segments=12, ring_count=6, radius=0.23),
    prim("torus", "Trim", (0, 0, 1.09), major_radius=0.16, minor_radius=0.028, major_segments=12, minor_segments=6),
    # 兩隻靴子
    prim("uv_sphere", "Boot", (-0.13, -0.05, 0.055), (0.9, 1.35, 0.65), segments=8, ring_count=5, radius=0.095),
    prim("uv_sphere", "Boot", (0.13, -0.05, 0.055), (0.9, 1.35, 0.65), segments=8, ring_count=5, radius=0.095),
], "VBody")

# 左臂（原點在肩膀 (-0.28, 0, 0.98)）
join([
    prim("uv_sphere", "Cloak", (-0.28, 0, 0.98), segments=8, ring_count=6, radius=0.095),
    prim("cylinder", "Cloak", (-0.31, -0.02, 0.78), rot=(0.08, 0.14, 0), vertices=8, radius=0.072, depth=0.38),
    prim("torus", "Trim", (-0.335, -0.035, 0.60), rot=(0.08, 0.14, 0), major_radius=0.07, minor_radius=0.02, major_segments=10, minor_segments=5),
    prim("uv_sphere", "Skin", (-0.345, -0.045, 0.54), segments=8, ring_count=6, radius=0.068),
], "LArm", origin=(-0.28, 0, 0.98))

# 右臂（原點在肩膀 (0.28, 0, 0.98)）
join([
    prim("uv_sphere", "Cloak", (0.28, 0, 0.98), segments=8, ring_count=6, radius=0.095),
    prim("cylinder", "Cloak", (0.31, -0.02, 0.78), rot=(0.08, -0.14, 0), vertices=8, radius=0.072, depth=0.38),
    prim("torus", "Trim", (0.335, -0.035, 0.60), rot=(0.08, -0.14, 0), major_radius=0.07, minor_radius=0.02, major_segments=10, minor_segments=5),
    prim("uv_sphere", "Skin", (0.345, -0.045, 0.54), segments=8, ring_count=6, radius=0.068),
], "RArm", origin=(0.28, 0, 0.98))

# ── 2. 頭部（含耳朵、眼白+黑瞳、眉毛、鼻子）──
join([
    prim("uv_sphere", "Skin", (0, 0, 1.36), (0.96, 0.98, 1.04), segments=14, ring_count=10, radius=0.255),
    # 脖子
    prim("cylinder", "Skin", (0, 0, 1.13), vertices=10, radius=0.10, depth=0.14),
    # 耳朵
    prim("uv_sphere", "Skin", (0.24, 0.01, 1.35), (0.45, 0.75, 1.0), segments=8, ring_count=5, radius=0.062),
    prim("uv_sphere", "Skin", (-0.24, 0.01, 1.35), (0.45, 0.75, 1.0), segments=8, ring_count=5, radius=0.062),
    # 眼白 + 瞳孔
    prim("uv_sphere", "EyeWhite", (0.088, -0.222, 1.375), (1.05, 0.65, 1.1), segments=8, ring_count=6, radius=0.042),
    prim("uv_sphere", "EyeWhite", (-0.088, -0.222, 1.375), (1.05, 0.65, 1.1), segments=8, ring_count=6, radius=0.042),
    prim("uv_sphere", "Eye", (0.088, -0.245, 1.375), segments=8, ring_count=5, radius=0.027),
    prim("uv_sphere", "Eye", (-0.088, -0.245, 1.375), segments=8, ring_count=5, radius=0.027),
    # 眉毛
    prim("cube", "Brow", (0.088, -0.232, 1.435), (0.048, 0.016, 0.014), rot=(0, 0.08, 0.12)),
    prim("cube", "Brow", (-0.088, -0.232, 1.435), (0.048, 0.016, 0.014), rot=(0, -0.08, -0.12)),
    # 鼻子
    prim("uv_sphere", "Skin", (0, -0.255, 1.32), (0.85, 1.0, 0.85), segments=8, ring_count=5, radius=0.036),
], "VHead")

# ── 3. 五款髮型（世界座標對齊頭頂，由 three.js 依角色掛到 HeadPivot）──
join([
    prim("uv_sphere", "Hair", (0, 0.03, 1.46), (1.04, 1.04, 0.68), segments=14, ring_count=8, radius=0.265),
    prim("uv_sphere", "Hair", (-0.11, -0.17, 1.50), (0.95, 0.55, 0.55), segments=8, ring_count=6, radius=0.11),
    prim("uv_sphere", "Hair", (0.08, -0.18, 1.51), (1.05, 0.52, 0.52), segments=8, ring_count=6, radius=0.11),
], "HairShort")

join([
    prim("uv_sphere", "Hair", (0, 0.04, 1.46), (1.06, 1.06, 0.72), segments=14, ring_count=8, radius=0.265),
    prim("cone", "Hair", (0, 0.14, 1.24), rot=(-0.12, 0, 0), vertices=10, radius1=0.26, radius2=0.18, depth=0.46),
    prim("uv_sphere", "Hair", (0.21, 0.01, 1.25), (0.45, 0.62, 1.35), segments=8, ring_count=6, radius=0.14),
    prim("uv_sphere", "Hair", (-0.21, 0.01, 1.25), (0.45, 0.62, 1.35), segments=8, ring_count=6, radius=0.14),
], "HairLong")

join([
    prim("uv_sphere", "Hair", (0, 0.03, 1.46), (1.04, 1.04, 0.66), segments=14, ring_count=8, radius=0.262),
    prim("uv_sphere", "Hair", (0, 0.12, 1.68), (1.0, 1.0, 0.92), segments=10, ring_count=7, radius=0.125),
    prim("torus", "Trim", (0, 0.10, 1.61), rot=(0.25, 0, 0), major_radius=0.10, minor_radius=0.022, major_segments=10, minor_segments=5),
], "HairBun")

join([
    prim("uv_sphere", "Hair", (0, 0.03, 1.46), (1.05, 1.05, 0.68), segments=12, ring_count=8, radius=0.265),
    prim("cone", "Hair", (0, -0.08, 1.64), rot=(0.45, 0, 0), vertices=6, radius1=0.085, depth=0.20),
    prim("cone", "Hair", (0.14, -0.02, 1.61), rot=(0.25, 0.45, 0), vertices=6, radius1=0.075, depth=0.18),
    prim("cone", "Hair", (-0.14, -0.02, 1.61), rot=(0.25, -0.45, 0), vertices=6, radius1=0.075, depth=0.18),
    prim("cone", "Hair", (0, 0.14, 1.60), rot=(-0.45, 0, 0), vertices=6, radius1=0.08, depth=0.19),
], "HairSpiky")

join([
    prim("uv_sphere", "Hair", (0, 0.03, 1.44), (1.08, 1.06, 0.78), segments=14, ring_count=8, radius=0.268),
    prim("cylinder", "Hair", (0, 0.06, 1.32), vertices=12, radius=0.255, depth=0.22),
], "HairBob")

# ── 4. 豐富角色配件 ──
# 旅人寬簷帽
join([
    prim("cylinder", "Hat", (0, 0.02, 1.59), rot=(-0.08, 0, 0), vertices=16, radius=0.41, depth=0.032),
    prim("cylinder", "Hat", (0, 0.03, 1.72), rot=(-0.08, 0, 0), vertices=14, radius=0.22, depth=0.24),
    prim("torus", "HatBand", (0, 0.02, 1.62), rot=(-0.08, 0, 0), major_radius=0.225, minor_radius=0.024, major_segments=14, minor_segments=6),
], "AccHat")

# 尖頂秘術帽
join([
    prim("cylinder", "Hat", (0, 0.01, 1.58), rot=(-0.08, 0, 0), vertices=16, radius=0.43, depth=0.03),
    prim("cone", "Hat", (0, 0.05, 1.84), rot=(-0.22, 0.06, 0), vertices=12, radius1=0.24, radius2=0.025, depth=0.52),
    prim("torus", "HatBand", (0, 0.02, 1.61), rot=(-0.08, 0, 0), major_radius=0.235, minor_radius=0.028, major_segments=14, minor_segments=6),
], "AccWitchHat")

# 貝雷帽/獵帽
join([
    prim("uv_sphere", "Hat", (0.04, 0.02, 1.60), (1.15, 1.12, 0.42), rot=(-0.06, 0.14, 0), segments=12, ring_count=6, radius=0.27),
    prim("cylinder", "HatBand", (0.08, 0.02, 1.71), rot=(0, 0.2, 0), vertices=8, radius=0.022, depth=0.06),
], "AccCap")

# 圍巾（繞頸 + 垂墜尾端）
join([
    prim("torus", "Scarf", (0, 0, 1.11), major_radius=0.20, minor_radius=0.068, major_segments=14, minor_segments=6),
    prim("cube", "Scarf", (0.13, -0.22, 0.96), (0.055, 0.024, 0.16), rot=(0.24, -0.08, 0)),
], "AccScarf")

# 長者鬍鬚 + 八字鬍
join([
    prim("cone", "Beard", (0, -0.205, 1.16), rot=(PI, 0, 0), vertices=10, radius1=0.165, depth=0.30),
    prim("uv_sphere", "Beard", (0.075, -0.245, 1.27), (1.25, 0.6, 0.65), rot=(0, -0.25, 0), segments=8, ring_count=5, radius=0.06),
    prim("uv_sphere", "Beard", (-0.075, -0.245, 1.27), (1.25, 0.6, 0.65), rot=(0, 0.25, 0), segments=8, ring_count=5, radius=0.06),
], "AccBeard")

# 圓框金絲眼鏡
join([
    prim("torus", "Metal", (0.088, -0.258, 1.375), rot=(PI / 2, 0, 0), major_radius=0.056, minor_radius=0.011, major_segments=14, minor_segments=6),
    prim("torus", "Metal", (-0.088, -0.258, 1.375), rot=(PI / 2, 0, 0), major_radius=0.056, minor_radius=0.011, major_segments=14, minor_segments=6),
    prim("cylinder", "Metal", (0, -0.258, 1.385), rot=(0, PI / 2, 0), vertices=6, radius=0.009, depth=0.07),
], "AccGlasses")

# 羽毛頭帶
join([
    prim("torus", "HatBand", (0, 0.01, 1.48), rot=(-0.18, 0, 0), major_radius=0.262, minor_radius=0.022, major_segments=16, minor_segments=6),
    prim("cone", "Scarf", (0.23, 0.04, 1.63), rot=(0.15, 0.35, 0), vertices=6, radius1=0.045, radius2=0.008, depth=0.28),
], "AccHeadband")

# ── 5. 強化狼人頭（立體吻部、獠牙、鬃毛、立耳、紅瞳）──
join([
    prim("uv_sphere", "Fur", (0, 0.02, 1.39), (1.02, 1.08, 0.96), segments=12, ring_count=8, radius=0.30),
    # 頸部鬃毛
    prim("cone", "FurLight", (0, 0.04, 1.18), rot=(PI, 0, 0), vertices=10, radius1=0.33, radius2=0.18, depth=0.22),
    # 吻部 + 下顎
    prim("cone", "Fur", (0, -0.34, 1.33), rot=(PI / 2, 0, 0), vertices=8, radius1=0.16, radius2=0.068, depth=0.36),
    prim("cone", "FurLight", (0, -0.28, 1.24), rot=(PI / 2 + 0.12, 0, 0), vertices=8, radius1=0.12, radius2=0.05, depth=0.26),
    # 雙耳
    prim("cone", "Fur", (0.17, 0.05, 1.71), rot=(-0.15, 0.22, 0), vertices=5, radius1=0.105, depth=0.29),
    prim("cone", "Fur", (-0.17, 0.05, 1.71), rot=(-0.15, -0.22, 0), vertices=5, radius1=0.105, depth=0.29),
    # 眉脊 + 發光血瞳
    prim("cube", "Fur", (0.11, -0.23, 1.50), (0.07, 0.04, 0.025), rot=(0, 0.25, 0.2)),
    prim("cube", "Fur", (-0.11, -0.23, 1.50), (0.07, 0.04, 0.025), rot=(0, -0.25, -0.2)),
    prim("uv_sphere", "WolfEye", (0.115, -0.255, 1.445), segments=8, ring_count=5, radius=0.046),
    prim("uv_sphere", "WolfEye", (-0.115, -0.255, 1.445), segments=8, ring_count=5, radius=0.046),
    # 鼻頭 + 雙獠牙
    prim("uv_sphere", "Nose", (0, -0.52, 1.35), segments=8, ring_count=5, radius=0.052),
    prim("cone", "Fang", (0.065, -0.39, 1.24), rot=(PI, 0, 0), vertices=5, radius1=0.024, depth=0.09),
    prim("cone", "Fang", (-0.065, -0.39, 1.24), rot=(PI, 0, 0), vertices=5, radius1=0.024, depth=0.09),
], "WolfHead")

# ── 6. 圓桌（帶金屬燭台、三根蠟燭、羊皮紙與酒杯）──
table_parts = [
    prim("cylinder", "Wood", (0, 0, 0.75), vertices=24, radius=1.52, depth=0.11),
    prim("torus", "WoodDark", (0, 0, 0.75), major_radius=1.52, minor_radius=0.058, major_segments=24, minor_segments=6),
    prim("cylinder", "WoodDark", (0, 0, 0.38), vertices=12, radius=0.20, depth=0.72),
    prim("cylinder", "Wood", (0, 0, 0.04), vertices=12, radius=0.68, depth=0.08),
    # 中央黃銅燭台底座 + 三支燭臂
    prim("cylinder", "Metal", (0, 0, 0.83), vertices=12, radius=0.24, depth=0.05),
    prim("cylinder", "Metal", (0, 0, 0.94), vertices=10, radius=0.05, depth=0.22),
    # 中央主燭
    prim("cylinder", "Wax", (0, 0, 1.13), vertices=10, radius=0.062, depth=0.26),
    prim("cone", "Flame", (0, 0, 1.33), vertices=8, radius1=0.046, depth=0.15),
]
for k in range(3):
    ang = k * 2 * PI / 3 + 0.4
    cx, cy = 0.22 * math.cos(ang), 0.22 * math.sin(ang)
    table_parts += [
        prim("cylinder", "Metal", (cx * 0.5, cy * 0.5, 0.98), rot=(PI / 2, 0, ang - PI / 2), vertices=6, radius=0.018, depth=0.22),
        prim("cylinder", "Metal", (cx, cy, 1.00), vertices=10, radius=0.068, depth=0.025),
        prim("cylinder", "Wax", (cx, cy, 1.09), vertices=8, radius=0.044, depth=0.17),
        prim("cone", "Flame", (cx, cy, 1.23), vertices=8, radius1=0.034, depth=0.12),
    ]
# 桌上的羊皮紙身份卡與木酒杯
for k in range(4):
    ang = k * PI / 2 + 0.35
    px, py = 0.95 * math.cos(ang), 0.95 * math.sin(ang)
    table_parts.append(prim("cube", "Paper", (px, py, 0.812), (0.11, 0.15, 0.006), rot=(0, 0, ang + 0.2)))
for k in range(3):
    ang = k * 2 * PI / 3 + 1.1
    gx, gy = 1.08 * math.cos(ang), 1.08 * math.sin(ang)
    table_parts.append(prim("cylinder", "Metal", (gx, gy, 0.87), vertices=8, radius=0.055, depth=0.12))
join(table_parts, "Table")

# 木凳（放在玩家後方）
join([
    prim("cylinder", "Wood", (0, 0, 0.44), vertices=12, radius=0.28, depth=0.06),
    prim("cylinder", "WoodDark", (0.16, 0.12, 0.22), rot=(0.08, -0.08, 0), vertices=6, radius=0.032, depth=0.44),
    prim("cylinder", "WoodDark", (-0.16, 0.12, 0.22), rot=(0.08, 0.08, 0), vertices=6, radius=0.032, depth=0.44),
    prim("cylinder", "WoodDark", (0.16, -0.12, 0.22), rot=(-0.08, -0.08, 0), vertices=6, radius=0.032, depth=0.44),
    prim("cylinder", "WoodDark", (-0.16, -0.12, 0.22), rot=(-0.08, 0.08, 0), vertices=6, radius=0.032, depth=0.44),
], "Chair")

# ── 7. 墓碑（帶十字浮雕與青苔底座）──
join([
    prim("cube", "Stone", (0, 0, 0.44), (0.31, 0.095, 0.44)),
    prim("cylinder", "Stone", (0, 0, 0.88), rot=(PI / 2, 0, 0), vertices=14, radius=0.31, depth=0.19),
    prim("cube", "StoneDark", (0, -0.095, 0.62), (0.04, 0.02, 0.20)),
    prim("cube", "StoneDark", (0, -0.095, 0.69), (0.13, 0.02, 0.038)),
    prim("cube", "StoneDark", (0, -0.03, 0.04), (0.46, 0.30, 0.055)),
    prim("uv_sphere", "Moss", (0.28, -0.15, 0.06), (1.3, 1.0, 0.55), segments=8, ring_count=5, radius=0.11),
    prim("uv_sphere", "Moss", (-0.30, -0.12, 0.05), (1.1, 0.9, 0.5), segments=8, ring_count=5, radius=0.09),
], "Grave")

# ── 8. 中世紀小屋（含煙囪、木樑、暖光窗）──
join([
    prim("cube", "Wall", (0, 0, 0.90), (1.15, 1.05, 0.90)),
    prim("cone", "Roof", (0, 0, 2.42), rot=(0, 0, PI / 4), vertices=4, radius1=1.85, depth=1.35),
    prim("cube", "StoneDark", (0.55, 0.35, 2.55), (0.22, 0.22, 0.55)),
    prim("cube", "Door", (0, -1.06, 0.54), (0.24, 0.05, 0.54)),
    prim("cube", "WoodDark", (0, -1.07, 1.12), (0.32, 0.05, 0.05)),
    prim("cube", "Window", (0.64, -1.06, 1.08), (0.17, 0.035, 0.19)),
    prim("cube", "Window", (-0.64, -1.06, 1.08), (0.17, 0.035, 0.19)),
    prim("cube", "WoodDark", (0, -1.06, 1.76), (1.18, 0.05, 0.06)),
    prim("cube", "WoodDark", (1.14, -1.04, 0.90), (0.06, 0.06, 0.90)),
    prim("cube", "WoodDark", (-1.14, -1.04, 0.90), (0.06, 0.06, 0.90)),
], "House")

# ── 9. 村莊路燈 ──
join([
    prim("cylinder", "StoneDark", (0, 0, 0.12), vertices=8, radius=0.24, depth=0.24),
    prim("cylinder", "Iron", (0, 0, 1.40), vertices=8, radius=0.055, depth=2.50),
    prim("cylinder", "Iron", (0, -0.22, 2.58), rot=(PI / 2, 0, 0), vertices=6, radius=0.032, depth=0.45),
    prim("cylinder", "LanternGlow", (0, -0.40, 2.38), vertices=6, radius=0.11, depth=0.24),
    prim("cone", "Iron", (0, -0.40, 2.55), vertices=6, radius1=0.16, depth=0.12),
    prim("cylinder", "Iron", (0, -0.40, 2.24), vertices=6, radius=0.12, depth=0.04),
], "Lantern")

# ── 10. 松樹 ──
join([
    prim("cylinder", "Bark", (0, 0, 0.45), vertices=7, radius=0.16, depth=0.90),
    prim("cone", "Pine", (0, 0, 1.38), vertices=7, radius1=1.08, depth=1.45),
    prim("cone", "PineLight", (0, 0, 2.12), rot=(0, 0.4, 0), vertices=7, radius1=0.80, depth=1.25),
    prim("cone", "Pine", (0, 0, 2.78), rot=(0, 0.8, 0), vertices=7, radius1=0.52, depth=1.05),
], "Tree")

# ── 11. 村民骨架與動作（無蒙皮物件動畫）──
def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    return o


root = empty("Villager", (0, 0, 0))
bp = empty("BodyPivot", (0, 0, 0), root)
hp = empty("HeadPivot", (0, 0, 1.12), bp)
lap = empty("LeftArmPivot", (-0.28, 0, 0.98), bp)
rap = empty("RightArmPivot", (0.28, 0, 0.98), bp)
bpy.context.view_layer.update()

for mesh_name, pivot in [("VBody", bp), ("VHead", hp), ("LArm", lap), ("RArm", rap)]:
    obj = bpy.data.objects[mesh_name]
    obj.parent = pivot
    obj.matrix_parent_inverse = pivot.matrix_world.inverted()


def anim(obj, clip, tracks):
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
    for p, v in rest.items():
        setattr(obj, p, v)


R0 = (0, 0, 0)
# Idle：自然呼吸與輕微張望
anim(bp, "Idle", {"scale": [(1, (1, 1, 1)), (25, (0.985, 0.985, 1.028)), (49, (1, 1, 1))]})
anim(hp, "Idle", {"rotation_euler": [(1, R0), (17, (0.03, 0.04, 0.11)), (35, (-0.02, -0.03, -0.09)), (49, R0)]})
anim(lap, "Idle", {"rotation_euler": [(1, R0), (25, (0.04, 0.04, 0)), (49, R0)]})
anim(rap, "Idle", {"rotation_euler": [(1, R0), (25, (0.04, -0.04, 0)), (49, R0)]})

# Talk：點頭 + 雙手生動比劃
anim(hp, "Talk", {"rotation_euler": [(1, R0), (5, (0.20, 0, 0.07)), (10, (-0.04, 0, -0.07)), (15, R0)]})
anim(bp, "Talk", {"scale": [(1, (1, 1, 1)), (6, (1.025, 1.025, 0.97)), (15, (1, 1, 1))]})
anim(rap, "Talk", {"rotation_euler": [(1, R0), (5, (0.95, -0.18, 0.12)), (10, (0.42, -0.08, -0.05)), (15, R0)]})
anim(lap, "Talk", {"rotation_euler": [(1, R0), (7, (0.58, 0.18, -0.10)), (12, (0.18, 0.06, 0)), (15, R0)]})

# Vote：前傾 + 右手筆直指向圓桌中心
anim(bp, "Vote", {"rotation_euler": [(1, R0), (8, (0.30, 0, 0)), (22, (0.30, 0, 0)), (30, R0)]})
anim(hp, "Vote", {"rotation_euler": [(1, R0), (8, (-0.18, 0, 0)), (22, (-0.18, 0, 0)), (30, R0)]})
anim(rap, "Vote", {"rotation_euler": [(1, R0), (8, (1.42, -0.08, 0.10)), (22, (1.42, -0.08, 0.10)), (30, R0)]})
anim(lap, "Vote", {"rotation_euler": [(1, R0), (8, (-0.25, 0.15, 0)), (22, (-0.25, 0.15, 0)), (30, R0)]})

# Die：震驚後仰倒地
anim(root, "Die", {"rotation_euler": [(1, R0), (6, (0.22, 0, 0)), (22, (-1.52, 0, 0)), (26, (-1.45, 0, 0))]})
anim(lap, "Die", {"rotation_euler": [(1, R0), (7, (1.1, 0.55, 0)), (22, (0.35, 0.75, 0))]})
anim(rap, "Die", {"rotation_euler": [(1, R0), (7, (1.1, -0.55, 0)), (22, (0.35, -0.75, 0))]})

# Howl：仰天長嘯 + 雙臂張開
anim(hp, "Howl", {"rotation_euler": [(1, R0), (10, (-0.82, 0, 0)), (28, (-0.82, 0, 0.09)), (38, R0)]})
anim(bp, "Howl", {"rotation_euler": [(1, R0), (10, (-0.18, 0, 0)), (28, (-0.18, 0, 0)), (38, R0)]})
anim(lap, "Howl", {"rotation_euler": [(1, R0), (10, (0.65, 0.85, 0)), (28, (0.75, 0.95, 0)), (38, R0)]})
anim(rap, "Howl", {"rotation_euler": [(1, R0), (10, (0.65, -0.85, 0)), (28, (0.75, -0.95, 0)), (38, R0)]})

# Cheer：勝利跳躍 + 雙手高舉歡呼
anim(root, "Cheer", {"location": [(1, R0), (8, (0, 0, 0.45)), (15, R0), (18, R0)]})
anim(bp, "Cheer", {"scale": [(1, (1.05, 1.05, 0.90)), (8, (0.95, 0.95, 1.08)), (15, (1.05, 1.05, 0.90)), (18, (1, 1, 1))]})
anim(lap, "Cheer", {"rotation_euler": [(1, (0.4, 0.2, 0)), (8, (2.65, 0.35, 0)), (15, (0.4, 0.2, 0)), (18, (0.4, 0.2, 0))]})
anim(rap, "Cheer", {"rotation_euler": [(1, (0.4, -0.2, 0)), (8, (2.65, -0.35, 0)), (15, (0.4, -0.2, 0)), (18, (0.4, -0.2, 0))]})

bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_animation_mode="NLA_TRACKS")
print("WROTE", OUT, os.path.getsize(OUT))

b = open(OUT, "rb").read()
jl = struct.unpack_from("<I", b, 12)[0]
gj = json.loads(b[20:20 + jl])
bl = struct.unpack_from("<I", b, 20 + jl)[0]
gj["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(b[28 + jl:28 + jl + bl]).decode()
J = OUT.replace(".glb", ".json")
with open(J, "w", encoding="utf-8") as f:
    json.dump(gj, f, separators=(",", ":"))
print("WROTE", J, os.path.getsize(J))
