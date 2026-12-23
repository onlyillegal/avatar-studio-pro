"""Headless Blender (>= 4.2) + MPFB2 exporter for Avatar Studio Pro.

Builds an adult female anatomical base character from MPFB2's real CC0 assets:
  - base.obj (HM08 continuous human topology, zero baked clothes, official UVs)
  - rig.game_engine.json + weights.game_engine.json (exact 53-bone skeleton, 3 bones/finger)
  - Real CC0 targets/*.target.gz baked as glTF shape keys (POSITION + NORMAL)
  - Real CC0 MakeHuman system assets (eyes, eyelashes, eyebrows, teeth, tongue, 6 hairs)

Usage:
  blender --background --python tools/export_mpfb_glb.py -- \
    --mpfb-root /path/to/mpfb2 \
    --output src/public/models/studio_base_character.glb \
    [--tex-size 1024]
"""

import argparse
import gzip
import os
import sys
import bpy
import bmesh
from mathutils import Vector

# ---------------------------------------------------------------------------
# Import MPFB2 extension services safely inside Blender 4.2+
# ---------------------------------------------------------------------------
def _import_mpfb():
    try:
        from bl_ext.user_default.mpfb.services.humanservice import HumanService
        from bl_ext.user_default.mpfb.services.targetservice import TargetService
        from bl_ext.user_default.mpfb.services.assetservice import AssetService
        from bl_ext.user_default.mpfb.services.locationservice import LocationService
        from bl_ext.user_default.mpfb.services.objectservice import ObjectService
        return HumanService, TargetService, AssetService, LocationService, ObjectService
    except Exception:
        # Fallback dynamic lookup for arbitrary extension repository names
        import importlib
        def _dyn(pkg, sym):
            for mod_name in list(sys.modules.keys()):
                if mod_name.endswith(pkg):
                    m = importlib.import_module(mod_name)
                    if hasattr(m, sym):
                        return getattr(m, sym)
            raise RuntimeError(f"MPFB2 module ending with {pkg}.{sym} not loaded. Install/enable MPFB2 in Blender >= 4.2.")
        return (
            _dyn("mpfb.services.humanservice", "HumanService"),
            _dyn("mpfb.services.targetservice", "TargetService"),
            _dyn("mpfb.services.assetservice", "AssetService"),
            _dyn("mpfb.services.locationservice", "LocationService"),
            _dyn("mpfb.services.objectservice", "ObjectService"),
        )


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Export MPFB2 adult female base GLB")
    parser.add_argument("--mpfb-root", default="/home/antigravity/.cache/mpfb2", help="Path to cloned mpfb2 repo")
    parser.add_argument("--output", default="src/public/models/studio_base_character.glb", help="Output GLB filepath")
    parser.add_argument("--tex-size", type=int, default=1024, help="Max embedded texture dimension")
    parser.add_argument("--skin", default="young_caucasian_female2.mhmat", help="Skin mhmat filename in CC0 system assets")
    parser.add_argument("--eye-mat", default="bluegreen.mhmat", help="Eye mhmat filename in CC0 system assets")
    parser.add_argument("--skip-assets", action="store_true", help="Skip external MakeHuman system assets if unavailable")
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_target_deltas(targets_dir, rel_path, scale_factor=0.1):
    """Read a MakeHuman .target.gz file into {vert_idx: (bx, by, bz)} in Blender space.

    MakeHuman OBJ coords: X=left, Y=up, Z=front (in decimeters).
    Blender coords:       X=left, Y=-front, Z=up (in meters when scale=0.1).
    """
    full_path = os.path.join(targets_dir, rel_path)
    if not os.path.exists(full_path):
        raise FileNotFoundError(f"Missing MPFB2 target file: {full_path}")
    deltas = {}
    opener = gzip.open if full_path.endswith(".gz") else open
    with opener(full_path, "rt", encoding="utf-8") as fp:
        for line in fp:
            s = line.strip()
            if not s or s.startswith("#"):
                continue
            parts = s.split()
            if len(parts) < 4:
                continue
            vid = int(parts[0])
            dx, dy, dz = float(parts[1]), float(parts[2]), float(parts[3])
            if dx == 0.0 and dy == 0.0 and dz == 0.0:
                continue
            bx = dx * scale_factor
            by = -dz * scale_factor
            bz = dy * scale_factor
            if vid in deltas:
                px, py, pz = deltas[vid]
                deltas[vid] = (px + bx, py + by, pz + bz)
            else:
                deltas[vid] = (bx, by, bz)
    return deltas


def combine_targets(targets_dir, weighted_list, scale_factor=0.1):
    """weighted_list: [(rel_path, weight), ...] -> combined {vid: (dx, dy, dz)}."""
    combined = {}
    for rel_path, weight in weighted_list:
        td = load_target_deltas(targets_dir, rel_path, scale_factor=scale_factor)
        for vid, (dx, dy, dz) in td.items():
            px, py, pz = combined.get(vid, (0.0, 0.0, 0.0))
            combined[vid] = (px + dx * weight, py + dy * weight, pz + dz * weight)
    return combined


# ---------------------------------------------------------------------------
# Morph target recipes mapped directly to Avatar Studio Pro slider keys
# ---------------------------------------------------------------------------
MORPH_RECIPES = {
    # Body & Anatomy morphs (bodyHeight is intentionally NOT baked as a morph)
    "bustSize": [
        ("breast/female-young-averagemuscle-averageweight-maxcup-averagefirmness.target.gz", 1.0),
    ],
    "bustFullness": [
        ("breast/breast-volume-vert-up.target.gz", 1.0),
        ("breast/female-young-averagemuscle-averageweight-averagecup-maxfirmness.target.gz", 0.45),
    ],
    "bustSpacing": [
        ("breast/breast-dist-incr.target.gz", 1.0),
    ],
    "bustLift": [
        ("breast/breast-trans-up.target.gz", 1.0),
    ],
    "nippleProjection": [
        ("breast/nipple-point-incr.target.gz", 1.0),
    ],
    "areolaPuffiness": [
        ("breast/nipple-size-incr.target.gz", 1.0),
    ],
    "waistTaper": [
        ("torso/measure-waist-circ-decr.target.gz", 1.0),
    ],
    "stomachTone": [
        ("stomach/stomach-tone-incr.target.gz", 1.0),
    ],
    "hipCurve": [
        ("hip/hip-scale-horiz-incr.target.gz", 0.65),
        ("torso/measure-hips-circ-incr.target.gz", 0.55),
    ],
    "gluteProjection": [
        ("buttocks/buttocks-volume-incr.target.gz", 1.15),
    ],
    "gluteLift": [
        ("hip/hip-trans-up.target.gz", 0.65),
        ("pelvis/pelvis-tone-incr.target.gz", 0.45),
    ],
    "thighFullness": [
        ("legs/measure-thigh-circ-incr.target.gz", 1.0),
    ],
    "calfTone": [
        ("legs/measure-calf-circ-incr.target.gz", 1.0),
    ],
    "shoulderWidth": [
        ("torso/measure-shoulder-dist-incr.target.gz", 1.0),
    ],
    "armSlenderness": [
        ("arms/measure-upperarm-circ-decr.target.gz", 1.0),
    ],
    "neckLength": [
        ("neck/neck-scale-vert-incr.target.gz", 1.0),
    ],
    "pelvicContour": [
        ("pelvis/pelvis-tone-incr.target.gz", 1.0),
    ],

    # Face Sculpt morphs
    "eyeSize": [
        ("eyes/l-eye-scale-incr.target.gz", 1.0),
        ("eyes/r-eye-scale-incr.target.gz", 1.0),
    ],
    "eyeAlmondTilt": [
        ("eyes/l-eye-corner2-up.target.gz", 1.0),
        ("eyes/r-eye-corner2-up.target.gz", 1.0),
    ],
    "eyeSpacing": [
        ("eyes/l-eye-trans-out.target.gz", 1.0),
        ("eyes/r-eye-trans-out.target.gz", 1.0),
    ],
    "browArch": [
        ("eyebrows/eyebrows-angle-up.target.gz", 1.0),
    ],
    "browHeight": [
        ("eyebrows/eyebrows-trans-up.target.gz", 1.0),
    ],
    "noseBridge": [
        ("nose/nose-curve-convex.target.gz", 0.6),
        ("nose/nose-scale-depth-incr.target.gz", 0.6),
    ],
    "noseTip": [
        ("nose/nose-point-up.target.gz", 1.0),
    ],
    "noseWidth": [
        ("nose/nose-nostrils-width-incr.target.gz", 1.0),
    ],
    "lipFullness": [
        ("mouth/mouth-lowerlip-volume-incr.target.gz", 1.15),
        ("mouth/mouth-upperlip-volume-incr.target.gz", 1.15),
    ],
    "cupidsBow": [
        ("mouth/mouth-cupidsbow-incr.target.gz", 1.0),
    ],
    "cornerSmile": [
        ("mouth/mouth-angles-up.target.gz", 1.0),
    ],
    "cheekFullness": [
        ("cheek/l-cheek-volume-incr.target.gz", 1.0),
        ("cheek/r-cheek-volume-incr.target.gz", 1.0),
    ],
    "jawTaper": [
        ("chin/chin-width-decr.target.gz", 1.0),
    ],
    "chinSoftness": [
        ("chin/chin-prominent-decr.target.gz", 1.0),
    ],
    "faceWidth": [
        ("head/head-scale-horiz-incr.target.gz", 1.0),
    ],

    # Expressions & Visemes (real MPFB2 expression units)
    "blinkLeft": [
        ("expression/units/caucasian/eye-left-closure.target.gz", 1.0),
    ],
    "blinkRight": [
        ("expression/units/caucasian/eye-right-closure.target.gz", 1.0),
    ],
    "happy": [
        ("expression/units/caucasian/mouth-corner-puller.target.gz", 0.85),
        ("expression/units/caucasian/mouth-elevation.target.gz", 0.45),
        ("expression/units/caucasian/eye-left-slit.target.gz", 0.35),
        ("expression/units/caucasian/eye-right-slit.target.gz", 0.35),
    ],
    "surprised": [
        ("expression/units/caucasian/eyebrows-left-up.target.gz", 0.9),
        ("expression/units/caucasian/eyebrows-right-up.target.gz", 0.9),
        ("expression/units/caucasian/eye-left-opened-up.target.gz", 0.85),
        ("expression/units/caucasian/eye-right-opened-up.target.gz", 0.85),
        ("expression/units/caucasian/mouth-open.target.gz", 0.55),
    ],
    "angry": [
        ("expression/units/caucasian/eyebrows-left-down.target.gz", 0.95),
        ("expression/units/caucasian/eyebrows-right-down.target.gz", 0.95),
        ("expression/units/caucasian/mouth-depression.target.gz", 0.7),
        ("expression/units/caucasian/nose-compression.target.gz", 0.5),
    ],
    "sad": [
        ("expression/units/caucasian/eyebrows-left-inner-up.target.gz", 0.9),
        ("expression/units/caucasian/eyebrows-right-inner-up.target.gz", 0.9),
        ("expression/units/caucasian/mouth-depression-retraction.target.gz", 0.8),
    ],
    "aa": [
        ("expression/units/caucasian/mouth-open.target.gz", 0.95),
    ],
    "ih": [
        ("expression/units/caucasian/mouth-part-later.target.gz", 0.8),
        ("expression/units/caucasian/mouth-retraction.target.gz", 0.65),
    ],
    "ou": [
        ("expression/units/caucasian/mouth-pursing.target.gz", 0.95),
        ("expression/units/caucasian/mouth-protusion.target.gz", 0.6),
    ],
    "ee": [
        ("expression/units/caucasian/mouth-retraction.target.gz", 0.9),
        ("expression/units/caucasian/mouth-corner-puller.target.gz", 0.45),
    ],
    "oh": [
        ("expression/units/caucasian/mouth-open.target.gz", 0.6),
        ("expression/units/caucasian/mouth-pursing.target.gz", 0.75),
    ],
}


def bake_existing_shapekeys_into_basis(obj):
    """Evaluate current active shape key mix into a clean single Basis shape key."""
    if not obj.data.shape_keys or not obj.data.shape_keys.key_blocks:
        return
    # Evaluate deformed vertex coordinates with all current macrodetail weights active
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(depsgraph)
    eval_mesh = eval_obj.to_mesh()
    n = len(obj.data.vertices)
    if len(eval_mesh.vertices) != n:
        # Fallback if a modifier (like MASK) changed vertex count: sample shape keys directly
        eval_obj.to_mesh_clear()
        coords = [v.co.copy() for v in obj.data.shape_keys.key_blocks[0].data]
        for kb in obj.data.shape_keys.key_blocks[1:]:
            val = kb.value
            if val == 0.0:
                continue
            rel = kb.relative_key.data
            for i in range(n):
                coords[i] += (kb.data[i].co - rel[i].co) * val
    else:
        coords = [v.co.copy() for v in eval_mesh.vertices]
        eval_obj.to_mesh_clear()

    # Remove all shape keys and write baked coords into mesh vertices
    bpy.context.view_layer.objects.active = obj
    obj.shape_key_clear()
    for i in range(n):
        obj.data.vertices[i].co = coords[i]
    obj.data.update()


def add_custom_shapekeys(obj, targets_dir, scale_factor=0.1):
    """Add all real MPFB2 morph recipes as clean shape keys relative to Basis."""
    n_verts = len(obj.data.vertices)
    if not obj.data.shape_keys:
        obj.shape_key_add(name="Basis", from_mix=False)
    basis_data = obj.data.shape_keys.key_blocks["Basis"].data

    added = 0
    for key_name, recipe in MORPH_RECIPES.items():
        deltas = combine_targets(targets_dir, recipe, scale_factor=scale_factor)
        sk = obj.shape_key_add(name=key_name, from_mix=False)
        sk.slider_min = -1.0
        sk.slider_max = 1.0
        sk.value = 0.0
        sk_data = sk.data
        for vid, (dx, dy, dz) in deltas.items():
            if 0 <= vid < n_verts:
                bco = basis_data[vid].co
                sk_data[vid].co = (bco.x + dx, bco.y + dy, bco.z + dz)
        added += 1
    print(f"[MPFB] Added {added} shape keys on {obj.name} (verts={n_verts})")


def strip_helpers_preserving_shapekeys(obj):
    """Remove all non-body helper/joint geometry using bmesh so shape keys, UVs, and weights remain intact."""
    # Remove any MASK modifiers first so the real mesh has no modifier interference
    for mod in list(obj.modifiers):
        if mod.type == "MASK":
            obj.modifiers.remove(mod)

    body_vg = obj.vertex_groups.get("body")
    if body_vg is None:
        print(f"[MPFB] WARNING: no 'body' vertex group on {obj.name}; skipping helper strip")
        return

    body_idx = body_vg.index
    keep_vids = set()
    for v in obj.data.vertices:
        for g in v.groups:
            if g.group == body_idx and g.weight > 0.5:
                keep_vids.add(v.index)
                break

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    to_del = [v for v in bm.verts if v.index not in keep_vids]
    print(f"[MPFB] Stripping {len(to_del)} helper verts (keeping {len(bm.verts) - len(to_del)} body verts)")
    bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Remove helper/joint vertex groups to keep glTF joint list pure (53 game_engine bones)
    keep_vg_names = None
    arm = None
    for mod in obj.modifiers:
        if mod.type == "ARMATURE" and mod.object:
            arm = mod.object
            keep_vg_names = set(b.name for b in arm.data.bones)
            break
    if keep_vg_names:
        for vg in list(obj.vertex_groups):
            if vg.name not in keep_vg_names:
                obj.vertex_groups.remove(vg)

    # Smooth shade every polygon cleanly
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.update()


# Body morph target keys propagated to fitted Garment_* meshes via MHCLO barycentric bindings
BODY_MORPH_KEYS = [
    "bustSize", "bustFullness", "bustSpacing", "bustLift",
    "nippleProjection", "areolaPuffiness",
    "waistTaper", "stomachTone", "hipCurve",
    "gluteProjection", "gluteLift",
    "thighFullness", "calfTone",
    "shoulderWidth", "armSlenderness", "neckLength",
    "pelvicContour",
]


def parse_mhclo_bindings(mhclo_path):
    """Parse MakeHuman .mhclo vertex bindings into a list of (v1, v2, v3, w1, w2, w3)."""
    bindings = []
    in_verts = False
    with open(mhclo_path, "r", encoding="utf-8", errors="ignore") as fp:
        for raw in fp:
            s = raw.strip()
            if not s or s.startswith("#"):
                continue
            if not in_verts:
                if s.startswith("verts "):
                    in_verts = True
                continue
            # Stop at delete_verts or other trailing sections
            if s.startswith("delete_verts") or s.startswith("z_depth"):
                break
            parts = s.split()
            if len(parts) == 1:
                try:
                    v1 = int(parts[0])
                    bindings.append((v1, v1, v1, 1.0, 0.0, 0.0))
                except ValueError:
                    break
            elif len(parts) >= 9:
                try:
                    v1, v2, v3 = int(parts[0]), int(parts[1]), int(parts[2])
                    w1, w2, w3 = float(parts[3]), float(parts[4]), float(parts[5])
                    bindings.append((v1, v2, v3, w1, w2, w3))
                except ValueError:
                    break
            else:
                break
    return bindings


def add_garment_shapekeys(garment_obj, mhclo_path, target_delta_cache):
    """Bake body morph targets onto a fitted MHCLO garment mesh using barycentric vertex bindings."""
    bindings = parse_mhclo_bindings(mhclo_path)
    n_verts = len(garment_obj.data.vertices)
    if len(bindings) != n_verts:
        print(f"[MPFB] WARNING: {garment_obj.name} verts={n_verts} != mhclo bindings={len(bindings)}; skipping morph transfer")
        return 0

    if not garment_obj.data.shape_keys:
        garment_obj.shape_key_add(name="Basis", from_mix=False)
    basis_data = garment_obj.data.shape_keys.key_blocks["Basis"].data

    added = 0
    zero_tuple = (0.0, 0.0, 0.0)
    for key_name in BODY_MORPH_KEYS:
        deltas = target_delta_cache.get(key_name)
        if not deltas:
            continue
        # Precompute non-zero garment deltas first so we don't bloat GLB with unused empty morphs
        g_deltas = []
        max_sq = 0.0
        for gv, (v1, v2, v3, w1, w2, w3) in enumerate(bindings):
            d1 = deltas.get(v1)
            d2 = deltas.get(v2)
            d3 = deltas.get(v3)
            if d1 is None and d2 is None and d3 is None:
                continue
            d1 = d1 or zero_tuple
            d2 = d2 or zero_tuple
            d3 = d3 or zero_tuple
            dx = w1 * d1[0] + w2 * d2[0] + w3 * d3[0]
            dy = w1 * d1[1] + w2 * d2[1] + w3 * d3[1]
            dz = w1 * d1[2] + w2 * d2[2] + w3 * d3[2]
            sq = dx * dx + dy * dy + dz * dz
            if sq > 1e-9:
                g_deltas.append((gv, dx, dy, dz))
                if sq > max_sq:
                    max_sq = sq
        if max_sq < 1e-8 or not g_deltas:
            continue
        sk = garment_obj.shape_key_add(name=key_name, from_mix=False)
        sk.slider_min = -1.0
        sk.slider_max = 1.0
        sk.value = 0.0
        sk_data = sk.data
        for gv, dx, dy, dz in g_deltas:
            bco = basis_data[gv].co
            sk_data[gv].co = (bco.x + dx, bco.y + dy, bco.z + dz)
        added += 1
    print(f"[MPFB] Transferred {added} morph shape keys -> {garment_obj.name}")
    return added


def offset_garment_normals(obj, dist=0.008):
    """Push garment vertices gently outward along smooth normals to prevent skin poke-through."""
    if dist <= 0.0 or not obj.data.vertices:
        return
    obj.data.update()
    # Build smooth average vertex normals
    n_verts = len(obj.data.vertices)
    acc = [Vector((0.0, 0.0, 0.0)) for _ in range(n_verts)]
    for poly in obj.data.polygons:
        n = poly.normal
        for vid in poly.vertices:
            acc[vid] += n
    deltas = []
    for i in range(n_verts):
        v = acc[i]
        if v.length > 1e-8:
            v.normalize()
        deltas.append(v * dist)
    if obj.data.shape_keys and obj.data.shape_keys.key_blocks:
        for kb in obj.data.shape_keys.key_blocks:
            for i in range(n_verts):
                kb.data[i].co += deltas[i]
    for i in range(n_verts):
        obj.data.vertices[i].co += deltas[i]
    obj.data.update()


def optimize_images(max_size=1024, garment_max_size=512, garment_images=None):
    """Resize oversized embedded textures for fast mobile WebGL loading while keeping alpha intact."""
    garment_images = garment_images or set()
    seen = set()
    for img in bpy.data.images:
        if img.name in seen or img.source != "FILE":
            continue
        seen.add(img.name)
        w, h = img.size[0], img.size[1]
        if w <= 0 or h <= 0:
            continue
        cap = garment_max_size if img.name in garment_images else max_size
        if max(w, h) > cap:
            scale = cap / float(max(w, h))
            nw, nh = max(64, int(round(w * scale))), max(64, int(round(h * scale)))
            print(f"[MPFB] Resizing texture {img.name}: {w}x{h} -> {nw}x{nh}")
            img.scale(nw, nh)
        # Ensure packed inside blend memory for clean glTF export
        if not img.packed_file:
            try:
                img.pack()
            except Exception as e:
                print(f"[MPFB] Warning: could not pack {img.name}: {e}")


def _image_has_transparency(img):
    """Fast heuristic check for meaningful alpha variation using foreach_get."""
    if not img or img.channels < 4:
        return False
    w, h = img.size[0], img.size[1]
    if w <= 0 or h <= 0:
        return False
    try:
        import numpy as np
        arr = np.empty(w * h * 4, dtype=np.float32)
        img.pixels.foreach_get(arr)
        alpha = arr[3::4]
        return bool(np.any(alpha < 0.96))
    except Exception:
        return False


def set_material_name(obj, mat_name):
    for slot in obj.material_slots:
        mat = slot.material
        if not mat:
            continue
        mat.name = mat_name
        if not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue

        if mat_name in ("Mat_Skin_Body", "Mat_Teeth", "Mat_Tongue"):
            # Unlink Alpha socket so glTF exports strictly OPAQUE
            for link in list(bsdf.inputs["Alpha"].links):
                nt.links.remove(link)
            bsdf.inputs["Alpha"].default_value = 1.0
            if hasattr(mat, "blend_method"):
                mat.blend_method = "OPAQUE"
            if mat_name == "Mat_Skin_Body":
                bsdf.inputs["Roughness"].default_value = 0.50
                if "Specular IOR Level" in bsdf.inputs:
                    bsdf.inputs["Specular IOR Level"].default_value = 0.35
                bsdf.inputs["Metallic"].default_value = 0.0
        elif mat_name == "Mat_Eye_Iris":
            # MakeHuman high-poly eye texture encodes an alpha=0 cornea island; keep alpha MASK
            bsdf.inputs["Roughness"].default_value = 0.06
            bsdf.inputs["Metallic"].default_value = 0.0
            if hasattr(mat, "blend_method"):
                mat.blend_method = "CLIP"
            if hasattr(mat, "alpha_threshold"):
                mat.alpha_threshold = 0.25
            if bsdf.inputs["Base Color"].is_linked and not bsdf.inputs["Alpha"].is_linked:
                src_node = bsdf.inputs["Base Color"].links[0].from_node
                if src_node.type == "TEX_IMAGE":
                    nt.links.new(src_node.outputs["Alpha"], bsdf.inputs["Alpha"])
        elif mat_name in ("Mat_Eyelash", "Mat_Eyebrow", "Mat_Hair"):
            bsdf.inputs["Roughness"].default_value = 0.58 if mat_name == "Mat_Hair" else 0.65
            bsdf.inputs["Metallic"].default_value = 0.0
            if hasattr(mat, "blend_method"):
                mat.blend_method = "BLEND"
            # If the diffuse texture has alpha and Alpha input isn't linked, link it
            if bsdf.inputs["Base Color"].is_linked and not bsdf.inputs["Alpha"].is_linked:
                src_node = bsdf.inputs["Base Color"].links[0].from_node
                if src_node.type == "TEX_IMAGE":
                    nt.links.new(src_node.outputs["Alpha"], bsdf.inputs["Alpha"])
        elif mat_name.startswith("Mat_Garment_"):
            bsdf.inputs["Metallic"].default_value = 0.0
            # Keep clean OPAQUE unless the garment diffuse image genuinely contains cutout/sheer alpha
            src_img = None
            if bsdf.inputs["Base Color"].is_linked:
                src_node = bsdf.inputs["Base Color"].links[0].from_node
                if src_node.type == "TEX_IMAGE":
                    src_img = src_node.image
            has_alpha = _image_has_transparency(src_img) or ("fishnet" in mat_name.lower()) or ("stocking" in mat_name.lower()) or ("lace" in mat_name.lower())
            if has_alpha and src_img is not None:
                if hasattr(mat, "blend_method"):
                    mat.blend_method = "BLEND"
                if not bsdf.inputs["Alpha"].is_linked:
                    nt.links.new(bsdf.inputs["Base Color"].links[0].from_node.outputs["Alpha"], bsdf.inputs["Alpha"])
            else:
                for link in list(bsdf.inputs["Alpha"].links):
                    nt.links.remove(link)
                bsdf.inputs["Alpha"].default_value = 1.0
                if hasattr(mat, "blend_method"):
                    mat.blend_method = "OPAQUE"


def ground_character_at_zero(rig_obj, body_obj):
    """Ensure the lowest vertex of Mesh_Body_Nude sits cleanly at world Z=0."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mw = body_obj.matrix_world
    min_z = min((mw @ v.co).z for v in body_obj.data.vertices)
    print(f"[MPFB] Grounding character: min_z={min_z:.5f} -> shifting by {-min_z:.5f}")
    if abs(min_z) > 1e-5:
        if rig_obj:
            rig_obj.location.z -= min_z
        else:
            body_obj.location.z -= min_z
    bpy.context.view_layer.update()


def main():
    args = parse_args()
    HumanService, TargetService, AssetService, LocationService, ObjectService = _import_mpfb()

    targets_dir = os.path.join(args.mpfb_root, "src", "mpfb", "data", "targets")
    if not os.path.isdir(targets_dir):
        raise FileNotFoundError(f"MPFB2 targets directory not found: {targets_dir}")

    clear_scene()

    # 1. Create adult female human using MPFB2's real HM08 base.obj
    macro = {
        "gender": 0.0,       # 100% adult female
        "age": 0.5,          # young adult
        "muscle": 0.45,
        "weight": 0.45,
        "proportions": 0.65,
        "height": 0.5,
        "cupsize": 0.5,      # neutral averagecup so bustSize slider scales smoothly
        "firmness": 0.5,     # neutral averagefirmness
        "race": {
            "asian": 0.20,
            "caucasian": 0.65,
            "african": 0.15,
        },
    }
    print("[MPFB] Creating adult female HM08 basemesh...")
    basemesh = HumanService.create_human(
        mask_helpers=True,
        detailed_helpers=True,
        extra_vertex_groups=True,
        feet_on_ground=True,
        scale=0.1,
        macro_detail_dict=macro,
    )
    basemesh.name = "Mesh_Body_Nude"
    basemesh.data.name = "Mesh_Body_Nude"

    # 2. Apply real CC0 MakeHuman skin texture aligned 100% to MPFB2 official UVs
    if not args.skip_assets:
        AssetService.update_all_asset_lists()
        skin_path = AssetService.find_asset_absolute_path(args.skin, asset_subdir="skins")
        if skin_path:
            print(f"[MPFB] Applying CC0 skin: {skin_path}")
            HumanService.set_character_skin(skin_path, basemesh, skin_type="GAMEENGINE")
            set_material_name(basemesh, "Mat_Skin_Body")
        else:
            print(f"[MPFB] WARNING: skin {args.skin} not found; leaving base material")

    # 3. Add the official 53-bone game_engine skeleton + exact MPFB2 vertex weights
    print("[MPFB] Adding official 53-bone game_engine rig...")
    HumanService.add_builtin_rig(basemesh, "game_engine", import_weights=True)
    rig_obj = basemesh.parent
    if rig_obj and rig_obj.type == "ARMATURE":
        rig_obj.name = "Armature_GameEngine"
        rig_obj.data.name = "Armature_GameEngine"
        print(f"[MPFB] Rig bone count: {len(rig_obj.data.bones)}")
    else:
        raise RuntimeError("Failed to attach game_engine armature to basemesh")

    # Precompute MPFB2 target deltas once (shared by Mesh_Body_Nude and all fitted garments)
    print("[MPFB] Loading CC0 MPFB2 morph target deltas...")
    target_delta_cache = {
        key_name: combine_targets(targets_dir, recipe, scale_factor=0.1)
        for key_name, recipe in MORPH_RECIPES.items()
    }

    # 4. Fit real CC0 MakeHuman assets (eyes, lashes, brows, teeth, tongue, 6 hairs, 14 garments) BEFORE stripping helpers!
    exported_assets = []
    garment_image_names = set()
    garment_count = 0
    if not args.skip_assets:
        asset_specs = [
            ("eyes", "high-poly.mhclo", "Eyes", "Mesh_Eyes_Iris", "Mat_Eye_Iris", args.eye_mat),
            ("eyelashes", "eyelashes01.mhclo", "Eyelashes", "Mesh_Eyelashes", "Mat_Eyelash", None),
            ("eyebrows", "eyebrow001.mhclo", "Eyebrows", "Mesh_Eyebrows", "Mat_Eyebrow", None),
            ("teeth", "teeth_base.mhclo", "Teeth", "Mesh_Teeth", "Mat_Teeth", None),
            ("tongue", "tongue01.mhclo", "Tongue", "Mesh_Tongue", "Mat_Tongue", None),
            ("hair", "long01.mhclo", "Hair", "Hair_LongSilky", "Mat_Hair", None),
            ("hair", "ponytail01.mhclo", "Hair", "Hair_HighPonytail", "Mat_Hair", None),
            ("hair", "bob01.mhclo", "Hair", "Hair_SleekBob", "Mat_Hair", None),
            ("hair", "bob02.mhclo", "Hair", "Hair_WavyGlam", "Mat_Hair", None),
            ("hair", "braid01.mhclo", "Hair", "Hair_TwinTails", "Mat_Hair", None),
            ("hair", "short02.mhclo", "Hair", "Hair_WolfCut", "Mat_Hair", None),
        ]
        # Real CC0 MakeHuman MHCLO garments mapped directly to WardrobeSystem catalog IDs
        garment_specs = [
            # Tops
            ("clothes", "toigo_camisole_top.mhclo", "Clothes", "Garment_CroppedCamisole", "Mat_Garment_CroppedCamisole", None),
            ("clothes", "toigo_keyhole_tank_top.mhclo", "Clothes", "Garment_TiedCropTop", "Mat_Garment_TiedCropTop", None),
            ("clothes", "toigo_bodice-style_top.mhclo", "Clothes", "Garment_SheerMeshCorset", "Mat_Garment_SheerMeshCorset", None),
            ("clothes", "toigo_turtleneck_halter_top.mhclo", "Clothes", "Garment_PlungeBodysuit", "Mat_Garment_PlungeBodysuit", None),
            # Bottoms
            ("clothes", "frankyaye_mini_skirt_01.mhclo", "Clothes", "Garment_PleatedMiniSkirt", "Mat_Garment_PleatedMiniSkirt", None),
            ("clothes", "frankyaye_mini_skirt_02.mhclo", "Clothes", "Garment_BodyconMicroSkirt", "Mat_Garment_BodyconMicroSkirt", None),
            ("clothes", "cortu_jeans_shorts.mhclo", "Clothes", "Garment_HighCutDenimShorts", "Mat_Garment_HighCutDenimShorts", None),
            # Dresses
            ("clothes", "toigo_camisole_dress_with_full_skirt.mhclo", "Clothes", "Garment_SatinSlipDress", "Mat_Garment_SatinSlipDress", None),
            ("clothes", "toigo_halter_dress_knee_length.mhclo", "Clothes", "Garment_BacklessHalterDress", "Mat_Garment_BacklessHalterDress", None),
            ("clothes", "toigo_cut_out_dress.mhclo", "Clothes", "Garment_StraplessClubDress", "Mat_Garment_StraplessClubDress", None),
            # Lingerie & Swimwear
            ("clothes", "wolgade_female_top_01.mhclo", "Clothes", "Garment_StrappyMicroBikini", "Mat_Garment_StrappyMicroBikini", None),
            ("clothes", "punkduck_strappy_lace_thong.mhclo", "Clothes", "Garment_LaceBraletteThongSet", "Mat_Garment_LaceBraletteThongSet", None),
            # Legwear & Footwear
            ("clothes", "marco_105_stocking01.mhclo", "Clothes", "Garment_ThighHighStockings", "Mat_Garment_ThighHighStockings", None),
            ("clothes", "v0rt3x_stockings_black_fishnet_medium.mhclo", "Clothes", "Garment_LaceFishnets", "Mat_Garment_LaceFishnets", None),
            ("clothes", "shoes03.mhclo", "Clothes", "Garment_PlatformStilettoHeels", "Mat_Garment_PlatformStilettoHeels", None),
        ]
        all_specs = asset_specs + garment_specs
        valid_bones = set(b.name for b in rig_obj.data.bones)
        for subdir, mhclo_name, atype, obj_name, mat_name, override_mat in all_specs:
            path = AssetService.find_asset_absolute_path(mhclo_name, asset_subdir=subdir)
            if not path:
                print(f"[MPFB] WARNING: asset not found: {subdir}/{mhclo_name}")
                continue
            print(f"[MPFB] Attaching {atype} -> {obj_name} ({mhclo_name})")
            try:
                obj = HumanService.add_mhclo_asset(
                    path,
                    basemesh,
                    asset_type=atype,
                    subdiv_levels=0,
                    material_type="GAMEENGINE",
                    set_up_rigging=True,
                    interpolate_weights=True,
                    import_subrig=False,
                    import_weights=True,
                )
            except Exception as err:
                print(f"[MPFB] WARNING: failed to fit {obj_name} ({mhclo_name}): {err}")
                continue
            obj.name = obj_name
            obj.data.name = obj_name
            # Override eye material with crisp CC0 eye texture directly on Principled BSDF
            if override_mat and subdir == "eyes":
                eye_png = override_mat.replace(".mhmat", "_eye.png")
                tex_path = AssetService.find_asset_absolute_path(eye_png, asset_subdir="eyes/materials")
                if not tex_path:
                    tex_path = os.path.join(os.path.dirname(path), "..", "materials", eye_png)
                if os.path.exists(tex_path):
                    mat = obj.material_slots[0].material if obj.material_slots else None
                    if not mat:
                        mat = bpy.data.materials.new(name=mat_name)
                        obj.data.materials.append(mat)
                    mat.use_nodes = True
                    nt = mat.node_tree
                    nt.nodes.clear()
                    out_node = nt.nodes.new("ShaderNodeOutputMaterial")
                    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
                    bsdf.inputs["Roughness"].default_value = 0.06
                    bsdf.inputs["Metallic"].default_value = 0.0
                    tex_node = nt.nodes.new("ShaderNodeTexImage")
                    tex_node.image = bpy.data.images.load(os.path.abspath(tex_path), check_existing=True)
                    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
                    nt.links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])
                    nt.links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])
            set_material_name(obj, mat_name)
            # Track garment images for tighter 512px mobile compression
            if obj_name.startswith("Garment_"):
                for slot in obj.material_slots:
                    if slot.material and slot.material.use_nodes:
                        for node in slot.material.node_tree.nodes:
                            if node.type == "TEX_IMAGE" and node.image:
                                garment_image_names.add(node.image.name)
            # Clean any helper modifiers if present
            for mod in list(obj.modifiers):
                if mod.type in ("SUBSURF", "MASK"):
                    obj.modifiers.remove(mod)
            # Keep only game_engine bone vertex groups
            for vg in list(obj.vertex_groups):
                if vg.name not in valid_bones:
                    obj.vertex_groups.remove(vg)
            for poly in obj.data.polygons:
                poly.use_smooth = True
            # Transfer matching body morph shape keys onto fitted garments via .mhclo bindings
            if obj_name.startswith("Garment_"):
                add_garment_shapekeys(obj, path, target_delta_cache)
                if "MiniSkirt" in obj_name or "MicroSkirt" in obj_name or "Shorts" in obj_name:
                    offset_garment_normals(obj, 0.018)
                elif "Heels" in obj_name:
                    offset_garment_normals(obj, 0.013)
                elif "Stockings" in obj_name or "Fishnets" in obj_name or "Thong" in obj_name:
                    offset_garment_normals(obj, 0.004)
                else:
                    offset_garment_normals(obj, 0.008)
                garment_count += 1
            exported_assets.append(obj)

    # 5. Bake adult female macrodetails into clean Basis, add real CC0 MPFB2 shape keys
    print("[MPFB] Baking adult female macrodetails into Basis...")
    bake_existing_shapekeys_into_basis(basemesh)

    print("[MPFB] Adding real MPFB2 morph targets as glTF shape keys...")
    add_custom_shapekeys(basemesh, targets_dir, scale_factor=0.1)

    # 6. Strip helper & joint-cube vertices cleanly while preserving shape keys, UVs & skin weights
    strip_helpers_preserving_shapekeys(basemesh)

    # 7. Ground soles cleanly at Z=0 (Y=0 in glTF)
    ground_character_at_zero(rig_obj, basemesh)

    # 8. Resize oversized textures cleanly for compact mobile GLB
    optimize_images(max_size=args.tex_size, garment_max_size=512, garment_images=garment_image_names)

    # 9. Print verification stats before export
    body_verts = len(basemesh.data.vertices)
    body_polys = len(basemesh.data.polygons)
    uv_layers = [uv.name for uv in basemesh.data.uv_layers]
    sk_names = [k.name for k in basemesh.data.shape_keys.key_blocks] if basemesh.data.shape_keys else []
    print(f"[MPFB] Summary: Mesh_Body_Nude verts={body_verts} polys={body_polys} uvs={uv_layers} shape_keys={len(sk_names)} bones={len(rig_obj.data.bones)} assets={len(exported_assets)} garments={garment_count}")

    # 10. Select ONLY armature + exported meshes and export glTF binary (.glb)
    bpy.ops.object.select_all(action="DESELECT")
    rig_obj.select_set(True)
    basemesh.select_set(True)
    for obj in exported_assets:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig_obj

    out_path = os.path.abspath(args.output)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    print(f"[MPFB] Exporting GLB -> {out_path}")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_skins=True,
        export_all_influences=False,
        export_def_bones=False,
        export_morph=True,
        export_morph_normal=True,
        export_morph_tangent=False,
        export_animations=False,
        export_extras=False,
    )
    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"[MPFB] DONE! Exported {out_path} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
