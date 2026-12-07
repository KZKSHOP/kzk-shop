const $ = s => document.querySelector(s);
let products = [], cart = JSON.parse(localStorage.getItem("kzk-cart") || "[]");
const money = n => Number(n).toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400)}
function saveCart(){localStorage.setItem("kzk-cart",JSON.stringify(cart));$("#cart-count").textContent=cart.reduce((s,x)=>s+x.quantity,0)}
function renderProducts(){
 const grid=$("#products-grid");const q=$("#search").value.toLowerCase(), c=$("#category-filter").value;const visible=products.filter(p=>(!c||p.category===c)&&(`${p.title} ${p.description}`).toLowerCase().includes(q));$("#product-total").textContent=`${products.length} produit${products.length>1?"s":""}`;
 if(!visible.length){grid.innerHTML='<div class="empty glass">Aucun produit pour le moment. Reviens bientôt !</div>';return}
 grid.innerHTML=visible.map(p=>`<article class="product-card"><div class="product-image">${p.image?`<img src="${p.image}" alt="">`:'<span class="image-placeholder">W</span>'}</div><div class="product-info"><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.description||"Produit numérique")}</p><div class="product-foot"><span class="price">${money(p.price)}</span><button class="btn btn-primary" data-add="${p.id}">Ajouter ＋</button></div></div></article>`).join("");
 grid.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{const item=cart.find(x=>x.id===b.dataset.add);if(item)item.quantity++;else cart.push({id:b.dataset.add,quantity:1});saveCart();toast("Ajouté au panier.")});
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderCart(){
 const lines=$("#cart-lines");let total=0;
 if(!cart.length)lines.innerHTML='<div class="empty">Ton panier est vide.</div>';
 else lines.innerHTML=cart.map(item=>{const p=products.find(x=>x.id===item.id);if(!p)return "";total+=p.price*item.quantity;return `<div class="cart-line"><div><strong>${escapeHtml(p.title)}</strong><small>Quantité : ${item.quantity} · <button class="mini-btn" data-remove="${p.id}">Retirer</button></small></div><strong>${money(p.price*item.quantity)}</strong></div>`}).join("");
 $("#cart-total").textContent=money(total);lines.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{cart=cart.filter(x=>x.id!==b.dataset.remove);saveCart();renderCart()});
}
$("#cart-open").onclick=()=>{$("#cart-modal").classList.remove("hidden");renderCart()};
document.querySelectorAll("[data-close]").forEach(x=>x.onclick=()=>$("#cart-modal").classList.add("hidden"));
$("#checkout").onclick=async()=>{if(!cart.length)return toast("Ton panier est vide.");try{const r=await fetch("/api/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart})});const d=await r.json();if(!r.ok)throw Error(d.error);location.href=d.url}catch(e){toast(e.message)}};
(async()=>{try{const r=await fetch("/api/products");products=await r.json();renderProducts();saveCart();const params=new URLSearchParams(location.search);if(params.get("payment")==="success")toast("Paiement confirmé. Merci !");if(params.get("payment")==="cancel")toast("Paiement annulé.");}catch{ $("#products-grid").innerHTML='<div class="empty">Impossible de charger les produits.</div>'}})();

$("#search").oninput=renderProducts;$("#category-filter").onchange=renderProducts;