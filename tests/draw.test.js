// 器の絵(docs/draw.js)のテスト
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../docs/draw.js");
const SHOP = require("../docs/data.js");

test("すべての商品・色・サイズ・見せ方で、絵が作れる(数にならない値が混ざらない)", () => {
  let count = 0;
  SHOP.products.forEach((p) => {
    const refD = Math.max(...p.sizes.map((s) => s.d));
    p.glazes.forEach((g) => p.sizes.forEach((size) => D.VIEWS.forEach((view) => {
      const svg = view.draw({ shape: p.shape, size, glaze: SHOP.glazes[g], refD, id: p.id + g + size.id, seed: p.id + g + size.id, label: p.name });
      assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"), p.id);
      assert.ok(!/NaN|undefined|Infinity/.test(svg), p.id + " " + g + " " + size.id + " " + view.id);
      count++;
    })));
  });
  assert.ok(count > 100);
});

test("輪郭は、口の端から高台の底まで、下へ向かって並ぶ", () => {
  ["plate", "bowl", "cup", "mug"].forEach((shape) => {
    const pts = D.profile(shape, 200, 60);
    assert.deepEqual(pts[0], [100, 0], shape + " は口の端から始まる");
    assert.equal(pts[pts.length - 1][1], 60, shape + " は底で終わる");
    for (let i = 1; i < pts.length; i++) assert.ok(pts[i][1] >= pts[i - 1][1], shape + " の y が戻らない");
    pts.forEach((p) => assert.ok(p[0] > 0 && p[0] <= 100, shape + " の x が器の幅に収まる"));
  });
});

test("同じ種類は、いつも同じ所に鉄粉の点が出る", () => {
  const a = D.seeded("rim-plate/shiro-21");
  const b = D.seeded("rim-plate/shiro-21");
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.notEqual(D.seeded("x")(), D.seeded("y")());
});

test("大きさの図に、寸法の文字が入る。読み上げ用の名前は、記号を無効にして入れる", () => {
  const p = SHOP.products[0];
  const svg = D.dimsView({ shape: p.shape, size: p.sizes[1], glaze: SHOP.glazes.shiro, label: 'A"<b>' });
  assert.match(svg, /直径 約21cm/);
  assert.match(svg, /高さ/);
  assert.match(svg, /aria-label="A&quot;&lt;b&gt;"/);
  assert.match(D.topView({ shape: "plate", size: p.sizes[0], glaze: SHOP.glazes.shiro, label: "" }), /aria-hidden="true"/);
});
