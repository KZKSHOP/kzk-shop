const $ = s => document.querySelector(s);
let selectedCategory = null;
let products = [], cart = JSON.parse(localStorage.getItem("kzk-cart") || "[]");
const money = n => Number(n).toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400)}
function saveCart(){localStorage.setItem("kzk-cart",JSON.stringify(cart));$("#cart-count").textContent=cart.reduce((s,x)=>s+x.quantity,0)}
const offersFor=p=>p.offers?.length?p.offers:[{duration:"Prix unique",price:p.price}];
function renderProducts(){
 const grid=$("#products-grid");const visible=products.filter(p=>(p.category||"Autres")===selectedCategory);$("#product-total").textContent=`${visible.length} produit${visible.length>1?"s":""}`;
 if(!visible.length){grid.innerHTML='<div class="empty glass">Aucun produit pour le moment. Reviens bientôt !</div>';return}
 grid.innerHTML=visible.map(p=>`<article class="product-card"><div class="product-image">${p.image?`<img src="${p.image}" alt="">`:'<span class="image-placeholder">W</span>'}</div><div class="product-info"><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.description||"Produit numérique")}</p><div class="product-foot"><select class="offer-select" aria-label="Durée">${offersFor(p).map(o=>`<option value="${escapeHtml(o.duration)}">${escapeHtml(o.duration)} — ${money(o.price)}</option>`).join("")}</select><button class="btn btn-primary" data-add="${p.id}">Ajouter ＋</button></div></div></article>`).join("");
 grid.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{const duration=b.parentElement.querySelector("select").value;const item=cart.find(x=>x.id===b.dataset.add&&x.duration===duration);if(item)item.quantity++;else cart.push({id:b.dataset.add,duration,quantity:1});saveCart();toast("Ajouté au panier.")});
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderCart(){
 const lines=$("#cart-lines");let total=0;
 if(!cart.length)lines.innerHTML='<div class="empty">Ton panier est vide.</div>';
 else lines.innerHTML=cart.map((item,i)=>{const p=products.find(x=>x.id===item.id);if(!p)return "";const offer=offersFor(p).find(o=>o.duration===(item.duration||"Prix unique"));if(!offer)return `<div class="cart-line">Offre indisponible <button data-remove="${i}">Retirer</button></div>`;total+=offer.price*item.quantity;return `<div class="cart-line"><div><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(offer.duration)} · Quantité : ${item.quantity} · <button class="mini-btn" data-remove="${i}">Retirer</button></small></div><strong>${money(offer.price*item.quantity)}</strong></div>`}).join("");
 $("#cart-total").textContent=money(total);lines.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{cart=cart.filter((x,i)=>i!==Number(b.dataset.remove));saveCart();renderCart()});
}
$("#cart-open").onclick=()=>{$("#cart-modal").classList.remove("hidden");renderCart()};
document.querySelectorAll("[data-close]").forEach(x=>x.onclick=()=>$("#cart-modal").classList.add("hidden"));
$("#checkout").onclick=()=>toast("Démonstration : aucun paiement réel.");
(async()=>{try{const r=await fetch("/api/products");products=await r.json();if(window.shopSettings)renderCategoryCards(window.shopSettings);renderProducts();saveCart();const params=new URLSearchParams(location.search);if(params.get("payment")==="success")toast("Paiement confirmé. Merci !");if(params.get("payment")==="cancel")toast("Paiement annulé.");}catch{ $("#products-grid").innerHTML='<div class="empty">Impossible de charger les produits.</div>'}})();

function openCategory(c){selectedCategory=c;$("#category-title").textContent=c;$(".category-section").classList.add("hidden");$("#products").classList.remove("hidden");renderProducts();$("#products").scrollIntoView({behavior:"smooth"});}
$("#back-categories").onclick=()=>{selectedCategory=null;$("#products").classList.add("hidden");$(".category-section").classList.remove("hidden");};