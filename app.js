// JoodKids Store (Firestore + Storage URLs)
// Currency: EGB
let all=[], view=[];
let activeCat="الكل", quick="all", searchText="", sortMode="reco";
let cart = load("jk_cart", {});
// migrate old cart keys with size
try{
  const migrated={};
  Object.entries(cart||{}).forEach(([k,v])=>{
    const id = String(k).split("|")[0];
    if(!migrated[id]) migrated[id]=v;
    else migrated[id].qty = (migrated[id].qty||0) + (v.qty||0);
    migrated[id].id = id;
  });
  cart=migrated;
  save("jk_cart",cart);
}catch(e){}

let company = {name:"JoodKids", phone:"", whatsapp:"", tagline:"Kids clothes", desc:"", delivery:"", map:"", fb:"", ig:""};

// ===== Image URL resolver (يدعم روابط Cloudinary و Firebase Storage paths/gs://) =====
const _imgCache = new Map();
function _isHttp(u){ return /^https?:\/\//i.test(String(u||"")); }
function _needsResolve(u){
  const s=String(u||"").trim();
  if(!s) return false;
  if(_isHttp(s)) return false;
  // gs://... أو path داخل الـ bucket مثل products/...
  return true;
}
async function resolveImageUrl(u){
  const key=String(u||"").trim();
  if(!key) return "";
  if(_isHttp(key)) return key;
  if(_imgCache.has(key)) return _imgCache.get(key);
  try{
    if(!storage) { _imgCache.set(key, key); return key; }
    const ref = key.startsWith("gs://") ? storage.refFromURL(key) : storage.ref(key);
    const url = await ref.getDownloadURL();
    _imgCache.set(key, url);
    return url;
  }catch(e){
    _imgCache.set(key, "");
    return "";
  }
}
function attachImgFallback(imgEl){
  if(!imgEl) return;
  imgEl.addEventListener("error",()=>{
    imgEl.style.opacity="0";
    imgEl.closest?.(".thumb")?.classList.add("noimg");
  }, {once:true});
}

const $=(id)=>document.getElementById(id);
const categoryList=$("categoryList"), categoryListMobile=$("categoryListMobile");
const grid=$("grid"), emptyState=$("emptyState"), resultCount=$("resultCount");
const crumbCat=$("crumbCat");
const sortSelect=$("sortSelect"), sortSelectMobile=$("sortSelectMobile");
const searchInput=$("searchInput"), clearSearch=$("clearSearch");
const openFilters=$("openFilters"), filtersDrawer=$("filtersDrawer"), filtersBg=$("filtersBg"), closeFilters=$("closeFilters");
const openCart=$("openCart"), cartDrawer=$("cartDrawer"), cartBg=$("cartBg"), closeCart=$("closeCart");
const cartItems=$("cartItems"), cartTotal=$("cartTotal"), cartCount=$("cartCount"), note=$("note");
const waOrderBtn=$("waOrder"), clearCartBtn=$("clearCart");
const checkoutModal=$("checkoutModal"), checkoutBg=$("checkoutBg"), closeCheckout=$("closeCheckout");
const cName=$("cName"), cPhone=$("cPhone"), cCity=$("cCity"), cAddress=$("cAddress");
const shipCompany=$("shipCompany"), payMethod=$("payMethod");
const sendWABtn=$("sendWA"), backToCartBtn=$("backToCart");
const mobileCartBtn=document.getElementById("mobileCartBtn");
const mobileCartBar=document.getElementById("mobileCartBar");
const mobileCartCount=document.getElementById("mobileCartCount");
const mobileCartTotal=document.getElementById("mobileCartTotal");

// product modal
const productModal=$("productModal"), productBg=$("productBg"), closeProduct=$("closeProduct");
const mName=$("mName"), mMeta=$("mMeta"), mImg=$("mImg"), mGallery=$("mGallery"), mTags=$("mTags"), mDesc=$("mDesc");
const sizeGrid=$("sizeGrid"), mPrice=$("mPrice"), decQty=$("decQty"), incQty=$("incQty"), qtyNum=$("qtyNum"), addToCartBtn=$("addToCartBtn");
let activeProduct=null, qty=1;

init();

async function init(){
  $("year").textContent=new Date().getFullYear();
  bindUI();
  await loadCompany();
  await loadProducts();
  if(mobileCartBar){
    const mq=window.matchMedia("(max-width: 980px)");
    const set=()=>mobileCartBar.style.display = mq.matches ? "block" : "none";
    set();
    try{ mq.addEventListener("change", set); }catch(e){}
  }
  buildCategories();
  applyFilters(); render(); updateCartUI();
}

function bindUI(){
  searchInput.addEventListener("input",(e)=>{searchText=(e.target.value||"").trim(); applyFilters(); render();});
  clearSearch.addEventListener("click",()=>{searchText=""; searchInput.value=""; applyFilters(); render(); searchInput.focus();});
  sortSelect.addEventListener("change",(e)=>{sortMode=e.target.value; sortSelectMobile.value=sortMode; applyFilters(); render();});
  sortSelectMobile.addEventListener("change",(e)=>{sortMode=e.target.value; sortSelect.value=sortMode; applyFilters(); render();});

  document.querySelectorAll("[data-tag]").forEach(btn=>btn.addEventListener("click",()=>setQuick(btn.dataset.tag||"all")));

  openFilters.addEventListener("click",()=>setFilters(true));
  closeFilters.addEventListener("click",()=>setFilters(false));
  filtersBg.addEventListener("click",()=>setFilters(false));

  openCart.addEventListener("click",()=>setCart(true));
  if(mobileCartBtn){ mobileCartBtn.addEventListener("click", ()=>setCart(true)); }
  closeCart.addEventListener("click",()=>setCart(false));
  cartBg.addEventListener("click",()=>setCart(false));

  clearCartBtn.addEventListener("click",()=>{cart={}; save("jk_cart",cart); updateCartUI();});
  waOrderBtn.addEventListener("click",()=>{
    if(Object.keys(cart).length===0){alert("السلة فاضية."); return;}
    setCart(false);
    setCheckout(true);
  });

  
  checkoutBg.addEventListener("click",()=>setCheckout(false));
  closeCheckout.addEventListener("click",()=>setCheckout(false));
  backToCartBtn.addEventListener("click",()=>{setCheckout(false); setCart(true);});

  // shipCompany أصبح حقل كتابة يدوي

  sendWABtn.addEventListener("click",()=>{
    if(Object.keys(cart).length===0){alert("السلة فاضية."); setCheckout(false); return;}
    const name=(cName.value||"").trim();
    const phone=(cPhone.value||"").trim();
    const city=(cCity.value||"").trim();
    const addr=(cAddress.value||"").trim();
    const pay=(payMethod.value||"").trim();
    const ship=(shipCompany.value||"").trim();
    if(!name || !phone){ alert("اكتب الاسم ورقم الموبايل."); return; }
    if(!addr){ alert("اكتب العنوان."); return; }
    // Save last checkout
    save("jk_checkout",{name, phone, city, address:addr, pay, shipCompany:ship});
    const msg=buildWA({name, phone, city, addr, pay, ship});
    if(!company.whatsapp){alert("ضع رقم واتساب من لوحة الإدارة."); return;}
    window.open(`https://wa.me/${company.whatsapp}?text=${encodeURIComponent(msg)}`,"_blank");
  });

productBg.addEventListener("click",()=>setProduct(false));
  closeProduct.addEventListener("click",()=>setProduct(false));
  decQty.addEventListener("click",()=>setQty(qty-1));
  incQty.addEventListener("click",()=>setQty(qty+1));
  addToCartBtn.addEventListener("click",()=>{ if(!activeProduct){return;} addToCart(activeProduct, qty); setProduct(false); });

  document.addEventListener("keydown",(e)=>{ if(e.key==="Escape"){setFilters(false);setCart(false);setProduct(false);} });
}

async function loadCompany(){
  try{
    const snap=await db.collection("company").doc("profile").get();
    if(snap.exists) company={...company, ...snap.data()};
  }catch(e){}

  $("companyName").textContent=company.name||"JoodKids";
  $("companyCopy").textContent=company.name||"JoodKids";
  $("companyTag").textContent=company.tagline||"Kids clothes";
  $("companyDesc").textContent=company.desc||"—";
  $("companyDelivery").textContent=company.delivery?`🚚 ${company.delivery}`:"🚚 —";
  $("companyPhone").textContent=company.phone?`☎ ${company.phone}`:"☎ —";
  $("footerCompany").textContent=`${company.name||"JoodKids"} • ${company.phone||""}`.trim();

  const setLink=(id,url)=>{const a=$(id); if(url){a.href=url; a.style.opacity="1";} else {a.href="#"; a.style.opacity=".6";}};
  setLink("fbLink",company.fb); setLink("igLink",company.ig); setLink("mapLink",company.map);
}

function computeCatKey(code){
  const n=Math.abs(Number(code||0));
  const s=String(n);
  return (n>=1000)?s.slice(0,2):s.slice(0,1);
}

async function loadProducts(){
  // Realtime listener حتى تظهر الأصناف فورًا للمشاهد
  return new Promise((resolve) => {
    let first = true;
    db.collection("products").onSnapshot((snap)=>{
      all=snap.docs.map(d=>({id:d.id, ...d.data()}));
      all.forEach(p=>{
        p.code=Number(p.code||0);
        p.catKey=p.catKey||computeCatKey(p.code);
        p.currency=p.currency||"EGB";
        p.price=Number(p.price||0);
        p.tags=Array.isArray(p.tags)?p.tags:[];
        p.sizes=Array.isArray(p.sizes)?p.sizes:[];
        p.images=Array.isArray(p.images)?p.images:[];
        // images can be [{url,path}] or urls
        const rawUrls=p.images.map(x=>typeof x==="string"?x:(x?.url||""))
          .map(x=>String(x||"").trim())
          .filter(Boolean);
        // اعرض الموجود فورًا (لو http) ثم حلّ روابط التخزين/gs:// في الخلفية
        const firstHttp = rawUrls.find(u=>_isHttp(u)) || "";
        p.mainImageUrl = _isHttp(p.mainImageUrl) ? p.mainImageUrl : (p.mainImageUrl||firstHttp||rawUrls[0]||"");
        p._urls = rawUrls;

        // resolve non-http urls (Firebase Storage paths)
        if(p._urls.some(_needsResolve) || _needsResolve(p.mainImageUrl)){
          (async()=>{
            const resolved = await Promise.all(p._urls.map(u=>_needsResolve(u)?resolveImageUrl(u):u));
            const main = _needsResolve(p.mainImageUrl) ? await resolveImageUrl(p.mainImageUrl) : p.mainImageUrl;
            p._urls = resolved.filter(Boolean);
            p.mainImageUrl = main || p._urls[0] || "";
            render();
          })();
        }
      });
      buildCategories();
      applyFilters();
      render();
      if(first){ first=false; resolve(); }
    }, (err)=>{
      console.error("Products snapshot error", err);
      // fallback: try once
      db.collection("products").get().then((snap)=>{
        all=snap.docs.map(d=>({id:d.id, ...d.data()}));
        buildCategories(); applyFilters(); render();
        if(first){ first=false; resolve(); }
      }).catch(()=>{ if(first){ first=false; resolve(); }});
    });
  });
}


function buildCategories(){
  const keys=Array.from(new Set(all.map(p=>p.catKey))).sort((a,b)=>Number(a)-Number(b));
  const list=["الكل", ...keys.map(k=>`تصنيف ${k}`)];
  const build=(wrap)=>{
    wrap.innerHTML="";
    list.forEach(label=>{
      const key=(label==="الكل")?"الكل":label.split(" ").pop();
      const btn=document.createElement("button");
      btn.type="button";
      btn.className="sideItem"+((activeCat===key)?" active":"");
      btn.innerHTML=`<span>${label}</span><span class="muted small">›</span>`;
      btn.addEventListener("click",()=>{
        activeCat=key;
        crumbCat.textContent=(key==="الكل")?"كل المنتجات":`تصنيف ${key}`;
        applyFilters(); render(); setFilters(false);
        categoryList.querySelectorAll(".sideItem").forEach(x=>x.classList.remove("active"));
        categoryListMobile.querySelectorAll(".sideItem").forEach(x=>x.classList.remove("active"));
        btn.classList.add("active");
      });
      wrap.appendChild(btn);
    });
  };
  build(categoryList); build(categoryListMobile);
}

function setQuick(tag){
  quick=tag;
  document.querySelectorAll("[data-tag]").forEach(b=>b.classList.toggle("active", b.dataset.tag===quick));
  applyFilters(); render();
}

function applyFilters(){
  const s=searchText.toLowerCase();
  view=all.filter(p=>{
    const catOk=(activeCat==="الكل")?true:p.catKey===activeCat;
    const searchOk=!s?true:(String(p.code).includes(s)||(p.name||"").toLowerCase().includes(s)||(p.desc||"").toLowerCase().includes(s));
    const tagOk=(quick==="all")?true:(p.tags||[]).includes(quick);
    return catOk && searchOk && tagOk;
  });

  if(sortMode==="price_asc") view.sort((a,b)=>a.price-b.price);
  if(sortMode==="price_desc") view.sort((a,b)=>b.price-a.price);
  if(sortMode==="name") view.sort((a,b)=>(a.name||"").localeCompare(b.name||"","ar"));
  if(sortMode==="code") view.sort((a,b)=>a.code-b.code);
}

function render(){
  resultCount.textContent=`${view.length} منتج`;
  grid.innerHTML="";
  if(view.length===0){ emptyState.hidden=false; return; }
  emptyState.hidden=true;

  view.forEach(p=>{
    const card=document.createElement("article");
    card.className="card";
    card.innerHTML = `
      <div class="thumb">
        <img loading="lazy" src="${esc(p.mainImageUrl||"")}" alt="${esc(p.name||"")}">
        <div class="tag">كود ${esc(p.code)}</div>
      </div>
      <div class="cardBody">
        <div class="titleRow">
          <h3 class="pName">${esc(p.name||"")}</h3>
          <div class="price">${money(p.price)} ${esc(p.currency)}</div>
        </div>
        <div class="pDesc">${esc(p.desc||"")}</div>
        <div class="cardActions">
          <button class="addBtn" type="button">عرض / إضافة</button>
          <span class="bSmall">${badgeText(p.tags||[])}</span>
        </div>
      </div>
    `;
    card.querySelector(".addBtn").addEventListener("click",(e)=>{e.stopPropagation(); openProduct(p.id);});
    card.addEventListener("click",()=>openProduct(p.id));
    attachImgFallback(card.querySelector("img"));
    grid.appendChild(card);
  });
}

function badgeText(tags){
  if(tags.includes("offer")) return "عرض";
  if(tags.includes("new")) return "جديد";
  if(tags.includes("popular")) return "الأكثر";
  return "—";
}

function openProduct(id){
  const p=all.find(x=>x.id===id); if(!p) return;
  activeProduct=p; qty=1; qtyNum.textContent="1";

  mName.textContent=p.name||"";
  mMeta.textContent=`كود ${p.code} • تصنيف ${p.catKey}`;
  mDesc.textContent=p.desc||"";
  mPrice.textContent=`${money(p.price)} ${p.currency}`;

  mTags.innerHTML="";
  (p.tags||[]).forEach(t=>{
    const s=document.createElement("span");
    s.className="tagP";
    s.textContent=(t==="offer")?"عرض":(t==="new")?"جديد":(t==="popular")?"الأكثر":t;
    mTags.appendChild(s);
  });

  const urls = p._urls?.length ? p._urls : (p.mainImageUrl?[p.mainImageUrl]:[]);
  mImg.src = urls[0]||"";
  attachImgFallback(mImg);
  mGallery.innerHTML="";
  urls.slice(0,10).forEach(url=>{
    const b=document.createElement("button");
    b.type="button";
    b.className="gThumb";
    b.innerHTML=`<img loading="lazy" src="${esc(url)}" alt="">`;
    b.addEventListener("click",()=>{mImg.src=url;});
    attachImgFallback(b.querySelector("img"));
    mGallery.appendChild(b);
  });

  sizeGrid.innerHTML="";
  const sizes = (p.sizes||[]).length ? p.sizes : ["6","12","18"];
  sizes.forEach((sz)=>{
    const chip=document.createElement("div");
    chip.className="optBtn";
    chip.style.opacity="0.9";
    chip.style.cursor="default";
    chip.textContent=sz;
    sizeGrid.appendChild(chip);
  });
setProduct(true);
}

function setQty(n){
  qty=Math.max(1,Math.min(99,Number(n)||1));
  qtyNum.textContent=String(qty);
}
function setFilters(open){
  filtersDrawer.classList.toggle("open",!!open);
  filtersDrawer.setAttribute("aria-hidden", open?"false":"true");
}
function setCart(open){
  cartDrawer.classList.toggle("open",!!open);
  cartDrawer.setAttribute("aria-hidden", open?"false":"true");
  if(open) renderCart();
}
function setProduct(open){
  productModal.classList.toggle("open",!!open);
  productModal.setAttribute("aria-hidden", open?"false":"true");
}


function setCheckout(open){
  checkoutModal.classList.toggle("open",!!open);
  checkoutModal.setAttribute("aria-hidden", open?"false":"true");
  if(open){
    // load last values
    const last = load("jk_checkout", {});
    cName.value = last.name || "";
    cPhone.value = last.phone || "";
    cCity.value = last.city || "";
    cAddress.value = last.address || "";
    payMethod.value = last.pay || payMethod.value;
    shipCompany.value = last.shipCompany || shipCompany.value;
  }
}
function addToCart(p,q){
  const key=`${p.id}`;
  const sizesText = (p.sizes||[]).join(", ");
  if(!cart[key]) cart[key]={id:p.id, code:p.code, name:p.name, qty:0, price:p.price, currency:p.currency, image:p.mainImageUrl, sizesText};
  cart[key].qty += q;
  if(cart[key].qty<=0) delete cart[key];
  save("jk_cart",cart);
  updateCartUI();
}

function renderCart(){
  const items=Object.values(cart);
  if(items.length===0){
    cartItems.innerHTML=`<div class="sideCard"><div style="font-weight:1000">السلة فاضية</div><div class="muted">أضف منتجات.</div></div>`;
    return;
  }
  cartItems.innerHTML="";
  items.forEach(it=>{
    const row=document.createElement("div");
    row.className="cItem";
    row.innerHTML=`
      <div class="cImg"><img loading="lazy" src="${esc(it.image||"")}" alt=""></div>
      <div class="cMain">
        <div class="cName">${esc(it.name)} <span class="muted small">(المقاسات المتاحة: ${esc(it.sizesText||"-")})</span></div>
        <div class="cMeta">
          <div class="qty">
            <button class="qBtn" data-dec>−</button>
            <span class="qNum">${it.qty}</span>
            <button class="qBtn" data-inc>+</button>
          </div>
          <button class="trash" data-del>حذف</button>
        </div>
      </div>
    `;
    attachImgFallback(row.querySelector("img"));
    row.querySelector("[data-dec]").addEventListener("click",()=>{it.qty-=1; if(it.qty<=0) delete cart[`${it.id}`]; else cart[`${it.id}`].qty=it.qty; save("jk_cart",cart); updateCartUI();});
    row.querySelector("[data-inc]").addEventListener("click",()=>{it.qty+=1; cart[`${it.id}`].qty=it.qty; save("jk_cart",cart); updateCartUI();});
    row.querySelector("[data-del]").addEventListener("click",()=>{delete cart[`${it.id}`]; save("jk_cart",cart); updateCartUI();});
    cartItems.appendChild(row);
  });
}

function updateCartUI(){
  const items=Object.values(cart);
  const _cnt=items.reduce((a,x)=>a+x.qty,0);
  cartCount.textContent=String(_cnt);
  if(mobileCartCount) mobileCartCount.textContent=String(_cnt);
  const total=items.reduce((a,x)=>a+x.qty*x.price,0);
  cartTotal.textContent=`${money(total)} EGB`;
  if(mobileCartTotal) mobileCartTotal.textContent=`${money(total)} EGB`;
  if(cartDrawer.classList.contains("open")) renderCart();
}

function buildWA(cust={}){
  const items=Object.values(cart);
  if(items.length===0) return "";
  const lines=[`طلب جديد من ${company.name||"JoodKids"} ✅`,"—"];
  if(cust && (cust.name||cust.phone||cust.addr||cust.ship||cust.pay)){
    if(cust.name) lines.push(`العميل: ${cust.name}`);
    if(cust.phone) lines.push(`الموبايل: ${cust.phone}`);
    if(cust.city) lines.push(`المدينة: ${cust.city}`);
    if(cust.addr) lines.push(`العنوان: ${cust.addr}`);
    if(cust.ship) lines.push(`شركة الشحن: ${cust.ship}`);
    if(cust.pay) lines.push(`طريقة الدفع: ${cust.pay}`);
    lines.push("—");
  }
  items.forEach(it=>lines.push(`• ${it.name} (كود ${it.code}) × ${it.qty} = ${money(it.qty*it.price)} ${it.currency}\n  المقاسات المتاحة: ${it.sizesText||"-"}`));
  lines.push("—");
  const total=items.reduce((a,x)=>a+x.qty*x.price,0);
  lines.push(`الإجمالي: ${money(total)} EGB`);
  const n=(note.value||"").trim();
  if(n){ lines.push("—"); lines.push(`ملاحظة: ${n}`); }
  lines.push("شكراً 🌟");
  return lines.join("\n");
}

function money(n){ try{return new Intl.NumberFormat("ar-EG",{maximumFractionDigits:0}).format(Number(n||0));}catch{return String(n||0);} }
function esc(s){ return String(s||"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;"); }
function save(k,v){ localStorage.setItem(k, JSON.stringify(v)); }
function load(k,d){ try{return JSON.parse(localStorage.getItem(k)||JSON.stringify(d));}catch{return d;} }
