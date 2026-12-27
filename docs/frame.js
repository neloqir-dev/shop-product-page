// ほかのサイトの枠(iframe)の中で開かれたときは、中身を出さず、新しい画面で開くリンクだけを出す。
// GitHub Pages では、枠を断る応答ヘッダー(X-Frame-Options、CSP の frame-ancestors)を付けられないための代わり。
// JavaScript が止められていると働かないので、ヘッダーほど強くない。ヘッダーを付けられる場所に置くときは、ヘッダーも付ける。
// ページの頭(head)で読みこむ。
if (window.top !== window.self) {
  document.documentElement.style.display = "none";
  document.addEventListener("DOMContentLoaded", function () {
    Array.prototype.forEach.call(document.body.children, function (node) {
      node.style.setProperty("display", "none", "important");
    });
    var note = document.createElement("p");
    note.id = "framed-note";
    note.textContent = "このページは、ほかのサイトの枠の中では表示しません。";
    var link = document.createElement("a");
    link.href = window.location.href;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "新しい画面で開く";
    note.appendChild(link);
    document.body.appendChild(note);
    document.documentElement.style.display = "";
  });
}
