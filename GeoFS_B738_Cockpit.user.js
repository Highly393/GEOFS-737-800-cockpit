// ==UserScript==
// @name         GeoFS Boeing 737-800 Cockpit (detailed)
// @namespace    https://github.com/
// @version      0.1
// @description  Replaces the cockpit of the Boeing 737 in GeoFS with a detailed 3D 737-800 flight deck (static model, v0.1).
// @match        https://*.geo-fs.com/geofs.php*
// @match        https://geo-fs.com/geofs.php*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/* This work is based on "Boeing 737-800 Cockpit" (https://sketchfab.com/3d-models/boeing-737-800-cockpit-d463256f98654b36af019d2d88bd5bbe) by hakai315 (https://sketchfab.com/hakai315) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
 * Changes: fuselage skin removed, polygon count reduced, parts merged, scaled x2, re-oriented for GeoFS. Loader approach modelled on the public GeoFS A320 cockpit addon.
 * v0.1 is UNTESTED inside GeoFS: use the E175 button (top-left) to load the GLB file and tune position/scale. */
(function () {
  'use strict';
  var KEY = 'b738cp-';
  var GLB_URL = '';            // optional: a direct https URL to b738_cockpit_geofs.glb (e.g. raw.githubusercontent.com/...). Otherwise use the file picker.
  var NAME_RE = /737|b738|boeing/i;
  var DEFAULT_TUNE = { scale: 1, ex: 0.2, ey: 0, ez: 0, dx: 0, dy: 0, dz: 0, rx: 180, ry: 180, rz: 270 };

  function lsGet(k) { try { var s = localStorage.getItem(KEY + k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) {} }
  function log() { console.log.apply(console, ['[B738CP]'].concat([].slice.call(arguments))); }
  function rad(d) { return d * Math.PI / 180; }
  function rot(axis, value, ratio, extra) { return Object.assign({ type: 'rotate', axis: axis, value: value, ratio: ratio, offset: 0 }, extra || {}); }

  var state = {
    tune: Object.assign({}, DEFAULT_TUNE, lsGet('tune') || {}),
    ids: lsGet('ids') || [],
    url: GLB_URL, ours: {}, showOutside: false
  };

  // ---------- GLB storage (file picker -> IndexedDB) ----------
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('b738cp', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('f'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function saveBlob(blob) { return idb().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction('f', 'readwrite'); t.objectStore('f').put(blob, 'glb'); t.oncomplete = res; t.onerror = rej; }); }); }
  function loadBlob() { return idb().then(function (db) { return new Promise(function (res) { var q = db.transaction('f').objectStore('f').get('glb'); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; }); }); }
  function useBlob(blob) { if (state.blobUrl) URL.revokeObjectURL(state.blobUrl); state.blobUrl = URL.createObjectURL(blob); state.url = state.blobUrl; }

  // ---------- parts ----------
  function cockpitPosition(inst) {
    var t = state.tune, cam = inst.definition.cameras.cockpit.position, S = t.scale;
    var e = [t.ex * S, -t.ez * S, t.ey * S];   // model (x, y, z) -> GeoFS (x, -z, y) * S
    return [cam[0] - e[0] + t.dx, cam[1] - e[1] + t.dy, cam[2] - e[2] + t.dz];
  }
  function buildParts(url, inst) {
    var P = function (node, anims) { return { name: 'e175_' + node, parent: 'cockpit', node: node, animations: anims || [] }; };
    var S = state.tune.scale;
    return [
      { name: 'cockpit', parent: 'root', type: 'frame', model: url, forceZup: true, gltf2model: { url: url, forceZup: true }, shadows: 'SHADOWS_NONE',
        position: cockpitPosition(inst), doNotScalePosition: true, rotation: [state.tune.rx, state.tune.ry, state.tune.rz],
        scale: [S, S, S], animations: [] }
    ];
  }

  function applyTune() {
    var inst = geofs.aircraft.instance, p = inst.parts && inst.parts.cockpit; if (!p || !p.object3d) return;
    var S = state.tune.scale;
    p.scale = [S, S, S]; p.originalScale = [S, S, S];
    p.position = cockpitPosition(inst);
    p.rotation = [state.tune.rx, state.tune.ry, state.tune.rz].map(rad);
    try { p.object3d.setScale(p.scale); p.object3d.setInitialPosition(p.position); p.object3d.setInitialRotation(p.rotation); } catch (e) { log('live placement failed', e); }
    try { inst.object3d.compute(inst.llaLocation); inst.placeParts(); inst.render(); } catch (e) { log('place failed', e); }
    lsSet('tune', state.tune);
  }

  // hide the aircraft's stock cockpit + instruments
  function hideStock(inst) {
    var parts = inst && inst.parts; if (!parts) return;
    Object.keys(parts).forEach(function (n) {
      var p = parts[n]; if (!p || state.ours[n]) return;
      var an = p.animations || [];
      var instr = an.some(function (a) { return a.type === 'render'; }) || /hud|pfd|ecam|eicas|mcdu|cdu/i.test(n);
      var only = an.some(function (a) { return a.value === 'view' && (((a.type === 'hide' || a.type === 'justhide') && a.notEq === 'cockpit') || ((a.type === 'show' || a.type === 'justshow') && a.eq === 'cockpit')); });
      if (!(instr || only || p.parent === 'cockpit')) return;
      if (!p.__b738h) { p.animations = an.filter(function (a) { return a.type !== 'hide' && a.type !== 'show' && a.type !== 'justshow' && a.type !== 'render'; }); p.__b738h = true; }
      try { if (p.object3d && p.object3d.visible !== false) { p.object3d.setVisibility(false); p.visible = false; } } catch (e) {}
    });
  }
  function reassert() {
    var inst = window.geofs && geofs.aircraft && geofs.aircraft.instance; if (!inst || !inst._b738Loaded) return;
    try { hideStock(inst); } catch (e) {}
    var show = !!(geofs.camera && geofs.camera.currentModeName === 'cockpit') || state.showOutside;
    var p = inst.parts && inst.parts.cockpit;
    try { if (p && p.object3d && p.object3d.visible !== show) { p.object3d.setVisibility(show); p.visible = show; } } catch (e) {}
  }

  function loadOurs(inst) {
    if (inst._b738Loaded) return;
    var parts = buildParts(state.url, inst);
    state.ours = {}; parts.forEach(function (q) { state.ours[q.name] = 1; });
    inst.cockpitSetup = { parts: parts };
    inst._b738Loaded = true;
    try {
      inst.addParts(parts, '', 1, inst.definition.orientation);
      inst.object3d.compute(inst.llaLocation); inst.placeParts(); inst.render();
      applyTune();
      [0, 400, 1500, 4000].forEach(function (ms) { setTimeout(function () { try { hideStock(geofs.aircraft.instance); reassert(); } catch (e) {} }, ms); });
      log('cockpit loaded for', inst.aircraftRecord && inst.aircraftRecord.name);
    } catch (e) { log('load failed', e); }
  }
  function isE175(inst) {
    var r = inst.aircraftRecord || {}, id = String(r.id);
    return state.ids.indexOf(id) !== -1 || NAME_RE.test(String(r.name || '')) || NAME_RE.test(String((inst.definition && inst.definition.name) || ''));
  }
  function install() {
    var inst = geofs.aircraft.instance, proto = Object.getPrototypeOf(inst);
    if (proto.__b738cp) return;
    var orig = proto.loadCockpit;
    proto.loadCockpit = function () {
      if (state.url && isE175(this)) return loadOurs(this);
      return orig.apply(this, arguments);
    };
    proto.__b738cp = true;
    log('loader installed');
  }

  // ---------- menu ----------
  function ui() {
    var css = 'position:fixed;z-index:99999;font:12px sans-serif;color:#fff;';
    var btn = document.createElement('button');
    btn.textContent = '738'; btn.style.cssText = css + 'top:8px;left:8px;padding:4px 8px;background:#124;border:1px solid #6af;border-radius:4px;cursor:pointer';
    var box = document.createElement('div');
    box.style.cssText = css + 'top:36px;left:8px;width:250px;padding:8px;background:rgba(10,20,40,.93);border:1px solid #6af;border-radius:6px;display:none';
    var status = document.createElement('div'); status.style.margin = '4px 0';
    var file = document.createElement('input'); file.type = 'file'; file.accept = '.glb';
    file.onchange = function () { var f = file.files[0]; if (!f) return; saveBlob(f).then(function () { useBlob(f); status.textContent = 'Model loaded (' + (f.size / 1048576).toFixed(1) + ' MB). Press Reload aircraft.'; }); };
    function b(t, fn) { var x = document.createElement('button'); x.textContent = t; x.style.cssText = 'margin:3px 3px 0 0;padding:3px 6px'; x.onclick = fn; return x; }
    box.appendChild(document.createTextNode('1. Choose b738_cockpit_geofs.glb once:')); box.appendChild(file); box.appendChild(status);
    box.appendChild(b('Use for this aircraft', function () { var id = String(geofs.aircraft.instance.aircraftRecord.id); if (state.ids.indexOf(id) === -1) state.ids.push(id); lsSet('ids', state.ids); status.textContent = 'Aircraft id ' + id + ' saved.'; }));
    box.appendChild(b('Reload aircraft', function () { var i = geofs.aircraft.instance; i._b738Loaded = false; i.change(i.id, null, true); }));
    box.appendChild(b('Show outside', function () { state.showOutside = !state.showOutside; }));
    var grid = document.createElement('div'); grid.style.marginTop = '6px';
    ['scale', 'ex', 'ey', 'ez', 'dx', 'dy', 'dz', 'rx', 'ry', 'rz'].forEach(function (k) {
      var row = document.createElement('div'); row.textContent = k + ' ';
      var inp = document.createElement('input'); inp.type = 'number'; inp.step = (k === 'scale' ? '0.05' : /^r/.test(k) ? '5' : '0.02'); inp.value = state.tune[k]; inp.style.width = '80px';
      inp.oninput = function () { var v = parseFloat(inp.value); if (!isNaN(v)) { state.tune[k] = v; try { applyTune(); } catch (e) {} } };
      row.appendChild(inp); grid.appendChild(row);
    });
    box.appendChild(grid);
    box.appendChild(b('Reset placement', function () { state.tune = Object.assign({}, DEFAULT_TUNE); lsSet('tune', state.tune); try { applyTune(); } catch (e) {} }));
    btn.onclick = function () { box.style.display = box.style.display === 'none' ? 'block' : 'none'; };
    document.body.appendChild(btn); document.body.appendChild(box);
    status.textContent = state.url ? 'Model ready.' : 'No model yet.';
  }

  var t = setInterval(function () {
    if (!(window.geofs && geofs.aircraft && geofs.aircraft.instance && geofs.aircraft.instance.definition && document.body)) return;
    clearInterval(t);
    try { install(); } catch (e) { log('install failed', e); }
    ui();
    loadBlob().then(function (blob) {
      if (blob && !state.url) useBlob(blob);
      var i = geofs.aircraft.instance;
      if (state.url && isE175(i) && !i._b738Loaded) { try { i.change(i.id, null, true); } catch (e) {} }
    });
    setInterval(function () { try { reassert(); } catch (e) {} }, 500);
  }, 800);
})();
