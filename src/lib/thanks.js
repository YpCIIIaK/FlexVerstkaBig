(function () {
  "use strict";

  const root = document.querySelector("[data-thanks]");
  if (!root || !window.flexCart) return;

  const KZ = /^\/kz(\/|$)/.test(location.pathname);
  const { read, write, totals, DEVICES, STICKS, T } = window.flexCart;
  const L = KZ ? {
    courier: "Курьерлік жеткізу", tomorrow: "Ертең", slot: "14:00-ден 18:00-ге дейін", card: "Карта", online: "Онлайн төленді", cash: "Алған кезде төлеу",
    pcs: "дана", free: "Тегін", calc: "рәсімдеу кезінде есептеледі", set: "Бастапқы жиынтық",
  } : {
    courier: "Курьерская доставка", tomorrow: "Завтра", slot: "с 14:00 до 18:00", card: "Карта", online: "Оплачено онлайн", cash: "Оплата при получении",
    pcs: "шт.", free: "Бесплатно", calc: "рассчитывается при оформлении", set: "Стартовый набор",
  };

  let order = null;
  try { order = JSON.parse(sessionStorage.getItem("flex_last_order")); } catch (e) {}
  const cart = order && order.cart && order.cart.length ? order.cart : read().length ? read() : [
    { id: "device:violet", kind: "device", key: "violet", qty: 1 },
    { id: "device:blue", kind: "device", key: "blue", qty: 1 },
  ];
  const d = (order && order.data) || {};

  const $ = (s) => root.querySelector(s);
  const money = (n) => n.toLocaleString("ru-RU").replace(/ /g, " ") + " ₸";
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  if (order && order.id) $("[data-th-id]").textContent = "#" + order.id;

  const addr = [d.city || "Алматы", d.street || "пр. Аль-Фараби, 77", d.flat].filter(Boolean).join(", ");
  $("[data-th-delivery]").textContent = `${L.courier}, ${addr}`;
  const day = new Date(Date.now() + 864e5).toLocaleDateString(KZ ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long" });
  $("[data-th-date]").textContent = `${L.tomorrow}, ${day}, ${L.slot}`;
  const pay = d.pay || "card:c1";
  $("[data-th-pay]").textContent = pay === "cash" ? L.cash
    : pay === "other" ? `${L.card} (•••• ${String(d.card_number || "").replace(/\D/g, "").slice(-4) || "0000"}) — ${L.online}`
    : `Visa (•••• 7788) — ${L.online}`;

  const t = totals(cart);
  $("[data-th-count]").textContent = `(${t.qty})`;
  $("[data-co-items]").innerHTML = t.lines.map((i) => {
    const p = i.kind === "stick" ? STICKS[i.key] : DEVICES[i.key];
    const img = i.kind === "set" ? "/assets/images/starter-set-hero.webp?v=2" : p.img;
    const title = i.kind === "set" ? L.set : i.kind === "device" ? T.device : T.stick;
    const sub = i.kind === "stick" ? `${T.taste} ${p.name}` : `${T.color} ${DEVICES[i.key].name}`;
    return `<li class="co-item"><span class="co-item__img"><img src="${img}" alt="" /></span><span class="co-item__info"><b>${title}</b><small>${esc(sub)}</small><small>${i.qty} ${L.pcs}</small></span></li>`;
  }).join("");
  $("[data-sum-qty]").textContent = t.qty;
  $("[data-sum-goods]").textContent = money(t.goods);
  $("[data-sum-delivery]").textContent = t.hasSet ? L.calc : t.delivery ? money(t.delivery) : L.free;
  $("[data-sum-total]").textContent = money(t.total);

  if (order) write([]);
})();
