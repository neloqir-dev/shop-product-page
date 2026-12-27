// 店の計算部分(種類の選択、在庫、カート、送料)。表示は app.js が受け持つ。
// ブラウザでは window.ShopLogic、テストでは require で読む。
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ShopLogic = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function yen(value) {
    return Math.round(value).toLocaleString("ja-JP") + "円";
  }

  function findProduct(shop, id) {
    for (var i = 0; i < shop.products.length; i++) if (shop.products[i].id === id) return shop.products[i];
    return null;
  }

  function findSize(product, sizeId) {
    for (var i = 0; i < product.sizes.length; i++) if (product.sizes[i].id === sizeId) return product.sizes[i];
    return null;
  }

  function key(glazeId, sizeId) { return glazeId + "-" + sizeId; }

  function stockOf(product, glazeId, sizeId) {
    var n = product.stock[key(glazeId, sizeId)];
    return typeof n === "number" && n > 0 ? n : 0;
  }

  // 色とサイズの組み合わせ(1つの種類)
  function variant(shop, product, glazeId, sizeId) {
    var size = findSize(product, sizeId);
    var glaze = shop.glazes[glazeId];
    if (!size || !glaze || product.glazes.indexOf(glazeId) === -1) return null;
    return {
      productId: product.id, glazeId: glazeId, sizeId: sizeId,
      sku: product.id + "/" + key(glazeId, sizeId),
      name: product.name, glazeName: glaze.name, sizeLabel: size.label,
      price: size.price, stock: stockOf(product, glazeId, sizeId), size: size
    };
  }

  // 最初に見せる種類: 在庫のあるものを優先する
  function firstVariant(shop, product) {
    for (var s = 0; s < product.sizes.length; s++) {
      for (var g = 0; g < product.glazes.length; g++) {
        if (stockOf(product, product.glazes[g], product.sizes[s].id) > 0) {
          return { glazeId: product.glazes[g], sizeId: product.sizes[s].id };
        }
      }
    }
    return { glazeId: product.glazes[0], sizeId: product.sizes[0].id };
  }

  // URLなどから来た選択を、ある種類に直す(無い色・サイズは最初の種類にする)
  function normalizeChoice(shop, product, glazeId, sizeId) {
    var first = firstVariant(shop, product);
    return {
      glazeId: product.glazes.indexOf(glazeId) !== -1 ? glazeId : first.glazeId,
      sizeId: findSize(product, sizeId) ? sizeId : first.sizeId
    };
  }

  // 在庫の書き方。low 以下なら「残り○点」
  function stockState(stock, low) {
    if (stock <= 0) return { id: "out", text: "売り切れ" };
    if (stock <= low) return { id: "low", text: "残り" + stock + "点" };
    return { id: "ok", text: "在庫あり" };
  }

  // 色ごと・サイズごとに、選べるかどうか(相手の選択に対して在庫があるか)
  function glazeOptions(shop, product, sizeId) {
    return product.glazes.map(function (id) {
      return { id: id, name: shop.glazes[id].name, stock: stockOf(product, id, sizeId) };
    });
  }

  function sizeOptions(product, glazeId) {
    return product.sizes.map(function (size) {
      return { id: size.id, label: size.label, use: size.use, price: size.price, stock: stockOf(product, glazeId, size.id) };
    });
  }

  function priceRange(product) {
    var prices = product.sizes.map(function (s) { return s.price; });
    var min = Math.min.apply(null, prices);
    var max = Math.max.apply(null, prices);
    return { min: min, max: max, text: min === max ? yen(min) : yen(min) + "〜" };
  }

  function totalStock(product) {
    var sum = 0;
    product.glazes.forEach(function (g) { product.sizes.forEach(function (s) { sum += stockOf(product, g, s.id); }); });
    return sum;
  }

  // 売り切れの種類を選んだときの案内。ほかに在庫があるかどうかで、終わりの文を変える
  function soldOutNote(product) {
    return "この色とサイズは売り切れです。次の窯出しの日は、ページのいちばん上でお知らせしています。" +
      (totalStock(product) > 0 ? "ほかの色・サイズには在庫があります。" : "ほかの色・サイズも、いまは売り切れです。");
  }

  // ---------- カート ----------
  // cart は [{ sku, productId, glazeId, sizeId, quantity }] の並び

  function quantityInCart(cart, sku) {
    for (var i = 0; i < cart.length; i++) if (cart[i].sku === sku) return cart[i].quantity;
    return 0;
  }

  // あと何個入れられるか(在庫と、1種類あたりの上限の小さいほう)
  function roomFor(shop, v, cart) {
    var limit = Math.min(v.stock, shop.maxPerItem);
    return Math.max(0, limit - quantityInCart(cart, v.sku));
  }

  // カートに入れる。入れられる数を超える分は入れず、理由を返す
  function addToCart(shop, cart, v, quantity) {
    var want = Math.max(1, Math.floor(Number(quantity) || 1));
    var room = roomFor(shop, v, cart);
    if (v.stock <= 0) return { cart: cart, added: 0, message: "この種類は売り切れです。" };
    if (room <= 0) {
      return { cart: cart, added: 0, message: v.stock <= shop.maxPerItem
        ? "在庫の" + v.stock + "点が、すでにカートに入っています。"
        : "1つの種類は、一度に" + shop.maxPerItem + "点までです。" };
    }
    var added = Math.min(want, room);
    var next = cart.map(function (line) { return Object.assign({}, line); });
    var found = false;
    next.forEach(function (line) { if (line.sku === v.sku) { line.quantity += added; found = true; } });
    if (!found) next.push({ sku: v.sku, productId: v.productId, glazeId: v.glazeId, sizeId: v.sizeId, quantity: added });
    return { cart: next, added: added, message: added < want ? "在庫の都合で、" + added + "点だけ入れました。" : "" };
  }

  function setQuantity(shop, cart, sku, quantity) {
    var next = [];
    cart.forEach(function (line) {
      if (line.sku !== sku) { next.push(Object.assign({}, line)); return; }
      var product = findProduct(shop, line.productId);
      var v = product && variant(shop, product, line.glazeId, line.sizeId);
      var limit = v ? Math.min(v.stock, shop.maxPerItem) : 0;
      var q = Math.min(Math.max(0, Math.floor(Number(quantity) || 0)), limit);
      if (q > 0) next.push(Object.assign({}, line, { quantity: q }));
    });
    return next;
  }

  // カートを、正しい行だけに整える。商品がなくなった行と売り切れた行は外し、
  // 商品の番号(sku)を付け直し、同じ種類の行は1つにまとめ、在庫と上限を超えた数は減らす
  function tidyCart(shop, cart) {
    var next = [];
    cart.forEach(function (line) {
      var product = findProduct(shop, line.productId);
      var v = product && variant(shop, product, line.glazeId, line.sizeId);
      if (!v) return;
      var quantity = Math.min(line.quantity, roomFor(shop, v, next));
      if (quantity <= 0) return;
      var same = next.filter(function (x) { return x.sku === v.sku; })[0];
      if (same) same.quantity += quantity;
      else next.push({ sku: v.sku, productId: v.productId, glazeId: v.glazeId, sizeId: v.sizeId, quantity: quantity });
    });
    return next;
  }

  // カートの中身を、表示できる行にする
  function cartLines(shop, cart) {
    var lines = [];
    tidyCart(shop, cart).forEach(function (line) {
      var product = findProduct(shop, line.productId);
      var v = variant(shop, product, line.glazeId, line.sizeId);
      var quantity = line.quantity;
      lines.push({
        sku: v.sku, productId: v.productId, glazeId: v.glazeId, sizeId: v.sizeId, shape: product.shape, size: v.size,
        name: v.name, detail: v.glazeName + " / " + v.sizeLabel, price: v.price, quantity: quantity,
        amount: v.price * quantity, max: Math.min(v.stock, shop.maxPerItem)
      });
    });
    return lines;
  }

  function findRegion(shop, regionId) {
    for (var i = 0; i < shop.regions.length; i++) if (shop.regions[i].id === regionId) return shop.regions[i];
    return shop.regions[0];
  }

  // 小計・送料・合計と、送料無料までの残り
  function cartTotals(shop, cart, regionId) {
    var lines = cartLines(shop, cart);
    var subtotal = 0;
    var count = 0;
    lines.forEach(function (line) { subtotal += line.amount; count += line.quantity; });
    var region = findRegion(shop, regionId);
    var free = subtotal >= shop.freeShippingFrom;
    var shipping = count === 0 || free ? 0 : region.fee;
    return {
      lines: lines, count: count, subtotal: subtotal, region: region,
      shipping: shipping, free: free && count > 0, untilFree: free ? 0 : shop.freeShippingFrom - subtotal,
      total: subtotal + shipping
    };
  }

  function shippingNote(shop, totals) {
    if (totals.count === 0) return yen(shop.freeShippingFrom) + "以上のお買い上げで、送料は無料です。";
    if (totals.free) return "送料は無料です(" + yen(shop.freeShippingFrom) + "以上のお買い上げ)。";
    return "あと" + yen(totals.untilFree) + "で、送料が無料になります。";
  }

  // 保存してあったカートを読む(形のおかしいものは捨てる)
  function parseCart(text) {
    try {
      var data = JSON.parse(text || "[]");
      if (!Array.isArray(data)) return [];
      return data.filter(function (line) {
        return line && typeof line.sku === "string" && typeof line.productId === "string" &&
          typeof line.glazeId === "string" && typeof line.sizeId === "string" &&
          typeof line.quantity === "number" && line.quantity > 0;
      }).map(function (line) {
        return { sku: line.sku, productId: line.productId, glazeId: line.glazeId, sizeId: line.sizeId, quantity: Math.floor(line.quantity) };
      });
    } catch (error) {
      return [];
    }
  }

  // 寸法の書き方
  function sizeText(size) {
    return "直径 約" + (size.d / 10) + "cm × 高さ 約" + (size.h / 10) + "cm";
  }

  function specRows(shop, size) {
    var rows = [
      ["大きさ", sizeText(size)],
      ["重さ", "約" + size.g + "g"]
    ];
    if (size.ml) rows.push(["容量", "約" + size.ml + "ml(ふちまで入れたとき)"]);
    rows.push(["素材", shop.material]);
    rows.push(["作った所", shop.origin]);
    return rows;
  }

  return {
    yen: yen, findProduct: findProduct, findSize: findSize, key: key, stockOf: stockOf,
    variant: variant, firstVariant: firstVariant, normalizeChoice: normalizeChoice,
    stockState: stockState, glazeOptions: glazeOptions, sizeOptions: sizeOptions,
    priceRange: priceRange, totalStock: totalStock, soldOutNote: soldOutNote,
    quantityInCart: quantityInCart, roomFor: roomFor, addToCart: addToCart, setQuantity: setQuantity, tidyCart: tidyCart,
    cartLines: cartLines, cartTotals: cartTotals, shippingNote: shippingNote, parseCart: parseCart,
    sizeText: sizeText, specRows: specRows
  };
});
