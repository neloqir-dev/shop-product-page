// 店の計算部分(docs/logic.js)と、商品のデータ(docs/data.js)のテスト
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../docs/logic.js");
const SHOP = require("../docs/data.js");

const plate = L.findProduct(SHOP, "rim-plate");
const v = (glaze, size, product) => L.variant(SHOP, product || plate, glaze, size);

test("データ: どの商品も、色×サイズのすべての組み合わせに在庫数が書いてある", () => {
  SHOP.products.forEach((p) => {
    assert.ok(p.glazes.length && p.sizes.length, p.id);
    p.glazes.forEach((g) => {
      assert.ok(SHOP.glazes[g], p.id + " の色 " + g);
      p.sizes.forEach((s) => assert.equal(typeof p.stock[L.key(g, s.id)], "number", p.id + " " + g + "-" + s.id));
    });
    assert.equal(Object.keys(p.stock).length, p.glazes.length * p.sizes.length, p.id + " に余分な在庫の行がない");
    p.sizes.forEach((s) => assert.ok(s.d > 0 && s.h > 0 && s.g > 0 && s.price > 0, p.id + " " + s.id));
  });
  assert.equal(new Set(SHOP.products.map((p) => p.id)).size, SHOP.products.length);
});

test("種類: 色とサイズで、価格と在庫が決まる", () => {
  const a = v("shiro", "21");
  assert.deepEqual([a.sku, a.price, a.stock, a.glazeName, a.sizeLabel], ["rim-plate/shiro-21", 3600, 2, "白釉", "21cm"]);
  assert.equal(v("ame", "21"), null, "この皿にない色");
  assert.equal(v("shiro", "99"), null, "ないサイズ");
});

test("最初に見せる種類は、在庫のあるもの。URLの選択がおかしければ最初の種類にする", () => {
  assert.deepEqual(L.firstVariant(SHOP, plate), { glazeId: "shiro", sizeId: "15" });
  assert.deepEqual(L.normalizeChoice(SHOP, plate, "gosu", "24"), { glazeId: "gosu", sizeId: "24" });
  assert.deepEqual(L.normalizeChoice(SHOP, plate, "なし", "<script>"), { glazeId: "shiro", sizeId: "15" });
});

test("在庫の書き方: 売り切れ・残り○点・在庫あり", () => {
  assert.deepEqual(L.stockState(0, 3), { id: "out", text: "売り切れ" });
  assert.deepEqual(L.stockState(3, 3), { id: "low", text: "残り3点" });
  assert.deepEqual(L.stockState(4, 3), { id: "ok", text: "在庫あり" });
});

test("色とサイズの選択肢に、相手の選択での在庫が付く", () => {
  assert.deepEqual(L.glazeOptions(SHOP, plate, "24").map((g) => [g.id, g.stock]), [["shiro", 5], ["hai", 0], ["gosu", 1]]);
  assert.deepEqual(L.sizeOptions(plate, "gosu").map((s) => [s.id, s.stock, s.price]), [["15", 0, 2200], ["21", 3, 3600], ["24", 1, 4600]]);
  assert.equal(L.priceRange(plate).text, "2,200円〜");
  assert.equal(L.priceRange(L.findProduct(SHOP, "mug")).text, "3,200円");
});

test("カートに入れる: 同じ種類は数を足す。元のカートは書きかえない", () => {
  const cart = [];
  const one = L.addToCart(SHOP, cart, v("shiro", "15"), 2);
  assert.equal(cart.length, 0);
  assert.equal(one.added, 2);
  const two = L.addToCart(SHOP, one.cart, v("shiro", "15"), 1);
  assert.deepEqual(two.cart.map((l) => [l.sku, l.quantity]), [["rim-plate/shiro-15", 3]]);
  assert.equal(one.cart[0].quantity, 2);
});

test("カートに入れる: 在庫より多くは入らない。売り切れは入らない", () => {
  const few = L.addToCart(SHOP, [], v("shiro", "21"), 5); // 在庫2
  assert.equal(few.added, 2);
  assert.match(few.message, /2点だけ/);
  const again = L.addToCart(SHOP, few.cart, v("shiro", "21"), 1);
  assert.equal(again.added, 0);
  assert.match(again.message, /すでにカートに入っています/);
  const out = L.addToCart(SHOP, [], v("hai", "24"), 1);
  assert.equal(out.added, 0);
  assert.match(out.message, /売り切れ/);
});

test("カートに入れる: 1つの種類は上限まで", () => {
  const yunomi = L.findProduct(SHOP, "yunomi");
  const many = L.addToCart(SHOP, [], v("shiro", "m", yunomi), 10); // 在庫12、上限6
  assert.equal(many.added, 6);
  assert.match(L.addToCart(SHOP, many.cart, v("shiro", "m", yunomi), 1).message, /一度に6点まで/);
});

test("数量を変える: 0で行が消える。在庫を超えない", () => {
  let cart = L.addToCart(SHOP, [], v("shiro", "15"), 2).cart;
  cart = L.addToCart(SHOP, cart, v("gosu", "24"), 1).cart;
  assert.deepEqual(L.setQuantity(SHOP, cart, "rim-plate/shiro-15", 0).map((l) => l.sku), ["rim-plate/gosu-24"]);
  assert.equal(L.setQuantity(SHOP, cart, "rim-plate/gosu-24", 9)[1].quantity, 1);
});

test("合計: 送料は地域で決まり、決まった金額以上で無料になる", () => {
  let cart = L.addToCart(SHOP, [], v("shiro", "15"), 2).cart; // 4,400円
  let t = L.cartTotals(SHOP, cart, "kyushu");
  assert.deepEqual([t.count, t.subtotal, t.shipping, t.total, t.free, t.untilFree], [2, 4400, 1100, 5500, false, 6600]);
  assert.equal(L.shippingNote(SHOP, t), "あと6,600円で、送料が無料になります。");
  cart = L.addToCart(SHOP, cart, v("shiro", "24"), 2).cart; // +9,200円
  t = L.cartTotals(SHOP, cart, "far");
  assert.deepEqual([t.subtotal, t.shipping, t.total, t.free], [13600, 0, 13600, true]);
  const empty = L.cartTotals(SHOP, [], "honshu");
  assert.deepEqual([empty.count, empty.shipping, empty.total], [0, 0, 0]);
  assert.equal(L.cartTotals(SHOP, cart, "どこか").region.id, "honshu", "知らない地域は最初の地域にする");
});

test("保存してあったカート: 形のおかしいもの、なくなった商品、売り切れは外す", () => {
  assert.deepEqual(L.parseCart("こわれた文字"), []);
  assert.deepEqual(L.parseCart('{"a":1}'), []);
  const cart = L.parseCart(JSON.stringify([
    { sku: "rim-plate/shiro-15", productId: "rim-plate", glazeId: "shiro", sizeId: "15", quantity: 2 },
    { sku: "x", productId: "なくなった商品", glazeId: "shiro", sizeId: "15", quantity: 1 },
    { sku: "rim-plate/hai-24", productId: "rim-plate", glazeId: "hai", sizeId: "24", quantity: 1 },
    { sku: "rim-plate/shiro-21", productId: "rim-plate", glazeId: "shiro", sizeId: "21", quantity: 99 },
    { sku: "bad", quantity: "2" },
  ]));
  assert.equal(cart.length, 4);
  assert.deepEqual(L.cartLines(SHOP, cart).map((l) => [l.sku, l.quantity]), [["rim-plate/shiro-15", 2], ["rim-plate/shiro-21", 2]]);
});

test("寸法と仕様の書き方", () => {
  const bowl = L.findProduct(SHOP, "meshiwan");
  assert.equal(L.sizeText(L.findSize(plate, "21")), "直径 約21cm × 高さ 約2.5cm");
  assert.deepEqual(L.specRows(SHOP, L.findSize(bowl, "s")).map((r) => r[0]), ["大きさ", "重さ", "容量", "素材", "作った所"]);
  assert.deepEqual(L.specRows(SHOP, L.findSize(plate, "21")).map((r) => r[0]), ["大きさ", "重さ", "素材", "作った所"]);
});

test("保存してあったカート: 同じ種類の行はまとめ、在庫を超えない。番号の合わない行も消せる", () => {
  const line = (sku, quantity) => ({ sku, productId: "rim-plate", glazeId: "shiro", sizeId: "21", quantity }); // 在庫2
  const twice = [line("rim-plate/shiro-21", 2), line("rim-plate/shiro-21", 2)];
  assert.equal(L.cartTotals(SHOP, twice, "honshu").count, 2);
  assert.deepEqual(L.tidyCart(SHOP, twice).map((l) => [l.sku, l.quantity]), [["rim-plate/shiro-21", 2]]);
  assert.equal(L.quantityInCart(L.tidyCart(SHOP, [line("rim-plate/shiro-21", 99)]), "rim-plate/shiro-21"), 2);
  const fixed = L.tidyCart(SHOP, [line("ちがう番号", 1)]);
  assert.deepEqual(fixed.map((l) => l.sku), ["rim-plate/shiro-21"]);
  assert.deepEqual(L.setQuantity(SHOP, fixed, fixed[0].sku, 0), []);
});

test("売り切れの案内: ほかに在庫があるときだけ、そう書く", () => {
  assert.match(L.soldOutNote(plate), /ほかの色・サイズには在庫があります/);
  const none = Object.assign({}, plate, { stock: {} });
  assert.doesNotMatch(L.soldOutNote(none), /在庫があります/);
  assert.match(L.soldOutNote(none), /ほかの色・サイズも、いまは売り切れです/);
});

test("お知らせの日付と曜日が、2026年のこよみと合う", () => {
  const days = [...SHOP.announce.matchAll(/(\d+)\/(\d+)\((.)\)/g)];
  assert.equal(days.length, 2);
  days.forEach(([text, month, day, name]) => {
    assert.equal(name, "日月火水木金土"[new Date(Date.UTC(2026, month - 1, day)).getUTCDay()], text);
  });
});
