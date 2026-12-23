"""Create the original, lightweight CELLULE9 art assets in the Unreal Editor."""
import math
import os
import random
import struct
import traceback
import wave
import unreal

FOLDER = "/Game/CELLULE9_Art"


def make_material(name, glow=False):
    assets = unreal.EditorAssetLibrary
    path = FOLDER + "/" + name
    if assets.does_asset_exist(path):
        return unreal.load_asset(path)
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    mat = tools.create_asset(name, FOLDER, unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        raise RuntimeError("Cannot create " + path)
    edit = unreal.MaterialEditingLibrary
    vertex = edit.create_material_expression(mat, unreal.MaterialExpressionVertexColor, -600, 0)
    if glow:
        multiply = edit.create_material_expression(mat, unreal.MaterialExpressionMultiply, -250, 0)
        multiply.set_editor_property("const_b", 2.2)
        edit.connect_material_expressions(vertex, "RGB", multiply, "A")
        edit.connect_material_property(multiply, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    else:
        edit.connect_material_property(vertex, "RGB", unreal.MaterialProperty.MP_BASE_COLOR)
        for value, prop, y in (
            (0.53, unreal.MaterialProperty.MP_ROUGHNESS, 180),
            (0.22, unreal.MaterialProperty.MP_METALLIC, 320),
        ):
            node = edit.create_material_expression(mat, unreal.MaterialExpressionConstant, -400, y)
            node.set_editor_property("r", value)
            edit.connect_material_property(node, "", prop)
    edit.recompile_material(mat)
    assets.save_loaded_asset(mat)
    return mat


def write_wave(filename, seconds, kind):
    rate = 22050
    rng = random.Random(912)
    noise = 0.0
    samples = bytearray()
    for i in range(int(rate * seconds)):
        t = i / rate
        noise = 0.96 * noise + 0.04 * rng.uniform(-1, 1)
        if kind == "train":
            rhythm = 0.72 + 0.17 * math.sin(2 * math.pi * 2 * t)
            v = rhythm * (0.26 * math.sin(2 * math.pi * 44 * t)
                          + 0.13 * math.sin(2 * math.pi * 66 * t)
                          + 0.08 * math.sin(2 * math.pi * 89 * t)) + noise * 0.32
            envelope = min(1.0, t * 12, (seconds - t) * 12)
        else:
            v = 0.23 * math.sin(2 * math.pi * 440 * t) + 0.10 * math.sin(2 * math.pi * 660 * t)
            envelope = min(1.0, t * 55) * math.exp(-t * 5)
        samples.extend(struct.pack("<h", int(max(-1, min(1, v * envelope)) * 32767)))
    with wave.open(filename, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(samples)


def make_audio():
    assets = unreal.EditorAssetLibrary
    saved = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_saved_dir())
    directory = os.path.join(saved, "C9Generated")
    os.makedirs(directory, exist_ok=True)
    for name, duration, kind in (("S_Train", 6.0, "train"), ("S_Confirm", 0.7, "confirm")):
        path = FOLDER + "/" + name
        if assets.does_asset_exist(path):
            continue
        filename = os.path.join(directory, name + ".wav")
        write_wave(filename, duration, kind)
        task = unreal.AssetImportTask()
        task.filename = filename
        task.destination_path = FOLDER
        task.destination_name = name
        task.automated = True
        task.replace_existing = False
        task.save = True
        unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
        sound = unreal.load_asset(path)
        if sound and kind == "train":
            sound.set_editor_property("looping", True)
            assets.save_loaded_asset(sound)


try:
    unreal.EditorAssetLibrary.make_directory(FOLDER)
    make_material("M_Surface")
    make_material("M_Glow", True)
    make_audio()
    unreal.log("CELLULE9: art assets ready. Press Play in the Entry map.")
except Exception:
    unreal.log_error("CELLULE9 art setup: " + traceback.format_exc())
