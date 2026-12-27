// 画面の動き。計算は logic.js、絵は draw.js、店と商品は data.js にある。
// カートの中身は、このブラウザのタブの中(sessionStorage)にだけ置く。どこにも送信しない。
(function () {
  "use strict";

  var SHOP = window.SHOP;
  var L = window.ShopLogic;
  var D = window.ShopDraw;
  var CART_KEY = "hinata-cart";
  var REGION_KEY = "hinata-region";

  function $(id) { return document.getElementById(id); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  // 絵(SVG)は、data.js の値だけから作る。利用者の入力は入れない
  // fit が true のときは、その器が枠に収まる大きさで描く(一覧の札やカート用)。
  // false のときは、その商品のいちばん大きいサイズを基準に、同じ縮尺で描く(商品ページ用)
  function picture(viewId, product, glazeId, size, label, fit) {
    var view = D.VIEWS.filter(function (v) { return v.id === viewId; })[0] || D.VIEWS[0];
    var refD = fit ? size.d * 1.15 : Math.max.apply(null, product.sizes.map(function (s) { return s.d; }));
    var box = el("span", "pic");
    box.innerHTML = view.draw({
      shape: product.shape, size: size, glaze: SHOP.glazes[glazeId], refD: refD,
      id: product.id + glazeId + size.id + viewId, seed: product.id + glazeId + size.id, label: label
    });
    return box;
  }

  // ---------- 選んでいる場所(フォーカス) ----------
  // 色やサイズ、カートの行は、押すたびに作り直す。そのままだと、キーボードで選んでいた場所が
  // 分からなくなるので、名前を付けておき、作り直したあとに同じ名前のボタンへ戻す。
  // 同じボタンが無い・押せないときは、fallback の順に探す

  var spots = {};

  function spot(node, name, fallback) {
    node.spotName = name;
    node.spotFallback = fallback || [];
    spots[name] = node;
    return node;
  }

  function keepSpot(work) {
    var active = document.activeElement;
    var names = active && active.spotName ? [active.spotName].concat(active.spotFallback) : [];
    work();
    for (var i = 0; i < names.length; i++) {
      var node = spots[names[i]];
      if (!node || !node.isConnected || node.disabled) continue;
      if (node !== document.activeElement) node.focus({ preventScroll: true });
      return;
    }
  }

  // ---------- カート(保存) ----------

  var storage = (function () {
    try { window.sessionStorage.setItem("hinata-test", "1"); window.sessionStorage.removeItem("hinata-test"); return window.sessionStorage; }
    catch (error) { return null; }
  })();
  var memory = { cart: "[]", region: "" };

  function loadCart() { return L.tidyCart(SHOP, L.parseCart(storage ? storage.getItem(CART_KEY) : memory.cart)); }
  function saveCart(cart) {
    var text = JSON.stringify(cart);
    if (storage) storage.setItem(CART_KEY, text); else memory.cart = text;
  }
  function loadRegion() { return (storage ? storage.getItem(REGION_KEY) : memory.region) || SHOP.regions[0].id; }
  function saveRegion(id) { if (storage) storage.setItem(REGION_KEY, id); else memory.region = id; }

  var cart = loadCart();
  var onCartChange = [];

  function updateCart(next) {
    cart = next;
    saveCart(cart);
    refresh();
  }

  function refresh() {
    keepSpot(function () {
      renderCart();
      onCartChange.forEach(function (fn) { fn(); });
    });
  }

  // ---------- カートの小窓 ----------

  function renderCart() {
    var totals = L.cartTotals(SHOP, cart, loadRegion());
    $("cart-count").textContent = String(totals.count);
    $("cart-open").setAttribute("aria-label", "カートを開く(" + totals.count + "点)");
    var list = $("cart-lines");
    list.textContent = "";
    totals.lines.forEach(function (line) {
      var product = L.findProduct(SHOP, line.productId);
      var li = el("li", "cart-line");
      var thumb = el("a", "cart-thumb");
      thumb.href = "product.html?id=" + encodeURIComponent(line.productId) + "&glaze=" + encodeURIComponent(line.glazeId) + "&size=" + encodeURIComponent(line.sizeId);
      thumb.appendChild(picture("angle", product, line.glazeId, line.size, "", true));
      thumb.setAttribute("aria-label", line.name + "のページへ");
      li.appendChild(thumb);
      var body = el("div", "cart-body");
      body.appendChild(el("p", "cart-name", line.name));
      body.appendChild(el("p", "cart-detail", line.detail));
      var controls = el("div", "cart-controls");
      var qty = el("div", "qty qty-small");
      qty.setAttribute("role", "group");
      qty.setAttribute("aria-label", line.name + " " + line.detail + " の数量");
      var minus = el("button", "", "−");
      minus.type = "button";
      minus.setAttribute("aria-label", "1つ減らす");
      spot(minus, "minus/" + line.sku, ["cart-close"]);
      minus.addEventListener("click", function () { updateCart(L.setQuantity(SHOP, cart, line.sku, line.quantity - 1)); });
      var plus = el("button", "", "＋");
      plus.type = "button";
      plus.setAttribute("aria-label", "1つ増やす");
      spot(plus, "plus/" + line.sku, ["minus/" + line.sku]);
      plus.disabled = line.quantity >= line.max;
      plus.addEventListener("click", function () { updateCart(L.setQuantity(SHOP, cart, line.sku, line.quantity + 1)); });
      qty.appendChild(minus);
      qty.appendChild(el("output", "", String(line.quantity)));
      qty.appendChild(plus);
      controls.appendChild(qty);
      var remove = el("button", "cart-remove", "削除");
      remove.type = "button";
      spot(remove, "remove/" + line.sku, ["cart-close"]);
      remove.setAttribute("aria-label", line.name + " " + line.detail + " を削除");
      remove.addEventListener("click", function () { updateCart(L.setQuantity(SHOP, cart, line.sku, 0)); });
      controls.appendChild(remove);
      body.appendChild(controls);
      li.appendChild(body);
      li.appendChild(el("p", "cart-amount", L.yen(line.amount)));
      list.appendChild(li);
    });
    var empty = totals.count === 0;
    $("cart-empty").hidden = !empty;
    $("cart-sum").hidden = empty;
    $("sum-subtotal").textContent = L.yen(totals.subtotal);
    $("sum-shipping").textContent = totals.free ? "無料" : L.yen(totals.shipping) + "(" + totals.region.label + ")";
    $("sum-total").textContent = L.yen(totals.total);
    $("sum-note").textContent = L.shippingNote(SHOP, totals);
    if (empty) $("checkout-note").hidden = true;
  }

  function openCart() {
    hideToast();
    var dialog = $("cart");
    if (dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  }

  function closeCart() {
    var dialog = $("cart");
    if (typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open");
  }

  var toastTimer = null;
  function showToast(title, text) {
    $("toast-title").textContent = title;
    $("toast-text").textContent = text;
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 8000);
  }
  function hideToast() { $("toast").hidden = true; clearTimeout(toastTimer); }

  function initShared() {
    $("announce").textContent = SHOP.announce;
    var region = $("cart-region");
    SHOP.regions.forEach(function (r) {
      var option = el("option", "", r.label + "(" + L.yen(r.fee) + ")");
      option.value = r.id;
      region.appendChild(option);
    });
    region.value = loadRegion();
    region.addEventListener("change", function () { saveRegion(region.value); refresh(); });
    spot($("cart-open"), "cart-open").addEventListener("click", openCart);
    spot($("cart-close"), "cart-close").addEventListener("click", closeCart);
    $("cart").addEventListener("click", function (event) { if (event.target === $("cart")) closeCart(); }); // 外側を押したら閉じる
    $("toast-cart").addEventListener("click", openCart);
    $("toast-close").addEventListener("click", hideToast);
    $("checkout").addEventListener("click", function () { $("checkout-note").hidden = false; });
    renderCart();
    // 「戻る」で開いたページは、前の画面のまま出ることがある。ほかのページで変えたカートを読み直す
    window.addEventListener("pageshow", function (event) {
      if (!event.persisted) return;
      cart = loadCart();
      region.value = loadRegion();
      hideToast();
      refresh();
    });
  }

  // ---------- 商品の札(一覧) ----------

  function card(product) {
    var first = L.firstVariant(SHOP, product);
    var size = L.findSize(product, first.sizeId);
    var li = el("li", "card");
    var a = el("a", "card-link");
    a.href = "product.html?id=" + encodeURIComponent(product.id);
    var frame = el("span", "card-pic");
    frame.appendChild(picture("angle", product, first.glazeId, size, "", true));
    var total = L.totalStock(product);
    if (total === 0) frame.appendChild(el("span", "flag flag-out", "売り切れ"));
    else if (product.isNew) frame.appendChild(el("span", "flag flag-new", "新しく焼けました"));
    a.appendChild(frame);
    a.appendChild(el("span", "card-name", product.name));
    a.appendChild(el("span", "card-price", L.priceRange(product).text));
    var colors = el("span", "card-colors");
    product.glazes.forEach(function (id) {
      var dot = el("i", "dot");
      dot.style.background = SHOP.glazes[id].base;
      dot.setAttribute("aria-hidden", "true");
      colors.appendChild(dot);
    });
    colors.appendChild(el("span", "", product.glazes.map(function (id) { return SHOP.glazes[id].name; }).join("、")));
    a.appendChild(colors);
    li.appendChild(a);
    return li;
  }

  // ---------- トップページ ----------

  function initTop() {
    var grid = $("grid");
    SHOP.products.forEach(function (product) { grid.appendChild(card(product)); });
    $("hero-fact").textContent = L.yen(SHOP.freeShippingFrom) + "以上のお買い上げで送料無料。" + SHOP.shipDays + "。";

    var plate = L.findProduct(SHOP, "mamezara") || SHOP.products[0];
    var glazeList = $("glaze-list");
    Object.keys(SHOP.glazes).forEach(function (id) {
      var glaze = SHOP.glazes[id];
      var li = el("li", "glaze");
      var pic = el("span", "glaze-pic");
      pic.innerHTML = D.topView({ shape: "plate", size: plate.sizes[0], glaze: glaze, refD: 100, id: "g" + id, seed: "glaze" + id, label: "" });
      li.appendChild(pic);
      var name = el("p", "glaze-name", glaze.name);
      name.appendChild(el("span", "", glaze.yomi));
      li.appendChild(name);
      li.appendChild(el("p", "glaze-note", glaze.note));
      glazeList.appendChild(li);
    });

    var rows = $("fee-rows");
    SHOP.regions.forEach(function (r) {
      var tr = el("tr");
      var th = el("th", "", r.label);
      th.scope = "row";
      tr.appendChild(th);
      tr.appendChild(el("td", "", L.yen(r.fee)));
      rows.appendChild(tr);
    });
    $("fee-free").textContent = L.yen(SHOP.freeShippingFrom) + "以上のお買い上げで、どの地域も送料は無料です。";
    $("ship-days").textContent = SHOP.shipDays + "。";
  }

  // ---------- 商品ページ ----------

  function initProduct() {
    var params = new URLSearchParams(window.location.search);
    var product = L.findProduct(SHOP, params.get("id") || "");
    if (!product) { $("missing").hidden = false; $("crumb-name").textContent = "見つかりません"; return; }

    var choice = L.normalizeChoice(SHOP, product, params.get("glaze"), params.get("size"));
    var state = { glazeId: choice.glazeId, sizeId: choice.sizeId, view: "angle", quantity: 1 };

    document.title = product.name + "|ひなた窯(制作見本)";
    $("crumb-name").textContent = product.name;
    $("name").textContent = product.name;
    $("lead").textContent = product.lead;
    var story = $("story");
    product.story.forEach(function (text) { story.appendChild(el("p", "", text)); });

    var uses = $("uses");
    SHOP.care.forEach(function (item) {
      var li = el("li", "use use-" + item.state);
      var sign = el("span", "use-sign", { ok: "○", care: "△", ng: "×" }[item.state]);
      sign.setAttribute("aria-hidden", "true");
      li.appendChild(sign);
      var body = el("span", "use-body");
      body.appendChild(el("strong", "", item.label));
      body.appendChild(el("span", "use-state", { ok: "使えます", care: "気をつければ使えます", ng: "使えません" }[item.state]));
      body.appendChild(el("span", "use-note", item.note));
      li.appendChild(body);
      uses.appendChild(li);
    });

    var related = $("related");
    SHOP.products.filter(function (p) { return p.id !== product.id; }).slice(0, 4).forEach(function (p) { related.appendChild(card(p)); });

    function current() { return L.variant(SHOP, product, state.glazeId, state.sizeId); }

    function render() {
      var v = current();
      var size = v.size;
      var glaze = SHOP.glazes[state.glazeId];
      var stockState = L.stockState(v.stock, SHOP.lowStock);
      var room = L.roomFor(SHOP, v, cart);
      if (state.quantity > Math.max(1, room)) state.quantity = Math.max(1, room);

      // 絵
      var label = product.name + " " + glaze.name + " " + size.label;
      var stage = $("stage");
      stage.textContent = "";
      stage.appendChild(picture(state.view, product, state.glazeId, size, label + "(" + D.VIEWS.filter(function (x) { return x.id === state.view; })[0].label + ")"));
      var thumbs = $("thumbs");
      thumbs.textContent = "";
      D.VIEWS.forEach(function (view) {
        var li = el("li");
        var button = el("button", "thumb");
        button.type = "button";
        button.setAttribute("aria-pressed", String(view.id === state.view));
        button.appendChild(picture(view.id, product, state.glazeId, size, ""));
        button.appendChild(el("span", "thumb-label", view.label));
        button.addEventListener("click", function () { state.view = view.id; redraw(); });
        spot(button, "view/" + view.id);
        li.appendChild(button);
        thumbs.appendChild(li);
      });

      // 札
      var badges = $("badges");
      badges.textContent = "";
      if (product.isNew) badges.appendChild(el("span", "flag flag-new", "新しく焼けました"));

      // 価格と在庫
      $("price").textContent = L.yen(v.price);
      var stock = $("stock");
      stock.className = "stock stock-" + stockState.id;
      stock.textContent = stockState.text;

      // 色
      $("glaze-chosen").textContent = glaze.name;
      $("glaze-note").textContent = glaze.note;
      var glazeBox = $("glaze-options");
      glazeBox.textContent = "";
      L.glazeOptions(SHOP, product, state.sizeId).forEach(function (option) {
        var button = el("button", "swatch" + (option.stock === 0 ? " is-out" : ""));
        button.type = "button";
        button.setAttribute("aria-pressed", String(option.id === state.glazeId));
        button.setAttribute("aria-label", option.name + (option.stock === 0 ? "(このサイズは売り切れ)" : ""));
        var chip = el("span", "swatch-chip");
        chip.style.background = "radial-gradient(circle at 38% 34%, " + SHOP.glazes[option.id].base + " 0 55%, " + SHOP.glazes[option.id].deep + " 100%)";
        button.appendChild(chip);
        button.appendChild(el("span", "swatch-name", option.name));
        if (option.stock === 0) button.appendChild(el("span", "swatch-out", "売り切れ"));
        button.addEventListener("click", function () { state.glazeId = option.id; state.quantity = 1; clearMessage(); redraw(); });
        spot(button, "glaze/" + option.id);
        glazeBox.appendChild(button);
      });

      // サイズ
      $("size-chosen").textContent = size.label + "(" + L.sizeText(size) + ")";
      var sizeBox = $("size-options");
      sizeBox.textContent = "";
      L.sizeOptions(product, state.glazeId).forEach(function (option) {
        var button = el("button", "size" + (option.stock === 0 ? " is-out" : ""));
        button.type = "button";
        button.setAttribute("aria-pressed", String(option.id === state.sizeId));
        button.setAttribute("aria-label", option.label + " " + L.yen(option.price) + (option.stock === 0 ? "(この色は売り切れ)" : ""));
        button.appendChild(el("span", "size-label", option.label));
        button.appendChild(el("span", "size-use", option.use));
        button.appendChild(el("span", "size-price", option.stock === 0 ? "売り切れ" : L.yen(option.price)));
        button.addEventListener("click", function () { state.sizeId = option.id; state.quantity = 1; clearMessage(); redraw(); });
        spot(button, "size/" + option.id);
        sizeBox.appendChild(button);
      });

      // 数量とボタン
      var soldOut = v.stock <= 0;
      var full = !soldOut && room <= 0;
      $("qty").textContent = String(state.quantity);
      $("qty-minus").disabled = soldOut || state.quantity <= 1;
      $("qty-plus").disabled = soldOut || state.quantity >= room;
      var inCart = L.quantityInCart(cart, v.sku);
      $("qty-note").textContent = soldOut ? "" : inCart ? "カートに" + inCart + "点入っています" : "";
      var add = $("add");
      var barAdd = $("buybar-add");
      [add, barAdd].forEach(function (button) {
        button.disabled = soldOut || full;
        button.textContent = soldOut ? "売り切れです" : full ? "これ以上は入れられません" : "カートに入れる";
      });
      $("soldout-note").textContent = soldOut ? L.soldOutNote(product) : "";
      $("soldout-note").hidden = !soldOut;
      $("buybar-name").textContent = glaze.name + " / " + size.label;
      $("buybar-price").textContent = L.yen(v.price);

      // 案内
      var totals = L.cartTotals(SHOP, cart, loadRegion());
      $("assure-free").textContent = L.shippingNote(SHOP, totals) + (totals.count && !totals.free ? "" : "") + "送料は、" +
        SHOP.regions.map(function (r) { return r.label + " " + L.yen(r.fee); }).join("、") + "です。";
      $("assure-ship").textContent = SHOP.shipDays + "。";

      // 大きさと仕様
      var figure = $("spec-figure");
      figure.textContent = "";
      figure.appendChild(picture("dims", product, state.glazeId, size, label + "の大きさ。" + L.sizeText(size)));
      var rows = $("spec-rows");
      rows.textContent = "";
      L.specRows(SHOP, size).forEach(function (row) {
        var tr = el("tr");
        var th = el("th", "", row[0]);
        th.scope = "row";
        tr.appendChild(th);
        tr.appendChild(el("td", "", row[1]));
        rows.appendChild(tr);
      });

      // 選んだ種類を、URLに残す(同じURLを開けば同じ色とサイズになる)
      var url = "product.html?id=" + encodeURIComponent(product.id) + "&glaze=" + encodeURIComponent(state.glazeId) + "&size=" + encodeURIComponent(state.sizeId);
      try { window.history.replaceState(null, "", url); } catch (error) { /* file:// では使えないことがある */ }
    }

    function redraw() { keepSpot(render); }

    function clearMessage() { $("add-message").textContent = ""; }

    function add() {
      var v = current();
      var result = L.addToCart(SHOP, cart, v, state.quantity);
      if (result.added > 0) {
        state.quantity = 1;
        updateCart(result.cart);
        var totals = L.cartTotals(SHOP, result.cart, loadRegion());
        showToast("カートに入れました", v.name + "(" + v.glazeName + " / " + v.sizeLabel + ")を" + result.added + "点。" + L.shippingNote(SHOP, totals));
      }
      $("add-message").textContent = result.message;
      redraw();
    }

    spot($("qty-minus"), "qty-minus", ["qty-plus"]).addEventListener("click", function () { state.quantity = Math.max(1, state.quantity - 1); redraw(); });
    spot($("qty-plus"), "qty-plus", ["qty-minus"]).addEventListener("click", function () { state.quantity += 1; redraw(); });
    spot($("add"), "add", ["cart-open"]).addEventListener("click", add);
    spot($("buybar-add"), "buybar-add", ["cart-open"]).addEventListener("click", add);
    onCartChange.push(render);

    $("product").hidden = false;
    $("detail").hidden = false;
    $("related-block").hidden = false;
    $("buybar").hidden = false;
    render();

    // スマートフォンでは、上のボタンが画面の外に出たら、下に固定のボタンを出す
    if ("IntersectionObserver" in window) {
      var bar = $("buybar");
      new IntersectionObserver(function (entries) {
        bar.classList.toggle("is-shown", !entries[0].isIntersecting);
      }, { threshold: 0 }).observe($("add"));
    } else {
      $("buybar").classList.add("is-shown");
    }
  }

  initShared();
  if ($("grid")) initTop();
  if ($("product")) initProduct();
})();
