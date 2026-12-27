// 画面の動き(docs/app.js、docs/frame.js)と、ページの説明のテスト。
// ブラウザは使わず、要る所だけをまねた小さな画面の代わり(下の makePage)で動かす。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (name) => fs.readFileSync(path.join(__dirname, "../docs", name), "utf8");
const PAGES = ["index.html", "product.html", "law.html"];

function makePage(html, search, store) {
  const byId = {};
  const doc = { title: "", activeElement: null };
  class Node {
    constructor(tag) { this.tag = tag; this.children = []; this.parent = null; this.attrs = {}; this.on = {}; this.style = {}; this.text = ""; this.classList = { add() {}, toggle() {} }; }
    get isConnected() { return this === doc.body || !!(this.parent && this.parent.isConnected); }
    get textContent() { return this.text + this.children.map((c) => c.textContent).join(""); }
    set textContent(value) {
      this.children.forEach((c) => { c.parent = null; });
      this.children = [];
      this.text = String(value);
      if (!doc.activeElement.isConnected) doc.activeElement = doc.body; // 消えた部品は、選ばれていない状態になる
    }
    appendChild(child) { child.parent = this; this.children.push(child); return child; }
    setAttribute(name, value) { this.attrs[name] = value; }
    addEventListener(name, run) { (this.on[name] ||= []).push(run); }
    focus() { doc.activeElement = this; }
    click() { if (!this.disabled) (this.on.click || []).forEach((run) => run({ target: this })); }
    showModal() { this.open = true; }
    close() { this.open = false; }
  }
  doc.body = new Node("body");
  doc.activeElement = doc.body;
  doc.createElement = (tag) => new Node(tag);
  doc.getElementById = (id) => byId[id] || null;
  for (const [, id] of read(html).matchAll(/ id="([^"]+)"/g)) byId[id] = doc.body.appendChild(new Node("div"));
  const on = {};
  const window = {
    location: { search }, history: { replaceState() {} },
    sessionStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    addEventListener(name, run) { (on[name] ||= []).push(run); }
  };
  const context = vm.createContext({ window, self: window, document: doc, URLSearchParams, setTimeout() {}, clearTimeout() {} });
  ["data.js", "logic.js", "draw.js", "app.js"].forEach((name) => vm.runInContext(read(name), context));
  return {
    byId, doc, window,
    fire(name, event) { (on[name] || []).forEach((run) => run(event)); },
    all(id) { const out = []; (function walk(n) { n.children.forEach((c) => { if (c.tag === "button") out.push(c); walk(c); }); })(byId[id]); return out; }
  };
}

const PLATE = "?id=rim-plate&glaze=shiro&size=21"; // 在庫2

test("別のページで消した商品は、「戻る」で開いたページのカートにも残らない", () => {
  const store = {};
  const product = makePage("product.html", PLATE, store);
  product.byId.add.click();
  assert.equal(product.byId["cart-count"].textContent, "1");
  const top = makePage("index.html", "", store);
  top.all("cart-lines").find((b) => b.textContent === "削除").click();
  product.fire("pageshow", { persisted: true });
  assert.equal(product.byId["cart-count"].textContent, "0");
  product.all("size-options")[0].click();
  product.byId.add.click();
  assert.deepEqual(JSON.parse(store["hinata-cart"]).map((l) => l.sku), ["rim-plate/shiro-15"]);
});

test("ふつうに開いたときは、カートの中身がそのまま残る", () => {
  const store = {};
  const page = makePage("product.html", PLATE, store);
  page.byId.add.click();
  page.fire("pageshow", { persisted: false });
  assert.equal(page.byId["cart-count"].textContent, "1");
  assert.equal(makePage("index.html", "", store).byId["cart-count"].textContent, "1");
});

test("色・サイズ・絵のボタンを押しても、選んでいる場所が同じボタンに残る", () => {
  const page = makePage("product.html", PLATE, {});
  for (const id of ["glaze-options", "size-options", "thumbs"]) {
    const before = page.all(id)[1];
    before.focus();
    before.click();
    assert.notEqual(page.all(id)[1], before, id + " は作り直される");
    assert.equal(page.doc.activeElement, page.all(id)[1], id);
  }
});

test("カートの数量と削除を押しても、選んでいる場所を見失わない", () => {
  const page = makePage("product.html", PLATE, {});
  page.byId.add.click();
  const [minus, plus, remove] = [0, 1, 2].map((i) => () => page.all("cart-lines")[i]);
  minus().focus();
  plus().focus();
  plus().click(); // 2点になり、在庫の上限なので「増やす」は押せない
  assert.equal(plus().disabled, true);
  assert.equal(page.doc.activeElement, minus());
  minus().click();
  assert.equal(page.doc.activeElement, minus());
  remove().focus();
  remove().click(); // 行が無くなるので「閉じる」へ
  assert.equal(page.doc.activeElement, page.byId["cart-close"]);
});

test("在庫がすべて無い商品で、「ほかに在庫がある」と出さない", () => {
  const page = makePage("product.html", PLATE, {});
  const stock = page.window.SHOP.products[0].stock;
  Object.keys(stock).forEach((k) => { stock[k] = 0; });
  page.all("glaze-options")[0].click();
  assert.equal(page.byId["soldout-note"].hidden, false);
  assert.doesNotMatch(page.byId["soldout-note"].textContent, /在庫があります/);
});

// frame.js を動かす。framed は、枠の中で開かれたか
function runFrameGuard(framed) {
  const node = () => ({ style: { setProperty(key, value) { this[key] = value; } }, children: [], appendChild(child) { this.children.push(child); } });
  const content = node();
  const document = {
    documentElement: node(), body: node(), createElement: node,
    addEventListener(name, run) { if (name === "DOMContentLoaded") this.ready = run; }
  };
  document.body.children.push(content);
  const self = {};
  const window = { self, top: framed ? {} : self, location: { href: "https://example.com/" } };
  new Function("window", "document", read("frame.js"))(window, document);
  const during = document.documentElement.style.display;
  if (document.ready) document.ready();
  return { during, content, root: document.documentElement, body: document.body };
}

test("ほかのサイトの枠の中では、中身を隠して、新しい画面で開くリンクを出す", () => {
  const page = runFrameGuard(true);
  assert.equal(page.during, "none"); // 読みこみの途中も見せない
  assert.equal(page.content.style.display, "none");
  assert.equal(page.root.style.display, "");
  const link = page.body.children.at(-1).children[0];
  assert.equal(link.target, "_blank");
  assert.equal(link.href, "https://example.com/");
  PAGES.forEach((name) => assert.match(read(name).split("</head>")[0], /<script src="frame\.js"><\/script>/, name));
});

test("ふつうに開いたときは、枠の処理は何も変えない", () => {
  const page = runFrameGuard(false);
  assert.equal(page.during, undefined);
  assert.equal(page.content.style.display, undefined);
  assert.equal(page.body.children.length, 1);
});

test("外のフォントを読んでいることを、どのページの下にも書いてある", () => {
  PAGES.forEach((name) => {
    const html = read(name);
    assert.ok(html.includes("fonts.googleapis.com"), name);
    assert.match(html.slice(html.indexOf("<footer")), /フォント.*Google.*伝わります/, name);
  });
});
