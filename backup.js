const fs=require('fs'),path=require('path');
module.exports=function(app,admin,express,DATA,UPLOADS,defaults){
const settings=path.join(DATA,'settings.json'), products=path.join(DATA,'products.json');
const read=(p,d)=>fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):d;
const write=(p,v)=>{fs.writeFileSync(p+'.tmp',JSON.stringify(v,null,2));fs.renameSync(p+'.tmp',p)};
const local=/^\/uploads\/([a-f0-9]{24}\.(?:png|jpe?g|webp|gif))$/i;
const image=v=>typeof v==='string'&&(local.test(v)||/^https:\/\/[^\s"<>]+$/i.test(v))?v:'';
function restore(b){
 if(b?.version!==1||!b.settings||!Array.isArray(b.products)||!b.images||typeof b.images!=='object')throw Error('Configuration invalide');
 const s={...defaults};for(const k of ['name','heading','subtitle','footer'])s[k]=String(b.settings[k]??s[k]).slice(0,300);
 for(const k of ['accent','background'])if(/^#[0-9a-f]{6}$/i.test(b.settings[k]))s[k]=b.settings[k];
 s.backgroundOpacity=Math.max(0,Math.min(70,Number(b.settings.backgroundOpacity)||0));s.backgroundImage=image(b.settings.backgroundImage);
 if(!Array.isArray(b.settings.categories))throw Error('Catégories invalides');s.categories=[...new Set(b.settings.categories.map(x=>String(x).slice(0,80)))].slice(0,50);s.categoryImages=Object.fromEntries(s.categories.map(c=>[c,image(b.settings.categoryImages?.[c])]));
 for(const k of ['discord','tiktok','youtube','instagram','twitter']){try{const u=new URL(b.settings[k]);if(u.protocol==='https:')s[k]=u.href}catch{}}
 const ids=new Set();const ps=b.products.map(p=>{if(!/^[a-zA-Z0-9-]{1,80}$/.test(p.id)||ids.has(p.id)||typeof p.title!=='string'||!Number.isFinite(p.price)||p.price<0)throw Error('Produit invalide');ids.add(p.id);const offers=p.offers??[{duration:'Prix unique',price:p.price}];if(!Array.isArray(offers)||!offers.length||offers.length>6||offers.some(o=>!['1 Day','1 Week','1 Month','6 Months','Lifetime','Prix unique'].includes(o.duration)||!Number.isFinite(o.price)||o.price<0||o.price>99999))throw Error('Tarif invalide');return {id:p.id,title:p.title.slice(0,300),description:String(p.description||'').slice(0,10000),category:String(p.category||'').slice(0,80),price:Math.min(...offers.map(o=>o.price)),offers:offers.map(o=>({duration:o.duration,price:o.price})),active:p.active!==false,image:image(p.image)}});
 const assets=[];for(const url of new Set([s.backgroundImage,...Object.values(s.categoryImages),...ps.map(p=>p.image)])){const m=local.exec(url);if(!m)continue;const raw=b.images[m[1]];if(typeof raw!=='string'||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))throw Error('Image manquante : '+m[1]);const buf=Buffer.from(raw,'base64');if(buf.length>5*1024*1024)throw Error('Image trop grande');assets.push([m[1],buf]);}
 for(const [name,buf] of assets)fs.writeFileSync(path.join(UPLOADS,name),buf);write(settings,s);write(products,ps);
}
const base=path.join(__dirname,'configuration-base.json');if(fs.existsSync(base)&&!fs.existsSync(path.join(DATA,'.base-loaded'))){restore(read(base,null));fs.writeFileSync(path.join(DATA,'.base-loaded'),'1')}
app.get('/api/admin/backup',admin,(_req,res)=>{try{const s={...defaults,...read(settings,{})},ps=read(products,[]),images={};for(const url of new Set([s.backgroundImage,...Object.values(s.categoryImages||{}),...ps.map(p=>p.image)])){const m=local.exec(url);if(m)images[m[1]]=fs.readFileSync(path.join(UPLOADS,m[1])).toString('base64')}res.attachment('configuration-base.json').json({version:1,settings:s,products:ps,images})}catch(e){res.status(400).json({error:'Export impossible : '+e.message})}});
app.post('/api/admin/backup',admin,express.json({limit:'50mb',type:'application/vnd.werryx.backup+json'}),(req,res)=>{try{restore(req.body);res.json({ok:true})}catch(e){res.status(400).json({error:e.message})}});
};
