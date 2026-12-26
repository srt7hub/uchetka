const $=q=>document.querySelector(q), dlg=$('dialog')
if(location.hash){localStorage.keySales=location.hash.slice(1);history.replaceState(null,'','/')}
const rub=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
const icon=d=>`<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`
$('#spark').innerHTML=Array.from({length:16},(_,i)=>`<path transform="rotate(${i*22.5} 20 20)" d="M20 14V${i%2?7:2}"/>`).join('')
const pages=['stock','history','totals'],labels=['Товары','Продажи','Итоги']
const shapes=['M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M8 5l9 5','M5 2h14v20l-4-3-3 3-3-3-4 3z M9 7h6M9 12h4','M4 20v-7M12 20V4M20 20V9']
let items,names,sales=[],filter=0,page=0,busy=false,timer,seq=0
const get=k=>items.find(x=>x.k===k)
function toast(t){clearTimeout(timer);$('#toast').textContent=t;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3200)}
const choices=(arr,sel,attr)=>arr.map((n,i)=>`<button type="button" class="${i===sel?'active':''}" data-${attr}="${i}">${n}</button>`).join('')
const sum=(a,f)=>a.reduce((n,r)=>n+f(r),0)
const revenue=r=>r.price*r.qty/100, profit=r=>revenue(r)-get(r.sku).cost*r.qty
function tally(){
 for(const x of items){
 const rows=sales.filter(r=>r.sku===x.k)
 x.left=x.q-x.prior-sum(rows.filter(r=>!r.prior),r=>r.qty)
 x.pending=x.prior-sum(rows.filter(r=>r.prior),r=>r.qty)
 }
}
let preview=false
const draft='Хочу купить Салют'
const telegram='https://t.me/RifatSaitgalin?text='+encodeURIComponent(draft)
const contacts=`
 <div class="contacts">
  <a class="phone" href="tel:+79968827951"><small>Позвонить</small>8 996 882-79-51</a>
  <button class="phone" data-copy="+79656410740" title="Скопировать номер">
   <small>Мессенджеры ${icon('M9 9h11v12H9z M5 15H3V3h11v2')}</small>8 965 641-07-40
  </button>
  <a class="chat tg" href="${telegram}" target="_blank" rel="noopener noreferrer">${icon('M2 10 22 3l-4 18-7-6 6-7-9 6z')} Telegram</a>
  <button class="chat max" data-max>${icon('M4 20l1-5a9 9 0 1 1 4 5z')} MAX</button>
 </div>`
async function showRetail(){
 const response=await fetch('/retail.json')
 if(!response.ok)throw Error()
 const products=await response.json()
 if(!Array.isArray(products)||!products.length)throw Error()
 items=products
 preview=true
 document.body.classList.add('preview')
 $('#status').textContent='Только просмотр'
 $('#metrics').innerHTML=contacts
 list()
}
async function sync(body){
 if(preview)return
 if(!body&&busy)return
 const id=++seq
 try{
 const res=await fetch(items?'/sales':'/init',{headers:{'X-Key':localStorage.keySales||''},...(body?{method:'POST',body:JSON.stringify(body)}:{})})
 if(!items&&res.status===404){await showRetail();return true}
 if(res.status===409){alert('Проверьте цену и остаток. Возможно, продажу уже внесли.');return false}
 if(res.status===403){$('#status').textContent='Нет доступа';$('#list').textContent='Откройте ссылку из окна запуска.';return false}
 if(!res.ok)throw Error()
 const d=await res.json()
 if(id!==seq)return false
 $('#status').textContent='На связи'
 if(items&&!body&&JSON.stringify(d.sales)===JSON.stringify(sales))return true
 if(d.items){items=d.items;names=d.names}
 sales=d.sales;tally();render();return true
 }catch(e){$('#status').textContent='Нет связи';if(!items)$('#list').textContent='Загрузить каталог не удалось. Повторяем подключение…';if(body)alert('Проверьте соединение и историю продаж перед повтором.');return false}
}
const norm=v=>v.toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]/g,'')
function list(){
 if(!items)return
 const q=norm($('#query').value)
 const found=items.filter(x=>norm(x.n+' '+x.k+' '+x.z).includes(q)&&(!filter||(filter===1?x.left>0:!x.left)))
 if(preview){
  $('#filters').textContent=q?'Найдено '+found.length:'Каталог · '+items.length+' товаров'
  $('#list').innerHTML=found.map(x=>`<article><button class="item" data-info="${x.i}"><img loading="lazy" src="${x.pic}" alt=""><div><b>${x.n}</b><small>${x.k} · ${x.u}${x.z?' · Залпов '+x.z:''}</small></div><strong>${rub(x.p)}</strong></button></article>`).join('')||'<p>Товары не найдены</p>'
  return
 }
 $('#filters').innerHTML=choices(['Все '+items.length,'В наличии','Проданы'],filter,'filter')
 $('#list').innerHTML=found.map(x=>`<article><button class="item" data-info="${x.i}"><img loading="lazy" src="${x.pic}" alt=""><div><b>${x.n}</b><small class="${x.left?'':'sold'}">${x.left?'Осталось '+x.left+' из '+x.q:'Продано'}${x.z?' · '+x.z+' залп.':''}</small></div><strong>${rub(x.p)}</strong></button><button class="plus" data-add="${x.i}" aria-label="Продать ${x.n}" ${x.left?'':'disabled'}>+</button></article>`).join('')||'<p>Товары не найдены</p>'
}
$('#query').oninput=list
const line=(key,val)=>`<div class="line"><span>${key}</span><b>${val}</b></div>`
const date=r=>r.prior?'До начала учёта':new Date(r.ts).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Yekaterinburg'})
function render(){
 $('nav').innerHTML=labels.map((n,i)=>`<button class="${page===i?'active':''}" data-page="${i}">${icon(shapes[i])}${n}</button>`).join('')
 pages.forEach((v,i)=>$('#'+v).hidden=i!==page)
 $('#metrics').innerHTML=['Выручка','Прибыль','Продано'].map((n,i)=>`<div>${n}<b>${[rub(sum(sales,revenue)),rub(sum(sales,profit)),sum(items,x=>x.q-x.left)][i]}</b></div>`).join('')
 if(!page)return list()
 if(page===1){
 $('#history').innerHTML='<h2>Продажи</h2>'+items.filter(x=>x.pending).map(x=>`<article><div>${x.n} · ${x.z} залпов<small>Продано без суммы и продавца</small></div><button class="accent" data-prior="${x.i}">Уточнить</button></article>`).join('')+sales.map((r,i)=>`<article><div><b>${get(r.sku).n} × ${r.qty}</b><small>${r.seller} · ${r.pay} · ${date(r)}</small></div><div class="right">${rub(revenue(r))}<button data-cancel="${i}">Отменить</button></div></article>`).join('')+(sales.length?'':'<p>Пока нет записей с суммой</p>')
 }else{
 $('#totals').innerHTML='<h2>По продавцам</h2><small>Выручка и прибыль за всё время</small>'+names.map(n=>{const a=sales.filter(r=>r.seller===n);return line(n,rub(sum(a,revenue))+' <em>'+rub(sum(a,profit))+'</em>')}).join('')+'<h2>Оплата</h2>'+['Наличные','Перевод'].map(v=>line(v,rub(sum(sales.filter(r=>r.pay===v),revenue)))).join('')+'<p>Прибыль указана до вычета дополнительных расходов.</p>'+(items.some(x=>x.pending)?'<p>«Сакура» учтена только в количестве. Сумму можно указать в продажах.</p>':'')
 }
}
function modal(html){
 dlg.innerHTML='<button class="close" aria-label="Закрыть" data-close>×</button>'+html
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function info(x){
 const card=`<h2>${x.n}</h2><img class="large" src="${x.pic}"><p>${x.k} · ${x.u} ${x.z?' · Залпов '+x.z:''} ${x.m?' · Калибр '+x.m+'″':''}</p>`
 const video=((x.v||x.alt)?`<a href="${x.v||x.alt}" target="_blank" rel="noopener">▷ Смотреть видео</a>`:'')
 if(preview)return modal(card+line('Розничная цена',rub(x.p))+video+contacts)
 modal(card+line('Остаток',x.left+' из '+x.q)+line('Цена',rub(x.p))+line('Закупка',rub(x.cost))+line('Прибыль за единицу',rub(x.p-x.cost))+video+(x.left?`<button class="submit" data-add="${x.i}">Оформить продажу</button>`:'<p>Продано</p>'))
}
function sell(x,prior=false){
 let seller=names.indexOf(localStorage.seller),pay=-1,q=1
 const uid=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
 modal(`<h2>${x.n}</h2><small>Закупка ${rub(x.cost)} · ${prior?'Уже продано':'В наличии '+x.left+' '+x.u}</small>
 <form><div class="line">Количество<div class="counter"><button type="button" id="minus">−</button><b id="num">1</b><button type="button" id="more">+</button></div></div>
 <label>Цена за единицу, ₽<input id="price" inputmode="decimal" required value="${prior?'':x.p}"></label>
 Кто продал<div class="choices" id="seller"></div>Оплата<div class="choices" id="pay"></div><div id="margin"></div>
 <button class="submit" id="save"></button></form>`)
 function update(){
 const p=Math.round(Number($('#price').value.replace(',','.').replace(/\s/g,''))*100)
 $('#num').textContent=q
 $('#minus').disabled=q===1;$('#more').disabled=q>=(prior?x.pending:x.left)
 $('#seller').innerHTML=choices(names,seller,'who')
 $('#pay').innerHTML=choices(['Наличные','Перевод'],pay,'how')
 const valid=p>0&&p<=100000000
 $('#margin').innerHTML=line('Прибыль',valid?rub(q*(p/100-x.cost)):'—')
 $('#save').textContent=(prior?'Уточнить':'Продать')+(valid?' за '+rub(q*p/100):'')
 $('#save').disabled=!valid||seller<0||pay<0||busy
 return p
 }
 $('#minus').onclick=()=>{q--;update()};$('#more').onclick=()=>{q++;update()}
 $('#seller').onclick=e=>{if(e.target.dataset.who!=null){seller=+e.target.dataset.who;update()}}
 $('#pay').onclick=e=>{if(e.target.dataset.how!=null){pay=+e.target.dataset.how;update()}}
 $('#price').oninput=update;$('#price').onfocus=e=>e.target.select();update()
 $('form').onsubmit=async e=>{
 e.preventDefault()
 if(busy||$('#save').disabled)return
 busy=true
 const ok=await sync({id:uid,sku:x.k,qty:q,price:update(),seller:names[seller],pay:['Наличные','Перевод'][pay],prior})
 busy=false
 if(ok){localStorage.seller=names[seller];dlg.close();toast('Продажа сохранена')}else{dlg.close();sync()}
 }
}
document.onclick=async e=>{
 const d=e.target.closest('button')?.dataset
 if(!d||busy)return
 const item=i=>items.find(x=>x.i===+i)
 if('max'in d){
  modal(`<h2>Написать в MAX</h2><p>Найдите Рифата по номеру телефона в MAX.</p>
   <button class="submit" data-copy="+79968827951">8 996 882-79-51 · Скопировать</button>
   <button class="submit" data-copy="${draft}">Скопировать «${draft}»</button>`)
 }
 if(d.copy){
  try{
   await navigator.clipboard.writeText(d.copy)
   const button=e.target.closest('button')
   const hint=button.querySelector('small')||button
   if(!hint.dataset.original)hint.dataset.original=hint.innerHTML
   hint.textContent='Скопировано'
   clearTimeout(hint.restoreTimer)
   hint.restoreTimer=setTimeout(()=>hint.innerHTML=hint.dataset.original,1800)
  }catch{prompt('Скопируйте текст',d.copy)}
 }
 if('close'in d)dlg.close()
 if('filter'in d){filter=+d.filter;list()}
 if('page'in d){page=+d.page;render();scrollTo(0,0)}
 if(d.info)info(item(d.info))
 if(d.add)sell(item(d.add))
 if(d.prior)sell(item(d.prior),true)
 if('cancel'in d){
 const r=sales[+d.cancel]
 if(confirm('Отменить продажу «'+get(r.sku).n+'» на '+rub(revenue(r))+'?')){
 busy=true;if(await sync({cancel:true,id:r.id}))toast('Запись отменена');busy=false
 }
 }
}
dlg.oncancel=e=>{if(busy)e.preventDefault()}
sync();setInterval(()=>{if(!document.hidden)sync()},5000)
