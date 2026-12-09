const $ = s => document.querySelector(s);
const view = $('#view');
const money = n => n == null ? '—' : new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n/100);
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = v => v ? new Date(v).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}) : '—';
let user=null, categories=[], catalogue=[], routeId=0;
let compareFilters={q:'',pincode:'134109',category_id:'',max_price:'',sort:'price_asc'};
let shopFilters={q:'',category_id:''};
let checkoutKey=null,checkoutSignature=null;
const empty = s => `<div class="empty">${esc(s)}</div>`;
const tag = (s,cls='')=>`<span class="tag ${cls}">${esc(s)}</span>`;
const btn = (label,action,extra='',cls='secondary small')=>`<button class="${cls}" data-action="${action}" ${extra}>${esc(label)}</button>`;
const selectCategories = selected => `<option value="">All categories</option>${categories.map(c=>`<option value="${c.id}" ${String(c.id)===String(selected)?'selected':''}>${esc(c.name)}</option>`).join('')}`;
const image = p => `<img src="${esc(p.image && p.image.startsWith('/static/')?p.image:'/static/generic.svg')}" alt="${esc(p.name)} illustration">`;
const productHead = p => `<div class="product-head">${image(p)}<div><div class="muted">${esc(p.brand)} · ${esc(p.pack)}</div><h3>${esc(p.name)}</h3>${p.category?`<span class="muted">${esc(p.category)}</span>`:''}</div></div>`;
const formData = f => Object.fromEntries(new FormData(f));
function notice(message,error=false){$('#notice').innerHTML=message?`<div class="notice ${error?'error':''}">${esc(message)}</div>`:'';if(message)$('#notice').scrollIntoView({block:'nearest'});}
async function api(path,method='GET',data){
  const options={method,headers:{'X-QuickCart':'1'},credentials:'same-origin'};
  if(data!==undefined){options.headers['Content-Type']='application/json';options.body=JSON.stringify(data);}
  const response=await fetch('/api'+path,options);
  const payload=await response.json();
  if(!response.ok){const d=payload.detail;throw new Error(Array.isArray(d)?d.map(x=>`${x.loc.at(-1)}: ${x.msg}`).join('; '):d||'Request failed');}
  return payload;
}
function navigation(){
  const route=location.hash.slice(1)||'compare';
  let links=[['compare','Compare'],['shop','Marketplace']];
  if(user?.role==='customer')links.push(['cart','Cart'],['orders','My orders']);
  if(user?.role==='vendor')links.push(['vendor','Vendor dashboard']);
  if(user?.role==='admin')links.push(['admin','Admin dashboard']);
  $('#nav').innerHTML=links.map(([id,label])=>`<a class="${route===id?'active':''}" href="#${id}">${label}</a>`).join('');
  $('#account').innerHTML=user?`<span>${esc(user.name)}</span>${tag(user.role)}${btn('Sign out','logout')}`:'<a href="#login">Sign in</a><a href="#register">Register</a>';
}
function heading(title,desc=''){return `<div class="heading"><div><h2>${esc(title)}</h2>${desc?`<p>${esc(desc)}</p>`:''}</div></div>`;}
function go(route){if(location.hash==='#'+route)render();else location.hash=route;}
function showDialog(html){$('#dialog-body').innerHTML=html;$('#dialog').showModal();}
function rupeeInput(value=''){return `<label>Price (₹)<input name="price" type="number" min="0.01" max="1000000" step="0.01" required value="${esc(value)}"></label>`;}
function productFields(p={}){return `<label>Product name<input name="name" required maxlength="160" value="${esc(p.name)}"></label><label>Brand<input name="brand" required maxlength="80" value="${esc(p.brand)}"></label><label>Pack (500ml, 1kg, 1pc)<input name="pack" required value="${esc(p.pack)}"></label><label>Category<select name="category_id" required>${selectCategories(p.category_id).replace('All categories','Choose category')}</select></label>`;}
function listingFields(p={}){return `${rupeeInput(p.price==null?'':p.price/100)}<label>Stock quantity<input name="quantity" type="number" min="0" max="1000000" required value="${p.quantity??''}"></label>`;}
async function comparePage(){
 const f=compareFilters, params=new URLSearchParams(Object.entries(f).filter(([k,v])=>v!==''));
 if(f.max_price)params.set('max_price',Math.round(Number(f.max_price)*100));
 const products=await api('/compare?'+params);
 return `<section class="hero"><div><div class="eyebrow">Quick-commerce price comparison</div><h1>Same groceries.<br>Better decisions.</h1><p>Compare product prices, availability and delivery estimates across platforms before you buy.</p></div><aside><span class="muted">Compare across</span><strong>3 platforms</strong><span class="muted">Location-specific offers</span></aside></section><form id="compare-filter" class="toolbar"><label>Find a product<input name="q" placeholder="Milk, salt, atta…" value="${esc(f.q)}"></label><label>PIN code<input name="pincode" pattern="[0-9]{6}" maxlength="6" required value="${esc(f.pincode)}"></label><label>Category<select name="category_id">${selectCategories(f.category_id)}</select></label><label>Max price (₹)<input name="max_price" type="number" min="1" value="${esc(f.max_price)}" placeholder="Any"></label><label>Sort<select name="sort">${[['price_asc','Lowest price'],['price_desc','Highest price'],['eta','Fastest delivery'],['name','Product name']].map(([v,l])=>`<option value="${v}" ${f.sort===v?'selected':''}>${l}</option>`).join('')}</select></label><button type="submit">Compare</button></form><div class="warning">Demo feeds use sample prices for PIN 134109. Source labels distinguish mock and authorised data. Item prices exclude fees; ETA is illustrative for mock feeds. Stale or unknown-stock offers never win.</div><div class="heading"><h2>${products.length} matching ${products.length===1?'product':'products'}</h2><span class="muted">Best price = lowest fresh, in-stock offer</span></div><div class="cards">${products.map(p=>`<article class="card">${productHead(p)}${p.offers.map(o=>`<div class="offer ${o.lowest?'best':''}"><div><strong>${esc(o.platform)}</strong> ${o.lowest?tag('Best price'):''}<div class="muted">${o.available===true?'In stock':o.available===false?'Out of stock':'Stock unknown'} · ${o.eta_minutes==null?'ETA unknown':o.eta_minutes+' min'}</div><div class="subtle">${esc(date(o.updated_at))} · ${esc(o.source)} ${o.stale?tag('Stale','warn'):''}</div></div><div class="right"><div class="price">${money(o.price)}</div>${o.mrp?`<span class="old">${money(o.mrp)}</span>`:''} ${o.discount_pct?tag(o.discount_pct+'% off'):''}</div></div>`).join('')}</article>`).join('')}</div>${products.length?'':empty('No offers for this search or PIN code. Try the demo PIN 134109.')}`;
}
async function shopPage(){
 const f=shopFilters,products=await api('/products?'+new URLSearchParams(Object.entries(f).filter(([k,v])=>v!=='')));
 return `<section class="hero"><div><div class="eyebrow">Local marketplace</div><h1>Groceries from local vendors.</h1><p>Choose a seller, add items to your cart and place one order across multiple vendors.</p></div><aside><strong>${products.length}</strong><span class="muted">Catalogue products</span></aside></section><form id="shop-filter" class="toolbar shop"><label>Search<input name="q" placeholder="Search groceries" value="${esc(f.q)}"></label><label>Category<select name="category_id">${selectCategories(f.category_id)}</select></label><button>Search</button></form><div class="cards">${products.map(p=>`<article class="card">${productHead(p)}${btn('View sellers & details','product',`data-id="${p.id}"`,'')}</article>`).join('')}</div>${products.length?'':empty('No products match.')}`;
}
function authPage(register){return `<section class="panel auth stack"><h2>${register?'Create an account':'Welcome back'}</h2><p>${register?'Register as a customer or apply as a vendor.':'Sign in to your QuickCart account.'}</p><form id="${register?'register':'login'}" class="stack">${register?'<label>Full name<input name="name" required minlength="2"></label>':''}<label>Email<input name="email" type="email" required></label><label>Password<input name="password" type="password" ${register?'minlength="8"':''} required></label>${register?'<label>Vendor business name (leave blank for customer)<input name="vendor_name" maxlength="100"></label>':''}<button>${register?'Register':'Sign in'}</button></form>${register?'Already registered? <a href="#login">Sign in</a>':`<p>Demo password: <strong>Demo@12345</strong></p><div class="stack">${['customer','vendor1','vendor2','admin'].map(role=>btn('Sign in as '+role,'demo',`data-email="${role}@quickcart.test"`)).join('')}</div><p>New here? <a href="#register">Register</a></p>`}</section>`;}
async function cartPage(){
 const c=await api('/cart');
 if(!c.items.length)return heading('Your cart')+empty('Your cart is empty. Browse the marketplace to get started.');
 return heading('Your cart','Stock and prices are checked again at checkout.')+`<div class="grid2"><section class="panel">${c.items.map(i=>`<div class="line"><div class="row between"><strong>${esc(i.name)} · ${esc(i.pack)}</strong><strong>${money(i.line_total)}</strong></div><div class="muted">${esc(i.vendor)} · ${money(i.price)} each ${i.valid?'':tag('Review stock','bad')}</div><div class="row">${btn('−','cart-qty',`data-id="${i.id}" data-qty="${Math.max(0,i.cart_quantity-1)}"`)}<strong>${i.cart_quantity}</strong>${btn('+','cart-qty',`data-id="${i.id}" data-qty="${Math.min(99,i.cart_quantity+1)}" ${i.cart_quantity>=99?'disabled':''}`)}${btn('Remove','cart-qty',`data-id="${i.id}" data-qty="0"`,'danger small')}</div></div>`).join('')}</section><section class="panel stack"><h3>Order summary</h3><div class="row between"><span>Items total</span><strong class="total">${money(c.total)}</strong></div><p>Delivery charges and taxes are not modelled. No real money is collected.</p><form id="checkout" class="stack" data-total="${c.total}"><label>Delivery address<textarea name="address" minlength="10" maxlength="500" required placeholder="House, street, city, PIN"></textarea></label><div class="warning">Payment method: simulated payment only</div><button ${c.valid?'':'disabled'}>Place demo order</button></form></section></div>`;
}
function splitCard(s,mode='customer'){let next={placed:'accepted',accepted:'packed',packed:'delivered'}[s.status];return `<div class="line stack"><div class="row between"><strong>${esc(s.vendor)}</strong>${tag(s.status)}</div>${s.items.map(i=>`<div class="row between"><span>${esc(i.name)} × ${i.quantity}</span><span>${money(i.unit_price*i.quantity)}</span></div>`).join('')}<div class="row between"><span>Vendor subtotal</span><strong>${money(s.total)}</strong></div>${mode!=='customer'&&s.commission?`<div class="muted">Commission ${money(s.commission.amount)} · Net ${money(s.commission.vendor_net)} · ${esc(s.commission.status)}</div>`:''}${mode==='vendor'&&next?btn('Mark '+next,'order-status',`data-id="${s.id}" data-status="${next}"`):''}${mode==='admin'&&s.commission?.status==='payable'?btn('Record demo settlement','settle',`data-id="${s.id}"`):''}</div>`;}
function orderCard(o,mode='customer'){return `<article class="panel order"><div class="row between"><h3>Order #${o.id}</h3><strong class="price">${money(o.total)}</strong></div><div class="muted">${esc(date(o.created_at))} · ${esc(o.customer||'')} · ${esc(o.status)} · ${esc(o.payment?.status)}</div><p>${esc(o.address)}</p>${o.vendors.map(s=>splitCard(s,mode)).join('')}</article>`;}
async function ordersPage(){const orders=await api('/orders');return heading('Your orders')+(orders.length?orders.map(o=>orderCard(o)).join(''):empty('No orders placed yet.'));}
async function vendorPage(){
 if(user.vendor_status!=='approved')return heading('Vendor dashboard')+`<div class="panel stack"><h3>${esc(user.vendor_name)}</h3>${tag(user.vendor_status,'warn')}<p>An administrator must approve your registration before you can sell.</p>${btn('Refresh approval status','refresh-user')}</div>`;
 const [listings,orders,products]=await Promise.all([api('/vendor/listings'),api('/vendor/orders'),api('/products')]);catalogue=products;
 return heading('Vendor dashboard',user.vendor_name)+`<div class="grid2"><div class="panel stack"><h3>Add a listing</h3><form id="add-listing" class="formgrid"><label class="wide">Catalogue product<select name="product_id" required>${products.map(p=>`<option value="${p.id}">${esc(p.name+' '+p.pack)}</option>`).join('')}</select></label>${listingFields()}<button class="wide">Add listing</button></form></div><div class="panel stack"><h3>New catalogue product</h3><p>Create a canonical product first, then add your own listing.</p><form id="vendor-product" class="formgrid">${productFields()}<button class="wide">Create product</button></form></div></div>${heading('Your listings')}<div class="panel tablewrap"><table><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Visibility</th><th>Actions</th></tr></thead><tbody>${listings.map(l=>`<tr><td>${esc(l.name+' '+l.pack)}</td><td>${money(l.price)}</td><td>${l.quantity}</td><td>${tag(l.active?'Active':'Hidden',l.active?'':'warn')}</td><td><div class="row">${btn('Edit','edit-listing',`data-id="${l.id}" data-price="${l.price}" data-qty="${l.quantity}"`)}${btn('Archive','archive-listing',`data-id="${l.id}"`,'danger small')}</div></td></tr>`).join('')}</tbody></table>${listings.length?'':empty('No listings.')}</div>${heading('Customer orders')}${orders.length?orders.map(o=>`<article class="panel order"><h3>Order #${o.order_id} · ${esc(o.customer)}</h3><p>${esc(o.address)}</p>${splitCard(o,'vendor')}</article>`).join(''):empty('No orders for your store yet.')}`;
}
async function adminPage(){
 const [vendors,products,orders,runs]=await Promise.all([api('/admin/vendors'),api('/admin/products'),api('/admin/orders'),api('/admin/ingestion')]);catalogue=products;
 return heading('Administration','Vendor approval, catalogue management, orders and data refresh audit.')+`<div class="grid2"><section class="panel stack"><h3>Vendors</h3>${vendors.map(v=>`<div class="line stack"><div class="row between"><strong>${esc(v.name)}</strong>${tag(v.status)}</div><p>${esc(v.email)}</p><div class="row">${btn('Approve','approval',`data-id="${v.id}" data-status="approved"`)}${btn('Reject','approval',`data-id="${v.id}" data-status="rejected"`,'danger small')}</div></div>`).join('')}</section><section class="panel stack"><h3>Categories</h3><form id="add-category" class="row"><label>Category name<input name="name" required minlength="2"></label><button>Add</button></form>${categories.map(c=>`<div class="row between line"><span>${esc(c.name)}</span><div class="row">${btn('Rename','edit-category',`data-id="${c.id}"`)}${btn('Delete','delete-category',`data-id="${c.id}"`,'danger small')}</div></div>`).join('')}</section></div>${heading('Catalogue')}<div class="grid2"><section class="panel stack"><h3>Create product</h3><form id="admin-product" class="formgrid">${productFields()}<button class="wide">Create</button></form></section><section class="panel stack">${products.map(p=>`<div class="line row between"><span>${esc(p.name+' '+p.pack)} ${tag(p.active?'Active':'Archived',p.active?'':'warn')}</span><div class="row">${btn('Edit','edit-product',`data-id="${p.id}"`)}${btn(p.active?'Archive':'Restore','active-product',`data-id="${p.id}" data-active="${!p.active}"`)}</div></div>`).join('')}</section></div>${heading('All orders')}${orders.length?orders.map(o=>orderCard(o,'admin')).join(''):empty('No orders yet.')}${heading('Ingestion runs')}<div class="panel tablewrap"><table><thead><tr><th>Platform</th><th>Location</th><th>Source</th><th>Result</th><th>Matched / skipped</th><th>Time</th></tr></thead><tbody>${runs.map(r=>`<tr><td>${esc(r.platform)}</td><td>${esc(r.pincode)}</td><td>${esc(r.source)}</td><td>${tag(r.status,r.status==='success'?'':'warn')}<div class="subtle">${esc(r.detail)}</div></td><td>${r.matched} / ${r.skipped}</td><td>${esc(date(r.created_at))}</td></tr>`).join('')}</tbody></table></div>`;
}
async function render(){
 const id=++routeId;navigation();view.innerHTML='<div class="loading">Loading…</div>';
 try{categories=await api('/categories');const route=location.hash.slice(1)||'compare';let html;switch(route){case 'compare':html=await comparePage();break;case 'shop':html=await shopPage();break;case 'login':html=authPage(false);break;case 'register':html=authPage(true);break;case 'cart':html=await cartPage();break;case 'orders':html=await ordersPage();break;case 'vendor':html=await vendorPage();break;case 'admin':html=await adminPage();break;default:html=empty('Page not found.');}if(id===routeId)view.innerHTML=html;}catch(e){if(id===routeId)view.innerHTML=empty(e.message);}
}
async function productDialog(id){const p=await api('/products/'+id);showDialog(`${productHead(p)}<h3>Available marketplace sellers</h3>${p.listings.map(l=>`<div class="line row between"><div><strong>${esc(l.vendor)}</strong><p>${l.quantity} in stock · ${money(l.price)}</p></div>${btn('Add to cart','add-cart',`data-id="${l.id}" ${l.quantity?'':'disabled'}`,'')}</div>`).join('')||empty('No sellers currently listed.')}`);}
function numericProduct(d){return {...d,category_id:Number(d.category_id)};}
function listingPayload(d){return {price:Math.round(Number(d.price)*100),quantity:Number(d.quantity)};}
async function submitForm(e){
 const f=e.target;if(!f.id)return;e.preventDefault();const d=formData(f);const submit=f.querySelector('button[type="submit"],button:not([type])');if(submit)submit.disabled=true;
 try{switch(f.id){
 case 'compare-filter':compareFilters=d;await render();return;
 case 'shop-filter':shopFilters=d;await render();return;
 case 'login':case 'register':if(d.vendor_name==='')delete d.vendor_name;user=await api('/auth/'+f.id,'POST',d);go(user.role==='vendor'?'vendor':user.role==='admin'?'admin':'shop');notice('Signed in as '+user.name);return;
 case 'checkout':{const signature=JSON.stringify([d.address,Number(f.dataset.total)]);if(checkoutSignature!==signature){checkoutKey=crypto.randomUUID();checkoutSignature=signature;}const order=await api('/checkout','POST',{address:d.address,expected_total:Number(f.dataset.total),request_key:checkoutKey});checkoutKey=null;checkoutSignature=null;go('orders');notice('Demo order #'+order.id+' placed');return;}
 case 'vendor-product':case 'admin-product':await api('/'+(f.id==='vendor-product'?'vendor':'admin')+'/products','POST',numericProduct(d));break;
 case 'add-listing':await api('/vendor/listings','POST',{product_id:Number(d.product_id),...listingPayload(d)});break;
 case 'edit-listing-form':await api('/vendor/listings/'+f.dataset.id,'PUT',listingPayload(d));break;
 case 'add-category':await api('/admin/categories','POST',d);break;
 case 'edit-category-form':await api('/admin/categories/'+f.dataset.id,'PUT',d);break;
 case 'edit-product-form':await api('/admin/products/'+f.dataset.id,'PUT',numericProduct(d));break;
 default:return;
 }if($('#dialog').open)$('#dialog').close();notice('Saved successfully');await render();}catch(err){notice(err.message,true);if($('#dialog').open){const old=$('#dialog-body .notice');if(old)old.remove();$('#dialog-body').insertAdjacentHTML('afterbegin',`<div class="notice error">${esc(err.message)}</div>`);}}finally{if(submit)submit.disabled=false;}
}
async function clickAction(e){const b=e.target.closest('[data-action]');if(!b)return;const {action,id,qty,status,price,email,active}=b.dataset;b.disabled=true;
 try{switch(action){
 case 'logout':await api('/auth/logout','POST');user=null;checkoutKey=null;checkoutSignature=null;go('compare');notice('Signed out');return;
 case 'demo':user=await api('/auth/login','POST',{email,password:'Demo@12345'});go(user.role==='admin'?'admin':user.role==='vendor'?'vendor':'shop');return;
 case 'refresh-user':user=await api('/auth/me');await render();return;
 case 'product':await productDialog(id);return;
 case 'add-cart':if(user?.role!=='customer'){$('#dialog').close();if(!user)go('login');throw new Error('Sign in as a customer to shop');}{const cart=await api('/cart');const current=cart.items.find(i=>i.id===Number(id));await api('/cart/'+id,'PUT',{quantity:(current?.cart_quantity||0)+1});notice('Added to cart');$('#dialog').close();return;}
 case 'cart-qty':await api('/cart/'+id,'PUT',{quantity:Number(qty)});break;
 case 'edit-listing':showDialog(`<h3>Edit listing</h3><form id="edit-listing-form" data-id="${id}" class="stack">${listingFields({price:Number(price),quantity:Number(qty)})}<button>Save changes</button></form>`);return;
 case 'archive-listing':if(!confirm('Archive this listing?'))return;await api('/vendor/listings/'+id,'DELETE');break;
 case 'order-status':await api('/vendor/orders/'+id,'PATCH',{status});break;
 case 'approval':await api('/admin/vendors/'+id,'PATCH',{status});break;
 case 'delete-category':if(!confirm('Delete this category?'))return;await api('/admin/categories/'+id,'DELETE');break;
 case 'edit-category':{const c=categories.find(c=>c.id===Number(id));showDialog(`<h3>Rename category</h3><form id="edit-category-form" data-id="${id}" class="stack"><label>Name<input name="name" required value="${esc(c.name)}"></label><button>Save</button></form>`);return;}
 case 'edit-product':showDialog(`<h3>Edit canonical product</h3><form id="edit-product-form" data-id="${id}" class="formgrid">${productFields(catalogue.find(p=>p.id===Number(id)))}<button class="wide">Save</button></form>`);return;
 case 'active-product':await api('/admin/products/'+id+'/active?active='+active,'PATCH');break;
 case 'settle':await api('/admin/settlements/'+id,'POST');break;
 default:return;
 }notice('Updated successfully');await render();}catch(err){notice(err.message,true);if($('#dialog').open)$('#dialog-body').insertAdjacentHTML('afterbegin',`<div class="notice error">${esc(err.message)}</div>`);}finally{b.disabled=false;}
}
document.addEventListener('submit',submitForm);document.addEventListener('click',clickAction);$('#close-dialog').addEventListener('click',()=>$('#dialog').close());window.addEventListener('hashchange',render);
(async()=>{try{user=await api('/auth/me');}catch{}await render();})();
