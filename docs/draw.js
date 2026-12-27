// 器の絵を、形・寸法・釉薬の色から描く(SVGの文字列を返す)。
// 写真の代わりの見本用。色やサイズを選ぶと、同じ縮尺のまま絵が変わる。
// ブラウザでは window.ShopDraw、テストでは require で読む。
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ShopDraw = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CLAY = "#cdb89a";      // 釉薬のかかっていない土の色(高台)
  var VIEW = 400;            // 絵の1辺
  var CHOPSTICKS = 230;      // 大きさの目安に描く、お箸の長さ(mm)

  function r1(n) { return Math.round(n * 10) / 10; }

  // 文字から決まる乱数(同じ種類は、いつも同じ所に鉄粉の点が出る)
  function seeded(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () {
      h += 0x6d2b79f5;
      var t = h;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 横から見た右半分の輪郭。x は中心からの距離、y は口(上)を0とした下向きの距離(mm)
  // 返すのは [x, y] の並びで、口の端から高台の底まで
  function profile(shape, d, h) {
    var R = d / 2;
    var foot = 4; // 高台の高さ
    if (shape === "plate") {
      var f = R * 0.58;
      return [[R, 0], [R * 0.98, h * 0.18], [R * 0.86, h * 0.5], [f * 1.12, h - foot - 1], [f, h - foot], [f, h], [f - 5, h]];
    }
    if (shape === "bowl") {
      var fb = R * 0.42;
      return [[R, 0], [R * 0.99, h * 0.16], [R * 0.93, h * 0.4], [R * 0.8, h * 0.62], [R * 0.6, h * 0.82], [fb * 1.1, h - foot - 1], [fb, h - foot], [fb, h], [fb - 5, h]];
    }
    if (shape === "mug") {
      var fm = R * 0.9;
      return [[R, 0], [R, h * 0.5], [R * 0.98, h * 0.86], [fm, h - 2], [fm, h], [fm - 4, h]];
    }
    // cup(湯のみ)
    var fc = R * 0.62;
    return [[R, 0], [R * 0.98, h * 0.3], [R * 0.9, h * 0.65], [R * 0.74, h * 0.9], [fc, h - foot], [fc, h], [fc - 4, h]];
  }

  // 輪郭を左右対称の閉じた形にする。cx は中心のx、top は口のy、s は縮尺、squash は縦の縮み
  function silhouette(points, cx, top, s, squash) {
    var k = squash === undefined ? 1 : squash;
    var right = points.map(function (p) { return [cx + p[0] * s, top + p[1] * s * k]; });
    var left = points.slice().reverse().map(function (p) { return [cx - p[0] * s, top + p[1] * s * k]; });
    var all = right.concat(left);
    return "M" + all.map(function (p) { return r1(p[0]) + " " + r1(p[1]); }).join(" L") + " Z";
  }

  function defs(id, glaze) {
    return '<defs>' +
      '<radialGradient id="in-' + id + '" cx="42%" cy="38%" r="75%"><stop offset="0" stop-color="' + glaze.base + '"/><stop offset="0.7" stop-color="' + glaze.base + '"/><stop offset="1" stop-color="' + glaze.deep + '"/></radialGradient>' +
      '<radialGradient id="well-' + id + '" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="' + glaze.deep + '"/><stop offset="0.55" stop-color="' + glaze.base + '"/><stop offset="1" stop-color="' + glaze.base + '"/></radialGradient>' +
      '<linearGradient id="body-' + id + '" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="' + glaze.deep + '"/><stop offset="0.3" stop-color="' + glaze.base + '"/><stop offset="0.72" stop-color="' + glaze.base + '"/><stop offset="1" stop-color="' + glaze.deep + '"/></linearGradient>' +
      '</defs>';
  }

  function specks(seedText, cx, cy, rx, ry, color, count) {
    var rand = seeded(seedText);
    var out = "";
    for (var i = 0; i < count; i++) {
      var a = rand() * Math.PI * 2;
      var t = Math.sqrt(rand()) * 0.92;
      var size = 0.6 + rand() * 1.3;
      out += '<circle cx="' + r1(cx + Math.cos(a) * rx * t) + '" cy="' + r1(cy + Math.sin(a) * ry * t) + '" r="' + r1(size) + '" fill="' + color + '" opacity="0.5"/>';
    }
    return out;
  }

  function esc(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // label が空のときは飾りとして扱い、読み上げから外す
  function wrap(inner, label) {
    var a11y = label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true" focusable="false"';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VIEW + ' ' + VIEW + '"' + a11y + '>' + inner + '</svg>';
  }

  // 取っ手(マグ)。右側に付ける
  function handle(cx, top, R, h, s, squash, color) {
    var x = cx + R * s - 2;
    var y1 = top + h * 0.2 * s * squash;
    var y2 = top + h * 0.72 * s * squash;
    var out = R * 0.72 * s;
    return '<path d="M' + r1(x) + ' ' + r1(y1) + ' C' + r1(x + out) + ' ' + r1(y1 - 4) + ' ' + r1(x + out) + ' ' + r1(y2 + 6) + ' ' + r1(x) + ' ' + r1(y2) +
      '" fill="none" stroke="' + color + '" stroke-width="' + r1(Math.max(7, R * 0.2 * s)) + '" stroke-linecap="round"/>';
  }

  // ななめ上から見た絵(商品の主な絵)。refD は、その商品でいちばん大きい直径(縮尺をそろえるため)
  function angleView(opt) {
    var d = opt.size.d, h = opt.size.h, shape = opt.shape, g = opt.glaze;
    var id = opt.id || "a";
    var s = 300 / Math.max(opt.refD || d, 120);
    var tilt = shape === "plate" ? 0.46 : shape === "bowl" ? 0.4 : 0.3; // 口の楕円のつぶれ方
    var squash = 1 - tilt * 0.55;                                        // 胴の縦の縮み
    var R = d / 2;
    var rx = R * s, ry = R * s * tilt;
    var bodyH = h * s * squash;
    var cx = VIEW / 2 - (shape === "mug" ? R * 0.3 * s : 0);
    var cy = VIEW / 2 - bodyH / 2 + ry * 0.2; // 口の楕円の中心
    var floor = cy + bodyH;
    var out = defs(id, g);
    out += '<ellipse cx="' + r1(cx + 6) + '" cy="' + r1(floor + 4) + '" rx="' + r1(rx * 0.86) + '" ry="' + r1(Math.max(6, ry * 0.5)) + '" fill="#000" opacity="0.12"/>';
    // 高台(土の色)を先に描き、その上に胴をのせる。胴の底は楕円で丸める
    var pts = profile(shape, d, h);
    var footX = pts[pts.length - 2][0] * s;
    var footRy = Math.max(2, footX * tilt * 0.55);
    out += '<ellipse cx="' + r1(cx) + '" cy="' + r1(floor) + '" rx="' + r1(footX) + '" ry="' + r1(footRy) + '" fill="' + CLAY + '"/>';
    if (shape === "mug") out += handle(cx, cy, R, h, s, squash, g.deep);
    var bodyPts = pts.slice(0, pts.length - 2);           // 高台の手前まで
    var bottomY = cy + bodyPts[bodyPts.length - 1][1] * s * squash;
    var bottomX = bodyPts[bodyPts.length - 1][0] * s;
    out += '<path d="' + silhouette(bodyPts, cx, cy, s, squash) + '" fill="url(#body-' + id + ')"/>';
    out += '<ellipse cx="' + r1(cx) + '" cy="' + r1(bottomY) + '" rx="' + r1(bottomX) + '" ry="' + r1(Math.max(2, bottomX * tilt * 0.55)) + '" fill="url(#body-' + id + ')"/>';
    // 口と内側
    out += '<ellipse cx="' + r1(cx) + '" cy="' + r1(cy) + '" rx="' + r1(rx) + '" ry="' + r1(ry) + '" fill="' + g.deep + '"/>';
    out += '<ellipse cx="' + r1(cx) + '" cy="' + r1(cy + 1.5) + '" rx="' + r1(rx - 3) + '" ry="' + r1(ry - 2.2) + '" fill="url(#in-' + id + ')"/>';
    if (shape === "plate") {
      out += '<ellipse cx="' + r1(cx) + '" cy="' + r1(cy + 3) + '" rx="' + r1(rx * 0.66) + '" ry="' + r1(ry * 0.66) + '" fill="url(#well-' + id + ')" opacity="0.55"/>';
      out += '<ellipse cx="' + r1(cx) + '" cy="' + r1(cy + 3) + '" rx="' + r1(rx * 0.66) + '" ry="' + r1(ry * 0.66) + '" fill="none" stroke="' + g.deep + '" stroke-width="1.2" opacity="0.7"/>';
    } else {
      out += '<ellipse cx="' + r1(cx) + '" cy="' + r1(cy + ry * 0.28) + '" rx="' + r1(rx * 0.55) + '" ry="' + r1(ry * 0.5) + '" fill="' + g.deep + '" opacity="0.45"/>';
    }
    out += specks(opt.seed || id, cx, cy + 1, rx - 6, ry - 4, g.speck, shape === "plate" ? 26 : 14);
    out += '<path d="M' + r1(cx - rx * 0.78) + ' ' + r1(cy - ry * 0.5) + ' Q' + r1(cx - rx * 0.3) + ' ' + r1(cy - ry * 1.02) + ' ' + r1(cx + rx * 0.2) + ' ' + r1(cy - ry * 0.96) + '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.45"/>';
    return wrap(out, opt.label || "");
  }

  // 真上から見た絵
  function topView(opt) {
    var d = opt.size.d, shape = opt.shape, g = opt.glaze;
    var id = (opt.id || "t") + "t";
    var s = 300 / Math.max(opt.refD || d, 120);
    var R = d / 2 * s;
    var c = VIEW / 2;
    var out = defs(id, g);
    out += '<circle cx="' + (c + 5) + '" cy="' + (c + 7) + '" r="' + r1(R) + '" fill="#000" opacity="0.12"/>';
    if (shape === "mug") out += '<rect x="' + r1(c + R - 4) + '" y="' + (c - 9) + '" width="' + r1(R * 0.7) + '" height="18" rx="9" fill="' + g.deep + '"/>';
    out += '<circle cx="' + c + '" cy="' + c + '" r="' + r1(R) + '" fill="' + g.deep + '"/>';
    out += '<circle cx="' + c + '" cy="' + c + '" r="' + r1(R - 3) + '" fill="url(#in-' + id + ')"/>';
    var inner = shape === "plate" ? 0.66 : shape === "bowl" ? 0.5 : 0.7;
    out += '<circle cx="' + c + '" cy="' + c + '" r="' + r1(R * inner) + '" fill="url(#well-' + id + ')" opacity="' + (shape === "plate" ? 0.55 : 0.9) + '"/>';
    if (shape === "plate") out += '<circle cx="' + c + '" cy="' + c + '" r="' + r1(R * inner) + '" fill="none" stroke="' + g.deep + '" stroke-width="1.2" opacity="0.7"/>';
    out += specks(opt.seed || id, c, c, R - 6, R - 6, g.speck, shape === "plate" ? 30 : 16);
    out += '<path d="M' + r1(c - R * 0.72) + ' ' + r1(c - R * 0.5) + ' A' + r1(R * 0.88) + ' ' + r1(R * 0.88) + ' 0 0 1 ' + r1(c - R * 0.2) + ' ' + r1(c - R * 0.86) + '" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="0.4"/>';
    return wrap(out, opt.label || "");
  }

  // 寸法の図。横から見た形に、直径と高さの線を付け、お箸(23cm)を同じ縮尺で並べる
  function dimsView(opt) {
    var d = opt.size.d, h = opt.size.h, shape = opt.shape, g = opt.glaze;
    var id = (opt.id || "d") + "d";
    var s = 280 / Math.max(CHOPSTICKS, opt.refD || d);
    var R = d / 2 * s;
    // 右に高さの線と文字(あわせて約96)が入るよう、大きい器は左へ寄せる
    var cx = Math.min(VIEW / 2 - 16, VIEW - 8 - 96 - R);
    var base = 250;                 // 置いた面のy
    var top = base - h * s;
    var ink = opt.ink || "#23272b";
    var out = defs(id, g);
    out += '<line x1="12" y1="' + base + '" x2="388" y2="' + base + '" stroke="' + ink + '" stroke-width="1" opacity="0.35"/>';
    if (shape === "mug") out += handle(cx, top, d / 2, h, s, 1, g.deep);
    out += '<path d="' + silhouette(profile(shape, d, h), cx, top, s, 1) + '" fill="url(#body-' + id + ')"/>';
    var pts = profile(shape, d, h);
    var footX = pts[pts.length - 2][0] * s;
    out += '<rect x="' + r1(cx - footX) + '" y="' + r1(base - 4 * s) + '" width="' + r1(footX * 2) + '" height="' + r1(4 * s) + '" fill="' + CLAY + '"/>';
    // 直径の線(上)
    var dy = top - 22;
    out += '<line x1="' + r1(cx - R) + '" y1="' + dy + '" x2="' + r1(cx + R) + '" y2="' + dy + '" stroke="' + ink + '" stroke-width="1.5"/>';
    out += '<line x1="' + r1(cx - R) + '" y1="' + (dy - 6) + '" x2="' + r1(cx - R) + '" y2="' + r1(top - 4) + '" stroke="' + ink + '" stroke-width="1.5"/>';
    out += '<line x1="' + r1(cx + R) + '" y1="' + (dy - 6) + '" x2="' + r1(cx + R) + '" y2="' + r1(top - 4) + '" stroke="' + ink + '" stroke-width="1.5"/>';
    out += '<text x="' + r1(cx) + '" y="' + (dy - 9) + '" text-anchor="middle" font-size="17" font-weight="700" fill="' + ink + '">直径 約' + (d / 10) + 'cm</text>';
    // 高さの線(右)
    var hx = Math.max(cx + R, cx + R + (shape === "mug" ? d / 2 * 0.8 * s : 0)) + 20;
    out += '<line x1="' + r1(hx) + '" y1="' + r1(top) + '" x2="' + r1(hx) + '" y2="' + base + '" stroke="' + ink + '" stroke-width="1.5"/>';
    out += '<line x1="' + r1(hx - 6) + '" y1="' + r1(top) + '" x2="' + r1(hx + 6) + '" y2="' + r1(top) + '" stroke="' + ink + '" stroke-width="1.5"/>';
    out += '<line x1="' + r1(hx - 6) + '" y1="' + base + '" x2="' + r1(hx + 6) + '" y2="' + base + '" stroke="' + ink + '" stroke-width="1.5"/>';
    out += '<text x="' + r1(hx + 10) + '" y="' + r1((top + base) / 2 - 2) + '" font-size="15" font-weight="700" fill="' + ink + '">高さ</text>';
    out += '<text x="' + r1(hx + 10) + '" y="' + r1((top + base) / 2 + 17) + '" font-size="15" font-weight="700" fill="' + ink + '">約' + (h / 10) + 'cm</text>';
    // お箸(同じ縮尺)
    var len = CHOPSTICKS * s;
    var x0 = VIEW / 2 - len / 2;
    var y0 = 304;
    out += '<path d="M' + r1(x0) + ' ' + (y0 - 3) + ' L' + r1(x0 + len) + ' ' + (y0 - 1) + ' L' + r1(x0 + len) + ' ' + (y0 + 1) + ' L' + r1(x0) + ' ' + (y0 + 3) + ' Z" fill="#6b4a2b"/>';
    out += '<path d="M' + r1(x0) + ' ' + (y0 + 7) + ' L' + r1(x0 + len) + ' ' + (y0 + 9) + ' L' + r1(x0 + len) + ' ' + (y0 + 11) + ' L' + r1(x0) + ' ' + (y0 + 13) + ' Z" fill="#6b4a2b"/>';
    out += '<text x="' + VIEW / 2 + '" y="' + (y0 + 38) + '" text-anchor="middle" font-size="14" fill="' + ink + '">お箸(23cm)と同じ縮尺で描いています</text>';
    return wrap(out, opt.label || "");
  }

  // 重ねたところ(皿・碗は3つ重ねる。湯のみ・マグは2つ並べる)
  function stackView(opt) {
    var d = opt.size.d, h = opt.size.h, shape = opt.shape, g = opt.glaze;
    var id = (opt.id || "s") + "s";
    var s = 300 / Math.max(opt.refD || d, 120);
    var out = defs(id, g);
    var base = 290;
    var pts = profile(shape, d, h);
    out += '<line x1="30" y1="' + base + '" x2="370" y2="' + base + '" stroke="#23272b" stroke-width="1" opacity="0.35"/>';
    if (shape === "plate" || shape === "bowl") {
      var pitch = (shape === "plate" ? h * 0.42 : h * 0.34) * s;
      for (var i = 0; i < 3; i++) {
        var top = base - h * s - pitch * i;
        out += '<path d="' + silhouette(pts, VIEW / 2, top, s, 1) + '" fill="url(#body-' + id + ')" stroke="' + g.deep + '" stroke-width="1"/>';
      }
      var footX = pts[pts.length - 2][0] * s;
      out += '<rect x="' + r1(VIEW / 2 - footX) + '" y="' + r1(base - 4 * s) + '" width="' + r1(footX * 2) + '" height="' + r1(4 * s) + '" fill="' + CLAY + '"/>';
      out += '<text x="' + VIEW / 2 + '" y="340" text-anchor="middle" font-size="15" fill="#23272b">3つ重ねて、高さ 約' + (Math.round((h + (shape === "plate" ? h * 0.42 : h * 0.34) * 2) / 5) / 2) + 'cm</text>';
    } else {
      var s2 = Math.min(s, 120 / d * 1.2);
      [-1, 1].forEach(function (side) {
        var cx = VIEW / 2 + side * (d * s2 * 0.75);
        var top2 = base - h * s2;
        if (shape === "mug") out += handle(cx, top2, d / 2, h, s2, 1, g.deep);
        out += '<path d="' + silhouette(pts, cx, top2, s2, 1) + '" fill="url(#body-' + id + ')"/>';
      });
      out += '<text x="' + VIEW / 2 + '" y="340" text-anchor="middle" font-size="15" fill="#23272b">重ねずに、並べてしまう形です</text>';
    }
    return wrap(out, opt.label || "");
  }

  var VIEWS = [
    { id: "angle", label: "ななめ上から", draw: angleView },
    { id: "top", label: "真上から", draw: topView },
    { id: "dims", label: "大きさ", draw: dimsView },
    { id: "stack", label: "しまうとき", draw: stackView }
  ];

  return {
    VIEWS: VIEWS, CHOPSTICKS: CHOPSTICKS,
    profile: profile, silhouette: silhouette, seeded: seeded,
    angleView: angleView, topView: topView, dimsView: dimsView, stackView: stackView
  };
});
