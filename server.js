require("dotenv").config();
const express = require("express");
const session = require("express-session");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const Stripe = require("stripe");

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 4000;
const ROOT = __dirname;
const DATA = path.join(ROOT, "data");
const UPLOADS = path.join(ROOT, "public", "uploads");
for (const dir of [DATA, UPLOADS]) fs.mkdirSync(dir, { recursive: true });

const productsFile = path.join(DATA, "products.json");
const ordersFile = path.join(DATA, "orders.json");
const keysFile = path.join(DATA, "keys.json");
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; }
}
function writeJson(file, value) { fs.writeFileSync(file, JSON.stringify(value, null, 2)); }

if (!fs.existsSync(productsFile)) writeJson(productsFile, [
  { id: "demo-1", title: "Pack Créatif", description: "Exemple de produit numérique à personnaliser.", price: 12.90, image: "", active: true }
]);
if (!fs.existsSync(ordersFile)) writeJson(ordersFile, []);
if (!fs.existsSync(keysFile)) writeJson(keysFile, []);

const appSession = session({
  secret: process.env.SESSION_SECRET || "dev-secret-change-this-before-publishing",
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 * 1000 }
});
app.use(appSession);
app.use(express.json({
  limit: "1mb",
  verify: (req, res, buf) => {
    if (req.originalUrl === "/api/stripe/webhook") req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(ROOT, "public")));
app.use("/uploads", express.static(UPLOADS));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, crypto.randomBytes(12).toString("hex") + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype))
});

const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
function admin(req, res, next) {
  if (req.session && req.session.admin) return next();
  return res.status(401).json({ error: "Connexion administrateur requise." });
}

const settingsFile = path.join(DATA, "settings.json");
const defaults = {name:"Werryx Mods", heading:"Catalogue", subtitle:"", footer:"Werryx Mods", accent:"#8b5cf6", background:"#09070f", backgroundImage:"", backgroundOpacity:25, discord:"",tiktok:"",youtube:"",instagram:"",twitter:"", categoryImages:{}, categories:["Mods", "Utilitaires"]};
function safeImage(value){const s=String(value||"").slice(0,2048);return /^(https:\/\/[^\s]+|\/uploads\/[a-f0-9]+\.(png|jpe?g|webp|gif))$/i.test(s)?s:"";}
app.post("/api/admin/settings/image",admin,upload.single("image"),(req,res)=>{if(!req.file)return res.status(400).json({error:"Image invalide"});res.json({url:"/uploads/"+req.file.filename});});
app.get("/api/settings", (_req,res)=>res.json({...defaults,...readJson(settingsFile,{})}));
app.put("/api/admin/settings", admin, (req,res)=>{const v={}; for(const k of ["name","heading","subtitle","footer"]) v[k]=String(req.body[k]??defaults[k]).slice(0,300); v.accent=/^#[0-9a-f]{6}$/i.test(req.body.accent)?req.body.accent:defaults.accent; v.categories=Array.isArray(req.body.categories)?req.body.categories.map(x=>String(x).trim().slice(0,80)).filter(Boolean).slice(0,50):defaults.categories; v.background=/^#[0-9a-f]{6}$/i.test(req.body.background)?req.body.background:defaults.background; v.backgroundImage=safeImage(req.body.backgroundImage); v.backgroundOpacity=Math.max(0,Math.min(70,Number(req.body.backgroundOpacity)||0)); v.categoryImages=Object.fromEntries(v.categories.map(c=>[c,safeImage(req.body.categoryImages?.[c])])); for(const k of ['discord', 'tiktok', 'youtube', 'instagram', 'twitter']){try{const u=new URL(String(req.body[k]||""));v[k]=u.protocol==="https:"?u.href:"";}catch{v[k]="";}} writeJson(settingsFile,v);res.json(v)});
app.get("/api/products", (_req, res) => {
  res.json(readJson(productsFile, []).filter(p => p.active).map(({ id, title, description, price, image, category, offers }) => ({ id, title, description, price, image, category, offers })));
});
app.post("/api/admin/login", (req, res) => {
  const expected = process.env.ADMIN_PASSWORD || "ChangeMoi123!";
  if (!req.body.password || req.body.password !== expected) return res.status(401).json({ error: "Mot de passe incorrect." });
  req.session.admin = true;
  res.json({ ok: true });
});
app.post("/api/admin/logout", admin, (req, res) => { req.session.destroy(() => res.json({ ok: true })); });
app.get("/api/admin/me", (req, res) => res.json({ authenticated: !!(req.session && req.session.admin) }));
app.get("/api/admin/products", admin, (_req, res) => res.json(readJson(productsFile, [])));
function parseOffers(body){try{const a=JSON.parse(body.offers);const allowed=['1 Day','1 Week','1 Month','6 Months','Lifetime','Prix unique'];if(!Array.isArray(a)||!a.length||a.length>6||new Set(a.map(x=>x.duration)).size!==a.length||a.some(x=>!allowed.includes(x.duration)||typeof x.price!=='number'||!Number.isFinite(x.price)||x.price<0||x.price>99999))return null;return a.map(x=>({duration:x.duration,price:Math.round(x.price*100)/100}));}catch{return null}}
app.post("/api/admin/products", admin, upload.single("image"), (req, res) => {
  const products = readJson(productsFile, []);
  const title = String(req.body.title || "").trim();
  const offers = parseOffers(req.body);
  if (!offers) return res.status(400).json({error:"Tarifs invalides."});
  const price = Math.min(...offers.map(o=>o.price));
  if (!title || !Number.isFinite(price) || price < 0) return res.status(400).json({ error: "Titre et prix valides obligatoires." });
  const product = {
    id: crypto.randomUUID(), title, description: String(req.body.description || "").trim(),
    price: Math.round(price * 100) / 100, offers,
    image: req.file ? "/uploads/" + req.file.filename : "",
    category: String(req.body.category || "").slice(0,80), active: req.body.active !== "false"
  };
  products.unshift(product); writeJson(productsFile, products); res.json(product);
});
app.put("/api/admin/products/:id", admin, upload.single("image"), (req, res) => {
  const products = readJson(productsFile, []);
  const p = products.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Produit introuvable." });
  const offers = parseOffers(req.body);
  if (!offers) return res.status(400).json({error:"Tarifs invalides."});
  const price = Math.min(...offers.map(o=>o.price));
  if (!String(req.body.title || "").trim() || !Number.isFinite(price) || price < 0) return res.status(400).json({ error: "Titre et prix valides obligatoires." });
  p.title = String(req.body.title).trim();
  p.category = String(req.body.category || "").slice(0,80);
  p.description = String(req.body.description || "").trim();
  p.price = Math.round(price * 100) / 100; p.offers = offers;
  p.active = req.body.active !== "false";
  if (req.file) p.image = "/uploads/" + req.file.filename;
  writeJson(productsFile, products); res.json(p);
});
app.delete("/api/admin/products/:id", admin, (req, res) => {
  writeJson(productsFile, readJson(productsFile, []).filter(p => p.id !== req.params.id));
  res.json({ ok: true });
});
app.get("/api/admin/keys", admin, (_req, res) => {
  const keys = readJson(keysFile, []);
  res.json(keys.map(k => ({ id: k.id, productId: k.productId, key: k.key, status: k.status, orderId: k.orderId })));
});
app.post("/api/admin/keys", admin, (req, res) => {
  const productId = String(req.body.productId || "");
  const raw = String(req.body.keys || "");
  const products = readJson(productsFile, []);
  if (!products.some(p => p.id === productId)) return res.status(400).json({ error: "Choisis un produit existant." });
  const existing = readJson(keysFile, []);
  const lines = [...new Set(raw.split(/\r?\n/).map(x => x.trim()).filter(Boolean))];
  if (!lines.length) return res.status(400).json({ error: "Ajoute au moins une clé." });
  const known = new Set(existing.map(k => k.key));
  const fresh = lines.filter(key => !known.has(key)).map(key => ({ id: crypto.randomUUID(), productId, key, status: "available", orderId: null }));
  writeJson(keysFile, existing.concat(fresh));
  res.json({ added: fresh.length, duplicates: lines.length - fresh.length });
});
app.get("/api/admin/orders", admin, (_req, res) => res.json(readJson(ordersFile, [])));

// Paiement Stripe hébergé. En production, la commande et la clé sont confirmées uniquement par webhook.
app.post("/api/checkout", async (req, res) => {
  return res.status(403).json({error:"Boutique de démonstration : paiement désactivé."});
  if (!stripe) return res.status(503).json({ error: "Paiement Stripe non configuré. Ajoute STRIPE_SECRET_KEY dans .env." });
  try {
    const cart = Array.isArray(req.body.items) ? req.body.items : [];
    if (!cart.length) return res.status(400).json({ error: "Panier vide." });
    const products = readJson(productsFile, []);
    const line_items = cart.map(item => {
      const p = products.find(x => x.id === item.id && x.active);
      if (!p) throw new Error("Un produit du panier est indisponible.");
      return { price_data: { currency: "eur", product_data: { name: p.title, description: p.description || undefined }, unit_amount: Math.round(p.price * 100) }, quantity: Math.max(1, Math.min(10, Number(item.quantity) || 1)) };
    });
    const checkout = await stripe.checkout.sessions.create({
      mode: "payment", line_items,
      success_url: (process.env.PUBLIC_URL || "http://localhost:4000") + "/?payment=success",
      cancel_url: (process.env.PUBLIC_URL || "http://localhost:4000") + "/?payment=cancel",
      metadata: { cart: JSON.stringify(cart) }
    });
    res.json({ url: checkout.url });
  } catch (e) { res.status(400).json({ error: e.message || "Impossible de créer le paiement." }); }
});

app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).send("Webhook non configuré");
  let event;
  try { event = stripe.webhooks.constructEvent(req.rawBody, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET); }
  catch (err) { return res.status(400).send(`Webhook Error: ${err.message}`); }
  if (event.type === "checkout.session.completed") {
    const sessionObj = event.data.object;
    let cart = [];
    try { cart = JSON.parse(sessionObj.metadata.cart || "[]"); } catch {}
    const products = readJson(productsFile, []);
    const keys = readJson(keysFile, []);
    const orders = readJson(ordersFile, []);
    const orderId = sessionObj.id;
    if (!orders.some(o => o.id === orderId)) {
      const delivered = [];
      for (const item of cart) {
        const product = products.find(p => p.id === item.id);
        const qty = Math.max(1, Math.min(10, Number(item.quantity) || 1));
        for (let i = 0; i < qty; i++) {
          const key = keys.find(k => k.productId === item.id && k.status === "available");
          if (key) { key.status = "assigned"; key.orderId = orderId; delivered.push({ product: product?.title || item.id, key: key.key }); }
        }
      }
      writeJson(keysFile, keys);
      orders.unshift({ id: orderId, email: sessionObj.customer_details?.email || "", amount: sessionObj.amount_total / 100, currency: sessionObj.currency, status: "paid", delivered, createdAt: new Date().toISOString() });
      writeJson(ordersFile, orders);
    }
  }
  res.json({ received: true });
});

require("./backup")(app,admin,express,DATA,UPLOADS,defaults);
app.listen(PORT, () => console.log(`KZK SHOP est lancé : http://localhost:${PORT}`));
