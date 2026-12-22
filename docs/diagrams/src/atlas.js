/* The Atlas engine. Facts come only from window.ATLAS (built from model/); this file draws them. */
(() => {
"use strict";
const D = window.ATLAS;
const W = 1600, H = 900, GX = 220, GY = 260;
const NS = "http://www.w3.org/2000/svg";
const $ = (s, p = document) => p.querySelector(s);
const E = (t, a = {}, p) => {
  const n = document.createElementNS(NS, t);
  for (const k in a) if (a[k] !== undefined && a[k] !== null) n.setAttribute(k, a[k]);
  if (p) p.appendChild(n);
  return n;
};
const T = (p, x, y, text, cls, extra = {}) => { const n = E("text", { x, y, class: cls, ...extra }, p); n.textContent = text; return n; };
const H5 = (t, a = {}, p) => { const n = document.createElement(t); for (const k in a) n.setAttribute(k, a[k]); if (p) p.appendChild(n); return n; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const S = {
  mode: "cover", plate: null, sel: null, lens: "none", depth: "engineer", motion: !reduced.matches,
  stack: [], story: null, step: 0, auto: null, trace: null, down: null, sound: false,
  cam: { x: 0, y: 0, w: 1600 },
};

/* ---------------------------------------------------------------- text fitting */
const mctx = document.createElement("canvas").getContext("2d");
function wrap(text, width, font, max = 3) {
  mctx.font = font;
  const words = String(text).split(" "), lines = [""];
  for (const w of words) {
    const t = lines[lines.length - 1] ? lines[lines.length - 1] + " " + w : w;
    if (mctx.measureText(t).width <= width || !lines[lines.length - 1]) lines[lines.length - 1] = t;
    else lines.push(w);
  }
  if (lines.length > max) { lines.length = max; lines[max - 1] += " …"; }
  return lines;
}
const F_NAME = '600 21px "Hanken Grotesk"', F_SUB = '400 16px "Hanken Grotesk"', F_CODE = '400 16px "IBM Plex Mono"';
const F_CELL = '400 18px "Hanken Grotesk"';

/* ---------------------------------------------------------------- icons (one engraved family) */
const ICONS = {
  person: "M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c1-5 4-7 8-7s7 2 8 7",
  program: "M3 4h18v13H3zM8 21h8M12 17v4M7 8l3 2.5L7 13M12.5 13H17",
  agent: "M4 18c0-6 3.5-11 8-11s8 5 8 11zM2 21h20M12 7V4M9 3h6",
  service: "M4 4h16v6H4zM4 14h16v6H4zM7 7h.5M7 17h.5",
  store: "M4 5h16M4 5v14h16V5M4 10h16M4 14.5h16",
  external: "M9 4H4v16h16v-5M13 4h7v7M20 4l-9 9",
  file: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7",
  phone: "M7 2h10v20H7zM11 18h2",
  clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2",
  key: "M8 15a4 4 0 110-8 4 4 0 010 8zM11.5 9.5L21 9.5M18 9.5v4M21 9.5v3",
  lock: "M6 11h12v10H6zM8 11V8a4 4 0 018 0v3",
  screen: "M3 4h18v14H3zM3 8h18M8 21h8",
  module: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
};
const KIND_ICON = { person: "person", program: "program", agent: "agent", service: "service", store: "store",
  external: "external", file: "file", queue: "store", job: "clock", screen: "screen", module: "module", device: "phone", gate: "lock", code: "key" };

/* ---------------------------------------------------------------- element helpers */
const el = id => D.elements[id];
const nameOf = e => (S.depth === "plain" ? e.plain_name || e.name : e.name);
const subOf = e => (S.depth === "plain" ? e.plain : e.sub);

/* ---------------------------------------------------------------- node drawing */
function drawNode(g, spec, plate, i) {
  const [id, x, y, w, h, o = {}] = spec;
  const e = el(id) || { name: id, kind: "module", status: "built" };
  const n = E("g", { class: `node k-${e.kind} s-${e.status || "built"}`, "data-id": id, tabindex: 0, role: "button",
    "aria-label": `${e.name}, ${e.kind}, ${e.status || "built"}. ${e.plain || ""}`, style: `--i:${i};--half:${w + h} 0` }, g);
  if (o.hid) n.dataset.hid = o.hid;
  const inner = E("g", {}, n);
  const dec = e.kind === "decision" || o.shape === "decision";
  const person = e.kind === "person" && h >= 150;
  const outline = (pad, cls) => dec
    ? E("path", { d: `M${x + w / 2},${y - pad}L${x + w + pad},${y + h / 2}L${x + w / 2},${y + h + pad}L${x - pad},${y + h / 2}Z`, class: cls }, inner)
    : E("rect", { x: x - pad, y: y - pad, width: w + 2 * pad, height: h + 2 * pad, rx: 3, class: cls }, inner);
  outline(5, "halo"); outline(10, "halo halo2");
  if (e.kind === "store" || e.kind === "queue") for (const k of [8, 4]) E("rect", { x: x + k, y: y - k, width: w, height: h, rx: 3, class: "shape" }, inner);
  outline(0, "shape");
  if (e.status === "partial") E("path", { d: `M${x},${y + h}V${y}H${x + w}`, class: "rule" }, inner);
  if (e.kind === "external") E("rect", { x: x + 6, y: y + 6, width: w - 12, height: h - 12, rx: 2, class: "inner" }, inner);
  if (e.kind === "queue") for (let k = 1; k < 5; k++) E("path", { d: `M${x + w - k * 14},${y + h - 16}v10`, class: "inner" }, inner);
  E("rect", { x, y: y + h - 4, width: w, height: 4, class: "lensbar" }, inner);

  if (e.rows && !o.norows) {
    T(inner, x + 16, y + 32, nameOf(e), "nm");
    E("path", { d: `M${x},${y + 46}H${x + w}`, class: "hair" }, inner);
    const rows = S.depth === "plain" ? e.plain_rows || e.rows : e.rows;
    rows.forEach((r, k) => T(inner, x + 16, y + 74 + k * 27, r, `row fine${/\bPK\b/.test(r) ? " key" : ""}`));
    return n;
  }
  const icon = o.icon === false || dec || w < 170 || o.shape === "state" ? null : ICONS[e.icon || KIND_ICON[e.kind]];
  if (icon && !person) E("path", { d: icon, class: "icon fine", transform: `translate(${x + 14},${y + 14})` }, inner);
  const tw = w - (dec ? w * 0.34 : icon ? 72 : 24);
  const nl = wrap(nameOf(e), tw, F_NAME, 2);
  const code = S.depth !== "plain" && e.code;
  const sub = subOf(e) && h > 62 && !o.nosub ? wrap(subOf(e), tw, code ? F_CODE : F_SUB, Math.max(1, Math.min(3, Math.floor((h - 34 - nl.length * 24) / 20)))) : [];
  const tag = h >= 80 && e.status && e.status !== "built" ? e.status.toUpperCase() : null;
  while (sub.length && nl.length * 25 + sub.length * 20 + (tag ? 20 : 0) > h - 12) sub.pop();
  const total = nl.length * 25 + sub.length * 20 + (tag ? 20 : 0);
  const cx = x + w / 2 + (icon && !person ? 20 : 0);
  let ty = y + h / 2 - total / 2 + 19;
  if (person) {
    E("circle", { cx: x + w / 2, cy: y + 42, r: 28, class: "inner" }, inner);
    E("path", { d: ICONS.person, class: "icon", transform: `translate(${x + w / 2 - 18},${y + 24}) scale(1.5)` }, inner);
    ty = y + 96;
  }
  const mid = { "text-anchor": "middle" };
  for (const l of nl) { T(inner, cx, ty, l, "nm", mid); ty += 25; }
  for (const l of sub) { T(inner, cx, ty - 3, l, `sb fine${code ? " code" : ""}`, mid); ty += 20; }
  if (tag) T(inner, cx, ty, tag, "tag", mid);
  return n;
}

/* ---------------------------------------------------------------- routes */
const rectOf = (plate, id) => { const s = plate.nodes.find(n => n[0] === id); return s && { x: s[1], y: s[2], w: s[3], h: s[4] }; };
function anchor(r, spec) {
  const side = spec[0], f = spec.length > 1 ? parseFloat(spec.slice(1)) : 0.5;
  if (side === "l") return [r.x, r.y + r.h * f, "h"];
  if (side === "r") return [r.x + r.w, r.y + r.h * f, "h"];
  if (side === "t") return [r.x + r.w * f, r.y, "v"];
  return [r.x + r.w * f, r.y + r.h, "v"];
}
function points(plate, rel, sides, o) {
  const a = rectOf(plate, o.from || rel.from), b = rectOf(plate, o.to || rel.to);
  if (!a || !b) throw new Error(`plate ${plate.id}: edge ${rel.from}->${rel.to} has an endpoint not on the plate`);
  const [sa, sb] = sides.split(">");
  const [x1, y1, d1] = anchor(a, sa), [x2, y2, d2] = anchor(b, sb);
  if (o.via) return [[x1, y1], ...o.via, [x2, y2]];
  if (d1 === "h" && d2 === "h") { const m = o.m ?? (sa[0] === sb[0] ? (sa[0] === "r" ? Math.max(x1, x2) + 50 : Math.min(x1, x2) - 50) : (x1 + x2) / 2); return [[x1, y1], [m, y1], [m, y2], [x2, y2]]; }
  if (d1 === "v" && d2 === "v") { const m = o.m ?? (sa[0] === sb[0] ? (sa[0] === "b" ? Math.max(y1, y2) + 50 : Math.min(y1, y2) - 50) : (y1 + y2) / 2); return [[x1, y1], [x1, m], [x2, m], [x2, y2]]; }
  return d1 === "h" ? [[x1, y1], [x2, y1], [x2, y2]] : [[x1, y1], [x1, y2], [x2, y2]];
}
function pathD(pts) {
  const p = pts.filter((q, i) => !i || Math.abs(q[0] - pts[i - 1][0]) + Math.abs(q[1] - pts[i - 1][1]) > 0.5);
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], [cx, cy] = p[i + 1];
    const r1 = Math.min(8, Math.hypot(bx - ax, by - ay) / 2), r2 = Math.min(8, Math.hypot(cx - bx, cy - by) / 2);
    const u = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    const [ux, uy] = u(bx - ax, by - ay), [vx, vy] = u(cx - bx, cy - by);
    d += `L${bx - ux * r1},${by - uy * r1}Q${bx},${by} ${bx + vx * r2},${by + vy * r2}`;
  }
  const l = p[p.length - 1];
  return d + `L${l[0]},${l[1]}`;
}
function arrow(g, a, b) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const q = (dx, dy) => [b[0] - dx * Math.cos(t) + dy * Math.sin(t), b[1] - dx * Math.sin(t) - dy * Math.cos(t)];
  const [p, r] = [q(11, 5), q(11, -5)];
  E("path", { d: `M${b[0]},${b[1]}L${p[0]},${p[1]}L${r[0]},${r[1]}Z`, class: "hd" }, g);
}
function labelLines(text) { return String(text).split("|"); }
function drawEdge(g, plate, spec, i) {
  const [rid, sides, o = {}] = spec;
  const rel = D.relations[rid];
  if (!rel) throw new Error(`plate ${plate.id}: unknown relation ${rid}`);
  const pts = points(plate, rel, sides, o).filter((q, i, a) => !i || q[0] !== a[i - 1][0] || q[1] !== a[i - 1][1])
    .filter((q, i, a) => !i || i === a.length - 1 || !((a[i - 1][0] === q[0] && q[0] === a[i + 1][0]) || (a[i - 1][1] === q[1] && q[1] === a[i + 1][1])));
  const mode = o.mode || rel.mode || "request";
  const eg = E("g", { class: `edge m-${mode}`, "data-id": rid, "data-from": rel.from, "data-to": rel.to, style: `--i:${i}` }, g);
  if (o.hid) eg.dataset.hid = o.hid;
  E("path", { d: pathD(pts), class: "r", pathLength: ["response", "event", "error"].includes(mode) ? undefined : 1 }, eg);
  arrow(eg, pts[pts.length - 2], pts[pts.length - 1]);
  let best = 0, len = -1;
  for (let k = 0; k < pts.length - 1; k++) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); if (l > len) { len = l; best = k; } }
  const [a, b] = [pts[best], pts[best + 1]];
  if (mode === "error") { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; E("path", { d: `M${mx - 7},${my - 7}l14,14M${mx + 7},${my - 7}l-14,14`, class: "x" }, eg); }
  const text = o.label ?? (S.depth === "plain" ? rel.plain || rel.carries : rel.carries + (rel.protocol ? `|${rel.protocol}` : ""));
  if (text) {
    const lines = labelLines(text);
    const vertical = Math.abs(a[0] - b[0]) < 1;
    let [lx, ly, anchorAt] = vertical
      ? [a[0] + 12, (a[1] + b[1]) / 2 - (lines.length - 1) * 12 + 6, "start"]
      : [(a[0] + b[0]) / 2, a[1] - 11 - (lines.length - 1) * 24, "middle"];
    if (o.l) [lx, ly, anchorAt] = [o.l[0], o.l[1], o.l[2] || "middle"];
    lines.forEach((t, k) => T(eg, lx, ly + k * 24, t, "lbl", { "text-anchor": anchorAt }));
  }
  if (o.n !== undefined) {
    const num = E("g", { class: "num" }, eg);
    const at = o.na || [pts[0][0] + Math.sign(pts[1][0] - pts[0][0]) * 24, pts[0][1] + Math.sign(pts[1][1] - pts[0][1]) * 24];
    E("circle", { cx: at[0], cy: at[1], r: 13 }, num);
    T(num, at[0], at[1] + 5.5, o.n, "");
  }
  return eg;
}

/* ---------------------------------------------------------------- panels: phone, terminal, receipt */
function drawPanel(g, p) {
  const pg = E("g", { class: "panel", "data-id": p.id }, g);
  E("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: p.type === "phone" ? 26 : 4, class: "device" }, pg);
  T(pg, p.x + 22, p.y + 36, p.title, "head");
  E("path", { d: `M${p.x},${p.y + 54}H${p.x + p.w}`, class: "hair" }, pg);
  let y = p.y + 70;
  const mono = p.type === "terminal";
  for (const line of p.lines) {
    const lg = E("g", { class: "line-g" }, pg);
    if (line.id) lg.dataset.hid = line.id;
    const me = line.who === "You";
    const bw = p.w - 56, bx = p.x + (me ? 40 : 16);
    const texts = String(line.text).split("|").flatMap(t => wrap(t, bw - 30, mono ? F_CODE : F_CELL, 4));
    const bh = texts.length * 24 + (line.who ? 36 : 16);
    E("rect", { x: bx, y, width: bw, height: bh, rx: 4, class: `bubble${me ? " me" : ""}${line.wait ? " wait" : ""}` }, lg);
    let ty = y + 24;
    if (line.who) { T(lg, bx + 14, ty, line.who, "who"); ty += 24; }
    for (const t of texts) { T(lg, bx + 14, ty, t, `msg${mono ? " mono" : ""}`); ty += 24; }
    y += bh + 12;
  }
}

/* ---------------------------------------------------------------- plate types */
const R = {};
R.graph = (g, p) => {
  for (const z of p.zones || []) {
    const zg = E("g", { class: `zone ${z.kind || ""}` }, g);
    if (z.hid) zg.dataset.hid = z.hid;
    E("rect", { x: z.x, y: z.y, width: z.w, height: z.h, rx: 4 }, zg);
    T(zg, z.x + 16, z.y + 28, z.label.toUpperCase(), "");
  }
  const edges = E("g", {}, g), nodes = E("g", {}, g);
  (p.nodes || []).forEach((n, i) => drawNode(nodes, n, p, i));
  (p.edges || []).forEach((e, i) => drawEdge(edges, p, e, i));
  for (const panel of p.panels || []) drawPanel(g, panel);
  for (const t of p.notes || []) T(g, t[0], t[1], t[2], "pq", { "text-anchor": t[3] || "start" });
};

R.seq = (g, p) => {
  const f = D.flows[p.flow];
  const n = f.participants.length, left = 60, span = 1480 / n;
  const X = id => left + span * f.participants.indexOf(id) + span / 2;
  const top = 185, rows = f.steps.length, dy = Math.min(62, 570 / Math.max(rows - 1, 1));
  const bottom = top + 100 + (rows - 1) * dy + 24;
  f.participants.forEach((id, i) => {
    E("path", { d: `M${X(id)},${top + 58}V${bottom}`, class: "life" }, g);
    drawNode(g, [id, X(id) - Math.min(span - 24, 250) / 2, top - 8, Math.min(span - 24, 250), 66, { icon: false, nosub: true, norows: true }], p, i);
  });
  const eg = E("g", {}, g);
  f.steps.forEach((s, i) => {
    const y = top + 100 + i * dy;
    const x1 = X(s.from), x2 = X(s.to), self = s.from === s.to;
    const mode = s.type || "request";
    const gg = E("g", { class: `edge m-${mode}`, "data-id": `${f.id}.${i}`, "data-from": s.from, "data-to": s.to, style: `--i:${i}` }, eg);
    const pts = self ? [[x1, y - 14], [x1 + 46, y - 14], [x1 + 46, y + 10], [x1 + 4, y + 10]] : [[x1, y], [x2 + (x2 > x1 ? -3 : 3), y]];
    E("path", { d: pathD(pts), class: "r" }, gg);
    arrow(gg, pts[pts.length - 2], pts[pts.length - 1]);
    if (mode === "error") E("path", { d: `M${(x1 + x2) / 2 - 7},${y - 7}l14,14m0,-14l-14,14`, class: "x" }, gg);
    const text = `${i + 1}  ${S.depth === "plain" ? s.plain || s.label : s.label}`;
    mctx.font = '500 18px "Hanken Grotesk"';
    const tw = mctx.measureText(text).width;
    let tx = self ? x1 + 58 : (x1 + x2) / 2, anchorAt = self ? "start" : "middle";
    if (self && tx + tw > 1590) { tx = x1 - 14; anchorAt = "end"; }
    if (!self) tx = clamp(tx, tw / 2 + 12, 1588 - tw / 2);
    T(gg, tx, self ? y + 4 : y - 9, text, "lbl", { "text-anchor": anchorAt });
  });
  for (const fr of f.frames || []) {
    const y1 = top + 100 + fr.from * dy - 38, y2 = top + 100 + fr.to * dy + 16;
    E("rect", { x: 30, y: y1, width: 1540, height: y2 - y1, rx: 3, class: "frame" }, g);
    T(g, 40, y1 + 18, fr.label.toUpperCase(), "frame-t");
  }
  for (const panel of p.panels || []) drawPanel(g, panel);
  for (const t of p.notes || []) T(g, t[0], t[1], t[2], "pq", { "text-anchor": t[3] || "start" });
};

R.matrix = (g, p) => {
  const t = D.tables[p.table];
  const x0 = 60, y0 = 190, total = 1480;
  const widths = t.widths || [360, ...t.cols.slice(1).map(() => (total - 360) / (t.cols.length - 1))];
  const lines = t.rows.map(r => r.map((c, i) => typeof c === "string" && !/^[●○▲✕–]$/.test(c) ? wrap(c, widths[i] - 24, (t.mono || []).includes(i) && S.depth !== "plain" ? F_CODE.replace("16px", "17px") : F_CELL, 3) : [c]));
  const heights = lines.map(r => Math.max(...r.map(c => c.length)) * 23 + 14);
  const spare = clamp((600 - heights.reduce((a, b) => a + b, 0)) / heights.length, 0, 24);
  heights.forEach((h, i) => (heights[i] = h + spare));
  let x = x0;
  t.cols.forEach((c, i) => { T(g, x + 10, y0, c.toUpperCase(), "head"); x += widths[i]; });
  let y = y0 + 16;
  E("path", { d: `M${x0},${y}H${x0 + total}`, class: "hair" }, g);
  lines.forEach((row, ri) => {
    const rg = E("g", { class: "node mrow", "data-id": (t.ids && t.ids[ri]) || "", "data-row": ri }, g);
    E("rect", { x: x0, y: y + 1, width: total, height: heights[ri] - 2, class: "shape", style: "stroke:none;fill:transparent" }, rg);
    let cx = x0;
    row.forEach((cell, i) => {
      const mark = cell.length === 1 && /^[●○▲✕–]$/.test(cell[0]);
      if (mark) {
        const mx = cx + 24, my = y + heights[ri] / 2;
        const c = cell[0];
        if (c === "●") E("circle", { cx: mx, cy: my, r: 7, class: "mark" }, rg);
        else if (c === "○") E("circle", { cx: mx, cy: my, r: 7, class: "mark o" }, rg);
        else if (c === "▲") E("path", { d: `M${mx},${my - 8}l9,16h-18z`, class: "mark warn" }, rg);
        else if (c === "✕") E("path", { d: `M${mx - 7},${my - 7}l14,14m0,-14l-14,14`, class: "mark bad" }, rg);
        else T(rg, mx - 6, my + 6, "–", "cell");
      } else cell.forEach((l, k) => T(rg, cx + 10, y + 26 + spare / 2 + k * 23, l, `cell${(t.mono || []).includes(i) && S.depth !== "plain" ? " mono" : ""}`));
      cx += widths[i];
    });
    y += heights[ri];
    E("path", { d: `M${x0},${y}H${x0 + total}`, class: "hair" }, g);
  });
  if (y > 850) g.dataset.overflow = y;
};

R.heat = (g, p) => {
  const x0 = 140, y0 = 180, cw = 460, ch = 200;
  const lv = ["Low", "Medium", "High"];
  lv.forEach((l, i) => {
    T(g, x0 + i * cw + cw / 2, y0 + 3 * ch + 34, `${l.toUpperCase()} IMPACT`, "head", { "text-anchor": "middle" });
    T(g, x0 - 20, y0 + (2 - i) * ch + ch / 2, l.toUpperCase(), "head", { "text-anchor": "end" });
  });
  T(g, 20, y0 - 8, "LIKELIHOOD ↑", "head");
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    E("rect", { x: x0 + i * cw, y: y0 + (2 - j) * ch, width: cw, height: ch, class: "hair" }, g);
    const items = p.items.filter(q => q[1] === i && q[2] === j);
    items.forEach((q, k) => drawNode(g, [q[0], x0 + i * cw + 14, y0 + (2 - j) * ch + 10 + k * 47, cw - 28, 40, { icon: false, nosub: true }], p, k));
  }
};

R.bars = (g, p) => {
  const rows = D.generated[p.data].slice(0, p.top || 18);
  const max = Math.max(...rows.map(r => r[1]));
  rows.forEach(([name, v, v2], i) => {
    const y = 180 + i * 37;
    T(g, 470, y + 18, name, "cell mono", { "text-anchor": "end" });
    E("rect", { x: 490, y: y + 3, width: (v / max) * 800, height: 20, class: `bar${v2 ? "" : " hi"}` }, g);
    T(g, 500 + (v / max) * 800, y + 19, `${v} lines${v2 !== undefined ? ` · ${v2 ? v2 + (v2 > 1 ? " test files import it" : " test file imports it") : "no test imports it"}` : ""}`, "cell");
  });
};

R.time = (g, p) => {
  const commits = D.generated.commits, files = D.generated.born;
  const t0 = commits[0][0], t1 = commits[commits.length - 1][0];
  const X = t => 80 + ((t - t0) / (t1 - t0 || 1)) * 1440;
  E("path", { d: "M80,300H1520", class: "hair" }, g);
  commits.forEach(([t, author]) => E("path", { d: `M${X(t)},${author === 0 ? 270 : 300}v30`, class: "hair", style: "stroke:var(--line);stroke-width:2" }, g));
  T(g, 80, 250, D.generated.authors[0], "head");
  T(g, 80, 362, D.generated.authors[1] || "", "head");
  for (let h = 0; t0 + h * 3600 <= t1; h += 1) { const t = t0 + h * 3600; if (t <= t1) T(g, X(t), 405, `+${h} h`, "head", { "text-anchor": "middle" }); }
  const cols = {};
  files.forEach(([t, name]) => {
    const c = Math.min(5, Math.floor((X(t) - 80) / 240));
    cols[c] = (cols[c] || 0) + 1;
    const k = cols[c];
    if (k <= 15) { const tx = T(g, 80 + c * 244, 450 + k * 27, name, "row line-g"); tx.dataset.hid = `born${c}`; }
  });
  Object.keys(cols).forEach(c => cols[c] > 15 && T(g, 80 + c * 244, 450 + 16 * 27, `+ ${cols[c] - 15} more`, "row"));
};

/* ---------------------------------------------------------------- world */
const svg = $("#stage");
const world = E("g", { id: "world" }, svg);
const plates = {};
const cols = D.districts.map(d => D.plates.filter(p => p.district === d.id));
let WW = 0, WH = 0;
D.districts.forEach((d, ci) => {
  cols[ci].forEach((p, ri) => {
    const perCol = 3, c = Math.floor(ri / perCol), r = ri % perCol;
    p.ox = WW + c * (W + GX); p.oy = r * (H + GY);
    WH = Math.max(WH, p.oy + H);
  });
  d.ox = WW; d.w = Math.max(1, Math.ceil(cols[ci].length / 3)) * (W + GX) - GX;
  WW += d.w + GX * 3;
});
WW -= GX * 3;

/* Arrange districts in two bands so the whole world reads at 16:9. */
(() => {
  let x = 0, y = 0, rowH = 0;
  const limit = Math.ceil(Math.sqrt(D.districts.reduce((s, d) => s + (d.w + GX * 3) * (3 * (H + GY) + 420), 0) * 1.7));
  D.districts.forEach((d, ci) => {
    if (x && x + d.w > limit) { x = 0; y += rowH + 640; rowH = 0; }
    const dx = x - d.ox;
    cols[ci].forEach(p => { p.ox += dx; p.oy += y; rowH = Math.max(rowH, p.oy - y + H); });
    d.ox = x; d.oy = y; x += d.w + GX * 3;
  });
  WW = Math.max(...D.plates.map(p => p.ox + W)); WH = Math.max(...D.plates.map(p => p.oy + H));
})();

D.districts.forEach(d => T(world, d.ox, d.oy - 90, d.name, "district"));

function legendOf(p, g) {
  const lg = E("g", { class: "legend fine" }, g);
  const modes = new Set([...g.querySelectorAll(".edge")].map(e => [...e.classList].find(c => c.startsWith("m-")).slice(2)));
  const names = { request: "request", response: "reply", event: "event", write: "write", data: "data", error: "failure", wait: "waits for you" };
  const dash = { response: "14 7", event: "2 6", error: "9 5" };
  let x = 60;
  for (const m of Object.keys(names).filter(k => modes.has(k))) {
    E("path", { d: `M${x},872h42`, class: `m-${m}`, style: "stroke:var(--pig);stroke-width:2.5", "stroke-dasharray": dash[m] }, lg);
    const t = T(lg, x + 52, 878, names[m], "");
    x += 80 + names[m].length * 8.5 + 20;
  }
  const st = new Set([...g.querySelectorAll(".node[data-id]")].map(n => el(n.dataset.id)?.status).filter(s => s && s !== "built"));
  for (const s of st) { E("rect", { x, y: 862, width: 34, height: 18, class: "hair", "stroke-dasharray": s === "proposed" ? "2 4" : s === "planned" ? "8 5" : "34 18", style: "stroke:var(--text)" }, lg); T(lg, x + 44, 878, s, ""); x += 150; }
  if (p.legend) T(lg, 1540, 878, p.legend, "", { "text-anchor": "end" });
}

function renderPlate(p, idx) {
  if (p.g) p.g.remove();
  const g = E("g", { class: "plate", transform: `translate(${p.ox},${p.oy})`, "data-plate": p.id }, world);
  p.g = g;
  E("rect", { x: 0, y: 0, width: W, height: H, class: "plate-bg" }, g);
  const head = E("g", { class: "detail" }, g);
  T(head, 60, 54, `PLATE ${String(idx + 1).padStart(2, "0")} · ${p.scope.toUpperCase()}`, "pno");
  T(head, 60, 108, p.title, "ptitle");
  T(head, 60, 142, p.question, "pq fine");
  const stale = D.meta.stale[p.id];
  if (stale) T(head, 1540, 54, `Evidence changed since verified: ${stale} item${stale > 1 ? "s" : ""}`, "stale", { "text-anchor": "end" });
  const body = E("g", { class: "detail body" }, g);
  R[p.type](body, p);
  legendOf(p, g);
  wrap(p.short || p.title, 1500, '500 170px "Cormorant Garamond"', 3).forEach((l, i, a) =>
    T(g, W / 2, H / 2 - (a.length - 1) * 90 + i * 180 + 50, l, "farname", { "text-anchor": "middle" }));
}
const byId = Object.fromEntries(D.plates.map(p => [p.id, p]));

/* ---------------------------------------------------------------- camera: van Wijk & Nuij */
function interpZoom(a, b) {
  const rho = 1.4, rho2 = 2, rho4 = 4;
  const [ux0, uy0, w0] = [a.x, a.y, a.w], [ux1, uy1, w1] = [b.x, b.y, b.w];
  const dx = ux1 - ux0, dy = uy1 - uy0, d2 = dx * dx + dy * dy;
  let i, S_;
  if (d2 < 1e-6) {
    S_ = Math.log(w1 / w0) / rho;
    i = t => ({ x: ux0 + t * dx, y: uy0 + t * dy, w: w0 * Math.exp(rho * t * S_) });
  } else {
    const d1 = Math.sqrt(d2);
    const b0 = (w1 * w1 - w0 * w0 + rho4 * d2) / (2 * w0 * rho2 * d1);
    const b1 = (w1 * w1 - w0 * w0 - rho4 * d2) / (2 * w1 * rho2 * d1);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    S_ = (r1 - r0) / rho;
    i = t => {
      const s = t * S_, coshr0 = Math.cosh(r0), u = (w0 / (rho2 * d1)) * (coshr0 * Math.tanh(rho * s + r0) - Math.sinh(r0));
      return { x: ux0 + u * dx, y: uy0 + u * dy, w: (w0 * coshr0) / Math.cosh(rho * s + r0) };
    };
  }
  i.len = Math.abs(S_);
  return i;
}
const bez = (x1, y1, x2, y2) => t => {
  let u = t;
  for (let k = 0; k < 6; k++) {
    const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 - t;
    const d = 3 * (1 - u) ** 2 * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
    u -= x / (d || 1);
  }
  return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3;
};
const camEase = bez(0.65, 0, 0.35, 1);
let flight = null;
const vw = () => innerWidth, vh = () => innerHeight;
function applyCam() {
  const k = vw() / S.cam.w;
  world.setAttribute("transform", `translate(${vw() / 2 - S.cam.x * k},${vh() / 2 - S.cam.y * k}) scale(${k})`);
  svg.classList.toggle("lod0", k < 0.2);
  svg.classList.toggle("lod1", k >= 0.2 && k < 0.42);
  const hw = S.cam.w / 2, hh = (S.cam.w * vh()) / vw() / 2;
  for (const p of D.plates) p.g.style.display = p.ox > S.cam.x + hw || p.ox + W < S.cam.x - hw || p.oy > S.cam.y + hh || p.oy + H < S.cam.y - hh ? "none" : "";
  const m = $("#vp");
  if (m) { m.setAttribute("x", S.cam.x - hw); m.setAttribute("y", S.cam.y - hh); m.setAttribute("width", hw * 2); m.setAttribute("height", hh * 2); }
}
/* Fit a world rectangle between the chrome: top bar, caption, side folio. */
function fit(r, o = {}) {
  const top = o.top ?? (S.mode === "story" ? 16 : 60), bottom = o.bottom ?? (S.mode === "story" ? captionHeight() : S.plate ? 18 : 40);
  const right = o.right ?? 0, side = o.side ?? 16;
  const aw = vw() - right - side * 2, ah = vh() - top - bottom;
  let k = Math.min(aw / r.w, ah / r.h);
  if (o.min) k = Math.max(k, o.min);
  if (o.max) k = Math.min(k, o.max);
  return { x: r.x + r.w / 2 + right / 2 / k, y: r.y + r.h / 2 - (top - bottom) / 2 / k, w: vw() / k };
}
const captionHeight = () => ($("#caption").offsetHeight || 150) + 6;
function fly(to, o = {}) {
  cancelAnimationFrame(flight);
  if (!S.motion || o.instant) { S.cam = to; applyCam(); o.done?.(); return; }
  const it = interpZoom(S.cam, to);
  const dur = o.dur ?? clamp(it.len * 650, 600, 1400);
  const t0 = performance.now();
  const tick = now => {
    const t = clamp((now - t0) / dur, 0, 1);
    S.cam = it(camEase(t));
    applyCam();
    if (t < 1) flight = requestAnimationFrame(tick); else { S.cam = to; applyCam(); o.done?.(); }
  };
  flight = requestAnimationFrame(tick);
}
const plateRect = p => ({ x: p.ox, y: p.oy, w: W, h: H });
const worldRect = () => ({ x: 0, y: -260, w: WW, h: WH + 260 });

/* ---------------------------------------------------------------- living routes: packets and glint */
let live = { plate: null, items: [], t0: 0 };
const packetLayer = E("g", {}, world);
function shapeFor(type, g) {
  if (type === "response") return E("circle", { r: 8, class: "pk ring" }, g);
  if (type === "write" || type === "data") return E("circle", { r: 8, class: "pk" }, g);
  if (type === "event") return E("path", { d: "M0,-9L9,7H-9Z", class: "pk" }, g);
  if (type === "error") return E("path", { d: "M-7,-7L7,7M7,-7L-7,7", class: "pk cross" }, g);
  return E("path", { d: "M0,-10L10,0L0,10L-10,0Z", class: "pk" }, g);
}
function setPackets(p, list) {
  packetLayer.textContent = "";
  live = { plate: p, items: [], t0: performance.now() };
  if (!p || !S.motion) return;
  packetLayer.setAttribute("transform", `translate(${p.ox},${p.oy})`);
  list.forEach((q, i) => {
    const path = p.g.querySelector(`.edge[data-id="${CSS.escape(q.edge)}"] path.r`);
    if (!path) return;
    const g = E("g", { class: `p-${q.type || "request"}` }, packetLayer);
    const tail = E("path", { class: "tail" }, g), head = E("g", {}, g);
    shapeFor(q.type || "request", head);
    if (q.label) {
      const lg = E("g", { class: "pl" }, head);
      mctx.font = '600 16px "Hanken Grotesk"';
      const w = mctx.measureText(q.label).width + 18;
      E("rect", { x: -w / 2, y: 14, width: w, height: 24, rx: 3 }, lg);
      T(lg, 0, 31, q.label, "", { "text-anchor": "middle" });
    }
    const glint = E("path", { d: path.getAttribute("d"), class: "glint" }, g);
    live.items.push({ path, len: path.getTotalLength(), head, tail, glint, delay: q.delay ?? (q.seq ? i * 1300 : i * 180), seq: q.seq, n: list.length });
  });
}
function tickPackets(now) {
  requestAnimationFrame(tickPackets);
  if (document.hidden || !S.motion) return;
  for (const it of live.items) {
    const period = it.seq ? it.n * 1300 + 900 : 3200;
    const t = ((now - live.t0 - it.delay) % period + period) % period;
    const u = clamp(t / (it.seq ? 1200 : 2000), 0, 1);
    const at = it.len * camEase(u);
    const q = it.path.getPointAtLength(at);
    const show = now - live.t0 >= it.delay && u < 1;
    it.head.style.display = it.tail.style.display = it.glint.style.display = show ? "" : "none";
    if (!show) continue;
    it.head.setAttribute("transform", `translate(${q.x},${q.y})`);
    let d = "";
    for (let k = 0; k <= 8; k++) { const r = it.path.getPointAtLength(Math.max(0, at - 70 + k * 8.75)); d += `${k ? "L" : "M"}${r.x},${r.y}`; }
    it.tail.setAttribute("d", d);
    it.glint.setAttribute("stroke-dashoffset", -(at - 34));
  }
}
requestAnimationFrame(tickPackets);
/* The flows a plate performs when nobody is driving. */
function ambient(p) {
  if (p.type === "seq") return D.flows[p.flow].steps.map((s, i) => ({ edge: `${p.flow}.${i}`, type: s.type || "request", seq: true }));
  return (p.play || []).map(q => ({ edge: q[0], type: D.relations[q[0]].mode || "request", label: q[1], seq: true }));
}

/* ---------------------------------------------------------------- focus, lenses, impact */
function neighbours(p, id) {
  const set = new Set([id]);
  p.g.querySelectorAll(".edge").forEach(e => {
    if (e.dataset.from === id) set.add(e.dataset.to);
    if (e.dataset.to === id) set.add(e.dataset.from);
  });
  return set;
}
function light(p, ids, edgeIds) {
  p.g.querySelectorAll(".node[data-id], .edge").forEach(n => n.classList.remove("dim", "on"));
  if (!ids) return;
  const set = new Set(ids);
  p.g.querySelectorAll(".node[data-id]").forEach(n => { if (n.dataset.id) n.classList.toggle(set.has(n.dataset.id) ? "on" : "dim", true); });
  p.g.querySelectorAll(".edge").forEach(e => {
    const on = edgeIds ? edgeIds.has(e.dataset.id) : set.has(e.dataset.from) && set.has(e.dataset.to);
    e.classList.add(on ? "on" : "dim");
  });
}
const LENSES = {
  status: e => e.status || "built",
  security: e => e.trust, data: e => e.data, ownership: e => e.owner, tests: e => e.tests, failure: e => e.fails, cost: e => e.cost,
};
const LENS_TONE = { built: "var(--response)", partial: "var(--wait)", planned: "var(--event)", proposed: "var(--accent)",
  "your machine": "var(--response)", "Switch server": "var(--event)", "outside service": "var(--write)", "you": "var(--accent)",
  secret: "var(--error)", personal: "var(--write)", internal: "var(--line)", public: "var(--response)",
  Lakshay: "var(--accent)", Yash: "var(--write)", Both: "var(--event)", Third: "var(--line)",
  "no tests": "var(--error)", "tested": "var(--response)", "stops everything": "var(--error)", "degrades": "var(--wait)", "isolated": "var(--response)",
  "model tokens": "var(--write)", "free, self-hosted": "var(--response)" };
function applyLens() {
  for (const p of D.plates) {
    p.g.querySelectorAll(".lens").forEach(n => n.remove());
    p.g.querySelectorAll(".node[data-id]").forEach(n => {
      const e = el(n.dataset.id), bar = n.querySelector(".lensbar");
      n.style.removeProperty("--lens");
      if (!e || !bar || S.lens === "none") return;
      const v = LENSES[S.lens](e);
      if (!v) return;
      n.style.setProperty("--lens", LENS_TONE[v] || (/\d/.test(v) ? "var(--response)" : "var(--line)"));
      const b = bar;
      const t = T(n.firstChild, +b.getAttribute("x") + +b.getAttribute("width") - 6, +(n.querySelector("rect.shape")?.getAttribute("y") ?? b.getAttribute("y") - 60) + 17, v, "lens", { "text-anchor": "end" });
      t.style.paintOrder = "stroke"; t.style.stroke = "var(--surface)"; t.style.strokeWidth = "6px";
    });
  }
}
function downSet(id) {
  const out = new Set([id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [k, e] of Object.entries(D.elements)) if (!out.has(k) && (e.needs || []).some(n => out.has(n))) { out.add(k); grew = true; }
  }
  return out;
}
function setDown(id) {
  S.down = id;
  const set = id ? downSet(id) : new Set();
  for (const p of D.plates) {
    p.g.querySelectorAll(".node[data-id]").forEach(n => { n.classList.toggle("down", n.dataset.id === id); n.classList.toggle("hit", n.dataset.id !== id && set.has(n.dataset.id)); });
    p.g.querySelectorAll(".edge").forEach(e => e.classList.toggle("dim", !!id && (e.dataset.to === id || e.dataset.from === id)));
  }
}

/* ---------------------------------------------------------------- folio */
const platesWith = id => D.plates.filter(p => p.g.querySelector(`[data-id="${CSS.escape(id)}"]`));
function folio(id) {
  const f = $("#folio"), e = el(id);
  S.sel = id;
  if (!e) { f.hidden = true; return; }
  const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const list = a => `<ul>${a.map(x => `<li>${x}</li>`).join("")}</ul>`;
  const links = D.relations ? Object.values(D.relations).filter(r => r.from === id || r.to === id) : [];
  const rels = links.slice(0, 12).map(r => `${esc(el(r.from)?.name || r.from)} → ${esc(el(r.to)?.name || r.to)}<br><small>${esc(r.carries)}${r.protocol ? " · " + esc(r.protocol) : ""}</small>`);
  const risk = (e.risks || []).map(k => `<button data-go="${k}">${esc(el(k)?.name || k)}</button>`);
  f.innerHTML = `<button class="ui x" data-close>Close</button>
    <span class="ui">${esc(e.kind)} · ${esc(e.status || "built")}</span><h2>${esc(nameOf(e))}</h2>
    <p>${esc(S.depth === "plain" ? e.plain || "" : e.does || e.plain || "")}</p>
    ${e.sub && S.depth !== "plain" ? `<h3>Technology</h3><p><code>${esc(e.sub)}</code></p>` : ""}
    ${e.onFailure ? `<h3>When it fails</h3><p>${esc(e.onFailure)}</p>` : ""}
    ${risk.length ? `<h3>Risks</h3>${list(risk)}` : ""}
    ${rels.length ? `<h3>Connections</h3>${list(rels)}` : ""}
    ${e.evidence && S.depth !== "plain" ? `<h3>Evidence</h3>${list(e.evidence.map(v => `<code>${esc(v[0])}${v[1] ? " · " + esc(v[1]) : ""}</code>`))}` : ""}
    <h3>Appears on</h3>${list(platesWith(id).map(p => `<a href="#/p/${p.id}/${id}">${esc(p.title)}</a>`))}
    ${e.needs || downSet(id).size > 1 ? `<h3>Impact</h3><button class="ui" data-down="${id}">${S.down === id ? "Bring it back" : "Take it offline"}</button>` : ""}
    ${S.down === id ? list([...downSet(id)].filter(k => k !== id).map(k => `<b>${esc(el(k).name)}</b><br>${esc(el(k).onFailure || "stops working")}`)) : ""}`;
  f.hidden = false;
}
$("#folio").addEventListener("click", ev => {
  const b = ev.target.closest("button");
  if (!b) return;
  if ("close" in b.dataset) select(null);
  if (b.dataset.down) { setDown(S.down === b.dataset.down ? null : b.dataset.down); folio(b.dataset.down); }
  if (b.dataset.go) goElement(b.dataset.go);
});

/* ---------------------------------------------------------------- navigation */
function crumbs() {
  const p = S.plate && byId[S.plate];
  $("#crumbs").innerHTML = p ? `<a href="#/map" style="color:inherit">Map</a> &nbsp;/&nbsp; ${D.districts.find(d => d.id === p.district).name} &nbsp;/&nbsp; <b>${p.title}</b>` : "<b>The whole map</b> · scroll to zoom, drag to pan";
}
function setHash(h) { if (location.hash !== h) history.pushState(null, "", h); }
function enter(p) {
  D.plates.forEach(q => q.g.classList.remove("entering"));
  if (S.motion) { p.g.getBBox(); p.g.classList.add("entering"); setTimeout(() => p.g.classList.remove("entering"), 1800); }
}
function goMap(o = {}) {
  S.plate = null; S.stack = []; document.body.classList.remove("fitted"); select(null); setPackets(null, []); crumbs();
  if (!o.nohash) setHash("#/map");
  fly(fit(worldRect()), o);
}
function goPlate(id, o = {}) {
  const p = byId[id];
  if (!p) return goMap(o);
  if (S.plate && S.plate !== id && !o.back) S.stack.push(S.plate);
  if (S.plate) light(byId[S.plate], null);
  S.plate = id; crumbs(); document.body.classList.add("fitted");
  if (!o.nohash) setHash(`#/p/${id}`);
  fly(fit(plateRect(p)), { ...o, done: () => { setPackets(p, ambient(p)); o.done?.(); } });
  enter(p);
  select(o.sel || null, { nohash: true });
}
function select(id, o = {}) {
  const p = S.plate && byId[S.plate];
  S.sel = id;
  if (p) p.g.querySelectorAll(".node").forEach(n => n.classList.toggle("sel", !!id && n.dataset.id === id));
  if (p) light(p, id ? [...neighbours(p, id)] : null);
  if (id) folio(id); else $("#folio").hidden = true;
  if (p && !o.nohash) setHash(`#/p/${p.id}${id ? "/" + id : ""}`);
}
function goElement(id) {
  const p = platesWith(id)[0];
  if (p) { goPlate(p.id, { sel: id }); setHash(`#/p/${p.id}/${id}`); }
}
function dive(node, to) {
  const r = node.getBoundingClientRect(), g = $("#ghost");
  const target = fit(plateRect(byId[to])), k = vw() / target.w, p = byId[to];
  const end = { left: vw() / 2 - (target.x - p.ox) * k, top: vh() / 2 - (target.y - p.oy) * k, width: W * k, height: H * k };
  if (S.motion) g.animate([{ left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", opacity: 1 },
    { left: end.left + "px", top: end.top + "px", width: end.width + "px", height: end.height + "px", opacity: 0.2 }],
    { duration: 900, easing: "cubic-bezier(.65,0,.35,1)" });
  goPlate(to);
}
function out() {
  if (S.sel) return select(null);
  const prev = S.stack.pop();
  if (prev) return goPlate(prev, { back: true });
  goMap();
}
function route() {
  const [, kind, a, b] = location.hash.split("/");
  if (kind === "s" && D.stories.some(s => s.id === a)) return startStory(a, +b || 0, true);
  if (S.mode === "story") endStory(true);
  if (!kind) return;
  leaveCover();
  if (kind === "p") goPlate(a, { nohash: true, sel: b || null }); else goMap({ nohash: true });
}
addEventListener("popstate", route);
addEventListener("hashchange", route);

/* ---------------------------------------------------------------- story: state = f(story, step) */
const story = () => D.stories.find(s => s.id === S.story);
function startStory(id, step = 0, fromHash = false) {
  leaveCover(true);
  const fresh = S.story !== id || S.mode !== "story";
  S.mode = "story"; S.story = id; setDown(null); $("#folio").hidden = true; $("#exploded").hidden = true;
  document.body.classList.add("story"); $("#story").hidden = false;
  if (fresh) {
    const n = story().steps.length;
    $("#progress").innerHTML = "<i></i>" + story().steps.map((s, i) => s.chapter ? `<b style="left:${(i / n) * 100}%" title="${s.chapter}"></b>` : "").join("");
  }
  showStep(step, fromHash);
}
function hiddenAt(plate, steps, i) {
  const all = new Set(), shown = new Set();
  steps.forEach((s, k) => { if (s.view === plate) (s.reveal || []).forEach(x => { all.add(x); if (k <= i) shown.add(x); }); });
  return new Set([...all].filter(x => !shown.has(x)));
}
function applyHidden(p, hid) {
  p.g.querySelectorAll("[data-hid],[data-id]").forEach(n => n.classList.toggle("hid", hid.has(n.dataset.hid) || (n.classList.contains("node") && hid.has(n.dataset.id)) || (n.classList.contains("edge") && hid.has(n.dataset.id))));
}
function showStep(i, fromHash) {
  const st = story(), steps = st.steps;
  S.step = clamp(i, 0, steps.length - 1);
  const s = steps[S.step];
  if (!fromHash) history.replaceState(null, "", `#/s/${st.id}/${S.step}`);
  const chapterNo = steps.slice(0, S.step + 1).filter(x => x.chapter).length;
  const chapter = [...steps.slice(0, S.step + 1)].reverse().find(x => x.chapter);
  $("#progress i").style.width = `${((S.step + 1) / steps.length) * 100}%`;
  const card = $("#card");
  card.hidden = !s.chapter;
  if (s.chapter) {
    card.innerHTML = `${planSVG("small")}<span>Chapter ${chapterNo} · ${s.chapter}</span><h2>${s.caption}</h2>`;
  }
  D.plates.forEach(p => { if (p.g.dataset.touched) { light(p, null); applyHidden(p, new Set()); delete p.g.dataset.touched; } });
  $("#caption span").textContent = `${st.name} · ${chapter ? chapter.chapter : ""} · ${S.step + 1} of ${steps.length}`;
  $("#caption p").textContent = s.chapter ? "" : s.caption;
  $("#caption p").style.animation = "none"; $("#caption p").offsetWidth; $("#caption p").style.animation = "";
  updateSpeaker();
  setDown(s.down || null);
  if (s.exploded) { S.plate = s.view; S.cam = fit(plateRect(byId[s.view])); applyCam(); if ($("#exploded").hidden) { $("#exploded").hidden = false; spread = 0; animateSpread(1); } setPackets(null, []); return; }
  $("#exploded").hidden = true;
  if (s.chapter) { setPackets(null, []); return; }
  const p = byId[s.view];
  const changed = S.plate !== p.id;
  S.plate = p.id; p.g.dataset.touched = "1";
  applyHidden(p, hiddenAt(p.id, steps, S.step));
  const edges = new Set((s.packets || []).map(q => q.edge).concat(s.edges || []));
  light(p, s.focus && s.focus.length ? s.focus : null, edges.size ? edges : null);
  if (!s.focus?.length && edges.size) p.g.querySelectorAll(".edge").forEach(e => e.classList.add(edges.has(e.dataset.id) ? "on" : "dim"));
  let r = plateRect(p), o = {};
  if (s.zoom && s.focus?.length) {
    const nodes = s.focus.map(id => p.g.querySelector(`.node[data-id="${CSS.escape(id)}"]`)).filter(Boolean);
    const boxes = nodes.map(n => n.querySelector(".shape").getBBox());
    if (boxes.length) {
      const x1 = Math.min(...boxes.map(b => b.x)) - 190, y1 = Math.min(...boxes.map(b => b.y)) - 110;
      const x2 = Math.max(...boxes.map(b => b.x + b.width)) + 190, y2 = Math.max(...boxes.map(b => b.y + b.height)) + 110;
      r = { x: p.ox + x1, y: p.oy + y1, w: x2 - x1, h: y2 - y1 };
      o.max = vw() / 850;
    }
  }
  const run = () => setPackets(p, (s.packets || []).map(q => ({ ...q, seq: s.sequence })));
  fly(fit(r, o), { done: run });
  if (changed) enter(p);
}
function move(d) {
  const n = story().steps.length, next = clamp(S.step + d, 0, n - 1);
  if (next !== S.step) { showStep(next); tone(); }
}
function chapterJump(d) {
  const marks = story().steps.map((s, i) => s.chapter ? i : -1).filter(i => i >= 0);
  const next = d > 0 ? marks.find(i => i > S.step) : [...marks].reverse().find(i => i < S.step);
  showStep(next ?? (d > 0 ? story().steps.length - 1 : 0));
}
function endStory(nohash) {
  clearInterval(S.auto); S.auto = null;
  setDown(null); $("#exploded").hidden = true;
  S.mode = "explore"; document.body.classList.remove("story"); $("#story").hidden = true; $("#speaker").hidden = true;
  D.plates.forEach(p => { light(p, null); applyHidden(p, new Set()); });
  const p = S.plate;
  S.plate = null; S.stack = [];
  if (!nohash) p ? goPlate(p) : goMap();
}
function auto() {
  if (S.auto) { clearInterval(S.auto); S.auto = null; }
  else S.auto = setInterval(() => (S.step >= story().steps.length - 1 ? auto() : move(1)), D.meta.dwell);
  $("#auto").setAttribute("aria-pressed", !!S.auto);
}
function contactSheet() {
  const o = overlay("sheet", `<h2>${story().name}: every step</h2><div class="sheet"></div>`);
  if (!o) return;
  story().steps.forEach((s, i) => {
    const b = H5("button", {}, $(".sheet", o));
    if (s.chapter) b.innerHTML = `${planSVG("small")}<small>${i + 1} · ${s.caption}</small>`;
    else {
      const p = byId[s.view];
      const v = E("svg", { viewBox: `0 0 ${W} ${H}` }, b);
      const c = p.g.cloneNode(true);
      c.removeAttribute("transform"); c.style.display = ""; c.classList.remove("entering");
      c.querySelectorAll(".hid,.dim,.on").forEach(n => n.classList.remove("hid", "dim", "on"));
      const hid = hiddenAt(p.id, story().steps, i);
      c.querySelectorAll("[data-hid],[data-id]").forEach(n => (hid.has(n.dataset.hid) || hid.has(n.dataset.id)) && n.classList.add("hid"));
      if (s.focus) c.querySelectorAll(".node[data-id]").forEach(n => !s.focus.includes(n.dataset.id) && n.classList.add("dim"));
      v.appendChild(c);
      H5("small", {}, b).textContent = `${i + 1} · ${s.caption}`;
    }
    b.onclick = () => { closeOverlays(); showStep(i); };
  });
}
/* speaker view: its own window when the browser allows it, else a panel */
let speakerWin = null, speakerT0 = 0;
function speaker() {
  if (speakerWin && !speakerWin.closed) { speakerWin.close(); speakerWin = null; return; }
  if (!$("#speaker").hidden) { $("#speaker").hidden = true; return; }
  speakerT0 = Date.now();
  speakerWin = window.open("", "atlas-speaker", "width=520,height=620");
  if (!speakerWin) $("#speaker").hidden = false;
  else speakerWin.document.write("<title>Speaker view</title><body style='font:16px/1.5 system-ui;padding:24px;background:#14120f;color:#f1ebdf'></body>");
  updateSpeaker();
}
function updateSpeaker() {
  if (S.mode !== "story") return;
  const st = story(), s = st.steps[S.step], nx = st.steps[S.step + 1];
  const t = speakerT0 ? Math.floor((Date.now() - speakerT0) / 1000) : 0;
  const html = `<p style="font:600 34px monospace">${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}</p><p><small>STEP ${S.step + 1} OF ${st.steps.length}</small></p>
    <p style="font-size:22px">${s.caption}</p><p>${s.notes || ""}</p><p><small>NEXT</small><br>${nx ? nx.caption : "End of story"}</p>`;
  if (speakerWin && !speakerWin.closed) speakerWin.document.body.innerHTML = html;
  else $("#speaker").innerHTML = html;
}
setInterval(() => ((speakerWin && !speakerWin.closed) || !$("#speaker").hidden) && updateSpeaker(), 1000);

/* ---------------------------------------------------------------- overlays: search, stories, help, outline */
function overlay(id, html) {
  const had = $(`#${id}`);
  closeOverlays();
  if (had) return null;
  const o = H5("div", { class: "overlay", id, role: "dialog", "aria-modal": "true" }, document.body);
  o.innerHTML = `<button class="ui x">Close · Esc</button>${html}`;
  $(".x", o).onclick = closeOverlays;
  return o;
}
function closeOverlays() { document.querySelectorAll(".overlay").forEach(o => o.remove()); }
function search() {
  const o = overlay("search", `<input placeholder="Find anything on the map" aria-label="Search"><div id="results"></div>`);
  if (!o) return;
  const input = $("input", o), res = $("#results", o);
  const items = [...D.plates.map(p => ({ t: p.title, k: "plate", go: () => goPlate(p.id) })),
    ...Object.entries(D.elements).filter(([id]) => platesWith(id).length).map(([id, e]) => ({ t: nameOf(e), x: `${e.sub || ""} ${e.plain || ""}`, k: e.kind, go: () => goElement(id) }))];
  let hits = [], at = 0;
  const draw = () => {
    res.innerHTML = "";
    hits.forEach((h, i) => { const b = H5("button", { class: i === at ? "on" : "" }, res); b.append(h.t); H5("small", {}, b).textContent = h.k; b.onclick = () => { closeOverlays(); if (S.mode === "story") endStory(); h.go(); }; });
  };
  input.oninput = () => { const q = input.value.toLowerCase(); hits = items.filter(h => (h.t + " " + (h.x || "")).toLowerCase().includes(q)).sort((a, b) => b.t.toLowerCase().includes(q) - a.t.toLowerCase().includes(q)).slice(0, 12); at = 0; draw(); };
  input.onkeydown = e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { at = clamp(at + (e.key === "ArrowDown" ? 1 : -1), 0, hits.length - 1); draw(); e.preventDefault(); }
    if (e.key === "Enter") res.children[at]?.click();
    if (e.key === "Escape") closeOverlays();
  };
  input.oninput(); input.focus();
}
function stories() {
  const o = overlay("stories", `<h2>Stories</h2><div id="results"></div>`);
  if (!o) return;
  D.stories.forEach(s => { const b = H5("button", {}, $("#results", o)); b.append(s.name); H5("small", {}, b).textContent = `${s.steps.length} steps · ${s.about}`; b.onclick = () => { closeOverlays(); startStory(s.id); }; });
}
function help() {
  const keys = [["→ or Space", "next step"], ["←", "previous step"], ["↑ ↓", "previous or next chapter"], ["Enter", "side branch: open this plate"], ["Esc", "go out"], ["A", "autoplay"], ["R", "replay the step"], ["O", "every step at a glance"], ["S", "speaker view"], ["F", "full screen"], ["M", "motion on or off"], ["T", "light or dark"], ["Cmd or Ctrl + K", "search"], ["?", "this list"]];
  overlay("help", `<h2>Keys</h2><dl id="helpbox">${keys.map(k => `<dt><kbd>${k[0]}</kbd></dt><dd>${k[1]}</dd>`).join("")}</dl>
    <p style="margin-top:24px;color:var(--muted)">Verified against commit ${D.meta.commit} on ${D.meta.date}. ${Object.keys(D.meta.stale).length ? "Some evidence has changed since." : "No evidence has changed since."}</p>`);
}
function outline() {
  const p = S.plate && byId[S.plate];
  const list = (p ? [p] : D.plates).map(q => {
    const names = [...q.g.querySelectorAll(".node[data-id]")].map(n => el(n.dataset.id)).filter(Boolean).map(e => `<li>${e.name}: ${e.plain || ""}</li>`);
    const rels = [...q.g.querySelectorAll(".edge")].map(e => `<li>${el(e.dataset.from)?.name} to ${el(e.dataset.to)?.name}: ${e.textContent}</li>`);
    const rows = [...q.g.querySelectorAll(".mrow")].map(r => `<li>${[...r.querySelectorAll("text")].map(t => t.textContent).join(" · ")}</li>`);
    return `<h2>${q.title}</h2><p>${q.question}</p><ul style="margin:8px 0 28px 18px">${names.join("")}${rels.join("")}${rows.join("")}</ul>`;
  });
  overlay("outline", list.join(""));
}

/* ---------------------------------------------------------------- exploded view */
let tilt = 0, spread = 0;
function exploded() {
  const box = $("#exploded");
  if (!box.hidden) { animateSpread(0, () => (box.hidden = true)); return; }
  box.hidden = false; spread = 0; animateSpread(1);
}
function animateSpread(to, done) {
  const from = spread, t0 = performance.now();
  const step = now => {
    const t = S.motion ? clamp((now - t0) / 1100, 0, 1) : 1;
    spread = from + (to - from) * camEase(t);
    drawExploded();
    if (t < 1) requestAnimationFrame(step); else done?.();
  };
  requestAnimationFrame(step);
}
function drawExploded() {
  const s = $("#exploded svg");
  s.textContent = "";
  const floors = D.floors;
  const P = (u, v, f) => {
    const flatX = 90 + u + (f % 2) * 720, flatY = 90 + v + Math.floor(f / 2) * 390;
    const isoX = 640 + (u - v * 1.15) * (0.86 + tilt * 0.03), isoY = 70 + (u * 0.2 + v * 0.5) * (1 + tilt * 0.05) + (floors.length - 1 - f) * 0 + f * 196;
    return [flatX + (isoX - flatX) * spread, flatY + (isoY - flatY) * spread];
  };
  const risers = E("g", {}, s);
  floors.forEach((fl, f) => {
    const g = E("g", {}, s);
    const q = [[0, 0], [640, 0], [640, 280], [0, 280]].map(([u, v]) => P(u, v, f).join(",")).join(" ");
    E("polygon", { points: q, class: "floor" }, g);
    const [nx, ny] = P(0, 280, f);
    T(g, nx - 24, ny - 6, fl.name, "floorname", { "text-anchor": "end" });
    fl.items.forEach(([id, u, v]) => {
      const [x, y] = P(u, v, f), e = el(id);
      const n = E("g", { class: `node k-${e.kind}`, "data-x": id }, g);
      mctx.font = '600 17px "Hanken Grotesk"';
      const cw = Math.max(150, mctx.measureText(e.short || e.name).width + 28);
      E("rect", { x: x - cw / 2, y: y - 22, width: cw, height: 44, rx: 3, class: "shape" }, n);
      T(n, x, y + 6, e.short || e.name, "nm", { "text-anchor": "middle", style: "font-size:17px" });
    });
  });
  for (const [a, b] of D.risers) {
    const find = id => { for (let f = 0; f < floors.length; f++) { const it = floors[f].items.find(i => i[0] === id); if (it) return P(it[1], it[2], f); } };
    const [p1, p2] = [find(a), find(b)];
    E("path", { d: `M${p1[0]},${p1[1]}L${p2[0]},${p2[1]}`, class: "riser", opacity: spread }, risers);
  }
  s.setAttribute("viewBox", "0 0 1520 930");
}
$("#exploded").addEventListener("pointermove", e => { if (spread === 1) { tilt = e.clientX / innerWidth - 0.5; drawExploded(); } });

/* ---------------------------------------------------------------- sound, theme, motion */
let ac = null;
function tone() {
  if (!S.sound) return;
  ac ||= new AudioContext();
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = 660; g.gain.setValueAtTime(0.03, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.25);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.3);
}
function theme() {
  const r = document.documentElement, w = $("#wash");
  r.dataset.theme = r.dataset.theme === "ivory" ? "" : "ivory";
  if (S.motion) { w.classList.remove("go"); w.offsetWidth; w.classList.add("go"); }
}
function motion() {
  S.motion = !S.motion;
  document.body.classList.toggle("nomotion", !S.motion);
  $("#motion").setAttribute("aria-pressed", S.motion);
  if (!S.motion) setPackets(null, []); else if (S.mode === "story") showStep(S.step); else if (S.plate) setPackets(byId[S.plate], ambient(byId[S.plate]));
}
function fullscreen() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }

/* ---------------------------------------------------------------- the floor-plan motif */
function planSVG(size) {
  const paths = ["M20 20H380V380H250", "M190 380H20V20", "M34 34H366V366H250", "M190 366H34V34",
    "M190 380V366M250 380V366", "M190 366V306", "M190 306A60 60 0 01250 366", "M70 70H190V140H70Z", "M100 160h60v40h-60z",
    "M366 110H320V260H366", "M20 8H380M20 2v12M380 2v12", "M392 20V380M386 20h12M386 380h12"];
  const cls = [" wall", " wall", "", "", " wall", " acc", " acc", "", "", "", "", ""];
  return `<svg viewBox="0 0 400 400" aria-hidden="true">${paths.map((d, i) => `<path class="plan${cls[i]}" pathLength="1" style="--i:${i}" d="${d}"/>`).join("")}${size === "cover" ? '<text x="130" y="128" text-anchor="middle">THE DESK</text><text x="343" y="190" text-anchor="middle" transform="rotate(90 343 185)">THE PHONE</text>' : ""}</svg>`;
}
function leaveCover(instant) {
  if (S.mode !== "cover") return;
  S.mode = "explore";
  const c = $("#cover");
  if (instant || !S.motion) c.hidden = true; else c.classList.add("gone");
}

/* ---------------------------------------------------------------- input */
const pointers = new Map();
let drag = null, vel = [0, 0], inertia = 0, lastTouch = Date.now();
function zoomAt(cx, cy, factor) {
  const k = vw() / S.cam.w, nk = clamp(k * factor, vw() / (WW * 1.6), 3.2);
  const wx = S.cam.x + (cx - vw() / 2) / k, wy = S.cam.y + (cy - vh() / 2) / k;
  S.cam = { x: wx - (cx - vw() / 2) / nk, y: wy - (cy - vh() / 2) / nk, w: vw() / nk };
  applyCam();
}
svg.addEventListener("wheel", e => {
  e.preventDefault();
  if (S.mode === "story") return;
  cancelAnimationFrame(flight); cancelAnimationFrame(inertia); document.body.classList.remove("fitted");
  if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)));
  else { S.cam.x += (e.deltaX * S.cam.w) / vw(); applyCam(); }
}, { passive: false });
svg.addEventListener("pointerdown", e => {
  cancelAnimationFrame(flight); cancelAnimationFrame(inertia);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  drag = { x: e.clientX, y: e.clientY, sx: e.clientX, moved: false, node: e.target.closest(".node[data-id]"), plate: e.target.closest(".plate") };
  vel = [0, 0];
});
addEventListener("pointermove", e => {
  if (!drag || !pointers.has(e.pointerId)) return;
  if (pointers.size === 2 && S.mode !== "story") {
    const [a, b] = [...pointers.values()];
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    const [c, d] = [...pointers.values()];
    zoomAt((c[0] + d[0]) / 2, (c[1] + d[1]) / 2, Math.hypot(c[0] - d[0], c[1] - d[1]) / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1));
    drag.moved = true; return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
  if (!drag.moved) return;
  drag.x = e.clientX; drag.y = e.clientY; vel = [dx, dy];
  if (S.mode === "story") return;
  svg.classList.add("drag"); document.body.classList.remove("fitted");
  const k = vw() / S.cam.w; S.cam.x -= dx / k; S.cam.y -= dy / k; applyCam();
});
addEventListener("pointerup", e => {
  pointers.delete(e.pointerId);
  svg.classList.remove("drag");
  if (!drag || pointers.size) return;
  const d = drag; drag = null;
  if (S.mode === "story") { if (d.moved && Math.abs(e.clientX - d.sx) > 50) move(e.clientX < d.sx ? 1 : -1); return; }
  if (d.moved) {
    let [vx, vy] = vel;
    const glide = () => { vx *= 0.92; vy *= 0.92; const k = vw() / S.cam.w; S.cam.x -= vx / k; S.cam.y -= vy / k; applyCam(); if (Math.abs(vx) + Math.abs(vy) > 0.5) inertia = requestAnimationFrame(glide); };
    if (S.motion) glide();
    return;
  }
  const pid = d.plate?.dataset.plate;
  if (!pid) return select(null);
  if (S.plate !== pid) return goPlate(pid);
  const id = d.node?.dataset.id;
  if (!id) return select(null);
  const to = el(id)?.dive;
  if (to && to !== pid && S.sel === id) return dive(d.node, to);
  select(id);
});
svg.addEventListener("dblclick", e => {
  const n = e.target.closest(".node[data-id]"), to = n && el(n.dataset.id)?.dive;
  if (to && to !== S.plate && S.mode !== "story") dive(n, to);
});
svg.addEventListener("pointerover", e => {
  if (S.mode === "story" || S.sel || !S.plate || S.down) return;
  const n = e.target.closest(".node[data-id]"), p = byId[S.plate];
  if (p.g.contains(e.target)) light(p, n && n.dataset.id && !n.classList.contains("mrow") ? [...neighbours(p, n.dataset.id)] : null);
});
addEventListener("keydown", e => {
  lastTouch = Date.now();
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); return search(); }
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === "INPUT") return;
  const k = e.key;
  if (k === "Escape") {
    if ($(".overlay")) return closeOverlays();
    if (!$("#exploded").hidden) return exploded();
    if (S.mode === "story") return endStory();
    if (S.down) { setDown(null); return select(null); }
    return out();
  }
  if (k === "?") return help();
  if (k === "t" || k === "T") return theme();
  if (k === "m" || k === "M") return motion();
  if (k === "f" || k === "F") return fullscreen();
  if (S.mode === "story") {
    if (k === "ArrowRight" || k === " " || k === "PageDown") { e.preventDefault(); return move(1); }
    if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); return move(-1); }
    if (k === "ArrowDown") return chapterJump(1);
    if (k === "ArrowUp") return chapterJump(-1);
    if (k === "a" || k === "A") return auto();
    if (k === "r" || k === "R") return showStep(S.step);
    if (k === "o" || k === "O") return contactSheet();
    if (k === "s" || k === "S") return speaker();
    if (k === "Enter" && !e.target.closest("button")) { const p = story().steps[S.step].view; if (p) { endStory(true); goPlate(p); } }
  } else if (k === "Enter") {
    const n = document.activeElement?.closest?.(".node[data-id]");
    if (!n) return;
    const pid = n.closest(".plate").dataset.plate, to = el(n.dataset.id)?.dive;
    if (S.plate !== pid) goPlate(pid, { sel: n.dataset.id });
    else if (to && S.sel === n.dataset.id) dive(n, to);
    else select(n.dataset.id);
  } else if (k.startsWith("Arrow") && S.mode === "explore") {
    const i = D.plates.findIndex(p => p.id === S.plate);
    if (i >= 0) goPlate(D.plates[clamp(i + (k === "ArrowRight" || k === "ArrowDown" ? 1 : -1), 0, D.plates.length - 1)].id);
  }
});
/* gallery mode: an idle map performs real flows until anything is touched */
let gallery = null;
["pointermove", "pointerdown", "wheel", "keydown"].forEach(t => addEventListener(t, () => {
  lastTouch = Date.now();
  if (gallery) { clearInterval(gallery); gallery = null; $("#hint").textContent = "Gallery paused."; }
}, { passive: true }));
function startGallery() {
  const list = D.plates.filter(p => ambient(p).length);
  let i = 0;
  const next = () => goPlate(list[i++ % list.length].id, { back: true, nohash: true });
  $("#hint").textContent = "Gallery: touch anything to stop.";
  next();
  gallery = setInterval(next, 11000);
}
setInterval(() => { if (S.mode === "explore" && !gallery && !document.hidden && Date.now() - lastTouch > 90000 && !$(".overlay") && !S.sel) startGallery(); }, 5000);

/* ---------------------------------------------------------------- boot */
function renderAll() { D.plates.forEach(renderPlate); world.appendChild(packetLayer); applyLens(); if (S.down) setDown(S.down); applyCam(); }
function init() {
  $("#cover-plan").innerHTML = planSVG("cover");
  renderAll();
  const mini = $("#mini");
  mini.setAttribute("viewBox", `-200 -300 ${WW + 400} ${WH + 500}`);
  D.plates.forEach(p => E("rect", { x: p.ox, y: p.oy, width: W, height: H }, mini));
  E("rect", { id: "vp" }, mini);
  mini.addEventListener("click", ev => { const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(mini.getScreenCTM().inverse()); const p = D.plates.find(q => pt.x >= q.ox && pt.x <= q.ox + W && pt.y >= q.oy && pt.y <= q.oy + H); p ? goPlate(p.id) : goMap(); });
  S.cam = fit(worldRect()); applyCam(); crumbs();
  $("#tour").onclick = () => { setHash("#/s/tour/0"); startStory("tour", 0, true); };
  $("#explore").onclick = () => { leaveCover(); S.cam = fit(plateRect(byId[D.plates[0].id]), { max: 3 }); applyCam(); goMap({ dur: 1400 }); };
  $("#depth").onclick = () => { S.depth = S.depth === "plain" ? "engineer" : "plain"; $("#depth").textContent = S.depth === "plain" ? "Plain" : "Engineer"; renderAll(); if (S.plate) { if (S.sel) select(S.sel); setPackets(byId[S.plate], ambient(byId[S.plate])); } };
  const lens = $("#lens");
  if (lens) lens.onchange = () => { S.lens = lens.value; applyLens(); };
  const trace = $("#trace");
  if (trace) {
    Object.values(D.flows).forEach(f => { const o = H5("option", { value: f.id }, trace); o.textContent = f.title; });
    trace.onchange = () => {
      const f = D.flows[trace.value];
      if (!f) { D.plates.forEach(p => light(p, null)); return goMap(); }
      goMap({});
      D.plates.forEach(p => light(p, f.participants));
      $("#crumbs").innerHTML = `<b>Tracing: ${f.title}</b> · lit on every plate it touches. Files: ${[...new Set(f.steps.flatMap(s => s.files || []))].join(", ")}`;
    };
  }
  $("#story-btn").onclick = stories; $("#search-btn").onclick = search; $("#theme").onclick = theme; $("#motion").onclick = motion;
  $("#help-btn").onclick = help; $("#outline-btn").onclick = outline; $("#explode").onclick = exploded; $("#gallery").onclick = () => setTimeout(startGallery, 50);
  $("#assemble").onclick = assemble;
  $("#sound").onclick = () => { S.sound = !S.sound; $("#sound").setAttribute("aria-pressed", S.sound); tone(); };
  $("#home").onclick = () => goMap();
  $("#prev").onclick = () => move(-1); $("#next").onclick = () => move(1); $("#auto").onclick = auto; $("#exit").onclick = () => endStory();
  addEventListener("resize", () => { if (S.mode === "story") showStep(S.step); else { S.cam = S.plate ? fit(plateRect(byId[S.plate])) : fit(worldRect()); applyCam(); } });
  addEventListener("beforeprint", printBook);
  if (location.hash) route();
  if (new URLSearchParams(location.search).has("print")) printBook();
  document.body.dataset.ready = "1";
}
/* the assembly: the product builds itself on the container plate, piece by piece */
function assemble() {
  if (S.mode === "story") return;
  goPlate(D.assembly, { done: () => {
    const p = byId[D.assembly];
    const parts = [...p.g.querySelectorAll(".zone, .node, .edge")];
    setPackets(null, []);
    parts.forEach(n => n.classList.add("hid", "line-g"));
    parts.forEach((n, i) => setTimeout(() => n.classList.remove("hid"), 250 + i * (S.motion ? 160 : 0)));
    setTimeout(() => setPackets(p, ambient(p)), 400 + parts.length * 160);
  } });
}
function printBook() {
  let box = $("#print");
  if (box) box.remove();
  box = H5("div", { id: "print" }, document.body);
  D.plates.forEach(p => {
    const sec = H5("section", {}, box);
    sec.innerHTML = exportSVG(p.id, true);
    H5("p", {}, sec).textContent = p.caption || p.question;
  });
}
/* standalone SVG of one plate with its styles and fonts inside */
function exportSVG(id, inline) {
  const p = byId[id];
  const css = inline ? "" : [...document.styleSheets].flatMap(s => [...s.cssRules]).map(r => r.cssText).join("\n");
  const c = p.g.cloneNode(true);
  c.removeAttribute("transform"); c.style.display = ""; c.classList.remove("entering");
  c.querySelectorAll(".dim,.on,.hid,.sel").forEach(n => n.classList.remove("dim", "on", "hid", "sel"));
  c.querySelectorAll(".farname").forEach(n => n.remove());
  const theme = document.documentElement.dataset.theme || "";
  return `<svg xmlns="${NS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-theme="${theme}">${css ? `<style><![CDATA[${css}]]></style>` : ""}${new XMLSerializer().serializeToString(c)}</svg>`;
}
window.atlas = { S, goPlate, goMap, startStory, showStep, endStory, exportSVG, theme, motion, exploded, byId, stateOf: () => {
  const p = byId[S.plate];
  return JSON.stringify([S.step, S.cam.x.toFixed(0), S.cam.y.toFixed(0), S.cam.w.toFixed(0), $("#caption p").textContent, $("#card").hidden,
    p ? [...p.g.querySelectorAll(".node,.edge,[data-hid]")].map(n => `${n.dataset.id || n.dataset.hid}:${[...n.classList].filter(c => ["dim", "on", "hid"].includes(c)).join("")}`).join() : ""]);
} };
document.fonts.load('600 21px "Hanken Grotesk"').then(() => Promise.all([document.fonts.load('500 46px "Cormorant Garamond"'), document.fonts.load('400 16px "IBM Plex Mono"'), document.fonts.load('400 16px "Hanken Grotesk"'), document.fonts.load('500 18px "Hanken Grotesk"')])).then(init, init);
})();
