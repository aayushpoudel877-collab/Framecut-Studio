// Runs inside Premiere Pro and After Effects (ExtendScript, so old JavaScript only).
// Every function returns "OK\n..." or "ERR\n<message>". Text is encoded so no letters get lost on the way.
var CP_AE = typeof CompItem !== 'undefined';

function cpRun(fn) {
    try { return 'OK\n' + fn(); } catch (e) { return 'ERR\n' + encodeURIComponent(e.cp ? e.message : 'The app reported: ' + e.toString() + (e.line ? ' (line ' + e.line + ')' : '')); }
}
function cpFail(msg) { var e = new Error(msg); e.cp = true; throw e; }

function cpComp() {
    var c = app.project && app.project.activeItem;
    if (!(c instanceof CompItem)) cpFail('Open the composition you want to caption, click its timeline, then try again.');
    return c;
}
function cpSeq() {
    var s = app.project && app.project.activeSequence;
    if (!s) cpFail('Open the sequence you want to caption, then try again.');
    return s;
}
function cpReadJson(path) {
    var f = new File(path);
    f.encoding = 'UTF-8';
    if (!f.open('r')) cpFail('Could not read ' + path);
    var s = f.read();
    f.close();
    return eval('(' + s + ')'); // written by this panel a moment ago; After Effects has no JSON.parse
}

// Line 1: app, width, height, fps numerator, fps denominator, length, project file, name, clips skipped
// Then one line per audible clip: file, start, end, source start, speed
function cpInfo() {
    return cpRun(function () {
        var rows = [], skipped = 0, head, i, j;
        if (CP_AE) {
            var c = cpComp();
            head = ['AEFT', c.width, c.height, Math.round(c.frameRate * 1000), 1000, c.duration, app.project.file ? app.project.file.fsName : '', c.name];
            for (i = 1; i <= c.numLayers; i++) {
                var l = c.layer(i);
                if (!l.hasAudio || !l.audioEnabled) continue;
                if (!(l.source instanceof FootageItem) || !l.source.file || l.source.footageMissing || l.stretch <= 0) { skipped++; continue; }
                var from = Math.max(l.inPoint, 0), to = Math.min(l.outPoint, c.duration), speed = 100 / l.stretch;
                if (to > from) rows.push([l.source.file.fsName, from, to, (from - l.startTime) * speed, speed]);
            }
        } else {
            var s = cpSeq();
            head = ['PPRO', s.frameSizeHorizontal, s.frameSizeVertical, 254016000000, s.timebase, Number(s.end) / 254016000000, app.project.path || '', s.name];
            for (i = 0; i < s.audioTracks.numTracks; i++) {
                var t = s.audioTracks[i];
                if (t.isMuted()) continue;
                for (j = 0; j < t.clips.numItems; j++) {
                    var k = t.clips[j], path = '';
                    if (k.disabled) continue;
                    try { path = k.projectItem.getMediaPath(); } catch (e) {}
                    if (!path || !new File(path).exists) { skipped++; continue; }
                    var sp = k.getSpeed ? k.getSpeed() : 1;
                    if (k.isSpeedReversed && k.isSpeedReversed()) { skipped++; continue; }
                    rows.push([path, k.start.seconds, k.end.seconds, k.inPoint.seconds, sp || 1]);
                }
            }
        }
        head.push(skipped);
        var lines = [head].concat(rows);
        for (i = 0; i < lines.length; i++) {
            for (j = 0; j < lines[i].length; j++) lines[i][j] = encodeURIComponent(String(lines[i][j]));
            lines[i] = lines[i].join('\t');
        }
        return lines.join('\n');
    });
}

function cpFindItem(bin, path) {
    for (var i = 0; i < bin.children.numItems; i++) {
        var it = bin.children[i];
        if (it.children && it.children.numItems) { var hit = cpFindItem(it, path); if (hit) return hit; }
        else if (it.getMediaPath && it.getMediaPath().toLowerCase() === path.toLowerCase()) return it;
    }
    return null;
}
function cpImport(path) {
    var had = cpFindItem(app.project.rootItem, path);
    if (had) return had;
    if (!app.project.importFiles([path], true, app.project.rootItem, false)) cpFail('Premiere Pro could not import ' + path);
    var item = cpFindItem(app.project.rootItem, path);
    if (!item) cpFail('The captions were imported but not found in the Project panel. Drag this file to the timeline: ' + path);
    return item;
}

// Is this track empty between two times?
function cpFree(track, from, to) {
    for (var i = 0; i < track.clips.numItems; i++) {
        var c = track.clips[i];
        if (c.start.seconds < to - 0.001 && c.end.seconds > from + 0.001) return false;
    }
    return true;
}
// Premiere Pro: a track that is free there. "above" also needs every higher track to be free, so the clip shows on top.
function cpTrack(s, kind, from, to, above, path) {
    var list = kind === 'video' ? s.videoTracks : s.audioTracks, n = list.numTracks, best = -1, i;
    for (i = n - 1; i >= 0; i--) {
        if (cpFree(list[i], from, to) && !(list[i].isLocked && list[i].isLocked())) best = i;
        else if (above) break;
        if (!above && best >= 0) break;
    }
    if (above && best === 0) best = n > 1 ? 1 : -1; // leave V1 for footage
    if (best >= 0) return list[best];
    app.enableQE();
    if (kind === 'video') qe.project.getActiveSequence().addTracks(1, n, 0);
    else qe.project.getActiveSequence().addTracks(0, 0, 1, 1, n);
    if (list.numTracks === n) cpFail('Add an empty ' + kind + ' track, then drag this file onto it: ' + path);
    return list[list.numTracks - 1];
}
function cpTime(seconds) {
    var t = new Time();
    t.seconds = seconds;
    return t;
}
function cpAddFile(path, start, length, kind) {
    path = new File(path).fsName;
    if (CP_AE) {
        var c = cpComp(), i, item = null;
        for (i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FootageItem && it.file && it.file.fsName === path) { item = it; break; }
        }
        if (!item) {
            item = app.project.importFile(new ImportOptions(new File(path)));
            if (kind === 'video') item.mainSource.alphaMode = AlphaMode.STRAIGHT;
        }
        var l = c.layers.add(item);
        l.startTime = start;
        if (kind === 'video') l.moveToBeginning(); else l.moveToEnd();
        return;
    }
    var s = cpSeq(), clip = cpImport(path), track = cpTrack(s, kind, start, start + length, kind === 'video', path);
    if (kind === 'video') try { var fi = clip.getFootageInterpretation(); fi.alphaUsage = 1; clip.setFootageInterpretation(fi); } catch (e) {}
    track.overwriteClip(clip, cpTime(start));
}
function cpUndo(name, fn) {
    if (!CP_AE) return fn();
    app.beginUndoGroup(name);
    try { return fn(); } finally { app.endUndoGroup(); }
}

// Put a rendered clip above everything else, at "start" seconds.
function cpPlace(path, start, length) {
    return cpRun(function () { cpUndo('Add captions', function () { cpAddFile(path, start, length, 'video'); }); return ''; });
}

// Plain, editable captions on Premiere Pro's own caption track.
function cpCaptionTrack(path) {
    return cpRun(function () {
        var s = cpSeq(), item = cpImport(new File(path).fsName);
        if (!s.createCaptionTrack) cpFail('This version of Premiere Pro cannot add a caption track. Drag the .srt file from the Project panel to the timeline.');
        s.createCaptionTrack(item, 0);
        return '';
    });
}

function cpRgb(hex) {
    return [parseInt(hex.substr(1, 2), 16) / 255, parseInt(hex.substr(3, 2), 16) / 255, parseInt(hex.substr(5, 2), 16) / 255];
}
function cpShadow(layer, color, opacity, direction, distance, softness) {
    var s = layer.property('ADBE Effect Parade').addProperty('ADBE Drop Shadow');
    s.property(1).setValue(cpRgb(color).concat([1]));
    s.property(2).setValue(opacity * 255);
    s.property(3).setValue(direction);
    s.property(4).setValue(distance);
    s.property(5).setValue(softness);
}
function cpText(comp, d) {
    var l = comp.layers.addText(d.text), tr = l.property('ADBE Transform Group'), i, z = d.size;
    var src = l.property('ADBE Text Properties').property('ADBE Text Document'), doc = src.value;
    doc.resetCharStyle();
    doc.font = d.font;
    doc.fontSize = z;
    doc.tracking = d.track;
    doc.applyFill = true;
    doc.fillColor = cpRgb(d.fill[1]);
    doc.applyStroke = d.light === 'outline';
    if (doc.applyStroke) { doc.strokeColor = cpRgb(d.glow || '#000000'); doc.strokeWidth = z * 0.2; doc.strokeOverFill = false; }
    doc.justification = ParagraphJustification.CENTER_JUSTIFY;
    src.setValue(doc);

    var t = [], pos = [], scale = [], rot = [], op = [], blur = [], blurred = false;
    for (i = 0; i < d.keys.length; i++) {
        var k = d.keys[i];
        t.push(k[0]); pos.push([k[1], k[2]]); scale.push([k[3], k[4]]); rot.push(k[5]); op.push(k[6]); blur.push(k[7]);
        if (k[7] > 0.4) blurred = true;
    }
    tr.property('ADBE Anchor Point').setValue([0, -d.mid]);
    tr.property('ADBE Position').setValuesAtTimes(t, pos);
    tr.property('ADBE Scale').setValuesAtTimes(t, scale);
    tr.property('ADBE Rotate Z').setValuesAtTimes(t, rot);
    tr.property('ADBE Opacity').setValuesAtTimes(t, op);

    var fx = l.property('ADBE Effect Parade'), end = pos[pos.length - 1];
    if (d.fill[0] !== d.fill[1] && d.light !== 'outline') {
        var g = fx.addProperty('ADBE Ramp'); // points are in comp space on text layers
        g.property(1).setValue([end[0], end[1] + d.mid - d.asc]);
        g.property(2).setValue(cpRgb(d.fill[0]).concat([1]));
        g.property(3).setValue([end[0], end[1] + d.mid + d.desc * 0.6]);
        g.property(4).setValue(cpRgb(d.fill[1]).concat([1]));
    }
    if (d.light === 'glow' || d.light === 'neon') {
        cpShadow(l, d.glow || d.fill[1], 0.9, 180, 0, z * 0.25);
        cpShadow(l, d.glow || d.fill[1], 0.75, 180, 0, z * 0.8);
    } else if (d.light === 'depth') { // each shadow also copies the ones before it, so 1+2+4... builds a solid side
        for (i = 1; i < z * 0.07; i *= 2) cpShadow(l, d.depth, 1, 180, i, 0);
        cpShadow(l, '#000000', 0.5, 180, z * 0.08, z * 0.2);
    } else if (d.light === 'rgb') {
        cpShadow(l, d.glow || '#ff1744', 1, 270, z * 0.04, 0);
        cpShadow(l, '#00e5ff', 1, 90, z * 0.08, 0);
    } else if (d.light !== 'flat') {
        cpShadow(l, d.light === 'shadow' && d.glow ? d.glow : '#000000', 0.65, 180, z * 0.04, z * 0.25);
    }
    if (blurred) fx.addProperty('ADBE Gaussian Blur 2').property(1).setValuesAtTimes(t, blur);
    return l;
}
function cpBox(comp, d) {
    var l = comp.layers.addShape(), z = d.size, w = d.w, h = d.h, y = 0;
    l.name = 'Box';
    var g = l.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').property('ADBE Vectors Group');
    var line = d.box === 'circle' || d.box === 'frame', shape;
    if (d.box === 'underline') { y = h / 2 + z * 0.12; h = z * 0.055; }
    else { w += z * (d.box === 'glass' ? 0.6 : 0.4); h += z * (d.box === 'glass' ? 0.6 : 0.3); }
    if (d.box === 'circle') {
        shape = g.addProperty('ADBE Vector Shape - Ellipse');
        shape.property('ADBE Vector Ellipse Size').setValue([w * 1.1, h * 1.15]);
    } else {
        shape = g.addProperty('ADBE Vector Shape - Rect');
        shape.property('ADBE Vector Rect Size').setValue([w, h]);
        shape.property('ADBE Vector Rect Position').setValue([0, y]);
        shape.property('ADBE Vector Rect Roundness').setValue(d.box === 'solid' ? z * 0.14 : d.box === 'glass' ? h / 2 : 0);
    }
    var paint = g.addProperty(line ? 'ADBE Vector Graphic - Stroke' : 'ADBE Vector Graphic - Fill');
    paint.property(line ? 'ADBE Vector Stroke Color' : 'ADBE Vector Fill Color').setValue(cpRgb(d.color).concat([1]));
    if (line) paint.property('ADBE Vector Stroke Width').setValue(z * 0.04);
    var tr = l.property('ADBE Transform Group');
    tr.property('ADBE Position').setValue([d.x, d.y]);
    tr.property('ADBE Rotate Z').setValue(d.tilt);
    if (d.box === 'glass') tr.property('ADBE Opacity').setValue(55);
    else tr.property('ADBE Scale').setValuesAtTimes([d.start, Math.min(d.start + 0.2, d.end - 0.001)], [[60, 100], [100, 100]]);
    return l;
}

// After Effects only: a "Captions" comp full of editable text, laid over the current comp.
function cpLayers(jsonPath) {
    return cpRun(function () {
        var c = cpComp(), list = cpReadJson(jsonPath), i;
        app.beginUndoGroup('Add captions');
        try {
            var cap = app.project.items.addComp(c.name + ' captions', c.width, c.height, c.pixelAspect, c.duration, c.frameRate);
            for (i = 0; i < list.length; i++) {
                if (list[i].start >= c.duration) continue;
                var l = list[i].box ? cpBox(cap, list[i]) : cpText(cap, list[i]);
                l.inPoint = list[i].start;
                l.outPoint = Math.min(list[i].end, c.duration);
            }
            c.layers.add(cap).moveToBeginning();
        } finally { app.endUndoGroup(); }
        return '';
    });
}

// ---------- transitions and sounds ----------
// Line 1: playhead. Then one line per cut: time, longest half-length that fits.
function cpCuts() {
    return cpRun(function () {
        var out = [], seen = {}, i, j, head;
        function add(t, room) {
            var id = Math.round(t * 1000);
            if (!seen[id]) { seen[id] = 1; out.push(t + '\t' + room); }
        }
        if (CP_AE) {
            var c = cpComp();
            head = c.time;
            for (i = 1; i <= c.numLayers; i++) {
                var l = c.layer(i);
                if (!l.hasVideo || !l.enabled || l.adjustmentLayer || l.nullLayer || /^(Transition|Effect) /.test(l.name)) continue;
                var from = Math.max(l.inPoint, 0), to = Math.min(l.outPoint, c.duration), room = (to - from) / 2;
                for (j = 0; j < 2; j++) {
                    var t = j ? to : from;
                    if (t > 0.05 && t < c.duration - 0.05) add(t, room);
                }
            }
        } else {
            var s = cpSeq();
            head = s.getPlayerPosition().seconds;
            for (i = 0; i < s.videoTracks.numTracks; i++) {
                var k = s.videoTracks[i].clips;
                for (j = 0; j + 1 < k.numItems; j++) {
                    var a = k[j], b = k[j + 1];
                    if (Math.abs(b.start.seconds - a.end.seconds) < 0.02) add(b.start.seconds, Math.min(a.end.seconds - a.start.seconds, b.end.seconds - b.start.seconds) / 2);
                }
            }
        }
        return [head].concat(out).join('\n');
    });
}

function cpMotion(clip) {
    for (var i = 0; i < clip.components.numItems; i++) if (clip.components[i].matchName === 'AE.ADBE Motion') return clip.components[i];
    return null;
}
// Motion settings in Premiere Pro, in this order: 0 position (0 to 1 of the frame), 1 scale, 4 rotation
function cpCanMove(clip) {
    var m = cpMotion(clip);
    return m && !m.properties[0].isTimeVarying() && !m.properties[1].isTimeVarying() && !m.properties[4].isTimeVarying();
}
// Room for another movement: keyframes already there must all be before it or all after it
function cpHasRoom(clip, from, to) {
    var m = cpMotion(clip), which = [0, 1, 4], i, j, before = true, after = true;
    if (!m) return false;
    for (i = 0; i < 3; i++) {
        if (!m.properties[which[i]].isTimeVarying()) continue;
        var k = m.properties[which[i]].getKeys();
        for (j = 0; j < k.length; j++) { if (k[j].seconds > from - 0.001) before = false; if (k[j].seconds < to + 0.001) after = false; }
    }
    return before || after;
}
// Where a setting rests at a time: its value, or what its keyframes give there
function cpRest(prop, seconds) { return prop.isTimeVarying() ? prop.getValueAtTime(cpTime(seconds)) : prop.getValue(); }
function cpKeys(prop, times, values) {
    prop.setTimeVarying(true);
    for (var i = 0; i < times.length; i++) { prop.addKey(times[i]); prop.setValueAtKey(times[i], values[i], i === times.length - 1 ? 1 : 0); }
}
function cpMoveClip(s, trackIndex, clip, keys, edge) {
    var p = cpMotion(clip).properties, pos = cpRest(p[0], edge), scale = cpRest(p[1], edge), rot = cpRest(p[4], edge);
    var t = [], a = [], b = [], c = [], d = [], i, blurred = false;
    for (i = 0; i < keys.length; i++) { // key times count from the start of the source file
        var k = keys[i];
        t.push(cpTime(edge + k[0]));
        a.push([pos[0] + k[2], pos[1] + k[3]]); b.push(scale * k[1]); c.push(rot + k[4]); d.push(k[5]);
        if (k[5] > 0.5) blurred = true;
    }
    cpKeys(p[0], t, a); cpKeys(p[1], t, b); cpKeys(p[4], t, c);
    if (!blurred) return true;
    try { // blur needs Premiere Pro's unofficial interface; without it the move still works
        app.enableQE();
        var track = qe.project.getActiveSequence().getVideoTrackAt(trackIndex), before = clip.components.numItems;
        for (i = 0; i < track.numItems; i++) {
            var q = track.getItemAt(i);
            if (q && q.type === 'Clip' && Math.abs(q.start.secs - clip.start.seconds) < 0.02) { q.addVideoEffect(qe.project.getVideoEffectByName('Gaussian Blur')); break; }
        }
        if (clip.components.numItems === before) return false;
        var fx = clip.components[clip.components.numItems - 1];
        cpKeys(fx.properties[0], t, d);
        fx.properties[2].setValue(true, 1); // repeat edge pixels
        return true;
    } catch (e) { return false; }
}
// After Effects: an adjustment layer that moves and blurs everything below it.
function cpAdjust(c, name, at, keys) {
    var i, t = [], pos = [], scale = [], rot = [], blur = [];
    for (i = 0; i < keys.length; i++) {
        var k = keys[i];
        t.push(at + k[0]); scale.push(k[1] * 100); rot.push(k[4]); blur.push(k[5]);
        pos.push([c.width * (0.5 + k[2]), c.height * (0.5 + k[3])]);
    }
    var l = c.layers.addSolid([1, 1, 1], name, c.width, c.height, c.pixelAspect, c.duration);
    l.adjustmentLayer = true;
    l.inPoint = Math.max(t[0], 0);
    l.outPoint = Math.min(t[t.length - 1], c.duration);
    // Transform effect: 2 position, 4 scale, 8 rotation, 10 use the comp's shutter, 11 shutter angle
    var fx = l.property('ADBE Effect Parade').addProperty('ADBE Geometry2');
    fx.property(3).setValue(1);
    fx.property(2).setValuesAtTimes(t, pos);
    fx.property(4).setValuesAtTimes(t, scale);
    fx.property(8).setValuesAtTimes(t, rot);
    fx.property(10).setValue(0);
    fx.property(11).setValue(180);
    var g = l.property('ADBE Effect Parade').addProperty('ADBE Gaussian Blur 2');
    g.property(1).setValuesAtTimes(t, blur);
    g.property(3).setValue(1); // repeat edge pixels, so the blur has no dark border
}
// After Effects: moves one layer by tying it to a null object, so the layer keeps its own keyframes.
// The selected layer, or the top one with a picture at the playhead.
function cpLayerMove(c, d) {
    var l = c.selectedLayers.length ? c.selectedLayers[0] : null, i, t = [], pos = [], scale = [], rot = [], blur = [], soft = false;
    for (i = 1; !l && i <= c.numLayers; i++) { var q = c.layer(i); if (q.source && q.hasVideo && q.enabled && !q.nullLayer && !q.adjustmentLayer && q.inPoint <= d.start && q.outPoint > d.start) l = q; }
    if (!l || !l.property('ADBE Transform Group')) cpFail('Select the layer to move, or put the playhead over it.');
    var n = l.parent, at = l.property('ADBE Transform Group').property('ADBE Position');
    if (n && n.name.indexOf('Move ') !== 0) cpFail('"' + l.name + '" is already attached to another layer, so it cannot be moved on its own. Move that layer, or detach this one first.');
    if (l.threeDLayer || at.dimensionsSeparated) cpFail('This works on 2D layers with a joined Position. Turn off the 3D switch or Separate Dimensions on "' + l.name + '" first.');
    if (!n) {
        var home = at.valueAtTime(d.start, false);
        n = c.layers.addNull(c.duration);
        n.name = 'Move ' + l.name;
        n.comment = home[0] + ',' + home[1]; // where it rests, for a second movement on the same layer
        n.property('ADBE Transform Group').property('ADBE Position').setValue([home[0], home[1]]);
        l.parent = n;
    }
    var rest = n.comment.split(','), tr = n.property('ADBE Transform Group');
    for (i = 0; i < d.keys.length; i++) {
        var k = d.keys[i];
        t.push(d.start + k[0]); pos.push([Number(rest[0]) + k[2] * c.width, Number(rest[1]) + k[3] * c.height]); scale.push([k[1] * 100, k[1] * 100]); rot.push(k[4]); blur.push(k[5]);
        if (k[5] > 0.5) soft = true;
    }
    tr.property('ADBE Position').setValuesAtTimes(t, pos);
    tr.property('ADBE Scale').setValuesAtTimes(t, scale);
    tr.property('ADBE Rotate Z').setValuesAtTimes(t, rot);
    if (soft) l.property('ADBE Effect Parade').addProperty('ADBE Gaussian Blur 2').property(1).setValuesAtTimes(t, blur);
}
// data: { cuts: [seconds], a: keys before the cut, b: keys after }. key: [seconds from the cut, scale, x, y, turn, blur]
// Returns: cuts done, cuts skipped, cuts without blur
function cpMove(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath), done = 0, skipped = 0, plain = 0, i, j, n;
        if (CP_AE) {
            var c = cpComp();
            cpUndo('Add transition', function () {
                for (n = 0; n < d.cuts.length; n++) {
                    cpAdjust(c, 'Transition ' + d.name, d.cuts[n], d.a.concat(d.b));
                    done++;
                }
            });
            return [done, 0, 0].join('\t');
        }
        var s = cpSeq();
        for (n = 0; n < d.cuts.length; n++) {
            var hit = false;
            for (i = s.videoTracks.numTracks - 1; i >= 0 && !hit; i--) {
                var v = s.videoTracks[i].clips;
                for (j = 0; j + 1 < v.numItems; j++) {
                    var a = v[j], b = v[j + 1];
                    if (Math.abs(a.end.seconds - d.cuts[n]) > 0.02 || Math.abs(b.start.seconds - d.cuts[n]) > 0.02) continue;
                    hit = true;
                    if (!cpCanMove(a) || !cpCanMove(b)) { skipped++; break; } // keep keyframes the editor made
                    var ok = cpMoveClip(s, i, a, d.a, a.outPoint.seconds);
                    if (!cpMoveClip(s, i, b, d.b, b.inPoint.seconds)) ok = false;
                    if (!ok) plain++;
                    done++;
                    break;
                }
            }
            if (!hit) skipped++;
        }
        return [done, skipped, plain].join('\t');
    });
}
// Covers and sounds: files: [[path, start, length, "video" or "audio"]]
function cpFiles(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath);
        cpUndo('Add transition', function () { for (var i = 0; i < d.length; i++) cpAddFile(d[i][0], d[i][1], d[i][2], d[i][3]); });
        return '';
    });
}

// ---------- effects ----------
// Premiere Pro: the footage clip under a time. The panel's own see-through clips are left out.
function cpClipAt(s, t) {
    for (var i = s.videoTracks.numTracks - 1; i >= 0; i--) {
        var k = s.videoTracks[i].clips;
        for (var j = 0; j < k.numItems; j++) {
            if (k[j].start.seconds > t + 0.001 || k[j].end.seconds <= t + 0.001 || !cpMotion(k[j])) continue;
            var path = '';
            try { path = k[j].projectItem.getMediaPath(); } catch (e) {}
            if (!/[\\\/]Captions[\\\/][^\\\/]+\.mov$/.test(path)) return { clip: k[j], track: i };
        }
    }
    cpFail('Put the playhead on a video clip, then try again.');
}
// Playhead, and where the clip under it ends
function cpAt() {
    return cpRun(function () {
        if (CP_AE) { var c = cpComp(); return c.time + '\t' + c.duration; }
        var s = cpSeq(), t = s.getPlayerPosition().seconds;
        return t + '\t' + cpClipAt(s, t).clip.end.seconds;
    });
}
// data: { name, start, keys: [[seconds from the start, scale, x, y, turn, blur]] }. Returns 1 if blur was added or not needed.
function cpShift(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath);
        if (CP_AE) { cpUndo('Add effect', function () { if (d.free) cpLayerMove(cpComp(), d); else cpAdjust(cpComp(), 'Effect ' + d.name, d.start, d.keys); }); return 1; }
        var s = cpSeq(), at = cpClipAt(s, d.start);
        var edge = at.clip.inPoint.seconds + d.start - at.clip.start.seconds;
        if (!cpHasRoom(at.clip, edge, edge + d.keys[d.keys.length - 1][0])) cpFail('This clip already has Motion keyframes here, and adding more would undo them. Move the playhead past them, or cut the clip and remove the keyframes on the new part.');
        return cpMoveClip(s, at.track, at.clip, d.keys, edge) ? 1 : 0;
    });
}
// The app's own effect. data: { name, start, length, pr: name in Premiere Pro, ae: match name, set: { ae: {number: value}, pr: {number: value} } }
function cpBuiltIn(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath), k;
        if (CP_AE) {
            var c = cpComp();
            cpUndo('Add effect', function () {
                var l = c.layers.addSolid([1, 1, 1], 'Effect ' + d.name, c.width, c.height, c.pixelAspect, c.duration);
                l.adjustmentLayer = true;
                l.inPoint = d.start;
                l.outPoint = Math.min(d.start + d.length, c.duration);
                var fx = l.property('ADBE Effect Parade').addProperty(d.ae);
                for (k in d.set.ae) fx.property(Number(k)).setValue(d.set.ae[k]);
            });
            return '';
        }
        var s = cpSeq(), at = cpClipAt(s, d.start), before = at.clip.components.numItems, effect = null, i;
        app.enableQE();
        try { effect = qe.project.getVideoEffectByName(d.pr); } catch (e) {}
        var track = qe.project.getActiveSequence().getVideoTrackAt(at.track);
        for (i = 0; effect && i < track.numItems; i++) {
            var q = track.getItemAt(i);
            if (q && q.type === 'Clip' && Math.abs(q.start.secs - at.clip.start.seconds) < 0.02) { q.addVideoEffect(effect); break; }
        }
        if (at.clip.components.numItems === before) cpFail('This version of Premiere Pro did not add "' + d.pr + '". Search for it in the Effects panel and drag it onto the clip.');
        var added = at.clip.components[at.clip.components.numItems - 1];
        for (k in d.set.pr) added.properties[Number(k)].setValue(d.set.pr[k], 1);
        return '';
    });
}

// ---------- colour grading ----------
// Line 1: playhead, clips that cannot be graded. Then one line per clip, top one first: id, file, start, end, source start
function cpFootage() {
    return cpRun(function () {
        var rows = [], skipped = 0, head, i, j, lines;
        if (CP_AE) {
            var c = cpComp();
            head = c.time;
            for (i = 1; i <= c.numLayers; i++) {
                var l = c.layer(i);
                if (!l.hasVideo || !l.enabled || !(l.source instanceof FootageItem) || !l.source.file || cpOurs(l.source.file.fsName)) continue;
                if (l.source.footageMissing || l.source.mainSource.isStill || l.stretch !== 100 || l.timeRemapEnabled) { skipped++; continue; }
                var from = Math.max(l.inPoint, 0), to = Math.min(l.outPoint, c.duration);
                if (to > from) rows.push([i, l.source.file.fsName, from, to, from - l.startTime]);
            }
        } else {
            var s = cpSeq();
            head = s.getPlayerPosition().seconds;
            for (i = s.videoTracks.numTracks - 1; i >= 0; i--) {
                for (j = 0; j < s.videoTracks[i].clips.numItems; j++) {
                    var k = s.videoTracks[i].clips[j], path = '';
                    if (k.disabled) continue;
                    try { path = k.projectItem.getMediaPath(); } catch (e) {}
                    if (path && cpOurs(path)) continue;
                    if (!path || /\.(png|jpe?g|psd|tiff?|gif|bmp|ai|svg|webp|heic)$/i.test(path) || (k.getSpeed && k.getSpeed() !== 1) || (k.isSpeedReversed && k.isSpeedReversed())) { skipped++; continue; }
                    rows.push([i, path, k.start.seconds, k.end.seconds, k.inPoint.seconds]);
                }
            }
        }
        lines = [head + '\t' + skipped];
        for (i = 0; i < rows.length; i++) { rows[i][1] = encodeURIComponent(rows[i][1]); lines.push(rows[i].join('\t')); }
        return lines.join('\n');
    });
}
function cpOurs(path) { return /[\\\/](Captions|Graded)[\\\/][^\\\/]+\.mov$/.test(path) || /[\\\/](Graphics|Carousels)[\\\/][^\\\/]+ \d{4}-\d\d-\d\d \d\d-\d\d-\d\d\.mov$/.test(path); }

// Every picture under frames 0 to n - 1 after the time from, bottom first, with where it sits in each frame, so a person in it can be followed.
// Rows: path, first frame, seconds into the file, speed, 1 if it is a photo, then one spot per frame (or one spot if it stands still)
function cpUnder(from, n, step) {
    return cpRun(function () {
        var rows = [], i, j;
        function add(path, start, end, into, speed, spot) {
            if (!path || cpOurs(path) || !(speed > 0)) return;
            var still = /\.(png|jpe?g|bmp|webp|tiff?)$/i.test(path), row = null, spots = [], same = true, f;
            for (f = 0; f < n; f++) {
                var t = from + f * step + step / 100;
                if (t < start || t >= end) continue;
                if (!row) row = [encodeURIComponent(path), f, still ? 0 : into + (t - start) * speed, speed, still ? 1 : 0];
                var s = spot(t), k;
                for (k = 0; k < 8; k++) s[k] = Math.round(s[k] * 100000) / 100000;
                s = s.join(' '); if (spots.length && s !== spots[0]) same = false;
                spots.push(s);
            }
            if (row) rows.push(row.concat([spots.length, same ? spots[0] : spots.join(' ')]).join('\t'));
        }
        if (CP_AE) {
            var c = cpComp();
            for (i = c.numLayers; i >= 1; i--) {
                var l = c.layer(i);
                if (!l.hasVideo || !l.enabled || l.guideLayer || l.adjustmentLayer || !(l.source instanceof FootageItem) || !l.source.file || l.source.footageMissing || l.timeRemapEnabled) continue;
                add(l.source.file.fsName, l.inPoint, l.outPoint, (l.inPoint - l.startTime) * 100 / l.stretch, 100 / l.stretch, cpLayerSpot(l));
            }
        } else {
            var s = cpSeq();
            for (i = 0; i < s.videoTracks.numTracks; i++) {
                if (s.videoTracks[i].isMuted && s.videoTracks[i].isMuted()) continue;
                for (j = 0; j < s.videoTracks[i].clips.numItems; j++) {
                    var k = s.videoTracks[i].clips[j], path = '';
                    if (k.disabled || (k.isSpeedReversed && k.isSpeedReversed())) continue;
                    try { path = k.projectItem.getMediaPath(); } catch (e) {}
                    add(path, k.start.seconds, k.end.seconds, k.inPoint.seconds, k.getSpeed ? k.getSpeed() || 1 : 1, cpClipSpot(k, s.frameSizeHorizontal, s.frameSizeVertical));
                }
            }
        }
        return rows.join('\n');
    });
}
// A spot is: how one source pixel to the right moves in the frame (x y), one pixel down (x y), the position in pixels, and the anchor point (0 to 1 of the source)
function cpTurn(sx, sy, degrees) { var r = degrees * Math.PI / 180; return [Math.cos(r) * sx, Math.sin(r) * sx, -Math.sin(r) * sy, Math.cos(r) * sy]; }
function cpClipSpot(clip, W, H) {
    var m = cpMotion(clip), q = m && m.properties, still = null, moves = false, i;
    if (!m) return function () { return [1, 0, 0, 1, W / 2, H / 2, 0.5, 0.5]; };
    for (i = 0; i < 6; i++) if (q[i].isTimeVarying()) moves = true;
    return function (t) {
        if (still && !moves) return still.slice(0);
        var at = t - clip.start.seconds + clip.inPoint.seconds, down = cpRest(q[1], at) / 100, p = cpRest(q[0], at), a = cpRest(q[5], at);
        return still = cpTurn(cpRest(q[3], at) ? down : cpRest(q[2], at) / 100, down, cpRest(q[4], at)).concat([p[0] * W, p[1] * H, a[0], a[1]]);
    };
}
function cpLayerSpot(layer) { // follows parents too. shortcut: 3D layers are read as flat, add the camera if someone needs it
    function own(l, t) {
        var g = l.property('ADBE Transform Group'), p = g.property('ADBE Position'), s = g.property('ADBE Scale').valueAtTime(t, false);
        p = p.dimensionsSeparated ? [g.property('ADBE Position_0').valueAtTime(t, false), g.property('ADBE Position_1').valueAtTime(t, false)] : p.valueAtTime(t, false);
        return { m: cpTurn(s[0] / 100, s[1] / 100, g.property('ADBE Rotate Z').valueAtTime(t, false)), p: p, a: g.property('ADBE Anchor Point').valueAtTime(t, false) };
    }
    return function (t) {
        var o = own(layer, t), m = o.m, x = o.p[0], y = o.p[1], up = layer.parent;
        while (up) {
            var q = own(up, t), k = q.m, dx = x - q.a[0], dy = y - q.a[1];
            m = [k[0] * m[0] + k[2] * m[1], k[1] * m[0] + k[3] * m[1], k[0] * m[2] + k[2] * m[3], k[1] * m[2] + k[3] * m[3]];
            x = q.p[0] + k[0] * dx + k[2] * dy; y = q.p[1] + k[1] * dx + k[3] * dy; up = up.parent;
        }
        return m.concat([x, y, o.a[0] / layer.source.width, o.a[1] / layer.source.height]);
    };
}

// Give the graded clip the same Motion settings. Key times count from the start of each source file.
function cpCopyMotion(from, to) {
    var a = cpMotion(from), b = cpMotion(to), i, j;
    if (!a || !b) return;
    for (i = 0; i < 6; i++) { // position, scale, scale width, uniform scale, rotation, anchor point
        var p = a.properties[i], q = b.properties[i];
        if (!p.isTimeVarying()) { q.setValue(p.getValue(), 1); continue; }
        var keys = p.getKeys(), t = [], v = [];
        for (j = 0; j < keys.length; j++) { t.push(cpTime(keys[j].seconds - from.inPoint.seconds)); v.push(p.getValueAtKey(keys[j])); }
        cpKeys(q, t, v);
    }
}
// Put each graded clip directly above its original, below captions and effects. data: [{ id, path, start, end }]
function cpGraded(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath), i, j;
        if (CP_AE) {
            var c = cpComp(), under = [];
            for (i = 0; i < d.length; i++) under.push(c.layer(d[i].id)); // adding layers changes the numbers, so look them all up first
            cpUndo('Grade colours', function () {
                for (i = 0; i < d.length; i++) {
                    var l = c.layers.add(app.project.importFile(new ImportOptions(new File(d[i].path)))), o = under[i], tr = l.property('ADBE Transform Group');
                    l.moveBefore(o);
                    l.startTime = d[i].start;
                    if (o.threeDLayer) l.threeDLayer = true;
                    l.parent = o; // follows every move of the original
                    tr.property('ADBE Anchor Point').setValue([l.source.width / 2, l.source.height / 2]);
                    tr.property('ADBE Position').setValue([o.source.width / 2, o.source.height / 2]);
                    tr.property('ADBE Scale').setValue([100, 100]);
                    tr.property('ADBE Rotate Z').setValue(0);
                }
            });
            return '';
        }
        var s = cpSeq(), list = s.videoTracks;
        d.sort(function (x, y) { return y.id - x.id || x.start - y.start; }); // highest track first: a new track then never moves one still to do
        for (i = 0; i < d.length; i++) {
            var up = d[i].id + 1, from = null, on = list[d[i].id].clips;
            for (j = 0; j < on.numItems; j++) if (Math.abs(on[j].start.seconds - d[i].start) < 0.002) from = on[j];
            if (!from) cpFail('The timeline changed while the clip was being graded. The graded clip is saved here: ' + d[i].path);
            if (up >= list.numTracks || !cpFree(list[up], d[i].start, d[i].end) || (list[up].isLocked && list[up].isLocked())) {
                app.enableQE();
                qe.project.getActiveSequence().addTracks(1, up, 0);
                if (up >= list.numTracks || !cpFree(list[up], d[i].start, d[i].end)) cpFail('Add an empty video track above the clip, then drag this file onto it: ' + d[i].path);
            }
            list[up].overwriteClip(cpImport(new File(d[i].path).fsName), cpTime(d[i].start));
            on = list[up].clips;
            for (j = 0; j < on.numItems; j++) if (Math.abs(on[j].start.seconds - d[i].start) < 0.002) cpCopyMotion(from, on[j]);
        }
        return '';
    });
}

// ---------- auto-edit ----------
// App name and project file. Works without an open sequence.
function cpHome() {
    return cpRun(function () {
        if (!app.project) cpFail('Open or create a project first.');
        var p = CP_AE ? (app.project.file ? app.project.file.fsName : '') : app.project.path || '';
        return (CP_AE ? 'AEFT' : 'PPRO') + '\t' + encodeURIComponent(p);
    });
}
// The app's own file window. Returns one encoded path per line, or nothing if it was closed.
function cpPick(title, filter, many) {
    return cpRun(function () {
        var got = File.openDialog(title, filter, many), out = [], i;
        if (!got) return '';
        if (!many) got = [got];
        for (i = 0; i < got.length; i++) out.push(encodeURIComponent(got[i].fsName));
        return out.join('\n');
    });
}
// A new sequence or composition. Nothing already on a timeline is touched.
// data: { name, W, H, fps, length, shots: [path], starts: [seconds], over: [[path, start, length]], audio: [path] }
function cpBuild(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath), i;
        if (CP_AE) {
            cpUndo('Auto-edit', function () {
                var folder = app.project.items.addFolder(d.name), c = app.project.items.addComp(d.name, d.W, d.H, 1, d.length, d.fps);
                function put(path, start, top) {
                    var item = app.project.importFile(new ImportOptions(new File(path)));
                    item.parentFolder = folder;
                    if (top) item.mainSource.alphaMode = AlphaMode.STRAIGHT;
                    var l = c.layers.add(item);
                    l.startTime = start;
                    return l;
                }
                for (i = 0; i < d.audio.length; i++) put(d.audio[i], 0);
                for (i = d.shots.length - 1; i >= 0; i--) put(d.shots[i], d.starts[i]);
                for (i = 0; i < d.over.length; i++) put(d.over[i][0], d.over[i][1], true);
                c.openInViewer();
            });
            return '';
        }
        var bin = app.project.rootItem.createBin(d.name), all = d.shots.concat(d.audio), items = [];
        for (i = 0; i < d.over.length; i++) all.push(d.over[i][0]);
        for (i = 0; i < all.length; i++) all[i] = new File(all[i]).fsName;
        if (!app.project.importFiles(all, true, bin, false)) cpFail('Premiere Pro could not import the edit. The finished video is in the Auto-edit folder.');
        for (i = 0; i < d.shots.length; i++) {
            var it = cpFindItem(bin, all[i]);
            if (!it) cpFail('This shot was not imported: ' + all[i]);
            items.push(it);
        }
        var s = app.project.createNewSequenceFromClips(d.name, items, bin);
        if (!s) cpFail('Premiere Pro could not make a new sequence. The shots are in the Project panel, in order.');
        app.project.activeSequence = s;
        for (i = 0; i < d.over.length; i++) cpAddFile(d.over[i][0], d.over[i][1], d.over[i][2], 'video');
        for (i = 0; i < d.audio.length; i++) cpAddFile(d.audio[i], 0, d.length, 'audio');
        return '';
    });
}
