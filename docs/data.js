// 店と商品のデータ(架空)。実際の店では、ここを商品の表(スプレッドシートやネットショップの管理画面)から作ります。
// ブラウザでは window.SHOP、テストでは require で読む。
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SHOP = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // 釉薬(色)。base は器の地の色、deep は溜まりの濃い色、speck は鉄粉の点の色
  var GLAZES = {
    shiro: { name: "白釉", yomi: "しろ", base: "#efeae0", deep: "#d9d2c3", speck: "#8c7a63", note: "少し黄みのある、やわらかい白。料理の色を選びません。" },
    hai: { name: "灰釉", yomi: "はい", base: "#a9b3a6", deep: "#7f8c7e", speck: "#4f5a50", note: "木の灰から作る、薄い緑がかった灰色。溜まった所が濃く出ます。" },
    gosu: { name: "呉須", yomi: "ごす", base: "#2f4d7c", deep: "#1b2f52", speck: "#101b30", note: "深い藍色。白いごはんや麺がよく映えます。" },
    ame: { name: "飴釉", yomi: "あめ", base: "#a06c33", deep: "#6b4420", speck: "#3d2611", note: "つやのある茶色。使うほどに落ち着いた色になります。" }
  };

  // 使えるもの: ok=使える、care=気をつければ使える、ng=使えない
  var CARE_COMMON = [
    { id: "range", label: "電子レンジ", state: "ok", note: "あたため程度なら使えます" },
    { id: "dish", label: "食洗機", state: "care", note: "ほかの器と当たらないように置いてください" },
    { id: "oven", label: "オーブン", state: "ng", note: "急な熱で割れることがあります" },
    { id: "fire", label: "直火", state: "ng", note: "使えません" }
  ];

  // shape: plate(皿)・bowl(碗、鉢)・cup(湯のみ)・mug(マグ)
  // sizes の d=直径(mm)、h=高さ(mm)、g=重さ(g)、ml=容量(満水。皿は無し)
  // stock は「色-サイズ」ごとの在庫数
  var PRODUCTS = [
    {
      id: "rim-plate", name: "リムのある平皿", kana: "ひらざら", shape: "plate", isNew: true,
      lead: "縁を広めにとった、毎日の主菜の皿。",
      story: [
        "縁(リム)があるので、汁気のあるおかずを盛っても流れません。21cmは一人分の主菜に、24cmはワンプレートやパスタに向きます。",
        "ろくろで一枚ずつ挽いているため、縁の幅や厚みに少しずつ違いがあります。"
      ],
      glazes: ["shiro", "hai", "gosu"],
      sizes: [
        { id: "15", label: "15cm", use: "取り皿、ケーキ", d: 150, h: 20, g: 190, price: 2200 },
        { id: "21", label: "21cm", use: "主菜、朝食", d: 210, h: 25, g: 420, price: 3600 },
        { id: "24", label: "24cm", use: "ワンプレート、パスタ", d: 240, h: 28, g: 560, price: 4600 }
      ],
      stock: { "shiro-15": 8, "shiro-21": 2, "shiro-24": 5, "hai-15": 6, "hai-21": 4, "hai-24": 0, "gosu-15": 0, "gosu-21": 3, "gosu-24": 1 }
    },
    {
      id: "meshiwan", name: "飯碗", kana: "めしわん", shape: "bowl", isNew: false,
      lead: "手に収まる、少し浅めの形。",
      story: [
        "高台(底の輪)を小さめにして、持ったときに指がかかりやすくしています。小は軽めの一膳、大はしっかり一膳が入ります。",
        "内側の底に、釉薬が溜まって色が濃くなる所があります。"
      ],
      glazes: ["shiro", "hai", "gosu", "ame"],
      sizes: [
        { id: "s", label: "小", use: "軽めの一膳", d: 110, h: 55, g: 170, ml: 260, price: 2400 },
        { id: "l", label: "大", use: "しっかり一膳", d: 125, h: 62, g: 220, ml: 380, price: 2800 }
      ],
      stock: { "shiro-s": 7, "shiro-l": 9, "hai-s": 3, "hai-l": 0, "gosu-s": 5, "gosu-l": 2, "ame-s": 4, "ame-l": 6 }
    },
    {
      id: "mug", name: "マグカップ", kana: "まぐかっぷ", shape: "mug", isNew: true,
      lead: "指が2本入る、太めの取っ手。",
      story: [
        "たっぷり入れても持ちやすいよう、取っ手を太めに付けています。口が当たる縁は、薄く仕上げました。",
        "飴釉は、熱い飲みものを入れると色が少し深く見えます。"
      ],
      glazes: ["shiro", "hai", "ame"],
      sizes: [
        { id: "m", label: "ふつう", use: "コーヒー、お茶", d: 85, h: 80, g: 260, ml: 300, price: 3200 }
      ],
      stock: { "shiro-m": 6, "hai-m": 1, "ame-m": 0 }
    },
    {
      id: "hachi", name: "深めの鉢", kana: "はち", shape: "bowl", isNew: false,
      lead: "煮ものにも、麺にも。",
      story: [
        "汁ごと盛れる深さがあります。18cmは煮ものやサラダを数人分、21cmはうどんやラーメンの一人分が入ります。",
        "重ねてしまえるよう、縁を少し外に開いています。"
      ],
      glazes: ["hai", "gosu", "ame"],
      sizes: [
        { id: "18", label: "18cm", use: "煮もの、サラダ", d: 180, h: 65, g: 480, ml: 800, price: 4200 },
        { id: "21", label: "21cm", use: "麺、どんぶり", d: 210, h: 78, g: 680, ml: 1200, price: 5400 }
      ],
      stock: { "hai-18": 4, "hai-21": 3, "gosu-18": 2, "gosu-21": 0, "ame-18": 5, "ame-21": 2 }
    },
    {
      id: "yunomi", name: "湯のみ", kana: "ゆのみ", shape: "cup", isNew: false,
      lead: "厚手で、熱が手に伝わりにくい。",
      story: [
        "胴を少し厚めにして、熱いお茶を入れても持てるようにしています。そば猪口としても使えます。"
      ],
      glazes: ["shiro", "hai", "gosu", "ame"],
      sizes: [
        { id: "m", label: "ふつう", use: "お茶、そば猪口", d: 78, h: 68, g: 160, ml: 180, price: 1800 }
      ],
      stock: { "shiro-m": 12, "hai-m": 8, "gosu-m": 2, "ame-m": 9 }
    },
    {
      id: "mamezara", name: "豆皿", kana: "まめざら", shape: "plate", isNew: false,
      lead: "薬味、漬けもの、箸置きがわりに。",
      story: [
        "10cmに満たない小さな皿です。4色そろえて、食卓の差し色にする方が多い器です。"
      ],
      glazes: ["shiro", "hai", "gosu", "ame"],
      sizes: [
        { id: "9", label: "9cm", use: "薬味、漬けもの", d: 90, h: 15, g: 70, price: 980 }
      ],
      stock: { "shiro-9": 14, "hai-9": 10, "gosu-9": 7, "ame-9": 0 }
    }
  ];

  return {
    name: "ひなた窯",
    kana: "ひなたがま",
    tagline: "毎日つかう、土のうつわ",
    announce: "12月の窯出しは 12/12(土)です。年内の発送は 12/26(土)のご注文分までとなります。", // 曜日は2026年のもの
    freeShippingFrom: 11000,
    regions: [
      { id: "honshu", label: "本州・四国", fee: 880 },
      { id: "kyushu", label: "九州", fee: 1100 },
      { id: "far", label: "北海道・沖縄", fee: 1650 }
    ],
    shipDays: "ご注文から3営業日以内に発送します",
    lowStock: 3,       // この数以下になったら「残り○点」と出す
    maxPerItem: 6,     // 1つの種類を一度に買える数の上限
    glazes: GLAZES,
    care: CARE_COMMON,
    material: "陶器(半磁器土)",
    origin: "日本(架空の窯です)",
    products: PRODUCTS
  };
});
