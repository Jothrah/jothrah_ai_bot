/* JTHRAH_QUOTE_START — طلب عرض سعر للعملاء (عربي/إنجليزي) */
(function(){
  if(window.__JTH_QUOTE__)return;window.__JTH_QUOTE__=true;
  var API='https://jothrah-ai-bot.vercel.app/api/quotes';
  var STORE='446051475',MIN=10,MAXL=30;
  var EN=(document.documentElement.lang||'').toLowerCase().indexOf('en')===0||/^\/en(\/|$)/.test(location.pathname);
  var T=EN?{
    btn:'Get a quote',title:'Request a price quote',
    intro:'For bulk orders: pick products from our store, minimum 10 units per product.',
    tiers:'Discount: 5% from 10 units · 6% from 25 · 7% from 50. Shipping not included.',
    search:'Search products…',loading:'Loading products…',none:'No matching products',
    add:'Add',added:'Added',qty:'Qty',remove:'Remove',empty:'Add products to start your quote.',
    calc:'Show my quote',calcing:'Calculating…',minErr:'Minimum is 10 units for each product.',
    prod:'Product',price:'Price',disc:'Disc.',after:'After',total:'Total',
    sub:'Before discount',save:'You save',grand:'Quote total',
    name:'Full name',phone:'Mobile (05xxxxxxxx)',city:'City',notes:'Notes (optional)',
    submit:'Complete order',sending:'Sending…',back:'Edit products',
    okT:'Request received',okB:'Your quote number is {r}. We will review it and send you a payment link on WhatsApp.',
    close:'Close',sar:'SAR',
    err:{phone:'Enter a valid Saudi mobile starting with 05.',rate:'We already received your request. We will contact you soon.',empty:'These products are not available right now.',server:'Something went wrong, please try again or message us on WhatsApp.',invalid:'Please fill in your name, mobile and city.',min_qty:'Minimum is 10 units for each product.'},
    skipped:'Some products are unavailable and were removed.',
    bT:'Buying in bulk? Get a quote',bS:'From 10 units per product: 5% off · 25 units 6% · 50 units 7%',bB:'Request a quote'
  }:{
    btn:'عرض سعر',title:'اطلب عرض سعر',
    intro:'للطلبات بالجملة: اختر منتجاتك من المتجر، وأقل كمية 10 عبوات من كل منتج.',
    tiers:'الخصم: 5% من 10 عبوات · 6% من 25 · 7% من 50. السعر لا يشمل الشحن.',
    search:'ابحث عن منتج…',loading:'جاري تحميل المنتجات…',none:'ما فيه منتج بهذا الاسم',
    add:'إضافة',added:'مضاف',qty:'الكمية',remove:'حذف',empty:'أضف منتجات عشان يطلع لك عرض السعر.',
    calc:'اعرض السعر',calcing:'جاري الحساب…',minErr:'أقل كمية 10 عبوات من كل منتج.',
    prod:'المنتج',price:'السعر',disc:'الخصم',after:'بعد الخصم',total:'الإجمالي',
    sub:'قبل الخصم',save:'وفرت',grand:'إجمالي العرض',
    name:'الاسم',phone:'رقم الجوال (05xxxxxxxx)',city:'المدينة',notes:'ملاحظات (اختياري)',
    submit:'إتمام الطلب',sending:'جاري الإرسال…',back:'تعديل المنتجات',
    okT:'وصلنا طلبك',okB:'رقم عرض السعر {r}. بنراجعه ونرسل لك رابط الدفع على الواتساب.',
    close:'إغلاق',sar:'ر.س',
    err:{phone:'اكتب رقم جوال سعودي صحيح يبدأ بـ 05.',rate:'وصلنا طلبك، وبنتواصل معك قريب.',empty:'المنتجات اللي اخترتها غير متوفرة حالياً.',server:'صار خطأ، جرّب مرة ثانية أو راسلنا على الواتساب.',invalid:'اكتب الاسم ورقم الجوال والمدينة.',min_qty:'أقل كمية 10 عبوات من كل منتج.'},
    skipped:'بعض المنتجات غير متوفرة وانشالت من العرض.',
    bT:'تشتري بالكمية؟ اطلب عرض سعر',bS:'من 10 عبوات من المنتج خصم 5% · من 25 خصم 6% · من 50 خصم 7%',bB:'اطلب عرض سعر'
  };
  var CSS='.jq-btn{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 12px;margin-inline:4px;border-radius:999px;border:1.5px solid #0f3d2b;background:#fff;color:#0f3d2b;font:inherit;font-weight:700;font-size:14px;cursor:pointer;white-space:nowrap;flex:none}'
  +'.jq-btn:hover{background:#0f3d2b;color:#fff}.jq-btn:focus-visible{outline:3px solid #d9a93a;outline-offset:2px}.jq-btn svg{width:18px;height:18px;flex:none}'
  +'@media(max-width:1023px){.jq-btn{width:36px;min-width:36px;height:36px;padding:0;margin-inline:2px;justify-content:center}.jq-btn span{display:none}}'
  +'.jq-ov{position:fixed;inset:0;z-index:2147483600;background:rgba(6,24,16,.6);display:flex;align-items:flex-end;justify-content:center}'
  +'@media(min-width:768px){.jq-ov{align-items:center}}'
  +'.jq{background:#fff;color:#102018;width:100%;max-width:760px;max-height:92vh;display:flex;flex-direction:column;border-radius:20px 20px 0 0;overflow:hidden;font-family:inherit;box-shadow:0 20px 60px rgba(0,0,0,.35)}'
  +'@media(min-width:768px){.jq{border-radius:20px;max-height:88vh}}'
  +'.jq-h{background:#0f3d2b;color:#fff;padding:16px 18px;display:flex;align-items:flex-start;gap:12px}.jq-h b{font-size:18px;display:block}.jq-h p{margin:4px 0 0;font-size:13.5px;color:#d7e6dc;line-height:1.6}'
  +'.jq-x{margin-inline-start:auto;background:rgba(255,255,255,.14);border:0;color:#fff;width:36px;height:36px;border-radius:50%;font-size:20px;cursor:pointer;flex:none}'
  +'.jq-tiers{background:#fbf3dc;color:#5a4300;font-size:13.5px;font-weight:600;padding:9px 18px;border-bottom:1px solid #efe2bb}'
  +'.jq-b{padding:14px 18px;overflow:auto;flex:1}'
  +'.jq-s{width:100%;box-sizing:border-box;border:1.5px solid #c8d5cc;border-radius:12px;padding:12px 14px;font:inherit;font-size:16px;color:#102018;background:#fff}.jq-s:focus{outline:none;border-color:#0f3d2b}'
  +'.jq-res{margin:8px 0 14px;border:1px solid #e2e9e4;border-radius:12px;max-height:210px;overflow:auto}.jq-res:empty{display:none}'
  +'.jq-ri{display:flex;align-items:center;gap:10px;padding:8px 10px;border-top:1px solid #eef2ef}.jq-ri:first-child{border-top:0}.jq-ri img{width:40px;height:40px;object-fit:contain;border-radius:8px;background:#f5f7f6;flex:none}'
  +'.jq-ri span{flex:1;font-size:14px;line-height:1.5}.jq-ri small{display:block;color:#4c6155}'
  +'.jq-add{border:0;background:#0f3d2b;color:#fff;border-radius:10px;padding:8px 12px;font:inherit;font-weight:700;font-size:13px;cursor:pointer;flex:none}.jq-add[disabled]{background:#c8d5cc;color:#3f5246;cursor:default}'
  +'.jq-l{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #eef2ef}.jq-l .nm{flex:1;font-size:14.5px;font-weight:600;line-height:1.5}'
  +'.jq-q{display:flex;align-items:center;border:1.5px solid #c8d5cc;border-radius:10px;overflow:hidden;flex:none}.jq-q button{width:34px;height:38px;border:0;background:#f1f5f2;font-size:18px;cursor:pointer;color:#0f3d2b}.jq-q input{width:56px;height:38px;border:0;text-align:center;font:inherit;font-size:16px;color:#102018;-moz-appearance:textfield}.jq-q input::-webkit-inner-spin-button{-webkit-appearance:none}'
  +'.jq-rm{border:0;background:none;color:#9b2c2c;font:inherit;font-size:13px;font-weight:700;cursor:pointer;flex:none}'
  +'.jq-e{color:#4c6155;font-size:14px;padding:6px 0}.jq-err{color:#9b2c2c;font-weight:700;font-size:14px;margin:8px 0}'
  +'.jq-t{width:100%;border-collapse:collapse;font-size:14px;margin-top:4px}.jq-t th{background:#0f3d2b;color:#fff;font-weight:700;padding:8px 6px;text-align:start;font-size:13px}.jq-t td{padding:8px 6px;border-top:1px solid #eef2ef;vertical-align:top}.jq-t td.n{white-space:nowrap}'
  +'.jq-sum{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px 16px;margin:12px 0 4px;font-size:14.5px}.jq-sum b{font-size:18px;color:#0f3d2b}.jq-sum .sv{color:#1f7a4a;font-weight:700}'
  +'.jq-f{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}.jq-f label{display:block;font-size:13.5px;font-weight:700}.jq-f input,.jq-f textarea{width:100%;box-sizing:border-box;margin-top:5px;border:1.5px solid #c8d5cc;border-radius:10px;padding:11px;font:inherit;font-size:16px;color:#102018;background:#fff}.jq-f .w{grid-column:1/-1}'
  +'@media(max-width:560px){.jq-f{grid-template-columns:1fr}.jq-t thead{display:none}.jq-t tr{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #eef2ef;padding:8px 0}.jq-t td{border:0;padding:2px 4px}.jq-t td:first-child{grid-column:1/-1;font-weight:700}.jq-t td[data-l]::before{content:attr(data-l) ": ";color:#4c6155;font-weight:600}}'
  +'.jq-ft{padding:12px 18px;border-top:1px solid #e2e9e4;display:flex;gap:10px;background:#fff}'
  +'.jq-go{flex:1;border:0;border-radius:12px;background:#0f3d2b;color:#fff;font:inherit;font-weight:700;font-size:16px;padding:13px;cursor:pointer}.jq-go[disabled]{opacity:.55;cursor:default}'
  +'.jq-sec{border:1.5px solid #0f3d2b;background:#fff;color:#0f3d2b;border-radius:12px;font:inherit;font-weight:700;font-size:15px;padding:12px 14px;cursor:pointer}'
  +'.jq-ok{text-align:center;padding:26px 10px}.jq-ok b{font-size:20px;color:#0f3d2b;display:block;margin-bottom:8px}.jq-ok p{font-size:15px;line-height:1.8;margin:0}'+'html.jq-open #jth-chat-v2,html.jq-open [class*="smartwats"]{visibility:hidden!important;pointer-events:none!important}';
  var ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h4"/></svg>';
  var all=null,lines=[],quote=null,step='pick',err='',busy=false,ov=null;
  function fmt(n){return Number(n||0).toLocaleString(EN?'en-US':'ar-SA-u-nu-latn',{maximumFractionDigits:2})+' '+T.sar}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function norm(s){return String(s||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ً-ْ]/g,'')}
  function loadAll(){
    if(all)return Promise.resolve(all);
    var key='jq_products_'+(EN?'en':'ar');
    try{var c=JSON.parse(sessionStorage.getItem(key)||'null');if(c&&Date.now()-c.t<1800000){all=c.p;return Promise.resolve(all)}}catch(e){}
    var out=[];
    function page(url){return fetch(url,{headers:{'Store-Identifier':STORE,'Accept-Language':EN?'en':'ar'}}).then(function(r){return r.json()}).then(function(j){
      (j.data||[]).forEach(function(p){if(p.is_available===false)return;out.push({id:String(p.id),name:p.name||'',img:(p.image&&p.image.url)||'',price:(p.is_on_sale&&p.sale_price)?(p.sale_price.amount||p.sale_price):((p.price&&p.price.amount)||p.price)})});
      var nx=j.cursor&&j.cursor.next;return nx&&out.length<2000?page(nx):out});}
    return page('https://api.salla.dev/store/v1/products?per_page=50').then(function(p){all=p;try{sessionStorage.setItem(key,JSON.stringify({t:Date.now(),p:p}))}catch(e){}return p});
  }
  function curPid(){var m=location.pathname.match(/\/p(\d+)(?:\/|$)/);return m?m[1]:''}
  function addLine(p){if(lines.some(function(l){return l.id===p.id})||lines.length>=MAXL)return;lines.push({id:p.id,name:p.name,img:p.img,qty:MIN});quote=null;err='';}
  function render(){
    if(!ov)return;var b=ov.querySelector('.jq-b'),ft=ov.querySelector('.jq-ft'),h='';
    if(step==='done'){b.innerHTML='<div class="jq-ok"><b>'+T.okT+'</b><p>'+esc(T.okB.replace('{r}',quote&&quote.ref||''))+'</p></div>';ft.innerHTML='<button class="jq-go" data-a="close">'+T.close+'</button>';return}
    if(step==='pick'){
      h+='<input class="jq-s" type="search" placeholder="'+T.search+'" aria-label="'+T.search+'" autocomplete="off"><div class="jq-res" role="listbox"></div>';
      if(!lines.length)h+='<p class="jq-e">'+T.empty+'</p>';
      lines.forEach(function(l,i){h+='<div class="jq-l"><span class="nm">'+esc(l.name)+'</span><span class="jq-q"><button data-a="dec" data-i="'+i+'" aria-label="-">−</button><input inputmode="numeric" data-i="'+i+'" value="'+l.qty+'" aria-label="'+T.qty+'"><button data-a="inc" data-i="'+i+'" aria-label="+">+</button></span><button class="jq-rm" data-a="rm" data-i="'+i+'">'+T.remove+'</button></div>'});
      if(err)h+='<p class="jq-err">'+esc(err)+'</p>';
      b.innerHTML=h;
      ft.innerHTML='<button class="jq-go" data-a="calc"'+(lines.length&&!busy?'':' disabled')+'>'+(busy?T.calcing:T.calc)+'</button>';
      var s=b.querySelector('.jq-s');s.addEventListener('input',function(){search(s.value)});
      return;
    }
    // step==='review'
    h+='<table class="jq-t"><thead><tr><th>'+T.prod+'</th><th>'+T.qty+'</th><th>'+T.price+'</th><th>'+T.disc+'</th><th>'+T.after+'</th><th>'+T.total+'</th></tr></thead><tbody>';
    quote.lines.forEach(function(l){h+='<tr><td>'+esc(l.name)+'</td><td class="n" data-l="'+T.qty+'">'+l.qty+'</td><td class="n" data-l="'+T.price+'">'+fmt(l.unitPrice)+'</td><td class="n" data-l="'+T.disc+'">'+l.pct+'%</td><td class="n" data-l="'+T.after+'">'+fmt(l.unitAfter)+'</td><td class="n" data-l="'+T.total+'"><b>'+fmt(l.lineTotal)+'</b></td></tr>'});
    h+='</tbody></table><div class="jq-sum"><span>'+T.sub+': '+fmt(quote.subtotal)+'</span><span class="sv">'+T.save+': '+fmt(quote.saving)+'</span><b>'+T.grand+': '+fmt(quote.total)+'</b></div>';
    if(quote.skipped&&quote.skipped.length)h+='<p class="jq-err">'+T.skipped+'</p>';
    h+='<form class="jq-f" novalidate><label>'+T.name+'<input name="name" autocomplete="name" required maxlength="80"></label><label>'+T.phone+'<input name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" required maxlength="20"></label><label>'+T.city+'<input name="city" autocomplete="address-level2" required maxlength="60"></label><label class="w">'+T.notes+'<textarea name="notes" rows="2" maxlength="500"></textarea></label><input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"></form>';
    if(err)h+='<p class="jq-err">'+esc(err)+'</p>';
    b.innerHTML=h;
    ft.innerHTML='<button class="jq-sec" data-a="back">'+T.back+'</button><button class="jq-go" data-a="send"'+(busy?' disabled':'')+'>'+(busy?T.sending:T.submit)+'</button>';
  }
  function search(q){
    var box=ov&&ov.querySelector('.jq-res');if(!box)return;q=norm(q).trim();
    if(!q){box.innerHTML='';return}
    if(!all){box.innerHTML='<div class="jq-ri"><span>'+T.loading+'</span></div>';loadAll().then(function(){search(ov.querySelector('.jq-s').value)});return}
    var words=q.split(/\s+/),hits=all.filter(function(p){var n=norm(p.name);return words.every(function(w){return n.indexOf(w)>-1})}).slice(0,12);
    box.innerHTML=hits.length?hits.map(function(p){var on=lines.some(function(l){return l.id===p.id});return '<div class="jq-ri">'+(p.img?'<img src="'+esc(p.img)+'" alt="" loading="lazy">':'')+'<span>'+esc(p.name)+'<small>'+fmt(p.price)+'</small></span><button class="jq-add" data-a="add" data-id="'+p.id+'"'+(on?' disabled':'')+'>'+(on?T.added:T.add)+'</button></div>'}).join(''):'<div class="jq-ri"><span>'+T.none+'</span></div>';
  }
  function api(url,body){return fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json()})}
  function onClick(e){
    var t=e.target.closest('[data-a]');if(!t){if(e.target===ov)close();return}
    var a=t.getAttribute('data-a'),i=+t.getAttribute('data-i');
    if(a==='close')return close();
    if(a==='add'){var p=(all||[]).find(function(x){return x.id===t.getAttribute('data-id')});if(p){addLine(p);var q=ov.querySelector('.jq-s').value;render();var s=ov.querySelector('.jq-s');s.value=q;search(q)}return}
    if(a==='inc'){lines[i].qty=Math.min(1000,lines[i].qty+1);quote=null;render();return}
    if(a==='dec'){lines[i].qty=Math.max(MIN,lines[i].qty-1);quote=null;render();return}
    if(a==='rm'){lines.splice(i,1);quote=null;render();return}
    if(a==='back'){step='pick';err='';render();return}
    if(a==='calc'){
      if(lines.some(function(l){return !(l.qty>=MIN)})){err=T.minErr;render();return}
      busy=true;err='';render();
      api(API+'/preview',{items:lines.map(function(l){return{id:l.id,qty:l.qty}}),lang:EN?'en':'ar'}).then(function(j){busy=false;if(!j.ok){err=T.err[j.error]||T.err.server;render();return}if(!j.lines.length){err=T.err.empty;render();return}quote=j;step='review';render()}).catch(function(){busy=false;err=T.err.server;render()});
      return;
    }
    if(a==='send'){
      var f=ov.querySelector('.jq-f'),d={};['name','phone','city','notes','website'].forEach(function(k){d[k]=(f.elements[k].value||'').trim()});
      if(d.name.length<2||d.city.length<2||d.phone.length<9){err=T.err.invalid;render();restore(d);return}
      busy=true;err='';render();restore(d);
      api(API,{items:lines.map(function(l){return{id:l.id,qty:l.qty}}),name:d.name,phone:d.phone,city:d.city,notes:d.notes,website:d.website,lang:EN?'en':'ar',source:location.href.slice(0,280)}).then(function(j){busy=false;if(!j.ok){err=T.err[j.error]||T.err.server;render();restore(d);return}quote=j;step='done';lines=[];render()}).catch(function(){busy=false;err=T.err.server;render();restore(d)});
    }
  }
  function restore(d){var f=ov&&ov.querySelector('.jq-f');if(!f)return;['name','phone','city','notes'].forEach(function(k){if(f.elements[k])f.elements[k].value=d[k]||''})}
  function onInput(e){var el=e.target;if(el.matches('.jq-q input')){var i=+el.getAttribute('data-i'),v=parseInt(String(el.value).replace(/[^\d٠-٩]/g,'').replace(/[٠-٩]/g,function(c){return'٠١٢٣٤٥٦٧٨٩'.indexOf(c)}),10);if(v>0){lines[i].qty=Math.min(1000,v);quote=null}}}
  function onBlur(e){if(e.target.matches&&e.target.matches('.jq-q input')){var i=+e.target.getAttribute('data-i');if(lines[i]&&lines[i].qty<MIN)lines[i].qty=MIN;render()}}
  function onKey(e){if(e.key==='Escape')close()}
  var lastFocus=null;
  function open(){
    if(ov)return;lastFocus=document.activeElement;step=step==='done'?'pick':step;err='';
    ov=document.createElement('div');ov.className='jq-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',T.title);ov.dir=EN?'ltr':'rtl';
    ov.innerHTML='<div class="jq"><div class="jq-h"><div><b>'+T.title+'</b><p>'+T.intro+'</p></div><button class="jq-x" data-a="close" aria-label="'+T.close+'">×</button></div><div class="jq-tiers">'+T.tiers+'</div><div class="jq-b"></div><div class="jq-ft"></div></div>';
    document.body.appendChild(ov);document.documentElement.style.overflow='hidden';document.documentElement.classList.add('jq-open');
    ov.addEventListener('click',onClick);ov.addEventListener('input',onInput);ov.addEventListener('focusout',onBlur);document.addEventListener('keydown',onKey);
    var pid=curPid();
    if(pid&&!lines.length){var h1=document.querySelector('h1'),og=document.querySelector('meta[property="og:image"]');if(h1&&h1.textContent.trim())addLine({id:pid,name:h1.textContent.trim().slice(0,160),img:og?og.content:''})}
    loadAll().then(function(){if(pid&&!lines.length){var p=all.find(function(x){return x.id===pid});if(p)addLine(p)}render()}).catch(function(){});
    render();setTimeout(function(){var s=ov&&ov.querySelector('.jq-s');if(s&&window.innerWidth>767)s.focus()},50);
  }
  function close(){if(!ov)return;ov.remove();ov=null;document.documentElement.style.overflow='';document.documentElement.classList.remove('jq-open');document.removeEventListener('keydown',onKey);if(step==='done'){step='pick';quote=null}if(lastFocus&&lastFocus.focus)lastFocus.focus()}
  function mount(){
    if(document.querySelector('.jq-btn'))return true;
    var anchor=document.querySelector('.header-inner salla-user-menu')||document.querySelector('salla-user-menu');
    if(!anchor||!anchor.parentElement)return false;
    var b=document.createElement('button');b.type='button';b.className='jq-btn';b.innerHTML=ICON+'<span>'+T.btn+'</span>';b.setAttribute('aria-label',T.title);b.addEventListener('click',open);
    anchor.parentElement.insertBefore(b,anchor);return true;
  }
  var BCSS=':host{display:block}button{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;background:#0f3d2b;color:#fff;border:0;border-radius:16px;padding:14px 16px;font:inherit;text-align:start;cursor:pointer;margin:0}button:focus-visible{outline:3px solid #d9a93a;outline-offset:3px}.ic{width:46px;height:46px;border-radius:12px;background:#d9a93a;color:#0f3d2b;display:flex;align-items:center;justify-content:center;flex:none}.ic svg{width:24px;height:24px}.tx{flex:1;min-width:0}b{display:block;font-size:17px;line-height:1.5;font-weight:800}small{display:block;font-size:13.5px;color:#d7e6dc;line-height:1.6;margin-top:2px}.go{flex:none;background:#d9a93a;color:#0f3d2b;font-weight:800;font-size:14px;border-radius:10px;padding:10px 16px;white-space:nowrap}button:hover .go{background:#f0c65a}@media(max-width:640px){button{flex-wrap:wrap;padding:14px}.tx{flex:1 1 calc(100% - 64px)}.go{flex:1 1 100%;text-align:center;padding:11px}b{font-size:16px}}';
  function mkBanner(cls){var h=document.createElement('div');h.className='jq-ban '+cls;h.style.cssText='display:block;font-family:inherit';var r=h.attachShadow({mode:'open'});r.innerHTML='<style>'+BCSS+'</style><button type="button" part="b" dir="'+(EN?'ltr':'rtl')+'"><span class="ic">'+ICON+'</span><span class="tx"><b>'+T.bT+'</b><small>'+T.bS+'</small></span><span class="go">'+T.bB+'</span></button>';r.querySelector('button').addEventListener('click',open);return h}
  function mountBanners(){
    var done=true;
    var home=document.getElementById('jth-home');
    if(home&&!home.querySelector('.jq-ban')){var secs=home.querySelectorAll(':scope > section.wrap');if(secs.length>1){var ref=getComputedStyle(secs[1]),sec=document.createElement('div');sec.style.cssText='box-sizing:border-box;width:100%;max-width:'+ref.maxWidth+';margin:0 auto;padding:'+ref.paddingTop+' '+ref.paddingRight+' 0 '+ref.paddingLeft;sec.appendChild(mkBanner('jq-ban-home'));secs[1].after(sec)}else done=false}
    if(curPid()&&!document.querySelector('.jq-ban-prod')){var inst=document.querySelector('.main-content form.product-form salla-installment');if(inst){var pb=mkBanner('jq-ban-prod');pb.style.margin='4px 0 18px';inst.after(pb)}else done=false}
    if(!home&&document.body.classList.contains('index'))done=false;
    return done;
  }
  var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  window.jothrahOpenQuote=open;
  var n=0;(function tick(){var a=mount(),b=mountBanners();if(!(a&&b)&&++n<60)setTimeout(tick,250)})();
})();
/* JTHRAH_QUOTE_END */
