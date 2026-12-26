# Builds the parts that CUBE designs inside Fusion, as real sketches and features with named sizes.
# It only reads one job file that CUBE writes on this computer. If a native build fails, it loads the STEP file instead.
import adsk.core, adsk.fusion, json, math, os, threading, time, traceback

EVENT = 'CubeImportPart'
VERSION = 2
HOME = os.path.join(os.environ.get('LOCALAPPDATA', ''), 'CUBE')
JOB = os.path.join(HOME, 'fusion-job.json')
RESULT = os.path.join(HOME, 'fusion-result.json')
ALIVE = os.path.join(HOME, 'fusion-alive.json')
MATERIALS = {'aluminium': 'Aluminum', 'steel': 'Steel', 'brass': 'Brass', 'copper': 'Copper', 'titanium': 'Titanium', 'plastic': 'ABS Plastic'}
app = None
handlers = []
stopping = threading.Event()
mine = {'doc': None}


def write(path, data):
    with open(path + '.new', 'w', encoding='utf-8') as f:
        json.dump(data, f)
    os.replace(path + '.new', path)


def value(e):
    """A named size, a sum of named sizes, or a plain number in millimetres."""
    return adsk.core.ValueInput.createByString(e if isinstance(e, str) else '%s mm' % e)


def number(e, params):
    if not isinstance(e, str):
        return float(e)
    text = e.replace(' mm', '')
    for name in sorted(params, key=len, reverse=True):
        text = text.replace(name, repr(float(params[name])))
    if not all(c in '0123456789.+-*/() e' for c in text):
        raise ValueError('bad size: ' + e)
    return float(eval(text, {'__builtins__': {}}))


def point(sketch, x, y, plane):
    """Plan coordinates are millimetres in the model. Sketches use centimetres in their own space."""
    p = adsk.core.Point3D.create(0, x / 10, y / 10) if plane == 'YZ' else adsk.core.Point3D.create(x / 10, 0, y / 10) if plane == 'XZ' else adsk.core.Point3D.create(x / 10, y / 10, 0)
    q = sketch.modelToSketchSpace(p)
    q.z = 0
    return q


def outline(sketch, pts, plane):
    lines = sketch.sketchCurves.sketchLines
    first = last = None
    for i in range(len(pts)):
        a = point(sketch, pts[i][0], pts[i][1], plane) if last is None else last.endSketchPoint
        b = point(sketch, pts[i + 1][0], pts[i + 1][1], plane) if i + 1 < len(pts) else first.startSketchPoint
        last = lines.addByTwoPoints(a, b)
        first = first or last


def draw(sketch, s, plane, params):
    curves = sketch.sketchCurves
    if s['t'] == 'circle':
        r = number(s['d'], params) / 2
        for x, y in s['at']:
            c = curves.sketchCircles.addByCenterRadius(point(sketch, x, y, plane), r / 10)
            if isinstance(s['d'], str):
                try:
                    d = sketch.sketchDimensions.addDiameterDimension(c, point(sketch, x + r * 1.3, y + r * 1.3, plane), True)
                    d.parameter.expression = s['d']
                except Exception:
                    pass
    elif s['t'] == 'poly':
        sketch.isComputeDeferred = True
        outline(sketch, s['pts'], plane)
        sketch.isComputeDeferred = False
    else:
        w, h, x, y, r = number(s['w'], params) / 2, number(s['h'], params) / 2, s['x'], s['y'], s.get('r', 0)
        if r:
            r = min(r, w - 0.001, h - 0.001)
            arcs, lines = curves.sketchArcs, curves.sketchLines
            for cx, cy, ax, ay in ((x + w - r, y + h - r, r, 0), (x - w + r, y + h - r, 0, r), (x - w + r, y - h + r, -r, 0), (x + w - r, y - h + r, 0, -r)):
                arcs.addByCenterStartSweep(point(sketch, cx, cy, plane), point(sketch, cx + ax, cy + ay, plane), math.pi / 2)
            for x1, y1, x2, y2 in ((x + w, y - h + r, x + w, y + h - r), (x + w - r, y + h, x - w + r, y + h), (x - w, y + h - r, x - w, y - h + r), (x - w + r, y - h, x + w - r, y - h)):
                if math.hypot(x2 - x1, y2 - y1) > 0.05:
                    lines.addByTwoPoints(point(sketch, x1, y1, plane), point(sketch, x2, y2, plane))
        else:
            box = curves.sketchLines.addCenterPointRectangle(point(sketch, x, y, plane), point(sketch, x + w, y + h, plane))
            try:
                for i in (0, 1):
                    line = box.item(i)
                    a, b = line.startSketchPoint.geometry, line.endSketchPoint.geometry
                    flat = abs(a.y - b.y) < 1e-6
                    e = s['w'] if flat else s['h']
                    if isinstance(e, str):
                        way = adsk.fusion.DimensionOrientations.HorizontalDimensionOrientation if flat else adsk.fusion.DimensionOrientations.VerticalDimensionOrientation
                        at = point(sketch, x, y - h * 1.2, plane) if flat else point(sketch, x + w * 1.2, y, plane)
                        sketch.sketchDimensions.addDistanceDimension(line.startSketchPoint, line.endSketchPoint, way, at, True).parameter.expression = e
            except Exception:
                pass


def regions(sketch, wanted):
    every = adsk.core.ObjectCollection.create()
    for i in range(sketch.profiles.count):
        every.add(sketch.profiles.item(i))
    if every.count < wanted:
        raise RuntimeError('the outline did not close')
    return every


def edges(root):
    every = adsk.core.ObjectCollection.create()
    for b in range(root.bRepBodies.count):
        body = root.bRepBodies.item(b)
        for i in range(body.edges.count):
            every.add(body.edges.item(i))
    return every


def build(design, plan):
    root = design.rootComponent
    params, skipped = plan['params'], []
    for name, v in params.items():
        design.userParameters.add(name, adsk.core.ValueInput.createByString('%s mm' % v), 'mm', 'Made by CUBE')
    ops = adsk.fusion.FeatureOperations
    kinds = {'new': ops.NewBodyFeatureOperation, 'join': ops.JoinFeatureOperation, 'cut': ops.CutFeatureOperation}
    features = root.features
    for step in plan['steps']:
        op = step['op']
        if op in kinds:
            plane = step.get('plane', 'XY')
            sketch = root.sketches.add(root.yZConstructionPlane if plane == 'YZ' else root.xYConstructionPlane)
            draw(sketch, step['shape'], plane, params)
            every = regions(sketch, len(step['shape'].get('at', [0])))
            job = features.extrudeFeatures.createInput(every, kinds[op])
            if step['z'] == -1000:
                job.setSymmetricExtent(value(step['h']), True)
            else:
                if step['z'] != 0:
                    job.startExtent = adsk.fusion.OffsetStartDefinition.create(value(step['z']))
                job.setOneSideExtent(adsk.fusion.DistanceExtentDefinition.create(value(step['h'])), adsk.fusion.ExtentDirections.PositiveExtentDirection)
            features.extrudeFeatures.add(job)
        elif op in ('revolve', 'sphere'):
            sketch = root.sketches.add(root.xZConstructionPlane)
            if op == 'revolve':
                outline(sketch, step['pts'], 'XZ')
            else:
                r, z = step['d'] / 2, step['z']
                low, high = point(sketch, 0, z - r, 'XZ'), point(sketch, 0, z + r, 'XZ')
                line = sketch.sketchCurves.sketchLines.addByTwoPoints(low, high)
                sketch.sketchCurves.sketchArcs.addByThreePoints(line.startSketchPoint, point(sketch, r, z, 'XZ'), line.endSketchPoint)
            job = features.revolveFeatures.createInput(regions(sketch, 1), root.zConstructionAxis, ops.NewBodyFeatureOperation)
            job.setAngleExtent(False, adsk.core.ValueInput.createByString('360 deg'))
            features.revolveFeatures.add(job)
        else:
            try:
                if op == 'fillet':
                    job = features.filletFeatures.createInput()
                    job.edgeSetInputs.addConstantRadiusEdgeSet(edges(root), value(step['r']), True)
                    features.filletFeatures.add(job)
                elif op == 'chamfer':
                    job = features.chamferFeatures.createInput2()
                    job.chamferEdgeSets.addEqualDistanceChamferEdgeSet(edges(root), value(step['r']), True)
                    features.chamferFeatures.add(job)
                elif op == 'shell':
                    body, top = root.bRepBodies.item(0), None
                    for i in range(body.faces.count):
                        face = body.faces.item(i)
                        if top is None or face.centroid.z > top.centroid.z:
                            top = face
                    every = adsk.core.ObjectCollection.create()
                    every.add(top)
                    job = features.shellFeatures.createInput(every, False)
                    job.insideThickness = value(step['t'])
                    features.shellFeatures.add(job)
            except Exception:
                if op == 'shell':
                    raise
                skipped.append(op)
    try:
        root.bRepBodies.item(0).name = plan['name']
        for i in range(app.materialLibraries.count):
            found = app.materialLibraries.item(i).materials.itemByName(MATERIALS.get(plan.get('material'), ''))
            if found:
                root.bRepBodies.item(0).material = found
                break
    except Exception:
        pass
    return skipped


def clear(design):
    design.timeline.moveToBeginning()
    design.timeline.deleteAllAfterMarker()
    for i in reversed(range(design.userParameters.count)):
        design.userParameters.item(i).deleteMe()


def make(job):
    plan = job.get('plan')
    if plan:
        doc = None
        try:
            old = mine['doc']
            if job.get('update') and old and old.isValid:
                doc = old
                doc.activate()
                design = adsk.fusion.Design.cast(app.activeProduct)
                clear(design)
            else:
                doc = app.documents.add(adsk.core.DocumentTypes.FusionDesignDocumentType)
                design = adsk.fusion.Design.cast(app.activeProduct)
                design.designType = adsk.fusion.DesignTypes.ParametricDesignType
            skipped = build(design, plan)
            mine['doc'] = doc
            app.activeViewport.fit()
            return {'ok': True, 'how': 'native', 'skipped': skipped}
        except Exception:
            why = traceback.format_exc()
            app.log('CUBE: ' + why)
            mine['doc'] = None
            try:
                if doc and doc.isValid:
                    doc.close(False)
            except Exception:
                pass
    else:
        why = ''
    path = job.get('path', '')
    if path.lower().endswith('.step') and os.path.isfile(path):
        manager = app.importManager
        manager.importToNewDocument(manager.createSTEPImportOptions(path))
        app.activeViewport.fit()
        return {'ok': True, 'how': 'step', 'why': why[-600:]}
    return {'ok': False, 'why': why[-600:]}


class OnPart(adsk.core.CustomEventHandler):
    def notify(self, args):
        try:
            with open(JOB + '.taken', encoding='utf-8') as f:
                job = json.load(f)
            os.remove(JOB + '.taken')
            result = make(job)
            result['id'] = job.get('id')
        except Exception:
            result = {'ok': False, 'why': traceback.format_exc()[-600:]}
        try:
            write(RESULT, result)
        except Exception:
            pass


def watch():
    beat = 0
    while not stopping.wait(0.7):
        try:
            if time.time() - beat > 5:
                beat = time.time()
                write(ALIVE, {'version': VERSION, 'at': beat})
            if os.path.isfile(JOB):
                os.replace(JOB, JOB + '.taken')
                app.fireCustomEvent(EVENT, '')
        except Exception:
            pass


def run(context):
    global app
    app = adsk.core.Application.get()
    os.makedirs(HOME, exist_ok=True)
    try:
        app.unregisterCustomEvent(EVENT)
    except Exception:
        pass
    event = app.registerCustomEvent(EVENT)
    handler = OnPart()
    event.add(handler)
    handlers.append(handler)
    threading.Thread(target=watch, daemon=True).start()


def stop(context):
    stopping.set()
    try:
        app.unregisterCustomEvent(EVENT)
    except Exception:
        pass
    try:
        os.remove(ALIVE)
    except Exception:
        pass
