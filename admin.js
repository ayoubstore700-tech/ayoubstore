(()=>{
const AS={new:'جديد',no_answer:'لم يرد',postponed:'مؤجل',confirmed:'مؤكد',shipped:'في الطريق',delivered:'تم التسليم',returned:'مرتجع',cancelled:'ملغي'};
let O=[],B=new Set,flt='',find='';
const say=t=>alert(t), all=q=>app.querySelectorAll(q);
const ok=r=>{if(r.error){say('خطأ: '+r.error.message);throw r.error}return r.data};
const opts=(o,v)=>Object.entries(o).map(([k,t])=>`<option value="${k}" ${k===v?'selected':''}>${t}</option>`).join('');
const down=(name,text,type)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()};
const cell=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};

window.admin=async function(){
 const n=nav,{data:{session}}=await db.auth.getSession();
 if(window.RECOVER&&session)return newPass();
 if(!session)return login();
 if(!ok(await db.rpc('is_admin'))){await db.auth.signOut();return say('هذا الحساب ليس مديراً')}
 const tab=location.hash.split('/')[2]||'home';
 const T={home:'نظرة عامة',orders:'الطلبات',products:'المنتجات',fees:'التوصيل',settings:'الإعدادات'};
 app.innerHTML=`<nav class="tabs">${Object.entries(T).map(([k,t])=>`<a class="${k===tab?'on':''}" href="#/admin/${k}">${t}</a>`).join('')}</nav><div id="v">جارٍ التحميل…</div>`;
 const view={home,orders,products,fees,settings}[tab]||home;
 if(n===nav)await view($('#v'));
};

function login(){
 app.innerHTML='<h1>دخول المدير</h1><form id="l"><input name="e" type="email" placeholder="البريد" required><input name="p" type="password" placeholder="كلمة السر" required><div class="row"><button>دخول</button><button type="button" class="alt" id="fg">نسيت كلمة السر</button></div></form>';
 $('#l').onsubmit=async e=>{e.preventDefault();const f=e.target.elements,r=await db.auth.signInWithPassword({email:f.e.value,password:f.p.value});r.error?say('البريد أو كلمة السر غير صحيحة'):admin()};
 $('#fg').onclick=async()=>{const m=$('#l').elements.e.value;if(!m)return say('اكتب البريد أولاً');ok(await db.auth.resetPasswordForEmail(m,{redirectTo:location.origin+'/'}));say('إن كان البريد مسجلاً فستصلك رسالة')};
}
function newPass(){
 app.innerHTML='<h1>كلمة سر جديدة</h1><form id="np"><input type="password" name="p" minlength="8" required><button>حفظ</button></form>';
 $('#np').onsubmit=async e=>{e.preventDefault();ok(await db.auth.updateUser({password:e.target.elements.p.value}));window.RECOVER=false;say('تم الحفظ');admin()};
}
async function loadOrders(){
 O=ok(await db.from('orders').select('*').order('id',{ascending:false}).limit(1000));
 B=new Set(ok(await db.from('blocked_phones').select('phone')).map(x=>x.phone));
}

async function home(v){
 await loadOrders();
 const c=s=>O.filter(o=>o.status===s).length,done=O.filter(o=>o.status==='delivered');
 const profit=done.reduce((a,o)=>a-(o.discount||0)+o.items.reduce((b,i)=>b+(i.cost==null?0:(i.price-i.cost)*i.qty),0),0);
 const L=ok(await db.from('products').select('name,stock').lte('stock',3));
 const top={};done.forEach(o=>o.items.forEach(i=>top[i.name]=(top[i.name]||0)+i.qty));
 const w={};O.forEach(o=>{if(['delivered','returned'].includes(o.status)){w[o.wilaya]??=[0,0];w[o.wilaya][o.status==='returned'?1:0]++}});
 v.innerHTML=`<div class="grid">${[['طلبات جديدة',c('new')],['للمتابعة',c('no_answer')+c('postponed')],['للشحن',c('confirmed')],['مداخيل المسلَّم',DA(done.reduce((a,o)=>a+o.subtotal,0))],['ربح تقديري',DA(profit)]].map(x=>`<div class="box"><p class="mute">${x[0]}</p><h2>${x[1]}</h2></div>`).join('')}</div>
 <h2>الأكثر مبيعاً</h2>${Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([n,q])=>`<p>${esc(n)}: ${q}</p>`).join('')||'<p class="mute">لا توجد مبيعات بعد.</p>'}
 <h2>مخزون منخفض</h2>${L.map(p=>`<p>${esc(p.name)}: ${p.stock}</p>`).join('')||'<p class="mute">لا يوجد.</p>'}
 <h2>الإرجاع حسب الولاية</h2>${Object.entries(w).map(([k,[d,r]])=>`<p>${WIL[k-1]||k}: ${Math.round(r*100/(d+r))}% (${r} من ${d+r})</p>`).join('')||'<p class="mute">لا توجد بيانات بعد.</p>'}<p class="mute">الحساب على آخر 1000 طلب. الربح للمنتجات التي لها ثمن شراء فقط.</p>`;
}

async function orders(v){
 await loadOrders();
 v.innerHTML=`<input id="of" type="search" placeholder="اسم أو هاتف أو رقم طلب" value="${esc(find)}"><select id="os"><option value="">كل الحالات</option>${opts(AS,flt)}</select><div class="acts"><button class="alt" id="csv">تصدير CSV</button><button class="alt" id="sync">تحديث من NOEST</button></div><div id="ol"></div>`;
 const draw=()=>{
  $('#ol').innerHTML=O.filter(o=>(!flt||o.status===flt)&&(o.name+o.phone+o.order_no).toLowerCase().includes(find.toLowerCase())).slice(0,100).map(o=>{
   const h=O.filter(x=>x.phone===o.phone&&x.id!==o.id),open=h.filter(x=>['new','no_answer','postponed','confirmed'].includes(x.status)).length;
   const wa=`https://wa.me/213${o.phone.slice(1)}?text=${encodeURIComponent(`السلام عليكم ${o.name}، معك ${S.store_name}. نؤكد طلبك ${o.order_no} بمبلغ ${o.total} دج؟`)}`;
   return `<div class="box" data-id="${o.id}"><div class="row"><b>${esc(o.order_no)}</b><span class="mute">${new Date(o.created_at).toLocaleString('fr-DZ')}</span></div>
   <p>${esc(o.name)} | <span dir="ltr">${esc(o.phone)}</span></p><p>${WIL[o.wilaya-1]||o.wilaya}، ${esc(o.commune)} ${esc(o.address)} (${o.delivery==='home'?'منزل':'مكتب'})</p>
   <p class="mute">${o.items.map(i=>esc(`${i.name} × ${i.qty} ${i.option}`)).join(' + ')}</p><p class="price">${DA(o.total)} ${o.payment==='ccp'?(o.payment_confirmed?'(CCP مؤكد)':'(CCP غير مؤكد)'):''}</p>
   ${h.length?`<p class="mute">سجل الرقم: ${h.filter(x=>x.status==='delivered').length} مستلم، ${h.filter(x=>x.status==='returned').length} مرتجع${open?`، تنبيه: ${open} طلب آخر مفتوح`:''}</p>`:''}
   <p class="mute">محاولات الاتصال: ${o.attempts}${o.tracking?` | التتبع: ${esc(o.tracking)}`:''}</p>
   <select class="st">${opts(AS,o.status)}</select><input class="nt" placeholder="ملاحظة" value="${esc(o.note)}">
   <div class="acts"><a class="btn alt" href="tel:${esc(o.phone)}">اتصال</a><a class="btn alt" target="_blank" rel="noopener" href="${esc(wa)}">واتساب</a><button class="alt" data-a="na">لم يرد</button>
   ${o.payment==='ccp'&&!o.payment_confirmed?'<button data-a="pay">وصل المبلغ</button>':''}${o.status==='confirmed'&&!o.tracking?'<button data-a="ship">إرسال إلى NOEST</button>':''}${o.tracking&&!o.validated?'<button data-a="val">تصديق NOEST</button><button class="alt" data-a="del">إلغاء الطرد</button>':''}
   ${o.status==='cancelled'?'<button class="alt" data-a="rm">حذف الطلب</button>':''}<button class="alt" data-a="blk">${B.has(o.phone)?'فك الحظر':'حظر الرقم'}</button></div></div>`}).join('')||'<p>لا توجد طلبات.</p>';
  all('#ol .box').forEach(box=>{const o=O.find(x=>x.id==box.dataset.id);
   const upd=async d=>{ok(await db.from('orders').update(d).eq('id',o.id));await loadOrders();draw()};
   box.querySelector('.st').onchange=e=>upd({status:e.target.value});
   box.querySelector('.nt').onchange=e=>upd({note:e.target.value});
   box.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{
    const a=b.dataset.a;
    if(a==='na')await upd({status:'no_answer',attempts:o.attempts+1});
    if(a==='pay'&&confirm('تأكدت من وصول المبلغ؟'))await upd({payment_confirmed:true});
    if(a==='blk'){ok(B.has(o.phone)?await db.from('blocked_phones').delete().eq('phone',o.phone):await db.from('blocked_phones').insert({phone:o.phone}));await loadOrders();draw()}
    if(a==='ship')await ship(o);
    if(a==='val')await validate(o.id);
    if(a==='rm'&&confirm('حذف الطلب نهائياً؟')){ok(await db.from('orders').delete().eq('id',o.id));await loadOrders();draw()}
    if(a==='del'&&confirm('حذف الطرد من NOEST؟')){const r=ok(await db.rpc('noest_cancel',{p_id:o.id}));if(!r.ok)say(r.msg);await loadOrders();draw()}
   }finally{b.disabled=false}});
  });
 };
 const validate=async id=>{const r=ok(await db.rpc('validate_shipment',{p_id:id}));if(!r.ok)say(r.msg);await loadOrders();draw()};
 const ship=async o=>{
  let station='';
  if(o.delivery==='desk'){const d=ok(await db.rpc('noest_desks'));
   const l=Object.values(d).filter(x=>parseInt(x.code)===o.wilaya).map(x=>x.code+' = '+x.name).join('\n');
   station=(prompt('اكتب رمز المكتب:\n'+l)||'').trim().toUpperCase();if(!station)return}
  let commune='',r;
  for(;;){r=ok(await db.rpc('ship_order',{p_id:o.id,p_station:station,p_commune:commune}));
   if(r.ok)break;commune=prompt(r.msg);if(!commune)return}
  await validate(o.id);
 };
 $('#sync').onclick=async()=>{const k=ok(await db.rpc('noest_sync'));say('تحدّثت '+k+' طلبات');await loadOrders();draw()};
 $('#of').oninput=e=>{find=e.target.value;draw()};$('#os').onchange=e=>{flt=e.target.value;draw()};
 $('#csv').onclick=()=>down('orders.csv','\ufeff'+[['رقم','تاريخ','اسم','هاتف','ولاية','بلدية','منتجات','الإجمالي','الحالة','تتبع'],...O.map(o=>[o.order_no,o.created_at,o.name,o.phone,o.wilaya,o.commune,o.items.map(i=>i.name+' x'+i.qty).join(' + '),o.total,AS[o.status],o.tracking])].map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv');
 draw();
}

const shrink=async(file,max)=>{const b=await createImageBitmap(file),k=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.82))};
async function upload(file,max){const path=crypto.randomUUID()+'.jpg';ok(await db.storage.from('products').upload(path,await shrink(file,max),{contentType:'image/jpeg',cacheControl:'31536000'}));return db.storage.from('products').getPublicUrl(path).data.publicUrl}

async function products(v){
 const L=ok(await db.from('products').select('*').order('id',{ascending:false}));
 const C=Object.fromEntries(ok(await db.from('product_costs').select('*')).map(c=>[c.product_id,c.cost]));
 v.innerHTML='<button id="add">منتج جديد</button>'+L.map(p=>`<div class="box row"><div><p>${esc(p.name)}</p><p class="mute">${DA(p.price)} | المخزون ${p.stock}${p.stock<=3?' (منخفض)':''}${p.hidden?' | مخفي':''}</p></div><button class="alt" data-id="${p.id}">تعديل</button></div>`).join('');
 const form=p=>{
  const opt=(p.options||[]).map(o=>o.name+': '+o.values.join(', ')).join('\n');
  v.innerHTML=`<form id="pf"><label>الاسم<input name="name" required maxlength="150" value="${esc(p.name)}"></label><label>التصنيف<input name="category" value="${esc(p.category)}"></label><label>الوصف<textarea name="description" rows="4">${esc(p.description)}</textarea></label>
  <label>السعر<input name="price" type="number" min="1" required value="${esc(p.price)}"></label><label>السعر القديم<input name="old_price" type="number" min="1" value="${esc(p.old_price)}"></label><label>ثمن الشراء (لا يراه الزبون)<input name="cost" type="number" min="0" value="${esc(C[p.id])}"></label><label>المخزون<input name="stock" type="number" min="0" required value="${esc(p.stock??1)}"></label>
  <label>الخيارات (سطر لكل خيار، مثال: اللون: أسود, ذهبي)<textarea name="opt" rows="2">${esc(opt)}</textarea></label><label>مخزون كل خيار (اختياري)<textarea name="vars" rows="4">${esc(Object.entries(p.variants||{}).map(([k,n])=>k+' = '+n).join('\n'))}</textarea></label><button type="button" class="alt" id="gen">ولّد الأسطر من الخيارات</button><label>صور جديدة (تعوض القديمة)<input name="pics" type="file" accept="image/*" multiple></label><label><input name="hidden" type="checkbox" style="width:auto" ${p.hidden?'checked':''}> إخفاء</label>
  <div class="row"><button>حفظ</button><a class="btn alt" id="back">رجوع</a>${p.id?'<button type="button" class="alt" id="del">حذف المنتج</button>':''}</div></form>`;
  $('#back').onclick=()=>admin();
  const parse=t=>t.split('\n').map(l=>{const [n,...r]=l.split(':');return{name:n.trim(),values:r.join(':').split(/[,،]/).map(x=>x.trim()).filter(Boolean)}}).filter(o=>o.name&&o.values.length);
  $('#gen').onclick=()=>{const f=$('#pf').elements,c=parse(f.opt.value).reduce((a,o)=>a.flatMap(x=>o.values.map(v=>[...x,o.name+': '+v])),[[]]);f.vars.value=c[0].length?c.map(x=>x.join('، ').slice(0,60)+' = 0').join('\n'):''};
  if(p.id)$('#del').onclick=async()=>{
   if(!confirm('حذف المنتج نهائياً؟ الطلبات السابقة تبقى محفوظة.'))return;
   ok(await db.from('products').delete().eq('id',p.id));
   const paths=[...new Set([p.thumb,...(p.images||[])])].map(u=>(u||'').split('/products/')[1]).filter(Boolean);
   if(paths.length){const r=await db.storage.from('products').remove(paths);if(r.error)say('حُذف المنتج، لكن بقيت صوره في التخزين')}
   P=P.filter(x=>x.id!==p.id);save('list',P);admin();
  };
  $('#pf').onsubmit=async e=>{e.preventDefault();const f=e.target.elements,btn=e.submitter;btn.disabled=true;try{
   const d={name:f.name.value.trim(),category:f.category.value.trim(),description:f.description.value,price:+f.price.value,old_price:+f.old_price.value||null,stock:+f.stock.value,hidden:f.hidden.checked,
    options:parse(f.opt.value)};
   d.variants=Object.fromEntries(f.vars.value.split('\n').map(l=>l.split('=')).filter(x=>x.length===2&&x[0].trim()).map(([k,n])=>[k.trim(),Math.max(0,parseInt(n)||0)]));
   const vals=Object.values(d.variants);if(vals.length)d.stock=vals.reduce((a,n)=>a+n,0);
   const files=[...f.pics.files].slice(0,6);
   if(files.length){d.images=[];for(const x of files)d.images.push(await upload(x,1100));d.thumb=await upload(files[0],360)}
   const q=db.from('products'),row=ok(await(p.id?q.update(d).eq('id',p.id):q.insert(d)).select('id').single());
   ok(f.cost.value===''?await db.from('product_costs').delete().eq('product_id',row.id):await db.from('product_costs').upsert({product_id:row.id,cost:+f.cost.value}));
   say('تم الحفظ. تظهر التغييرات للزبائن بعد تحديث الصفحة.');admin();
  }finally{btn.disabled=false}};
 };
 $('#add').onclick=()=>form({});all('[data-id]').forEach(b=>b.onclick=()=>form(L.find(p=>p.id==b.dataset.id)));
}

async function fees(v){
 const F=Object.fromEntries(ok(await db.from('delivery_fees').select('*')).map(f=>[f.wilaya,f]));
 v.innerHTML=`<p class="mute">اترك الخانة فارغة إذا كان التوصيل غير متاح.</p><div class="row"><input id="ah" type="number" placeholder="منزل للكل"><input id="ad" type="number" placeholder="مكتب للكل"><button class="alt" id="ap">تطبيق</button></div><table><tr><th>الولاية</th><th>منزل</th><th>مكتب</th></tr>${WIL.map((w,i)=>`<tr data-w="${i+1}"><td>${i+1} ${w}</td><td><input type="number" min="0" class="h" value="${F[i+1]?.home??''}"></td><td><input type="number" min="0" class="d" value="${F[i+1]?.desk??''}"></td></tr>`).join('')}</table><button id="sf">حفظ الأسعار</button>`;
 $('#ap').onclick=()=>{for(const [s,c] of [['#ah','.h'],['#ad','.d']])if($(s).value!=='')all(c).forEach(x=>x.value=$(s).value)};
 $('#sf').onclick=async()=>{const num=x=>x.value===''?null:+x.value;
  const rows=[...all('[data-w]')].map(r=>({wilaya:+r.dataset.w,home:num(r.querySelector('.h')),desk:num(r.querySelector('.d'))}));
  ok(await db.from('delivery_fees').upsert(rows));FEES=rows;say('تم الحفظ')};
}

async function settings(v){
 const s=ok(await db.from('settings').select('*').eq('id',1).single()),keys=ok(await db.rpc('secret_keys'));
 const F={store_name:'اسم المتجر',phone:'هاتف المتجر',whatsapp:'واتساب (213...)',ccp_account:'رقم CCP',ccp_key:'مفتاح CCP',ccp_name:'صاحب الحساب',baridimob_rip:'RIP بريدي موب',free_over:'توصيل مجاني ابتداء من (0 = لا)',facebook:'رابط صفحة فيسبوك (https://)',instagram:'رابط إنستغرام (https://)',fb_pixel:'Facebook Pixel ID',tiktok_pixel:'TikTok Pixel ID'};
 const K={tg_token:'توكن بوت تيليغرام',tg_chat:'Chat ID',noest_token:'NOEST API Token',noest_guid:'NOEST User GUID'};
 v.innerHTML=`<form id="sf">${Object.entries(F).map(([k,t])=>`<label>${t}<input name="${k}" value="${esc(s[k])}"></label>`).join('')}<label>مبلغ تحصيل NOEST<select name="cod_mode">${opts({total:'الإجمالي (مع التوصيل)',products:'المنتجات فقط'},s.cod_mode)}</select></label><label>من نحن<textarea name="about" rows="4">${esc(s.about)}</textarea></label><label>سياسة الإرجاع<textarea name="return_policy" rows="4">${esc(s.return_policy)}</textarea></label><button>حفظ</button></form>
 <h2>المفاتيح السرية</h2><form id="kf">${Object.entries(K).map(([k,t])=>`<input name="${k}" type="password" autocomplete="off" placeholder="${t}${keys.includes(k)?' (محفوظ)':''}">`).join('')}<button>حفظ المفاتيح</button></form>
 <h2>أكواد التخفيض</h2><form id="cf"><input name="code" placeholder="الكود (أحرف لاتينية وأرقام)" required pattern="[A-Za-z0-9]{3,20}"><input name="percent" type="number" min="1" max="90" placeholder="النسبة %" required><label>ينتهي في (اختياري)<input name="expires" type="date"></label><button>إضافة</button></form><div id="cl"></div>
 <h2>صورة الواجهة</h2><p class="mute">اختر حتى 5 صور أفقية دفعة واحدة. الاختيار الجديد يعوض القديم.</p><input id="hi" type="file" accept="image/*" multiple><div class="acts"><button class="alt" id="hx">إزالة الصور</button></div>
 <h2>الحساب والنسخ</h2><div class="acts"><button class="alt" id="bk">نسخة احتياطية</button><button class="alt" id="pw">تغيير كلمة السر</button><button class="alt" id="out">خروج</button></div>`;
 $('#sf').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));d.free_over=+d.free_over||0;ok(await db.from('settings').update(d).eq('id',1));Object.assign(S,d);say('تم الحفظ')};
 $('#kf').onsubmit=async e=>{e.preventDefault();for(const [k,val] of new FormData(e.target))if(val.trim())ok(await db.rpc('set_secret',{p_key:k,p_value:val.trim()}));say('تم الحفظ');admin()};
 $('#bk').onclick=async()=>{const out={};for(const t of ['settings','products','product_costs','delivery_fees','orders','blocked_phones']){out[t]=[];for(let i=0;;i+=1000){const r=ok(await db.from(t).select('*').range(i,i+999));out[t].push(...r);if(r.length<1000)break}}down('backup.json',JSON.stringify(out),'application/json')};
 $('#pw').onclick=newPass;
 const hero=async u=>{ok(await db.from('settings').update({hero_image:u}).eq('id',1));S.hero_image=u;say('تم الحفظ')};
 $('#hi').onchange=async e=>{const l=[...e.target.files].slice(0,5);if(!l.length)return;e.target.disabled=true;try{const u=[];for(const f of l)u.push(await upload(f,1600));await hero(u.join('\n'))}finally{e.target.disabled=false}};$('#hx').onclick=()=>hero('');
 $('#cf').onsubmit=async e=>{e.preventDefault();const f=e.target.elements;ok(await db.from('coupons').insert({code:f.code.value.toUpperCase(),percent:+f.percent.value,expires:f.expires.value||null}));admin()};
 $('#cl').innerHTML=ok(await db.from('coupons').select('*')).map(c=>`<div class="row"><span>${esc(c.code)} - ${+c.percent}% ${esc(c.expires||'')}</span><button class="alt" data-c="${esc(c.code)}">حذف</button></div>`).join('');
 all('[data-c]').forEach(b=>b.onclick=async()=>{ok(await db.from('coupons').delete().eq('code',b.dataset.c));admin()});
 $('#out').onclick=async()=>{await db.auth.signOut();location.hash='#/'};
}
})();
