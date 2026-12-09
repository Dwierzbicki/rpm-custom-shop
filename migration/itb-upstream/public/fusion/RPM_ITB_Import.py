"""RPM Custom ITB — native Fusion CAD model from the configurator project.
Run using Fusion > Utilities > Scripts and Add-Ins.
Generates a revolved solid tube and optional lofted spiral ribs, then STEP.
Runner mounting is intentionally left for CAD work inside Fusion.
This script must run INSIDE Autodesk Fusion (adsk API unavailable elsewhere).
"""
import json
import math
import os
import traceback

import adsk.core
import adsk.fusion

HERE = os.path.dirname(os.path.abspath(__file__))
SETTINGS = os.path.join(HERE, "rpm-itb-project.json")
MM_TO_CM = 0.1
# Fast native CAD import: 6 ribs x 9 sketches = 54 profiles, not 126.
# The higher-detail mode is retained in fusion-import-options.json.
PROFILE_STEPS = 42
RIB_STATIONS = 8
RIB_PROFILE_STEPS = 8
IMPORTER_VERSION = "2026-11-30-curved-loft"
OPTIONS_FILE = os.path.join(HERE, "fusion-import-options.json")
PROGRESS_FILE = os.path.join(HERE, "RPM_ITB_Import_progress.txt")


def log_progress(message):
    # Log progress without forcing the Fusion UI to redraw during long lofts.
    try:
        with open(PROGRESS_FILE, "a", encoding="utf-8") as log:
            log.write(message + "\n")
    except OSError:
        pass


def read_import_options():
    # Older ZIP files without options still default to the optimized full model.
    options = {"mode": "full", "quality": "fast"}
    if os.path.isfile(OPTIONS_FILE):
        with open(OPTIONS_FILE, "r", encoding="utf-8") as handle:
            options.update(json.load(handle))
    if options.get("mode") not in ("full", "body-only"):
        raise ValueError("Invalid Fusion mode; expected full or body-only")
    if options.get("quality") not in ("fast", "precise"):
        raise ValueError("Invalid quality; expected fast or precise")
    return options


def point2(x_mm, y_mm):
    # All Fusion API model distances use centimeters internally.
    return adsk.core.Point3D.create(x_mm * MM_TO_CM, y_mm * MM_TO_CM, 0)


def smoothstep(x):
    t = min(1.0, max(0.0, x))
    return t * t * (3 - 2 * t)


def radii(p, t):
    base = p["diameter"] / 2
    outer_bell = max(p["bell"] / 2, base + p["wall"] + 2)
    start = p["flareStart"] / 100.0
    flare = max(0, min(1, (t - start) / (1 - start))) ** p["flareCurve"]
    inner = base + (outer_bell - base - p["wall"]) * flare
    outer = inner + p["wall"]
    if p["lipRoll"] > 0:
        signed_length = p["lipBlendLength"]
        # Match the renderer: negative values deepen the curl over a fixed
        # return zone, instead of widening the transition as they decrease.
        span = min(15.0, p["length"]) if signed_length < 0 else max(1.0, signed_length)
        blend_start = max(0.0, 1.0 - span / p["length"])
        blend = smoothstep((t - blend_start) / (1.0 - blend_start))
        # Negative transition length returns the shoulder more sharply under
        # the lip, matching the configurator's live preview and STL/3MF.
        if signed_length < 0:
            blend = blend ** (1.0 + 5.0 * min(span / 25.0, 1.0))
        # Hollow inner edge: subtract material from inside, not add a block.
        # Both skins use the same easing, keeping the original wall.
        inner += min(p["lipRecess"], p["lipRoll"]) * blend
        outer += p["lipRoll"] * blend
    return inner, outer


def read_project():
    with open(SETTINGS, "r", encoding="utf-8") as handle:
        params = json.load(handle)
    ranges = {
        "diameter": (20, 110),
        "length": (30, 150),
        "bell": (35, 220),
        "wall": (2, 6),
        "ribs": (0, 12),
        "ribHeight": (0, 5),
        "ribWidth": (1, 15),
        "twist": (-180, 180),
        "flareStart": (15, 80),
        "flareCurve": (1, 4.5),
        "ribStart": (0, 85),
        "ribEnd": (15, 100),
        "lipRoll": (0, 10),
        "lipRecess": (0, 10),
        "lipBlendLength": (-25, 25),
        "bendAngle": (0, 90),
        "bendDirection": (-180, 180),
    }
    for name, default in (("flareStart", 46), ("flareCurve", 2.15),
                          ("ribStart", 0), ("ribEnd", 100),
                          ("lipRoll", 0), ("lipRecess", 0), ("lipBlendLength", 10),
                          ("bendAngle", 0), ("bendDirection", 0)):
        params.setdefault(name, default)
    for name, bounds in ranges.items():
        val = params.get(name)
        if (not isinstance(val, (int, float)) or isinstance(val, bool)
                or not math.isfinite(val) or not bounds[0] <= val <= bounds[1]):
            raise ValueError("Invalid/out of range project setting: " + name)
    if int(params["ribs"]) != params["ribs"]:
        raise ValueError("ribs must be an integer")
    params["ribs"] = int(params["ribs"])
    params["lipRecess"] = min(params["lipRecess"], params["lipRoll"])
    minimum_bell = params["diameter"] + 2 * params["wall"] + 4
    if params["bell"] < minimum_bell:
        params["bell"] = minimum_bell
    if params["ribEnd"] - params["ribStart"] < 10:
        raise ValueError("Spiral rib start and end must be at least 10% apart")
    radius = max(params["bell"]/2, params["diameter"]/2+params["wall"]+2)+params["lipRoll"]
    limit = min(90, math.floor(math.degrees(0.85*params["length"]/radius)))
    if params["bendAngle"] > limit:
        raise ValueError("Bend exceeds safe radius for the selected dimensions")
    return params


def polyline(sketch, vertices):
    curves = sketch.sketchCurves.sketchLines
    sketch.isComputeDeferred = True
    for index in range(len(vertices)):
        a, b = vertices[index], vertices[(index + 1) % len(vertices)]
        curves.addByTwoPoints(point2(*a), point2(*b))
    sketch.isComputeDeferred = False
    if sketch.profiles.count != 1:
        raise RuntimeError("Expected one closed sketch profile, got " + str(sketch.profiles.count))
    return sketch.profiles.item(0)


def make_revolved_body(component, p):
    sketch = component.sketches.add(component.xZConstructionPlane)
    sketch.name = "01 - Profil osiowy trąbki (mm)"
    # x=radius, y=longitudinal position on the sketch plane.
    # The plane's vertical sketch direction is mapped to model Z.
    sign = 1 if sketch.sketchToModelSpace(point2(0, 1)).z > 0 else -1
    inner = []
    outer = []
    for i in range(PROFILE_STEPS + 1):
        t = i / PROFILE_STEPS
        r_i, r_o = radii(p, t)
        inner.append((r_i, sign * t * p["length"]))
        outer.append((r_o, sign * t * p["length"]))
    # Revolve a rounded, OUTWARD rolled entrance edge rather than leaving
    # the lip closed with a flat annular face. Geometry is equivalent to the
    # additional curved cross-section rings in the Three.js/3MF model.
    rolled_tip = []
    if p["lipRoll"] > 0:
        inner_tip, outer_tip = radii(p, 1)
        bulge = (p["wall"] + p["lipRoll"]) / 2
        for k in range(1, 16):
            phi = math.pi * k / 16
            radius = inner_tip + (outer_tip - inner_tip) * (1 - math.cos(phi)) / 2
            axial = p["length"] + bulge * math.sin(phi)
            rolled_tip.append((radius, sign * axial))
    # IMPORTANT: Autodesk Fusion invalidates previously fetched Profile
    # objects if the sketch is modified afterwards. Create the rotation
    # axis FIRST and get the profile only after the LAST sketch edit.
    # This fixes "RuntimeError: 3: invalid profile(s) for Revolve Feature".
    axis = sketch.sketchCurves.sketchLines.addByTwoPoints(
        point2(0, 0), point2(0, sign * p["length"])
    )
    axis.isConstruction = True
    profile = polyline(sketch, inner + rolled_tip + list(reversed(outer)))
    if not profile.isValid:
        raise RuntimeError("Fusion invalidated the revolved sketch profile.")
    revolver = component.features.revolveFeatures
    spec = revolver.createInput(profile, axis, adsk.fusion.FeatureOperations.NewBodyFeatureOperation)
    spec.setAngleExtent(False, adsk.core.ValueInput.createByReal(2 * math.pi))
    feature = revolver.add(spec)
    if feature.bodies.count != 1:
        raise RuntimeError("Revolve did not produce a single solid body")
    body = feature.bodies.item(0)
    body.name = "RPM Custom ITB - korpus"
    return body


def bent_frame(p, t, depth=0):
    """Same sweep and azimuth as the browser; base center is at model Z=0."""
    bend = math.radians(p["bendAngle"])
    az = math.radians(p["bendDirection"])
    dx, dy = math.cos(az), math.sin(az)
    theta = bend * t
    radius = p["length"] / bend
    shift = radius * 2 * math.sin(theta/2)**2
    sn, cs = math.sin(theta), math.cos(theta)
    center = (dx*(shift+depth*sn), dy*(shift+depth*sn), radius*sn+depth*cs)
    normal = (dx*sn, dy*sn, cs)
    return center, normal, (dx, dy, cs, sn)


def bent_point(p, t, x, y, depth=0):
    center, _, (dx, dy, cs, sn) = bent_frame(p, t, depth)
    u = x*dx+y*dy
    shift = (cs-1)*u
    return adsk.core.Point3D.create((center[0]+x+shift*dx)*MM_TO_CM,
                                   (center[1]+y+shift*dy)*MM_TO_CM,
                                   (center[2]-u*sn)*MM_TO_CM)


def bent_sketch(component, p, t, depth, name):
    center, normal, _ = bent_frame(p, t, depth)
    point = adsk.core.Point3D.create(*(v*MM_TO_CM for v in center))
    vector = adsk.core.Vector3D.create(*normal)
    plane_input = component.constructionPlanes.createInput()
    if not plane_input.setByPlane(adsk.core.Plane.create(point, vector)):
        raise RuntimeError("Cannot create bent section plane")
    plane = component.constructionPlanes.add(plane_input)
    plane.name = name
    sketch = component.sketches.add(plane)
    sketch.name = name
    return sketch, point, plane


def circle_loft(component, p, sections, name):
    lofts = component.features.loftFeatures
    spec = lofts.createInput(adsk.fusion.FeatureOperations.NewBodyFeatureOperation)
    spec.isSolid = True
    helpers = []
    for i, (t, depth, radius) in enumerate(sections):
        sketch, point, plane = bent_sketch(component, p, t, depth, "%s %02d" % (name, i+1))
        sketch.sketchCurves.sketchCircles.addByCenterRadius(sketch.modelToSketchSpace(point), radius*MM_TO_CM)
        if sketch.profiles.count != 1:
            raise RuntimeError("Invalid circular loft profile")
        spec.loftSections.add(sketch.profiles.item(0))
        helpers.append((sketch, plane))
    feature = lofts.add(spec)
    if feature.bodies.count != 1 or not feature.bodies.item(0).isSolid:
        raise RuntimeError(name + " did not produce one solid")
    for sketch, plane in helpers:
        sketch.isVisible = False
        plane.isLightBulbOn = False
    return feature.bodies.item(0)


def make_bent_body(component, p):
    # Approximate smooth CAD loft, not a triangle-by-triangle conversion.
    # Include the onset of the flare and lip shoulder as explicit stations.
    stations = {i/16 for i in range(17)}
    stations.add(p["flareStart"]/100)
    if p["lipRoll"] > 0:
        span = min(15.0,p["length"]) if p["lipBlendLength"]<0 else max(1.0,p["lipBlendLength"])
        stations.add(max(0,1-span/p["length"]))
    outer = [(t,0,radii(p,t)[1]) for t in sorted(stations)]
    inner = [(0,-0.5,radii(p,0)[0])] + [(t,0,radii(p,t)[0]) for t in sorted(stations)]
    ri, ro = radii(p,1)
    if p["lipRoll"] > 0:
        # Rounded lip: outer and inner lofts meet at the bead's apex.
        bulge = (p["wall"]+p["lipRoll"])/2
        for i in range(1,5):
            phi = math.pi*i/8
            depth = bulge*math.sin(phi)
            outer.append((1,depth,ri+(ro-ri)*(1+math.cos(phi))/2))
            inner.append((1,depth,ri+(ro-ri)*(1-math.cos(phi))/2))
        inner.append((1,bulge+0.5,(ri+ro)/2))
    else:
        inner.append((1,0.5,ri))
    body = circle_loft(component,p,outer,"Zewnetrzny loft")
    tool = circle_loft(component,p,inner,"Wewnetrzny loft")
    tools = adsk.core.ObjectCollection.create()
    tools.add(tool)
    combiner = component.features.combineFeatures
    spec = combiner.createInput(body, tools)
    spec.operation = adsk.fusion.FeatureOperations.CutFeatureOperation
    spec.isKeepToolBodies = False
    combiner.add(spec)
    if component.bRepBodies.count != 1 or not component.bRepBodies.item(0).isSolid:
        raise RuntimeError("Curved wall cut failed")
    body = component.bRepBodies.item(0)
    body.name = "RPM Custom ITB - wygiety korpus CAD"
    return body


def import_reference_mesh(app, ui, reason):
    path = os.path.join(HERE, "RPM_ITB_reference.stl")
    if not os.path.isfile(path):
        raise RuntimeError("Reference STL missing from ZIP")
    app.documents.add(adsk.core.DocumentTypes.FusionDesignDocumentType)
    design = adsk.fusion.Design.cast(app.activeProduct)
    design.designType = adsk.fusion.DesignTypes.DirectDesignType
    design.rootComponent.meshBodies.add(path, adsk.fusion.MeshUnits.MillimeterMeshUnit)
    if design.rootComponent.meshBodies.count < 1:
        raise RuntimeError("Reference mesh import failed")
    app.activeViewport.fit()
    ui.messageBox("The exact configurator STL was imported as a MESH in a separate document.\n"
                  "The mesh is not a native solid or STEP.\nDetails: " + reason +
                  "\nUse Mesh > Convert Mesh if a BRep is required, or send the progress log.")
    

def rib_section_profile(component, p, rib_index, t, number):
    # Loft profiles are drawn on XY planes at model Z = t * length.
    z_mm = t * p["length"]
    planes = component.constructionPlanes
    if p["bendAngle"] == 0:
        plane_input = planes.createInput()
        plane_input.setByOffset(component.xYConstructionPlane,
                                adsk.core.ValueInput.createByReal(z_mm * MM_TO_CM))
        plane = planes.add(plane_input)
        plane.name = "Prowadnica %02d przekrój %02d" % (rib_index + 1, number + 1)
        sketch = component.sketches.add(plane)
        sketch.name = plane.name
    base, _ = radii(p, t)
    center = t * math.radians(p["twist"]) + rib_index * 2 * math.pi / p["ribs"]
    half_angle = min(p["ribWidth"] / 2 / base, math.pi / p["ribs"] - 0.001)
    rib_start = p["ribStart"] / 100.0
    rib_end = p["ribEnd"] / 100.0
    env = smoothstep((t - rib_start) / 0.13) * smoothstep((rib_end - t) / 0.13)

    inner = []
    outer = []
    for j in range(RIB_PROFILE_STEPS + 1):
        fractional = 2 * j / RIB_PROFILE_STEPS - 1
        angle = center + fractional * half_angle
        arc = base * abs(fractional * half_angle)
        q = arc / max(0.5, p["ribWidth"] / 2)
        ridge = 0
        if q < 1:
            ridge = p["ribHeight"] * env * (0.5 + 0.5 * math.cos(math.pi * q)) ** 1.2
        # The outer 0.15 mm of each rib deliberately overlaps the revolved
        # wall so the final boolean Join creates ONE manufacturable body.
        inner_r = base - ridge
        outer_r = base + 0.15
        inner.append((inner_r * math.cos(angle), inner_r * math.sin(angle)))
        outer.append((outer_r * math.cos(angle), outer_r * math.sin(angle)))
    vertices = inner + list(reversed(outer))
    if p["bendAngle"] > 0:
        # Use local coordinates in the same rotating frame as the web mesh.
        sketch, _, plane = bent_sketch(component, p, t, 0, "Wygieta prowadnica %02d / %02d" % (rib_index+1, number+1))
        vertices = [sketch.modelToSketchSpace(bent_point(p,t,x,y)) for x,y in vertices]
        vertices = [(v.x/MM_TO_CM,v.y/MM_TO_CM) for v in vertices]
    return polyline(sketch, vertices)


def make_spiral_ribs(component, main_body, p):
    if p["ribs"] == 0 or p["ribHeight"] == 0:
        return
    lofts = component.features.loftFeatures
    tools = adsk.core.ObjectCollection.create()
    for rib_index in range(p["ribs"]):
        log_progress("Prowadnica %d/%d: tworzenie przekrojow i Loft..." %
                     (rib_index + 1, p["ribs"]))
        feature_input = lofts.createInput(adsk.fusion.FeatureOperations.NewBodyFeatureOperation)
        feature_input.isSolid = True
        for i in range(RIB_STATIONS + 1):
            rib_start = p["ribStart"] / 100.0
            rib_span = (p["ribEnd"] - p["ribStart"]) / 100.0
            t = rib_start + rib_span * (0.02 + 0.96 * i / RIB_STATIONS)
            feature_input.loftSections.add(rib_section_profile(component, p, rib_index, t, i))
        loft = lofts.add(feature_input)
        if loft.bodies.count != 1:
            raise RuntimeError("Rib %d loft failed" % (rib_index + 1))
        rib_body = loft.bodies.item(0)
        rib_body.name = "Prowadnica %02d" % (rib_index + 1)
        tools.add(rib_body)
        log_progress("Prowadnica %d/%d: Loft gotowy" %
                     (rib_index + 1, p["ribs"]))
    log_progress("Laczenie prowadnic z korpusem... (Boolean Join)")
    combiner = component.features.combineFeatures
    combine_input = combiner.createInput(main_body, tools)
    combine_input.operation = adsk.fusion.FeatureOperations.JoinFeatureOperation
    combine_input.isKeepToolBodies = False
    combiner.add(combine_input)
    if component.bRepBodies.count != 1:
        raise RuntimeError("Ribs were not merged into a single CAD solid")


def run(context):
    app = adsk.core.Application.get()
    ui = app.userInterface
    doc = None
    try:
        # Start each invocation with a fresh log in the script's folder.
        try:
            with open(PROGRESS_FILE, "w", encoding="utf-8") as log:
                log.write("RPM ITB Importer: " + IMPORTER_VERSION + "\n")
        except OSError:
            pass
        p = read_project()
        if p.get("mountType", 0) > 0 or (p["bendAngle"] > 0 and (p.get("bendStart", 0) != 0 or p.get("bendEnd", 100) != 100)):
            import_reference_mesh(app, ui, "Mount or partial bend geometry is supplied as a reference mesh, not native CAD.")
            return
        import_options = read_import_options()
        global RIB_STATIONS, RIB_PROFILE_STEPS
        if import_options["quality"] == "precise":
            RIB_STATIONS, RIB_PROFILE_STEPS = 20, 12
        else:
            RIB_STATIONS, RIB_PROFILE_STEPS = 8, 8
        log_progress("Tryb: %s, jakosc: %s, przekroje prowadnicy: %d" %
                     (import_options["mode"], import_options["quality"], RIB_STATIONS + 1))
        log_progress("Tworzenie dokumentu Fusion...")
        doc = app.documents.add(adsk.core.DocumentTypes.FusionDesignDocumentType)
        design = adsk.fusion.Design.cast(app.activeProduct)
        if not design:
            raise RuntimeError("Start Fusion in the Design workspace")
        root = design.rootComponent
        # Fusion API rejects renaming the document root component.
        # Keep the default root name; name the generated body instead.

        if p["bendAngle"] > 0:
            # Newly created document only: direct mode allows arbitrary section planes.
            design.designType = adsk.fusion.DesignTypes.DirectDesignType
            log_progress("Tworzenie wygietego korpusu (Loft + Cut)...")
            body = make_bent_body(root, p)
        else:
            log_progress("Tworzenie korpusu (Sketch + Revolve)...")
            body = make_revolved_body(root, p)
        log_progress("Korpus utworzony.")
        if import_options["mode"] == "full":
            make_spiral_ribs(root, body, p)
            log_progress("Prowadnice i korpus gotowe.")
        else:
            log_progress("Tryb testowy: prowadnice pominiete.")
        if root.bRepBodies.count != 1:
            raise RuntimeError("Expected a single solid body, got %d" % root.bRepBodies.count)

        # A neutral CAD STEP file is useful for any other CAD application.
        filename = "RPM_ITB_%gmm_%gmm_%dribs.step" % (
            p["diameter"], p["length"], p["ribs"])
        if p["bendAngle"] > 0:
            filename = filename[:-5] + "_bend%gdeg_dir%gdeg.step" % (p["bendAngle"],p["bendDirection"])
        target = os.path.join(HERE, filename)
        warning = ""
        try:
            exporter = design.exportManager
            step_options = exporter.createSTEPExportOptions(target, root)
            if not exporter.execute(step_options):
                raise RuntimeError("Fusion refused to write STEP")
        except Exception as error:
            warning = "\nSTEP export failed: " + str(error) + "\nUse File > Export > STEP inside Fusion."

        log_progress("Koniec generowania CAD. Export STEP: " + ("OK" if not warning else warning))
        app.activeViewport.fit()
        ui.messageBox("RPM Custom ITB imported as a native editable Fusion solid.\n"
                      + ("Curved Loft + Cut: approximate smooth BRep, direct modeling; exact reference STL included.\n"
                         if p["bendAngle"] > 0 else
                         "Sketch + Revolve (FAST TEST: without ribs).\n"
                         if import_options["mode"] == "body-only" else
                         "Sketch + Revolve + spiral Loft/Join features.\n")
                      + "Bodies: %s\n" % root.bRepBodies.count +
                      ("STEP: " + target if not warning else warning) +
                      "\nSave the Fusion design as .f3d if needed.")
    except Exception:
        log_progress("BLAD:\n" + traceback.format_exc())
        if ui and os.path.isfile(os.path.join(HERE, "RPM_ITB_reference.stl")):
            reason = traceback.format_exc()
            try:
                import_reference_mesh(app, ui, reason)
                return
            except Exception:
                log_progress("Mesh fallback failed:\n" + traceback.format_exc())
        if ui:
            ui.messageBox("RPM Custom CAD import failed (importer " + IMPORTER_VERSION + ").\n\n" + traceback.format_exc() +
                          "\nAn incomplete new document may remain open.")
