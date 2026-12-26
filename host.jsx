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
function cpTrack(s, kind, from, to, above, path) { return (kind === 'video' ? s.videoTracks : s.audioTracks)[cpTrackNo(s, kind, from, to, above, path)]; }
function cpTrackNo(s, kind, from, to, above, path) {
    var list = kind === 'video' ? s.videoTracks : s.audioTracks, n = list.numTracks, best = -1, i;
    for (i = n - 1; i >= 0; i--) {
        if (cpFree(list[i], from, to) && !(list[i].isLocked && list[i].isLocked())) best = i;
        else if (above) break;
        if (!above && best >= 0) break;
    }
    if (above && best === 0) best = n > 1 ? 1 : -1; // leave V1 for footage
    if (best >= 0) return best;
    app.enableQE();
    if (kind === 'video') qe.project.getActiveSequence().addTracks(1, n, 0);
    else qe.project.getActiveSequence().addTracks(0, 0, 1, 1, n);
    if (list.numTracks === n) cpFail('Add an empty ' + kind + ' track, then drag this file onto it: ' + path);
    return list.numTracks - 1;
}
function cpTime(seconds) {
    var t = new Time();
    t.seconds = seconds;
    return t;
}
function cpClear(clip) { try { var f = clip.getFootageInterpretation(); f.alphaUsage = 1; clip.setFootageInterpretation(f); } catch (e) {} } // see-through parts as they are in the file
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
    if (kind === 'video') cpClear(clip);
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
        shape.property('ADBE Vector Rect Roundness').setValue(d.box === 'solid' ? z * 0.14 : (d.box === 'glass' ? h / 2 : 0));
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
// ---------- changing a clip later ----------
function cpPathOf(clip) { try { return clip.projectItem.getMediaPath() || ''; } catch (e) { return ''; } }
function cpSame(a, b) { return a.toLowerCase() === b.toLowerCase(); }
// Files at the playhead, selected clips first, then from the top down: path, and the second where the file begins. want: only this file, wherever it is
function cpHere(want) {
    return cpRun(function () {
        var first = [], rest = [], i, j;
        function add(path, start, picked, here) {
            if (!path || (want ? !cpSame(path, want) : !picked && !here)) return;
            ((want ? here : picked) ? first : rest).push(encodeURIComponent(path) + '\t' + start);
        }
        if (CP_AE) {
            var c = cpComp();
            for (i = 1; i <= c.numLayers; i++) {
                var l = c.layer(i);
                if (l.source instanceof FootageItem && l.source.file) add(l.source.file.fsName, l.startTime, l.selected, l.inPoint <= c.time && l.outPoint > c.time);
            }
        } else {
            var s = cpSeq(), t = s.getPlayerPosition().seconds;
            for (i = s.videoTracks.numTracks - 1; i >= 0; i--) for (j = 0; j < s.videoTracks[i].clips.numItems; j++) {
                var k = s.videoTracks[i].clips[j];
                add(cpPathOf(k), k.start.seconds - k.inPoint.seconds, k.isSelected && k.isSelected(), k.start.seconds <= t + 0.001 && k.end.seconds > t + 0.001);
            }
        }
        return first.concat(rest).join('\n');
    });
}
// A new file takes the place of an old one wherever that is used, so cuts, keyframes and effects stay. was and length: seconds, before and after.
// Clips that show all of it get the new length, and start later by shift. Returns in how many places it is used.
function cpSwap(old, path, was, length, shift) {
    return cpRun(function () {
        var file = new File(path), uses = [], i, j, u, gone = 'That clip is no longer in the project. Press Stop changing, then add it as a new one.';
        if (CP_AE) {
            var c = cpComp(), items = [];
            for (i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof FootageItem && it.file && cpSame(it.file.fsName, old)) items.push(it); }
            if (!items.length) cpFail(gone);
            for (i = 1; i <= c.numLayers; i++) { var l = c.layer(i); if (l.source instanceof FootageItem && l.source.file && cpSame(l.source.file.fsName, old)) uses.push({ l: l, full: Math.abs(l.outPoint - l.startTime - was) < 0.02 && Math.abs(l.inPoint - l.startTime) < 0.02 }); }
            cpUndo('Update clip', function () {
                for (i = 0; i < items.length; i++) items[i].replace(file);
                for (i = 0; i < uses.length; i++) {
                    u = uses[i]; if (!u.full || (!shift && Math.abs(was - length) < 0.01)) continue;
                    try { u.l.startTime += shift; u.l.outPoint = u.l.startTime + length; } catch (e) {} // a locked layer keeps its length
                }
            });
            return uses.length;
        }
        var s = cpSeq(), item = cpFindItem(app.project.rootItem, old);
        if (!item) cpFail(gone);
        for (i = 0; i < s.videoTracks.numTracks; i++) for (j = 0; j < s.videoTracks[i].clips.numItems; j++) {
            var k = s.videoTracks[i].clips[j];
            if (cpSame(cpPathOf(k), old)) uses.push({ track: s.videoTracks[i], clip: k, full: Math.abs(k.end.seconds - k.start.seconds - was) < 0.02 });
        }
        item.changeMediaPath(file.fsName, true);
        if (cpSame(item.getMediaPath(), old)) cpFail('Premiere Pro kept the old clip. The new one is saved here: ' + file.fsName);
        item.name = file.fsName.split(/[\\\/]/).pop();
        cpClear(item);
        for (i = 0; i < uses.length; i++) {
            u = uses[i]; if (!u.full || (!shift && Math.abs(was - length) < 0.01)) continue;
            var from = Math.max(0, u.clip.start.seconds + shift), end = from + length;
            if (shift) { // only transitions and looks that end on a cut: put back where they now belong
                u.clip.remove(false, false);
                (cpFree(u.track, from, end) ? u.track : cpTrack(s, 'video', from, end, true, file.fsName)).overwriteClip(item, cpTime(from));
                continue;
            }
            for (j = 0; j < u.track.clips.numItems; j++) if (u.track.clips[j].start.seconds > from + 0.001) end = Math.min(end, u.track.clips[j].start.seconds); // stops at the next clip
            u.clip.end = cpTime(end);
        }
        return uses.length;
    });
}
// Switches the footage under a cutout off or on: d has the files, start, end and hide. Returns how many clips go on outside that part and were left alone.
function cpHide(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath), left = 0, i, j;
        function take(path, a, b, set) {
            for (var n = 0; n < d.files.length; n++) if (path && cpSame(path, d.files[n]) && a < d.end - 0.001 && b > d.start + 0.001) { if (a >= d.start - 0.05 && b <= d.end + 0.05) set(); else left++; return; }
        }
        if (CP_AE) cpUndo('Auto cutout', function () {
            var c = cpComp();
            for (i = 1; i <= c.numLayers; i++) (function (l) { if (l.hasVideo && l.source instanceof FootageItem && l.source.file) take(l.source.file.fsName, l.inPoint, l.outPoint, function () { l.enabled = !d.hide; }); })(c.layer(i));
        });
        else {
            var list = cpSeq().videoTracks;
            for (i = 0; i < list.numTracks; i++) for (j = 0; j < list[i].clips.numItems; j++) (function (k) { take(cpPathOf(k), k.start.seconds, k.end.seconds, function () { k.disabled = !!d.hide; }); })(list[i].clips[j]);
        }
        return d.hide ? left : 0;
    });
}

// ---------- the user's own templates ----------
// The composition nothing else in the folder uses. A name such as "Final" or "Render" wins, then the longest.
function cpMainComp(folder) {
    var best = null, most = -1, i, it, n;
    for (i = 1; i <= folder.numItems; i++) {
        it = folder.item(i);
        if (it instanceof FolderItem) it = cpMainComp(it);
        if (!(it instanceof CompItem) || it.usedIn.length) continue;
        n = it.duration + (/final|render|main|output/i.test(it.name) ? 1e6 : 0);
        if (n > most) { best = it; most = n; }
    }
    return best;
}
// Premiere Pro: a .mogrt at the playhead, on a free track. After Effects: an .aep, with its main composition on top. Returns its name.
function cpTemplate(path) {
    return cpRun(function () {
        var file = new File(path), name = file.fsName.split(/[\\\/]/).pop();
        if (CP_AE) {
            var c = cpComp(), how = new ImportOptions(file), comp;
            if (!how.canImportAs(ImportAsType.PROJECT)) cpFail('After Effects cannot open ' + name + ' as a project.');
            cpUndo('Add template', function () {
                how.importAs = ImportAsType.PROJECT;
                comp = cpMainComp(app.project.importFile(how));
                if (!comp) cpFail(name + ' is in the Project panel now, but it has no composition to add.');
                var l = c.layers.add(comp);
                l.startTime = c.time; l.moveToBeginning();
            });
            return encodeURIComponent(comp.name);
        }
        var s = cpSeq(), t = s.getPlayerPosition(), free = function (kind) { return cpTrackNo(s, kind, t.seconds, t.seconds + 10, kind === 'video', file.fsName); }; // its length shows only once it is there, so look for ten free seconds
        if (!s.importMGT(file.fsName, t.ticks, free('video'), free('audio'))) cpFail('Premiere Pro could not add ' + name + '. It may be made for a newer version of Premiere Pro.');
        return encodeURIComponent(name);
    });
}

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
        var end = 1e9; // a title may stand where there is no clip
        try { end = cpClipAt(s, t).clip.end.seconds; } catch (e) {}
        return t + '\t' + end;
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

// ---------- text animation (After Effects) ----------
// data: { name, tag, start, by, parts, random, loop, shake }, worked out in text-moves.js. Returns the layers it was put on, and whether it went word by word instead.
function cpLetters(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath), c = cpComp(), list = [], names = [], words = '', i, l;
        for (i = 0; i < c.selectedLayers.length; i++) if (cpIsText(c.selectedLayers[i])) list.push(c.selectedLayers[i]);
        if (!c.selectedLayers.length) for (i = 1; i <= c.numLayers && !list.length; i++) { l = c.layer(i); if (cpIsText(l) && l.enabled && !l.locked && l.inPoint <= d.start && l.outPoint > d.start) list.push(l); }
        if (!list.length) cpFail('Select a text layer first, or put the playhead where one is on screen.');
        cpUndo('Animate text', function () { for (i = 0; i < list.length; i++) { if (cpLetter(list[i], d)) words = '1'; names.push(encodeURIComponent(list[i].name)); } });
        return words + '\t' + names.join('\t');
    });
}
// Each part of the pattern is one animator with its own selector, so all of it can be changed by hand afterwards
function cpLetter(l, d) {
    var T = l.property('ADBE Text Properties'), all = T.property('ADBE Text Animators'), doc = T.property('ADBE Text Document').value, em = doc.fontSize, by = d.by, i, k, v, n;
    var joined = by === 2 && /[\u0900-\u097F]/.test(doc.text); if (joined) by = 3; // joined Nepali letters come apart when each one moves alone
    for (i = all.numProperties; i > 0; i--) { n = all.property(i).name; if (d.parts.length ? n.indexOf('[' + d.tag + '] ') === 0 : /^\[(in|out|moves)\] /.test(n)) all.property(i).remove(); }
    var turns = false;
    for (i = 0; i < d.parts.length; i++) {
        var q = d.parts[i], s = q.set, a = all.addProperty('ADBE Text Animator');
        a.name = '[' + d.tag + '] ' + d.name + (d.parts.length > 1 ? ' ' + (i + 1) : '');
        var to = a.property('ADBE Text Animator Properties'), put = function (name, value) { to.addProperty('ADBE Text ' + name).setValue(value); };
        if (s.o !== undefined) put('Opacity', s.o * 100);
        if (s.x !== undefined || s.y !== undefined) put('Position 3D', [(s.x || 0) * em, (s.y || 0) * em, 0]);
        if (s.sx !== undefined || s.sy !== undefined) { put('Scale 3D', [s.sx === undefined ? 100 : s.sx * 100, s.sy === undefined ? 100 : s.sy * 100, 100]); turns = true; }
        if (s.r !== undefined) { put('Rotation', s.r); turns = true; }
        if (s.skew !== undefined) put('Skew', s.skew);
        if (s.blur !== undefined) put('Blur', [s.blur * em, s.blur * em]);
        if (s.track !== undefined) put('Tracking Amount', s.track);
        if (s.code !== undefined) put('Character Offset', Math.round(s.code));
        if (s.fill !== undefined) put('Fill Color', cpRgb(s.fill).concat(1));
        var g = a.property('ADBE Text Selectors'), kind = d.shake ? 'ADBE Text Wiggly Selector' : 'ADBE Text Selector', r = g.numProperties ? g.property(1) : g.addProperty(kind);
        if (d.shake) { r.property('ADBE Text Range Type2').setValue(by); r.property('ADBE Text Temporal Freq').setValue(6); r.property('ADBE Text Character Correlation').setValue(0); continue; }
        var more = r.property('ADBE Text Range Advanced'), off = r.property('ADBE Text Percent Offset');
        more.property('ADBE Text Range Type2').setValue(by);
        more.property('ADBE Text Range Shape').setValue(q.shape);
        more.property('ADBE Text Levels Max Ease').setValue(q.high);
        more.property('ADBE Text Levels Min Ease').setValue(q.low);
        if (d.random) { more.property('ADBE Text Randomize Order').setValue(1); more.property('ADBE Text Random Seed').setValue(7); } // the same order in every part
        r.property('ADBE Text Percent End').setValue(q.wide * 100);
        off.setValueAtTime(d.start, q.from * 100);
        off.setValueAtTime(d.start + q.end, 100);
        if (d.loop) off.expression = 'loopOut("cycle")';
    }
    if (turns) { // around the middle of each letter, word or line
        var o = T.property('ADBE Text More Options'), align = o.property('ADBE Text Anchor Point Align');
        o.property('ADBE Text Anchor Point Option').setValue(by - 1);
        if (!align.numKeys) align.setValue([0, -50]);
    }
    return joined;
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
// Clips made by the panels. graded: count the graded copies as footage
function cpOurs(path, graded) { return (graded ? /[\\\/]Captions[\\\/][^\\\/]+\.mov$/ : /[\\\/](Captions|Graded)[\\\/][^\\\/]+\.mov$/).test(path) || /[\\\/](Graphics|Carousels|Cutouts)[\\\/][^\\\/]+ \d{4}-\d\d-\d\d \d\d-\d\d-\d\d\.mov$/.test(path); }

// Every picture under frames 0 to n - 1 after the time from, bottom first, with where it sits in each frame, so a person in it can be followed.
// Rows: path, first frame, seconds into the file, speed, 1 if it is a photo, how many frames, one spot per frame (or one spot if it stands still), where the clip starts and ends
function cpUnder(from, n, step, colours) {
    return cpRun(function () {
        var rows = [], i, j;
        function add(path, start, end, into, speed, spot) {
            if (!path || cpOurs(path, colours) || !(speed > 0)) return;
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
            if (row) rows.push(row.concat([spots.length, same ? spots[0] : spots.join(' '), start, end]).join('\t'));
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
// Premiere Pro: track number up, or a new one put in its place when something is there already
function cpNextTrack(s, up, d) {
    var list = s.videoTracks;
    if (up >= list.numTracks || !cpFree(list[up], d.start, d.end) || (list[up].isLocked && list[up].isLocked())) {
        app.enableQE();
        qe.project.getActiveSequence().addTracks(1, up, 0);
        if (up >= list.numTracks || !cpFree(list[up], d.start, d.end)) cpFail('Add an empty video track above the clip, then drag this file onto it: ' + d.path);
    }
    return list[up];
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
            cpNextTrack(s, up, d[i]).overwriteClip(cpImport(new File(d[i].path).fsName), cpTime(d[i].start));
            on = list[up].clips;
            for (j = 0; j < on.numItems; j++) if (Math.abs(on[j].start.seconds - d[i].start) < 0.002) cpCopyMotion(from, on[j]);
        }
        return '';
    });
}

// ---------- auto cutout ----------
// Puts a see-through clip directly above the footage in its time, so below captions and graphics.
// data: { path, start, end, files: the footage, hide: 1 to switch that footage off }. Returns how many clips could not be hidden because they go on longer.
function cpAbove(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath), all = [], own = [], left = 0, i, j;
        // files: footage. Cutouts put there earlier count for the place, but are never hidden
        function take(path, a, b, what) {
            if (!path || a >= d.end - 0.001 || b <= d.start + 0.001) return;
            var is = /[\\\/]Cutouts[\\\/][^\\\/]+\.mov$/.test(path), k;
            for (k = 0; !is && k < d.files.length; k++) if (path === d.files[k]) { is = true; if (a >= d.start - 0.05 && b <= d.end + 0.05) own.push(what); else left++; }
            if (is) all.push(what);
        }
        if (CP_AE) {
            var c = cpComp();
            for (i = 1; i <= c.numLayers; i++) { var l = c.layer(i); if (l.hasVideo && l.enabled && l.source instanceof FootageItem && l.source.file) take(l.source.file.fsName, l.inPoint, l.outPoint, l); }
            cpUndo('Auto cutout', function () {
                var item = app.project.importFile(new ImportOptions(new File(d.path))), n;
                item.mainSource.alphaMode = AlphaMode.STRAIGHT;
                n = c.layers.add(item); n.startTime = d.start;
                if (all.length) n.moveBefore(all[0]);
                if (d.hide) for (i = 0; i < own.length; i++) own[i].enabled = false;
            });
            return d.hide ? left : 0;
        }
        var s = cpSeq(), list = s.videoTracks, top = -1;
        for (i = 0; i < list.numTracks; i++) for (j = 0; j < list[i].clips.numItems; j++) {
            var k = list[i].clips[j], path = '', n = all.length;
            if (k.disabled) continue;
            try { path = k.projectItem.getMediaPath(); } catch (e) {}
            take(path, k.start.seconds, k.end.seconds, k);
            if (all.length > n) top = i;
        }
        if (top < 0) cpFail('The timeline changed while the cutout was being made. It is saved here: ' + d.path);
        var clip = cpImport(new File(d.path).fsName), up = cpNextTrack(s, top + 1, d);
        cpClear(clip);
        up.overwriteClip(clip, cpTime(d.start));
        if (d.hide) for (i = 0; i < own.length; i++) own[i].disabled = true;
        return d.hide ? left : 0;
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

// ---------- glass and shapes (After Effects) ----------
// A look is made of copies of the shape you drew. Each copy follows the drawing and does one job: shadow, glass, edge light.
// The drawing itself becomes an adjustment layer without effects, so it draws nothing but can still be moved, resized and animated.
function cpGroup(l, name) { try { return l.property(name); } catch (e) { return null; } }
function cpIsShape(l) { return !!cpGroup(l, 'ADBE Root Vectors Group'); }
function cpIsText(l) { return !!cpGroup(l, 'ADBE Text Properties'); }
function cpLookId(l) { var m = /\[look (\d+)( a)?\]/.exec(l.comment || ''); return m ? { id: m[1], was: !!m[2], text: m[0] } : null; }
function cpPartOf(l) { var m = /^part of look (\d+)$/.exec(l.comment || ''); return m ? m[1] : null; }

// The layers to work on: the selected ones, else the top shape under the playhead without a look, else a new shape (0)
function cpTargets(c) {
    var out = [], seen = {}, i, j, l, id;
    function add(x) { if (!seen[x.index]) { seen[x.index] = 1; out.push(x); } }
    for (i = 0; i < c.selectedLayers.length; i++) {
        l = c.selectedLayers[i]; id = cpPartOf(l);
        if (id) { for (j = 1; j <= c.numLayers; j++) { var o = cpLookId(c.layer(j)); if (o && o.id === id) add(c.layer(j)); } continue; }
        if (cpIsShape(l) || cpIsText(l)) add(l);
        else if (cpGroup(l, 'ADBE Mask Parade') && l.property('ADBE Mask Parade').numProperties) add(l);
        else cpFail('"' + l.name + '" is not a shape. Draw a rectangle with the Rectangle tool, or select a text layer, then try again.');
    }
    if (!c.selectedLayers.length) for (i = 1; i <= c.numLayers && !out.length; i++) { l = c.layer(i); if (cpIsShape(l) && l.enabled && !l.locked && !cpPartOf(l) && !cpLookId(l) && l.inPoint <= c.time && l.outPoint > c.time) add(l); }
    for (i = 0; i < out.length; i++) if (out[i].threeDLayer) cpFail('Turn off the 3D switch on "' + out[i].name + '" first. These looks work on 2D layers.');
    return out;
}
// The drawn part of a layer, in its own space: left, top, width, height
function cpExtent(c, l) {
    if (cpIsShape(l) || cpIsText(l)) { var r = l.sourceRectAtTime(c.time, false); return [r.left, r.top, r.width, r.height]; }
    var m = l.property('ADBE Mask Parade'), a = 1e9, b = 1e9, x = -1e9, y = -1e9, i, j;
    for (i = 1; i <= m.numProperties; i++) { var v = m.property(i).property('ADBE Mask Shape').value.vertices; for (j = 0; j < v.length; j++) { a = Math.min(a, v[j][0]); b = Math.min(b, v[j][1]); x = Math.max(x, v[j][0]); y = Math.max(y, v[j][1]); } }
    return [a, b, x - a, y - b];
}
// Where a point of a layer lies in the frame
function cpToFrame(l, x, y, t) {
    while (l) {
        var g = l.property('ADBE Transform Group'), p = g.property('ADBE Position'), s = g.property('ADBE Scale').valueAtTime(t, false), a = g.property('ADBE Anchor Point').valueAtTime(t, false);
        p = p.dimensionsSeparated ? [g.property('ADBE Position_0').valueAtTime(t, false), g.property('ADBE Position_1').valueAtTime(t, false)] : p.valueAtTime(t, false);
        var m = cpTurn(s[0] / 100, s[1] / 100, g.property('ADBE Rotate Z').valueAtTime(t, false)), dx = x - a[0], dy = y - a[1];
        x = p[0] + m[0] * dx + m[2] * dy; y = p[1] + m[1] * dx + m[3] * dy; l = l.parent;
    }
    return [x, y];
}
// What was drawn: a rectangle, a circle, or any other path. Corners are only rounded by themselves on rectangles.
function cpKind(l) {
    if (cpIsText(l)) return 'text';
    var found = '', m, i;
    function path(v) { var n = v.vertices.length, k; for (k = 0; k < n; k++) if (v.inTangents[k][0] || v.inTangents[k][1] || v.outTangents[k][0] || v.outTangents[k][1]) return 'path'; return n === 4 ? 'rect' : 'path'; }
    function walk(g) {
        for (var k = 1; k <= g.numProperties; k++) {
            var p = g.property(k), what = /^ADBE Vector Shape - (Rect|Ellipse|Star|Group)$/.exec(p.matchName), is;
            if (what) { is = { Rect: 'rect', Ellipse: 'circle', Star: 'path' }[what[1]] || path(p.property('ADBE Vector Shape').value); found = found && found !== is ? 'path' : is; }
            else if (/^ADBE (Vector Group|Vectors Group)$/.test(p.matchName)) walk(p);
        }
    }
    if (cpIsShape(l)) walk(l.property('ADBE Root Vectors Group'));
    else { m = l.property('ADBE Mask Parade'); for (i = 1; i <= m.numProperties; i++) { var is = path(m.property(i).property('ADBE Mask Shape').value); found = found && found !== is ? 'path' : is; } }
    return found || 'path';
}
// Line 1: width, height, length, playhead, name. Then per shape: number, kind, centre x and y, width, height, turn, start, end, 1 if it has a look, its own width, its words
function cpShapes() {
    return cpRun(function () {
        var c = cpComp(), list = cpTargets(c), out = [[c.width, c.height, c.duration, c.time, encodeURIComponent(c.name)].join('\t')], i;
        for (i = 0; i < list.length; i++) {
            var l = list[i], r = cpExtent(c, l), a = cpToFrame(l, r[0], r[1], c.time), b = cpToFrame(l, r[0] + r[2], r[1], c.time), d = cpToFrame(l, r[0], r[1] + r[3], c.time);
            if (!(r[2] > 0 && r[3] > 0)) cpFail('"' + l.name + '" is empty here. Draw something in it, or move the playhead.');
            out.push([l.index, cpKind(l), (b[0] + d[0]) / 2, (b[1] + d[1]) / 2, Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), Math.sqrt(Math.pow(d[0] - a[0], 2) + Math.pow(d[1] - a[1], 2)), Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, l.inPoint, l.outPoint, cpLookId(l) ? 1 : 0, r[2], cpIsText(l) ? encodeURIComponent(l.property('ADBE Text Properties').property('ADBE Text Document').value.text) : ''].join('\t'));
        }
        return out.join('\n');
    });
}

// A value, or { v: value, f: expression }. If this version of After Effects refuses the expression, the value stays.
function cpPut(p, v, at) {
    if (!p) return false;
    if (!v || v.f === undefined) { p.setValue(v); return true; }
    if (v.v !== undefined) p.setValue(v.v);
    try { p.expression = at ? v.f.split('@').join(at) : v.f; if (p.expressionError) p.expression = ''; } catch (e) { try { p.expression = ''; } catch (e2) {} }
    return true;
}
function cpStill(p) { while (p.numKeys) p.removeKey(1); if (p.canSetExpression && p.expression) p.expression = ''; }
// Paint is taken out of a copy, and its sizes, places and paths follow the original
var CP_FOLLOW = { 'ADBE Vector Trim Start': 'start', 'ADBE Vector Trim End': 'end', 'ADBE Vector Trim Offset': 'offset', 'ADBE Vector Rect Size': 'size', 'ADBE Vector Rect Position': 'position', 'ADBE Vector Rect Roundness': 'roundness', 'ADBE Vector Ellipse Size': 'size', 'ADBE Vector Ellipse Position': 'position', 'ADBE Vector Star Points': 'points', 'ADBE Vector Star Position': 'position', 'ADBE Vector Star Rotation': 'rotation', 'ADBE Vector Star Inner Radius': 'innerRadius', 'ADBE Vector Star Outer Radius': 'outerRadius', 'ADBE Vector Star Inner Roundess': 'innerRoundness', 'ADBE Vector Star Outer Roundess': 'outerRoundness', 'ADBE Vector Shape': 'path', 'ADBE Vector RoundCorner Radius': 'radius', 'ADBE Vector Anchor': 'transform.anchorPoint', 'ADBE Vector Position': 'transform.position', 'ADBE Vector Scale': 'transform.scale', 'ADBE Vector Rotation': 'transform.rotation' };
function cpBare(group, ref, link) {
    var i, seen = {};
    for (i = group.numProperties; i >= 1; i--) if (/^ADBE Vector Graphic - /.test(group.property(i).matchName)) group.property(i).remove();
    for (i = 1; i <= group.numProperties; i++) {
        var p = group.property(i), way = CP_FOLLOW[p.matchName];
        if (p.propertyType === PropertyType.PROPERTY) {
            if (link && way && p.canSetExpression) cpPut(p, { f: ref + '.' + way }, '');
        } else if (/^ADBE (Vectors|Vector Transform|Vector Skew|Vector Materials)/.test(p.matchName)) cpBare(p, ref, link);
        else { cpBare(p, ref + '.content(' + cpQuote(p.name) + ')', link && !seen[p.name]); seen[p.name] = 1; } // of two with one name only the first can be followed
    }
}
function cpQuote(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }
// A copy of the shape S without paint, effects or movement of its own, tied to S. into: another composition, for maps.
function cpTwin(S, id, into, ref) {
    var l = S.duplicate(), tr, i, fx, names = ['ADBE Anchor Point', 'ADBE Position', 'ADBE Scale', 'ADBE Rotate Z', 'ADBE Opacity'];
    l.locked = false; l.adjustmentLayer = false; l.enabled = true; l.comment = 'part of look ' + id; l.parent = null;
    fx = l.property('ADBE Effect Parade'); for (i = fx.numProperties; i >= 1; i--) fx.property(i).remove();
    tr = l.property('ADBE Transform Group'); if (tr.property('ADBE Position').dimensionsSeparated) { cpStill(tr.property('ADBE Position_0')); cpStill(tr.property('ADBE Position_1')); tr.property('ADBE Position').dimensionsSeparated = false; }
    for (i = 0; i < names.length; i++) cpStill(tr.property(names[i]));
    if (into) { l.copyToComp(into); l.remove(); l = into.layer(1); tr = l.property('ADBE Transform Group'); } else l.parent = S;
    l.inPoint = 0; l.outPoint = l.containingComp.duration;
    tr.property('ADBE Anchor Point').setValue([0, 0]); tr.property('ADBE Position').setValue([0, 0]); tr.property('ADBE Scale').setValue([100, 100]); tr.property('ADBE Rotate Z').setValue(0); tr.property('ADBE Opacity').setValue(100);
    if (cpIsShape(l)) cpBare(l.property('ADBE Root Vectors Group'), ref, true);
    else { var text = l.property('ADBE Text Properties').property('ADBE Text Document'); if (text.numKeys || text.expression) cpStill(text); cpPut(text, { f: ref + '.text.sourceText' }, ''); }
    return l;
}
// Paint for a copy: a filled shape, a line along its edge, corner marks, or everything around it
function cpPaint(l, p, at) {
    var white = { v: [1, 1, 1, 1] }, colour = p.kind === 'lens' ? white.v : p.colour, i, g, q;
    if (cpIsText(l)) {
        var src = l.property('ADBE Text Properties').property('ADBE Text Document'), doc = src.value, k = colour.v || colour, w = p.width && p.width.v !== undefined ? p.width.v : p.width, was = src.expression;
        if (was) src.expression = '';
        k = [k[0], k[1], k[2]]; doc.applyFill = p.kind !== 'line'; if (doc.applyFill) doc.fillColor = k;
        doc.applyStroke = p.kind === 'line'; if (doc.applyStroke) { doc.strokeColor = k; doc.strokeWidth = Math.max(0.5, w); }
        src.setValue(doc); if (was) src.expression = was;
        return;
    }
    var root = l.property('ADBE Root Vectors Group');
    if (p.corners) {
        while (root.numProperties) root.property(1).remove();
        for (i = 0; i < 4; i++) { g = root.addProperty('ADBE Vector Group').property('ADBE Vectors Group').addProperty('ADBE Vector Shape - Group'); cpPut(g.property('ADBE Vector Shape'), { f: p.corners[i] }, at); }
    }
    if (p.out) { g = root.addProperty('ADBE Vector Group'); g.name = 'Everything around'; g = g.property('ADBE Vectors Group').addProperty('ADBE Vector Shape - Rect'); g.property('ADBE Vector Rect Size').setValue([20000, 20000]); }
    if (p.trim) { q = root.addProperty('ADBE Vector Filter - Trim'); cpPut(q.property('ADBE Vector Trim Start'), p.trim[0], at); cpPut(q.property('ADBE Vector Trim End'), p.trim[1], at); cpPut(q.property('ADBE Vector Trim Offset'), p.trim[2], at); }
    if (p.kind === 'line') {
        q = root.addProperty('ADBE Vector Graphic - Stroke');
        cpPut(q.property('ADBE Vector Stroke Color'), p.colour, at); cpPut(q.property('ADBE Vector Stroke Width'), p.width, at); q.property('ADBE Vector Stroke Line Join').setValue(2); q.property('ADBE Vector Stroke Line Cap').setValue(p.dash ? 1 : 2);
        if (p.dash) { var d = q.property('ADBE Vector Stroke Dashes'), names = ['ADBE Vector Stroke Dash 1', 'ADBE Vector Stroke Gap 1', 'ADBE Vector Stroke Offset']; for (i = 0; i < 3; i++) { d.addProperty(names[i]); cpPut(d.property(names[i]), p.dash[i], at); } }
        return;
    }
    q = root.addProperty('ADBE Vector Graphic - Fill');
    cpPut(q.property('ADBE Vector Fill Color'), colour, at); q.property('ADBE Vector Fill Rule').setValue(p.out ? 2 : 1);
}
// Effects by their match names, each setting by its number. One that this version does not have is left out.
function cpDress(l, list, at, maps, missing) {
    for (var i = 0; i < list.length; i++) {
        var name = list[i][0], set = list[i][1], fx = null, j, n;
        try { fx = l.property('ADBE Effect Parade').addProperty(name); } catch (e) {}
        if (!fx) { missing[name] = 1; continue; }
        n = l.property('ADBE Effect Parade').numProperties;
        for (j = 0; j < set.length; j++) {
            var v = set[j][1], id = name + '-' + (set[j][0] < 10 ? '000' : '00') + set[j][0];
            try { cpPut(l.property('ADBE Effect Parade').property(n).property(id), typeof v === 'string' ? maps[v.substr(1)].index : v, at); } catch (e2) { missing[id] = 1; }
        }
    }
}
function cpSit(l, place, at) { // anchor, position, size, turn
    var tr = l.property('ADBE Transform Group'), names = ['ADBE Anchor Point', 'ADBE Position', 'ADBE Scale', 'ADBE Rotate Z'];
    for (var i = 0; place && i < place.length; i++) cpPut(tr.property(names[i]), { f: place[i] }, at);
}
function cpMatte(l, matte, type) {
    matte.moveBefore(l);
    if (l.setTrackMatte) l.setTrackMatte(matte, type); else l.trackMatteType = type;
    matte.enabled = false;
}
function cpTwoOf(c) { // expressions find a composition by its name, so it has to be the only one
    var n = 0, i;
    for (i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof CompItem && app.project.item(i).name === c.name) n++;
    return n > 1;
}
function cpFolder(name) {
    for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof FolderItem && app.project.item(i).name === name) return app.project.item(i);
    return app.project.items.addFolder(name);
}
function cpUndress(c, S) {
    var had = cpLookId(S), i, fx = S.property('ADBE Effect Parade'), maps = [], root = cpGroup(S, 'ADBE Root Vectors Group');
    if (!had) return false;
    for (i = c.numLayers; i >= 1; i--) if (cpPartOf(c.layer(i)) === had.id) { var l = c.layer(i); l.locked = false; if (l.source instanceof CompItem) maps.push(l.source); l.remove(); }
    for (i = 0; i < maps.length; i++) maps[i].remove();
    for (i = fx.numProperties; i >= 1; i--) if (/^Look /.test(fx.property(i).name)) fx.property(i).remove();
    if (root) for (i = root.numProperties; i >= 1; i--) if (root.property(i).name === 'Look Corners') root.property(i).remove();
    S.adjustmentLayer = had.was; S.comment = S.comment.replace(had.text, '').replace(/ $/, '');
    return true;
}
// The shape to dress: the layer itself, a mask turned into a shape, or a new rounded rectangle
function cpShapeFor(c, l, d) {
    var S, g, i, m;
    if (l && (cpIsShape(l) || cpIsText(l))) return l;
    S = c.layers.addShape();
    if (l) {
        S.name = l.name + ' shape'; m = l.property('ADBE Mask Parade');
        for (i = 1; i <= m.numProperties; i++) {
            g = S.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').property('ADBE Vectors Group').addProperty('ADBE Vector Shape - Group');
            g.property('ADBE Vector Shape').setValue(m.property(i).property('ADBE Mask Shape').value);
            m.property(i).maskMode = MaskMode.NONE;
        }
        S.moveBefore(l); S.parent = l; S.inPoint = l.inPoint; S.outPoint = l.outPoint;
        g = S.property('ADBE Transform Group'); g.property('ADBE Anchor Point').setValue([0, 0]); g.property('ADBE Position').setValue([0, 0]); g.property('ADBE Scale').setValue([100, 100]); g.property('ADBE Rotate Z').setValue(0);
    } else {
        S.name = 'Shape'; g = S.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').property('ADBE Vectors Group').addProperty(d.circle ? 'ADBE Vector Shape - Ellipse' : 'ADBE Vector Shape - Rect');
        g.property(d.circle ? 'ADBE Vector Ellipse Size' : 'ADBE Vector Rect Size').setValue([d.w, d.h]);
        S.property('ADBE Transform Group').property('ADBE Position').setValue([d.cx, d.cy]);
        S.inPoint = d.start; S.outPoint = Math.min(d.end, c.duration);
    }
    g = S.property('ADBE Root Vectors Group').addProperty('ADBE Vector Graphic - Fill'); g.property('ADBE Vector Fill Color').setValue([1, 1, 1, 1]);
    return S;
}
// The footage under the shape once more, above it, cut out around the person. d: { path of a black and white clip, start, files }
function cpFront(c, S, id, d) {
    var matte = app.project.importFile(new ImportOptions(new File(d.path))), found = [], last = S, i, j, l, t;
    for (i = c.numLayers; i > S.index; i--) {
        l = c.layer(i);
        if (!l.hasVideo || !l.enabled || cpPartOf(l) || !(l.source instanceof FootageItem) || !l.source.file || l.inPoint >= S.outPoint || l.outPoint <= S.inPoint) continue;
        for (j = 0; j < d.files.length; j++) if (l.source.file.fsName === d.files[j]) { found.push(l); break; }
    }
    for (i = 0; i < found.length; i++) {
        l = found[i].duplicate(); l.locked = false; l.comment = 'part of look ' + id; l.name = S.name + ' person'; if (l.hasAudio) l.audioEnabled = false;
        l.inPoint = Math.max(l.inPoint, S.inPoint); l.outPoint = Math.min(l.outPoint, S.outPoint); l.moveBefore(last);
        t = c.layers.add(matte); t.comment = l.comment; t.name = S.name + ' person cut'; t.startTime = d.start; cpMatte(l, t, TrackMatteType.LUMA); last = t;
    }
}
// data: { name, items: [{ layer, sliders, maps, parts, round, w, h, cx, cy, circle, start, end }], media }. Returns what this version of After Effects did not have.
function cpLook(jsonPath) {
    return cpRun(function () {
        var d = cpReadJson(jsonPath), c = cpComp(), from = [], done = [], missing = {}, i, j, k, l;
        for (i = 0; i < d.items.length; i++) {
            from.push(d.items[i].layer ? c.layer(d.items[i].layer) : null); // adding layers changes the numbers, so look them all up first
            if (from[i] && cpIsText(from[i]) && d.items[i].noText) cpFail('"' + d.name + '" needs a drawn shape. It does not work on text.');
            if (d.items[i].maps.length && cpTwoOf(c)) cpFail('Another composition is also called "' + c.name + '". Rename this composition first, because the look finds it by name.');
        }
        cpUndo('Add ' + d.name, function () {
            var media = d.media ? app.project.importFile(new ImportOptions(new File(d.media))) : null;
            for (i = 0; i < d.items.length; i++) {
                var o = d.items[i], S = cpShapeFor(c, from[i], o), id = String(new Date().getTime()) + i, maps = {}, name = S.name, n = 1, clash = true;
                cpUndress(c, S);
                while (clash) { clash = false; for (j = 1; j <= c.numLayers; j++) if (c.layer(j) !== S && c.layer(j).name === S.name) clash = true; if (clash) S.name = name + ' ' + (++n); }
                S.comment = (S.comment ? S.comment + ' ' : '') + '[look ' + id + (S.adjustmentLayer ? ' a' : '') + ']';
                S.adjustmentLayer = true; S.blendingMode = BlendingMode.NORMAL;
                for (j = 0; j < o.sliders.length; j++) { var fx = S.property('ADBE Effect Parade').addProperty(o.sliders[j][1]); fx.name = o.sliders[j][0]; S.property('ADBE Effect Parade').property(S.property('ADBE Effect Parade').numProperties).property(1).setValue(o.sliders[j][2]); }
                if (cpIsShape(S) && o.round) { var rc = S.property('ADBE Root Vectors Group').addProperty('ADBE Vector Filter - RC'); rc.name = 'Look Corners'; cpPut(S.property('ADBE Root Vectors Group').property('Look Corners').property('ADBE Vector RoundCorner Radius'), { v: o.round, f: 'effect("Look Corners")(1)' }); }
                var inFrame = 'thisComp.layer(' + cpQuote(S.name) + ')', inMap = 'comp(' + cpQuote(c.name) + ').layer(' + cpQuote(S.name) + ')';
                for (j = 0; j < o.maps.length; j++) {
                    var q = o.maps[j], M = app.project.items.addComp(S.name + ' ' + q.name + ' ' + id, c.width, c.height, c.pixelAspect, c.duration, c.frameRate); M.parentFolder = cpFolder('Look maps');
                    var base = M.layers.addSolid([q.base[0], q.base[1], q.base[2]], 'Middle grey', c.width, c.height, c.pixelAspect, c.duration);
                    cpDress(base, q.fx, inMap, maps, missing);
                    for (k = 0; k < q.parts.length; k++) { l = cpTwin(S, id, M, inMap); l.moveToBeginning(); cpPaint(l, q.parts[k], inMap); cpDress(l, q.parts[k].fx, inMap, maps, missing); cpSit(l, q.parts[k].place, inMap); l.blendingMode = BlendingMode[q.parts[k].mode]; }
                    l = c.layers.add(M); l.name = S.name + ' map'; l.comment = 'part of look ' + id; l.startTime = 0; l.enabled = false; l.moveToEnd(); maps[q.name] = l;
                }
                for (j = 0; j < o.parts.length; j++) {
                    var p = o.parts[j], at = p.kind === 'media' ? inFrame : 'parent';
                    if (p.kind === 'media') {
                        l = c.layers.add(media); l.comment = 'part of look ' + id; l.startTime = S.inPoint; if (l.hasAudio) l.audioEnabled = false;
                        var tr = l.property('ADBE Transform Group'); cpPut(tr.property('ADBE Position'), { f: p.cover[0] }, at); cpPut(tr.property('ADBE Scale'), { f: p.cover[1] }, at); cpPut(tr.property('ADBE Rotate Z'), { f: p.cover[2] }, at);
                    } else { l = cpTwin(S, id, null, 'parent'); cpPaint(l, p, at); }
                    l.name = S.name + ' ' + (j + 1) + ' ' + { media: 'picture', lens: 'glass', line: 'line', fill: 'fill' }[p.kind];
                    l.moveAfter(S);
                    cpDress(l, p.fx, at, maps, missing); cpSit(l, p.place, at);
                    if (p.kind === 'lens') l.adjustmentLayer = true;
                    cpPut(l.property('ADBE Transform Group').property('ADBE Opacity'), p.opacity, at);
                    l.blendingMode = BlendingMode[p.mode];
                    if (p.clip) { var t = cpTwin(S, id, null, 'parent'); t.name = S.name + ' ' + (j + 1) + ' cut'; cpPaint(t, { kind: 'lens' }, 'parent'); cpSit(t, p.whole, 'parent'); cpMatte(l, t, TrackMatteType.ALPHA); }
                }
                if (o.front) cpFront(c, S, id, o.front);
                done.push(S);
                for (j = 1; j <= c.numLayers; j++) if (cpPartOf(c.layer(j)) === id) { c.layer(j).shy = true; c.layer(j).locked = true; }
            }
            for (j = 1; j <= c.numLayers; j++) if (c.layer(j).selected) c.layer(j).selected = false;
            for (j = 0; j < done.length; j++) done[j].selected = true;
        });
        var gone = []; for (k in missing) gone.push(k);
        return gone.join(', ');
    });
}
// Takes the looks off again and leaves the drawings. Returns how many.
function cpLookOff() {
    return cpRun(function () {
        var c = cpComp(), list = cpTargets(c), n = 0, i;
        cpUndo('Remove look', function () { for (i = 0; i < list.length; i++) if (cpUndress(c, list[i])) n++; });
        if (!n) cpFail('Select a shape that has a look, then try again.');
        return n;
    });
}
