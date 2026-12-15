import { obtenerProductos, iniciarSesion, registrarUsuario, crearPedido, obtenerResumenAdmin, obtenerClientesAdmin, obtenerProveedoresAdmin, obtenerComprasAdmin, crearCompraAdmin, actualizarCompraAdmin, actualizarProductoCompraAdmin, borrarCompraAdmin, subirFacturaCompraAdmin, borrarFacturaCompraAdmin, crearProveedorAdmin, actualizarProveedorAdmin, cambiarEstadoProveedorAdmin, obtenerProductosAdmin, crearProductoAdmin, actualizarProductoAdmin, actualizarImagenesProductoAdmin, cambiarEstadoProductoAdmin, borrarProductoAdmin, subirImagenesProductoAdmin } from "./services/api";
import { obtenerPedidosAdmin, obtenerDepartamentosAdmin, obtenerLocalidadesAdmin, obtenerPuntosRetiroAdmin, obtenerSugerenciasDireccion } from "./services/api";
import { cargarGooglePlaces } from "./services/googleMaps";
import React,{useEffect,useState} from 'react';
import{createRoot}from'react-dom/client';
import{createPortal}from'react-dom';
import {
  svg,
  adaptarProductos
} from './data';
import './styles.css';
const money=n=>'$U '+n.toLocaleString('es-UY');
const imagenDefault='data:image/svg+xml,%3Csvg xmlns=%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 width=%22120%22 height=%22120%22 viewBox=%220 0 120 120%22%3E%3Crect width=%22120%22 height=%22120%22 fill=%22%23f1e8df%22/%3E%3Cpath d=%22M25 85l22-24 16 16 12-14 20 22H25z%22 fill=%22%23c6b3a3%22/%3E%3Ccircle cx=%2278%22 cy=%2240%22 r=%2210%22 fill=%22%23c6b3a3%22/%3E%3C/svg%3E';
const precioFinal=p=>p?.r&&p.r<p.p?p.r:p?.p;
const precioVista=p=>p?.r&&p.r<p.p?<><span className="price-original">{money(p.p)}</span><span className="price">{money(p.r)}</span></>:<span className="price">{money(p.p)}</span>;
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const displayName=user=>user?.rol==='admin'?'Admin':(user?.nombre||user?.name||user?.email?.split('@')[0]||'Usuario');
const esPaginaTienda=hash=>['admin','inicio','tienda','ingresar','pagar','by-isalme'].includes(hash||'inicio')||String(hash||'').startsWith('producto-');
const categoriasDisponibles=['Cocina','Decoración','Textiles','Velas y aromas','Organización'];
function App(){
 const [page,setPage]=useState(location.hash.slice(1)||'inicio');
 const [cart,setCart]=useState(()=>load('c',{}));const [favs,setFavs]=useState(()=>load('f',[]));
 const [user,setUser]=useState(()=>load('u',null));const [orders,setOrders]=useState(()=>load('o',[]));
 const [category,setCategory]=useState('Todo'),[query,setQuery]=useState(''),[sort,setSort]=useState('');
 const [drawer,setDrawer]=useState(false),[userMenu,setUserMenu]=useState(false),[toast,setToast]=useState(''),[mode,setMode]=useState('in'),[next,setNext]=useState('cuenta'),[qty,setQty]=useState(1),[imagenIndice,setImagenIndice]=useState(0),[imagenAmpliada,setImagenAmpliada]=useState(null),[error,setError]=useState('');
 const [productos,setProductos]=useState([]);
 const [cargando,setCargando]=useState(true);
 const [errorProductos,setErrorProductos]=useState('');
 const [adminData,setAdminData]=useState({resumen:null,clientes:[]});
 const [adminForm,setAdminForm]=useState({nombre:'',descripcion:'',precio:'',stock:'',imagen:'',categoria_id:''});
 const [adminError,setAdminError]=useState('');
 const P=productos.concat(Object.keys(cart).filter(id=>!productos.some(producto=>producto.id===Number(id))).map(id=>({id:Number(id),n:'Producto no disponible',d:'',p:0,r:null,stock:0,c:'',t:'#f4eee8',i:'box'})));
 const categories=['Todo',...new Set([...categoriasDisponibles,...P.map(p=>p.c)])];
 useEffect(()=>{if(page==='cuenta'&&user?.rol==='admin')location.hash='admin'},[page,user]);
 useEffect(()=>{const seleccionar=event=>setCategory(event.detail);window.addEventListener('sidebar-category',seleccionar);return()=>window.removeEventListener('sidebar-category',seleccionar)},[]);
 useEffect(()=>{const change=()=>{setPage(location.hash.slice(1)||'inicio');setUser(load('u',null));setQty(1);setError('');setUserMenu(false);window.scrollTo(0,0)};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{localStorage.setItem('c',JSON.stringify(cart))},[cart]);useEffect(()=>{localStorage.setItem('f',JSON.stringify(favs))},[favs]);useEffect(()=>{localStorage.setItem('u',JSON.stringify(user))},[user]);useEffect(()=>{localStorage.setItem('o',JSON.stringify(orders))},[orders]);
 useEffect(()=>{document.title='isAlme Hogar · '+(P.find(p=>'producto-'+p.id===page)?.n||'Decoración y artículos para el hogar')},[page]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),1800);return()=>clearTimeout(t)},[toast]);
 useEffect(()=>{setImagenIndice(0)},[page]);
 useEffect(()=>{setImagenAmpliada(null)},[page]);
 useEffect(()=>{
  if(!page.startsWith('producto-'))return;
  const producto=P.find(item=>item.id===Number(page.slice(9)));
  const titulo=document.querySelector('.pd h1');
  if(!producto?.sku||!titulo)return;
  const sku=titulo.parentElement.querySelector('.product-sku-detail')||document.createElement('small');
  sku.className='product-sku product-sku-detail';
  sku.textContent=`SKU: ${producto.sku}`;
  if(!sku.parentElement)titulo.insertAdjacentElement('afterend',sku);
 },[page,productos]);
 useEffect(()=>{
  const imagen=document.querySelector('.pd .product-image');
  if(!imagen)return;
  const abrir=()=>{const overlay=document.createElement('div');overlay.className='image-lightbox';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Imagen ampliada');const cerrar=()=>overlay.remove();overlay.addEventListener('click',cerrar);const grande=document.createElement('img');grande.src=imagen.currentSrc||imagen.src;grande.alt=imagen.alt||'Imagen ampliada';grande.addEventListener('click',event=>event.stopPropagation());const boton=document.createElement('button');boton.type='button';boton.className='image-lightbox-close';boton.setAttribute('aria-label','Cerrar imagen');boton.textContent='×';boton.addEventListener('click',cerrar);overlay.append(boton,grande);document.body.append(overlay)};
  imagen.addEventListener('click',abrir);
  return()=>imagen.removeEventListener('click',abrir);
 },[page,imagenIndice,productos]);
 useEffect(()=>{
  const observer=new MutationObserver(()=>{
   const overlay=document.querySelector('.image-lightbox');
   if(!overlay||overlay.querySelector('.image-lightbox-arrow'))return;
   const producto=P.find(item=>item.id===Number(page.slice(9)));
   const cargadas=(producto?.imagenes||[]).map(imagen=>imagen.url||imagen).filter(Boolean);
   const fuentes=cargadas.length?cargadas:[producto?.imagen].filter(Boolean);
   if(fuentes.length<2)return;
   const imagen=overlay.querySelector('img');
   let indice=Math.max(0,fuentes.findIndex(src=>src===(imagen?.src||'')));
   const actualizar=()=>{if(imagen)imagen.src=fuentes[indice]};
   const crearFlecha=(clase,aria,delta,simbolo)=>{const boton=document.createElement('button');boton.type='button';boton.className=`image-lightbox-arrow ${clase}`;boton.setAttribute('aria-label',aria);boton.textContent=simbolo;boton.addEventListener('click',event=>{event.stopPropagation();indice=(indice+delta+fuentes.length)%fuentes.length;actualizar()});return boton};
   overlay.append(crearFlecha('image-lightbox-prev','Imagen anterior',-1,'‹'),crearFlecha('image-lightbox-next','Imagen siguiente',1,'›'));
  });
  observer.observe(document.body,{childList:true});
  return()=>observer.disconnect();
 },[page,productos]);
 useEffect(()=>{
  let activo=true;
   setCargando(true);
  obtenerProductos()
   .then(datos=>{
     if(!activo||!Array.isArray(datos))return;
     setProductos(adaptarProductos(datos));
    setErrorProductos('');
   })
   .catch(error=>{
    console.error('Error al cargar productos:',error);
    if(activo)setErrorProductos('No se pudieron cargar los productos del servidor.');
   })
   .finally(()=>{if(activo)setCargando(false)});
  return()=>{activo=false};
  },[page]);
  useEffect(()=>{
   const header=document.querySelector('header');
   const nav=header?.querySelector('nav');
    if(!header||!nav)return;
   header.classList.toggle('admin-header-menu-hidden',user?.rol==='admin');
   nav.classList.add('menu-dropdown');
   nav.classList.toggle('admin-menu-active',user?.rol==='admin');
    nav.querySelectorAll('a[href="#inicio"],a[href="#tienda"]').forEach(link=>link.remove());
    nav.querySelectorAll('.menu-category-link').forEach(link=>link.remove());
    nav.querySelectorAll('.menu-admin-link').forEach(link=>link.remove());
    nav.querySelectorAll('.menu-control-link').forEach(link=>link.remove());
    if(user?.rol==='admin'){
     const control=document.createElement('a');
     control.className='menu-control-link';
     control.href='#admin';
     control.textContent='Control';
     nav.append(control);
     [['productos','Productos'],['compras','Compras'],['proveedores','Proveedores'],['pedidos','Pedidos'],['clientes','Clientes'],['ventas','Ventas'],['envios','Envíos']].forEach(([seccion,nombre])=>{
      const enlace=document.createElement('a');
      enlace.className='menu-admin-link';
      enlace.href='#admin';
      enlace.textContent=nombre;
      enlace.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('admin-section',{detail:seccion})));
      nav.append(enlace);
     });
    }
    [...new Set([...categoriasDisponibles,...P.map(producto=>producto.c).filter(categoria=>categoria&&categoria!=='Sin categoría')])].forEach(categoria=>{
     const enlace=document.createElement('a');
     enlace.className='menu-category-link';
     enlace.href='#tienda';
     enlace.textContent=categoria;
     enlace.addEventListener('click',()=>setCategory(categoria));
     nav.append(enlace);
    });
   const toggle=document.createElement('button');
   toggle.type='button';
   toggle.className='menu-toggle';
   toggle.setAttribute('aria-label','Abrir menú');
   toggle.setAttribute('aria-expanded','false');
   toggle.innerHTML='<span></span><span></span><span></span>';
   const cerrar=()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Abrir menú')};
   toggle.addEventListener('click',()=>{const abierto=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(abierto));toggle.setAttribute('aria-label',abierto?'Cerrar menú':'Abrir menú')});
   nav.addEventListener('click',event=>{if(event.target.closest('a'))cerrar()});
   header.insertBefore(toggle,nav);
    return()=>{toggle.remove();header.classList.remove('admin-header-menu-hidden');nav.removeEventListener('click',event=>{if(event.target.closest('a'))cerrar()});nav.classList.remove('menu-dropdown','open')};
   },[productos,user]);
  useEffect(()=>{
   if(page!=='tienda')return;
   const titulo=[...document.querySelectorAll('main h2')].find(elemento=>elemento.textContent.trim()==='Tienda');
   if(!titulo)return;
   titulo.hidden=true;
   return()=>{titulo.hidden=false};
  },[page]);
  useEffect(()=>{
   if(page!=='inicio')return;
   const seccion=[...document.querySelectorAll('main .sec')].find(elemento=>elemento.querySelector('h2')?.textContent.trim()==='Categorías');
   if(!seccion)return;
   seccion.hidden=true;
   return()=>{seccion.hidden=false};
  },[page]);
  useEffect(()=>{
   const header=document.querySelector('header');
   const cuenta=header?.querySelector('button[aria-label="Mi cuenta"]');
   if(!header||!cuenta||header.querySelector('.header-search'))return;
   const buscador=document.createElement('input');
   buscador.type='search';
   buscador.className='header-search';
   buscador.placeholder='BUSCAR';
   buscador.setAttribute('aria-label','Buscar productos');
   buscador.value=query;
   buscador.addEventListener('input',event=>setQuery(event.target.value));
   buscador.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();location.hash='tienda'}});
   header.insertBefore(buscador,cuenta);
   return()=>buscador.remove();
  },[productos]);
 useEffect(()=>{
  if(!productos.length)return;
  setCart(actual=>Object.fromEntries(Object.entries(actual).filter(([id])=>productos.some(producto=>producto.id===Number(id)))));
 },[productos]);
 useEffect(()=>{
  if(page!=='admin'||user?.rol!=='admin'||!user?.token)return;
  Promise.all([obtenerResumenAdmin(user.token),obtenerClientesAdmin(user.token)])
   .then(([resumen,clientes])=>setAdminData({resumen,clientes}))
   .catch(error=>setAdminError(error.message));
 },[page,user]);
 const count=Object.values(cart).reduce((a,b)=>a+b,0),subtotal=Object.entries(cart).reduce((a,[id,n])=>a+(precioFinal(P.find(p=>p.id===+id))||0)*n,0),shipping=!subtotal||subtotal>=3000?0:250,total=subtotal+shipping;
 const add=(id,n=1)=>{setCart(c=>({...c,[id]:(c[id]||0)+n}));setToast('Agregado al carrito')};
 const dec=id=>setCart(c=>{const x={...c};x[id]--;if(x[id]<=0)delete x[id];return x});
 const remove=id=>setCart(c=>{const x={...c};delete x[id];return x});
 const fav=id=>{setFavs(f=>f.includes(id)?f.filter(x=>x!==id):[...f,id]);setToast(favs.includes(id)?'Quitado de favoritos':'Guardado en favoritos')};
 const icon=(name)=> <svg viewBox="0 0 100 100" aria-hidden="true" dangerouslySetInnerHTML={{__html:svg(name).replace(/^<svg[^>]*>|<\/svg>$/g,'')}}/>;
 const visual=p=>{const imagenes=(p.imagenes||[]).map(imagen=>imagen.url||imagen).filter(Boolean);const fuentes=imagenes.length?imagenes:[p.imagen].filter(Boolean);if(page.startsWith('producto-')&&p.id===Number(page.slice(9))&&fuentes.length){const indice=Math.min(imagenIndice,fuentes.length-1);return <div className="product-carousel"><img className="product-image" src={fuentes[indice]} alt={`${p.n} - imagen ${indice+1}`}/>{fuentes.length>1&&<><button type="button" className="carousel-arrow carousel-prev" onClick={()=>setImagenIndice(actual=>(actual-1+fuentes.length)%fuentes.length)} aria-label="Imagen anterior">‹</button><button type="button" className="carousel-arrow carousel-next" onClick={()=>setImagenIndice(actual=>(actual+1)%fuentes.length)} aria-label="Imagen siguiente">›</button><span className="carousel-counter">{indice+1} / {fuentes.length}</span></>}</div>}return fuentes[0]?<img className="product-image" src={fuentes[0]} alt=""/>:icon(p.i)};
 const visualDetalle=p=>{const imagenes=(p.imagenes||[]).map(imagen=>imagen.url||imagen).filter(Boolean);const fuentes=imagenes.length?imagenes:[p.imagen].filter(Boolean);if(!fuentes.length)return icon(p.i);const indice=Math.min(imagenIndice,fuentes.length-1);return <div className="product-carousel"><img className="product-image" src={fuentes[indice]} alt={`${p.n} - imagen ${indice+1}`}/>{fuentes.length>1&&<><button type="button" className="carousel-arrow carousel-prev" onClick={()=>setImagenIndice(actual=>(actual-1+fuentes.length)%fuentes.length)} aria-label="Imagen anterior">‹</button><button type="button" className="carousel-arrow carousel-next" onClick={()=>setImagenIndice(actual=>(actual+1)%fuentes.length)} aria-label="Imagen siguiente">›</button><span className="carousel-counter">{indice+1} / {fuentes.length}</span></>}</div>};
 const logo=<img className="brand-logo" src="/assets/logo.svg" alt="isAlme Hogar"/>;
 const card=p=><article className="card" key={p.id} style={{position:'relative'}}><a className="tile" href={'#producto-'+p.id} style={{background:p.t}} aria-label={p.n}>{visual(p)}</a><button className={'fav '+(favs.includes(p.id)?'on':'')} onClick={()=>fav(p.id)} style={{position:'absolute',top:10,right:10,border:0,cursor:'pointer',display:'grid',placeItems:'center'}} aria-label="Favorito"><svg viewBox="0 0 24 24"><path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z"/></svg></button><span className="cat">{p.c}</span><h3>{p.n}</h3>{p.sku&&<small className="product-sku">SKU: {p.sku}</small>}<div className="row">{precioVista(p)}<button className="btn s" onClick={()=>add(p.id)} disabled={p.stock<=0}>{p.stock>0?'Agregar':'Sin stock'}</button></div><small className="stock">Stock: {p.stock}</small></article>;
 const grid=items=><div className="grid">{items.map(card)}</div>;
 const filtered=P.filter(p=>(category==='Todo'||p.c===category)&&p.n.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='a'?a.p-b.p:sort==='d'?b.p-a.p:0);
 const go=(dest)=>{location.hash=dest;if(location.hash==='#'+page){setPage(dest)}};
 const auth=page==='ingresar'||(page==='cuenta'&&!user);
 useEffect(()=>{const button=document.querySelector('button[aria-label="Mi cuenta"]');if(button)button.dataset.userName=user?displayName(user):'INICIAR SESIÓN'},[user]);
 useEffect(()=>{
  if(!auth||mode!=='in')return;
  const form=document.querySelector('.form');
  const campo=form?.querySelector('input[name="email"]');
  if(!form||!campo)return;
  campo.type='text';campo.name='identifier';campo.placeholder='Usuario o email';campo.autocomplete='username';const etiqueta=campo.previousElementSibling;if(etiqueta?.tagName==='LABEL')etiqueta.textContent='Usuario o email';
  const submit=async event=>{event.preventDefault();event.stopImmediatePropagation();setError('');const identificador=String(campo.value||'').trim(),password=String(form.querySelector('input[name="password"]')?.value||'');if(!identificador)return setError('Ingresá tu usuario o email.');if(password.length<5)return setError('La contraseña necesita al menos 5 caracteres.');try{const sesion=await iniciarSesion({identifier:identificador,password});const usuario={...sesion.user,token:sesion.token};localStorage.setItem('u',JSON.stringify(usuario));setUser(usuario);setToast('Sesión iniciada');go(sesion.user.rol==='admin'?'admin':next||'cuenta')}catch(error){setError(error.message)}};
  form.addEventListener('submit',submit,true);
  return()=>form.removeEventListener('submit',submit,true);
 },[auth,mode,next]);
  const login=async e=>{e.preventDefault();setError('');const f=new FormData(e.currentTarget),email=String(f.get('email')||'').trim(),password=String(f.get('password')||''),name=String(f.get('name')||'').trim();if(mode==='up'&&!name)return setError('Ingresá tu nombre.');if(!/^\S+@\S+\.\S+$/.test(email))return setError('Ingresá un email válido.');if(password.length<6)return setError('La contraseña necesita al menos 6 caracteres.');try{const sesion=mode==='up'?await registrarUsuario({name,email,password}):await iniciarSesion({email,password});const usuario={...sesion.user,token:sesion.token};localStorage.setItem('u',JSON.stringify(usuario));setUser(usuario);setToast(mode==='up'?'Cuenta creada':'Sesión iniciada');go(page==='pagar'?'pagar':sesion.user.rol==='admin'?'admin':next||'cuenta')}catch(error){setError(error.message)}};
  const checkout=async e=>{e.preventDefault();setError('');const f=new FormData(e.currentTarget);if(!['name','email','address','phone'].every(k=>String(f.get(k)||'').trim()))return setError('Completá nombre, email, dirección y teléfono para enviar tu pedido.');try{const pedido=await crearPedido({token:user?.token,name:f.get('name'),email:f.get('email'),address:f.get('address'),phone:f.get('phone'),payment:f.get('payment'),items:Object.entries(cart).map(([id,quantity])=>({id:Number(id),quantity}))});setOrders(o=>[{id:pedido.id,date:new Date(pedido.fecha||Date.now()).toLocaleDateString('es-UY'),items:count+' artículos',total:Number(pedido.total)},...o]);setCart({});go('exito')}catch(error){setError(error.message)}};
 const saveAdminProduct=async e=>{e.preventDefault();setAdminError('');try{await crearProductoAdmin(user.token,{...adminForm,precio:Number(adminForm.precio),stock:Number(adminForm.stock),categoria_id:adminForm.categoria_id?Number(adminForm.categoria_id):null});setAdminForm({nombre:'',descripcion:'',precio:'',stock:'',imagen:'',categoria_id:''});setToast('Producto creado');const datos=await obtenerProductos();if(Array.isArray(datos))setProductos(adaptarProductos(datos))}catch(error){setAdminError(error.message)}};
 const updateAdminProduct=async(p,field)=>{const value=window.prompt(field==='precio'?'Nuevo precio':'Nuevo stock',String(p[field]));if(value===null)return;const datos={precio:field==='precio'?Number(value):p.p,stock:field==='stock'?Number(value):p.stock};try{await actualizarProductoAdmin(user.token,p.id,datos);const productosActualizados=await obtenerProductos();setProductos(adaptarProductos(productosActualizados));setToast('Producto actualizado')}catch(error){setAdminError(error.message)}};
 let content;
 if(page==='inicio')content=<><section className="hero"><div className="wrap"><div><h1>Tu casa, tu lugar en el mundo.</h1><p>Decoración y artículos para el hogar, pensados para que cada rincón se sienta tuyo.</p><a className="btn w" href="#tienda">Ver productos</a></div><div className="house">{icon('lamp')}</div></div></section><div className="wrap"><section className="sec"><h2>Categorías</h2><div className="cats">{categories.slice(1).map(c=><a key={c} className="chip" href="#tienda" onClick={()=>setCategory(c)}>{c}</a>)}</div></section><section className="sec" style={{paddingTop:32}}><h2>Novedades</h2>{grid(P.slice(0,4))}</section><div className="perks"><div><b>Envíos a todo el país</b><span>Gratis en compras desde $U 3.000.</span></div><div><b>Cambios sin vueltas</b><span>Tenés 10 días para cambiar tu compra.</span></div><div><b>Pago seguro</b><span>Mercado Pago o Transferencia Bancaria.</span></div></div><section className="sec"><h2>Más vendidos</h2>{grid(P.slice(4,8))}</section></div></>;
 else if(page==='tienda')content=<div className="wrap" style={{paddingTop:40}}><h2>Tienda</h2><div className="cats" style={{marginBottom:20}}>{categories.map(c=><button key={c} className={'chip '+(c===category?'on':'')} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="bar"><input type="search" placeholder="Buscar productos" aria-label="Buscar" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Ordenar" value={sort} onChange={e=>setSort(e.target.value)}><option value="">Ordenar por</option><option value="a">Precio: menor a mayor</option><option value="d">Precio: mayor a menor</option></select></div>{filtered.length?grid(filtered):<p>No encontramos productos. Probá con otra búsqueda o categoría.</p>}</div>;
 else if(page==='admin'&&user?.rol!=='admin')content=<div className="wrap empty"><h2>Sesión de administrador requerida</h2><p>Ingresá con una cuenta administradora para acceder a Control.</p><a className="btn" href="#ingresar">Ingresar</a></div>;
 else if(page==='admin')content=<div id="admin-host" className="admin-host"/>;
  else if(page.startsWith('producto-')){const p=P.find(x=>x.id===Number(page.slice(9)));content=p?<div className="wrap"><div className="pd"><div className="tile" style={{background:p.t}}>{visual(p)}</div><div><span className="tag">{p.c}</span><h1>{p.n}</h1>{precioVista(p)}<p>{p.d}</p><p className="stock">Stock disponible: {p.stock}</p><div style={{display:'flex',gap:12,flexWrap:'wrap',marginTop:20}}><div className="qty"><button onClick={()=>setQty(q=>Math.max(1,q-1))}>−</button><span>{qty}</span><button onClick={()=>setQty(q=>Math.min(p.stock,q+1))} disabled={qty>=p.stock}>+</button></div><button className="btn" onClick={()=>{add(p.id,qty);setDrawer(true)}} disabled={p.stock<=0}>{p.stock>0?'Agregar al carrito':'Sin stock'}</button><button className="btn o" onClick={()=>fav(p.id)}>{favs.includes(p.id)?'Quitar de favoritos':'Guardar en favoritos'}</button></div><ul className="specs"><li><span>Material</span><span>{p.m}</span></li><li><span>Medidas</span><span>{p.s}</span></li><li><span>Envío</span><span>Gratis desde $U 3.000</span></li></ul></div></div><h2>También te puede gustar</h2>{grid(P.filter(x=>(x.c===p.c&&x.id!==p.id)||x.id===(p.id%12)+1).slice(0,4))}</div>:<p>Producto no encontrado.</p>}
 else if(auth)content=<div className="wrap"><form className="form" onSubmit={login} noValidate><h2>{mode==='in'?'Ingresar':'Crear cuenta'}</h2><div className="tabs"><button type="button" className={'chip '+(mode==='in'?'on':'')} onClick={()=>setMode('in')}>Ya tengo cuenta</button><button type="button" className={'chip '+(mode==='up'?'on':'')} onClick={()=>setMode('up')}>Soy nuevo</button></div>{mode==='up'&&<><label htmlFor="nm">Nombre</label><input id="nm" name="name" autoComplete="name"/></>}<label htmlFor="em">Email</label><input id="em" name="email" type="email" autoComplete="email"/><label htmlFor="pw">Contraseña</label><input id="pw" name="password" type="password" autoComplete="current-password"/><p className="err">{error}</p><button className="btn" style={{width:'100%',marginTop:8}}>{mode==='in'?'Ingresar':'Crear cuenta'}</button><p style={{fontSize:'.78rem',opacity:.7,marginTop:16}}>Versión de prueba: tu cuenta se guarda solo en este navegador.</p></form></div>;
 else if(page==='cuenta')content=<div className="wrap" style={{paddingTop:40}}><h2>Hola, {user.name||user.email}</h2><p>{user.email}</p><button className="btn o s" onClick={()=>{setUser(null);setToast('Sesión cerrada');go('inicio')}}>Cerrar sesión</button><section className="sec"><h2 style={{fontSize:'1.3rem'}}>Mis pedidos</h2>{orders.length?orders.map(o=><div className="box" key={o.id} style={{marginBottom:12}}><b>Pedido #{o.id}</b> · {o.date}<br/>{o.items} · {money(o.total)} · <span className="tag">En preparación</span></div>):<p>Todavía no hiciste pedidos.</p>}</section><section><h2 style={{fontSize:'1.3rem'}}>Favoritos</h2>{favs.length?grid(P.filter(p=>favs.includes(p.id))):<p>Guardá productos con el corazón para verlos acá.</p>}</section></div>;
 else if(page==='pagar')content=!count?<div className="wrap empty"><h2>Tu carrito está vacío</h2><a className="btn" href="#tienda">Ver productos</a></div>:<div className="wrap"><div className="co"><form onSubmit={checkout} noValidate><h2>Finalizar compra</h2><label>Nombre y apellido</label><input name="name" defaultValue={user?.nombre||user?.name||''}/><label style={{display:'block',marginTop:14}}>Email</label><input name="email" type="email" defaultValue={user?.email||''}/><label style={{display:'block',marginTop:14}}>Dirección de envío</label><input name="address" placeholder="Calle, número, ciudad"/><label style={{display:'block',marginTop:14}}>Teléfono</label><input name="phone" type="tel"/><p style={{fontWeight:500,margin:'20px 0 0'}}>Forma de pago</p>{['Mercado Pago','Transferencia Bancaria'].map((x,i)=><label className="opt" key={x}><input type="radio" name="payment" value={x} defaultChecked={!i}/>{x}</label>)}<p className="err">{error}</p><button className="btn" style={{marginTop:8}}>Confirmar pedido · {money(total)}</button></form><div className="box sum"><b>Tu pedido</b>{Object.entries(cart).map(([id,n])=>{const p=P.find(x=>x.id===+id);return <div key={id}><span>{n} × {p.n}</span><span>{money(precioFinal(p)*n)}</span></div>})}<div><span>Envío</span><span>{shipping?money(shipping):'Gratis'}</span></div><div className="t"><span>Total</span><span>{money(total)}</span></div></div></div></div>;
 else if(page==='exito')content=<div className="wrap empty"><h2>¡Gracias por tu compra!</h2><p>Tu pedido de prueba fue registrado en este navegador.</p><a className="btn" href="#cuenta">Ver mis pedidos</a></div>;
 else content=<div className="wrap empty"><h2>Página no encontrada</h2><a href="#inicio" className="btn">Volver al inicio</a></div>;
 return <><header><a href="#inicio" aria-label="Isalme Hogar, inicio">{logo}</a><nav aria-label="Principal"><a href="#inicio" className={page==='inicio'?'on':''}>Inicio</a><a href="#tienda" className={page==='tienda'?'on':''}>Tienda</a></nav><button className="ic" onClick={()=>{setNext('cuenta');go(user?'cuenta':'ingresar')}} aria-label="Mi cuenta"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/></svg></button><button className="ic" onClick={()=>setDrawer(true)} aria-label="Abrir carrito"><svg viewBox="0 0 24 24"><path d="M3 4h3l2.5 11h10L21 7H7"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/></svg>{count>0&&<span className="badge">{count}</span>}</button></header><main>{content}</main><footer><div className="wrap"><div><a href="#inicio" style={{color:'#fff'}}>{logo}</a></div><div><p><b>Tienda</b></p><a href="#tienda">Todos los productos</a><a href="#cuenta">Mi cuenta</a></div><div><p><b>Contacto</b></p><p>hola@isalmehogar.com</p><p>Envíos a todo el país</p><p>Pagos con Mercado Pago y Transferencia Bancaria</p></div></div></footer><a className="wa" href="https://wa.me/59898432395" target="_blank" rel="noopener" aria-label="Escribinos por WhatsApp"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.1-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .5l-.4.6-.3.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.8-.1 1.3z"/></svg></a><div className={'ov '+(drawer?'open':'')} onClick={()=>setDrawer(false)}></div><aside id="drawer" className={drawer?'open':''} aria-label="Carrito"><div className="dh"><h2 style={{margin:0,fontSize:'1.3rem'}}>Tu carrito</h2><button className="ic" onClick={()=>setDrawer(false)} aria-label="Cerrar">✕</button></div><div className="items">{count?Object.entries(cart).map(([id,n])=>{const p=P.find(x=>x.id===+id);return <div className="it" key={id}><div className="tile" style={{background:p.t}}>{icon(p.i)}</div><div><b>{p.n}</b><div className="qty" style={{marginTop:6}}><button onClick={()=>dec(id)}>−</button><span>{n}</span><button onClick={()=>add(id)}>+</button></div></div><div style={{textAlign:'right'}}><div className="price">{money(precioFinal(p)*n)}</div><button className="lnk" onClick={()=>remove(id)}>Quitar</button></div></div>}):<div className="empty">Tu carrito está vacío.<br/><br/><a className="btn" href="#tienda" onClick={()=>setDrawer(false)}>Ver productos</a></div>}</div>{count>0&&<><div className="sum"><div><span>Subtotal</span><span>{money(subtotal)}</span></div><div><span>Envío</span><span>{shipping?money(shipping):'Gratis'}</span></div><div className="t"><span>Total</span><span>{money(total)}</span></div></div><a className="btn" href="#pagar" onClick={()=>setDrawer(false)} style={{textAlign:'center',marginTop:14}}>Finalizar compra</a></>}</aside><div id="toast" role="status" className={toast?'on':''}>{toast}</div></>;
}
function AdminLauncher(){
 const user=load('u',null);
 const esAdmin=user?.rol==='admin';
 const categorias=[['cocina','Cocina'],['decoracion','Decoración'],['textiles','Textiles'],['velas','Velas y aromas'],['organizacion','Organización']];
 return user?.rol==='admin'?<a className="admin-launch" href="#admin">Administración</a>:null;
}

function AdminNav(){
 const [user,setUser]=useState(()=>load('u',null));
 const [target,setTarget]=useState(null);
 useEffect(()=>{const refresh=()=>setUser(load('u',null));window.addEventListener('hashchange',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('hashchange',refresh);window.removeEventListener('storage',refresh)}},[]);
 useEffect(()=>setTarget(document.querySelector('nav')),[]);
 if(true)return null;
 return createPortal(<a href="#admin" className={location.hash==='#admin'?'on':''}>Control</a>,target);
}

function UserLabel(){
 const [user,setUser]=useState(()=>load('u',null));
 useEffect(()=>{const refresh=()=>setUser(load('u',null));window.addEventListener('hashchange',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('hashchange',refresh);window.removeEventListener('storage',refresh)}},[]);
 if(!user)return null;
 return <a className="user-label" href={user.rol==='admin'?'#admin':'#cuenta'} title="Abrir cuenta">{displayName(user)}</a>;
}

function ProfileMenu(){
 const [open,setOpen]=useState(false),[user,setUser]=useState(()=>load('u',null));
 useEffect(()=>{const refresh=()=>setUser(load('u',null));const button=document.querySelector('button[aria-label="Mi cuenta"]');if(!button)return;const toggle=e=>{const current=load('u',null);setUser(current);if(!current)return;e.preventDefault();e.stopPropagation();setOpen(value=>!value)};const hashChange=()=>{setOpen(false);refresh()};const outside=e=>{if(!e.target.closest('.user-menu')&&!e.target.closest('button[aria-label="Mi cuenta"]'))setOpen(false)};button.addEventListener('click',toggle,true);window.addEventListener('hashchange',hashChange);window.addEventListener('storage',refresh);document.addEventListener('pointerdown',outside);return()=>{button.removeEventListener('click',toggle,true);window.removeEventListener('hashchange',hashChange);window.removeEventListener('storage',refresh);document.removeEventListener('pointerdown',outside)}},[]);
 if(!user||!open)return null;
 const close=()=>setOpen(false);
 return createPortal(<div className="user-menu" role="menu"><strong>{displayName(user)}</strong><small>{user.email}</small><button onClick={()=>{localStorage.removeItem('u');close();location.hash='inicio';location.reload()}}>Cerrar sesión</button></div>,document.body);
}

function AdminLogout(){
 const [user,setUser]=useState(()=>load('u',null));
 const [adminPage,setAdminPage]=useState(location.hash.slice(1)==='admin');
 const [target,setTarget]=useState(null);
 useEffect(()=>{const refresh=()=>{setUser(load('u',null));setAdminPage(location.hash.slice(1)==='admin')};window.addEventListener('hashchange',refresh);return()=>window.removeEventListener('hashchange',refresh)},[]);
 useEffect(()=>{if(!adminPage){setTarget(null);return}const find=()=>{const node=document.querySelector('.admin-top');if(node){setTarget(node);return true}return false};if(find())return;const observer=new MutationObserver(find);observer.observe(document.body,{childList:true,subtree:true});return()=>observer.disconnect()},[adminPage]);
 if(user?.rol!=='admin'||!adminPage)return null;
 if(!target)return null;
 return createPortal(<button className="admin-logout btn o s" onClick={()=>{localStorage.removeItem('u');location.hash='inicio';location.reload()}}>Cerrar sesión</button>,target);
}

function AdminSidebar(){
 const [visible,setVisible]=useState(['admin','inicio','tienda'].includes(location.hash.slice(1)||'inicio'));
 const [target,setTarget]=useState(null);
 const [collapsed,setCollapsed]=useState(false);
 const user=load('u',null);
 const esAdmin=user?.rol==='admin';
 const categoriasProducto=[['cocina','Cocina'],['decoracion','Decoración'],['textiles','Textiles'],['velas','Velas y aromas'],['organizacion','Organización']];
 const secciones=[['productos','Productos'],['compras','Compras'],['proveedores','Proveedores'],['pedidos','Pedidos'],['clientes','Clientes'],['ventas','Ventas'],['envios','Envíos']];
 const iconos={
  productos:<><path d="M4 8h16v12H4z"/><path d="M8 8V5h8v3M8 12h8M8 16h5"/></>,
  compras:<><path d="M4 7h16v13H4z"/><path d="M7 7a5 5 0 0 1 10 0M8 12h8M8 16h5"/></>,
  proveedores:<><circle cx="9" cy="8" r="3"/><path d="M3 19c.8-3 3-5 6-5s5.2 2 6 5M16 11h5M18.5 8.5v5"/></>,
  pedidos:<><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h6M8 17h4"/></>,
  clientes:<><circle cx="12" cy="8" r="3"/><path d="M5 20c1-4 3.5-6 7-6s6 2 7 6"/></>,
  ventas:<><path d="M4 19V5M4 19h16"/><path d="m7 15 3-4 3 2 5-7"/></>,
  envios:<><path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z"/><circle cx="7" cy="19" r="2"/><circle cx="18" cy="19" r="2"/></>
 };
 useEffect(()=>{const change=()=>setVisible(['admin','inicio','tienda'].includes(location.hash.slice(1)||'inicio'));change();window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{const goToAdmin=event=>{if(location.hash.slice(1)!=='admin'){location.hash='admin';window.setTimeout(()=>window.dispatchEvent(new CustomEvent('admin-section',{detail:event.detail})),0)}};window.addEventListener('admin-section',goToAdmin);return()=>window.removeEventListener('admin-section',goToAdmin)},[]);
 useEffect(()=>{const normalizar=texto=>String(texto||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const activar=event=>{document.querySelectorAll('.admin-sidebar-button').forEach(button=>button.classList.toggle('is-active',normalizar(button.textContent)===normalizar(event.detail)||button.dataset.section===event.detail))};window.addEventListener('admin-section',activar);return()=>window.removeEventListener('admin-section',activar)},[]);
 useEffect(()=>{
  if(!visible){setTarget(null);return}
  const find=()=>{const node=document.body;if(node){setTarget(node);return true}return false};
  if(find())return;
  const observer=new MutationObserver(find);observer.observe(document.body,{childList:true,subtree:true});
  return()=>observer.disconnect();
 },[visible]);
  if(user?.rol!=='admin'||!visible||!target)return null;
 return createPortal(<aside className="admin-sidebar" aria-label="Control de administración" onMouseEnter={()=>window.dispatchEvent(new CustomEvent('sidebar-hover',{detail:true}))} onMouseLeave={()=>window.dispatchEvent(new CustomEvent('sidebar-hover',{detail:false}))}><div className="admin-sidebar-brand"><span className="admin-sidebar-mark">A</span><h2>Control</h2></div>{secciones.map(([id,nombre])=><button key={id} type="button" className="admin-sidebar-button" onClick={()=>window.dispatchEvent(new CustomEvent('admin-section',{detail:id}))}><svg viewBox="0 0 24 24" aria-hidden="true">{iconos[id]}</svg><span>{nombre}</span></button>)}</aside>,target);
}

function UserSidebar(){
 const [visible,setVisible]=useState(esPaginaTienda(location.hash.slice(1)));
 const [target,setTarget]=useState(null);
 const [user,setUser]=useState(()=>load('u',null));
 const categorias=categoriasDisponibles.map((nombre,indice)=>[String(indice),nombre]);
 useEffect(()=>{const change=()=>{setVisible(esPaginaTienda(location.hash.slice(1)));setUser(load('u',null))};change();window.addEventListener('hashchange',change);window.addEventListener('storage',change);return()=>{window.removeEventListener('hashchange',change);window.removeEventListener('storage',change)}},[]);
 useEffect(()=>{
  if(!visible){setTarget(null);return}
  const find=()=>{const node=document.body;if(node){setTarget(node);return true}return false};
  if(find())return;
  const observer=new MutationObserver(find);observer.observe(document.body,{childList:true,subtree:true});
  return()=>observer.disconnect();
 },[visible]);
 useEffect(()=>{const activar=event=>document.querySelectorAll('.admin-sidebar-button').forEach(button=>button.classList.toggle('is-active',button.textContent.trim()===event.detail));window.addEventListener('sidebar-category',activar);return()=>window.removeEventListener('sidebar-category',activar)},[]);
 if(user?.rol==='admin'||!visible||!target)return null;
 const iconos=[<><path d="M5 7h12v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V7Z"/><path d="M17 10h2a3 3 0 0 1 0 6h-2M8 4v3M12 4v3"/></>,<><path d="M9 4h6M10 4c0 4-4 5-4 10a6 6 0 0 0 12 0c0-5-4-6-4-10M8 20h8"/></>,<><path d="M4 5h16v14H4z"/><path d="M4 10h16M10 5v5M16 10v9"/></>,<><path d="M9 8h6v3l2 2v7H7v-7l2-2V8Z"/><path d="M10 8V4M12 8V3M14 8V5"/></>,<><path d="M4 9h16l-2 11H6L4 9Z"/><path d="M8 9c0-3 1.5-5 4-5s4 2 4 5M8 13h8M7 17h10"/></>];
 return createPortal(<aside className="admin-sidebar" aria-label="Categorías" onMouseEnter={()=>window.dispatchEvent(new CustomEvent('sidebar-hover',{detail:true}))} onMouseLeave={()=>window.dispatchEvent(new CustomEvent('sidebar-hover',{detail:false}))}><div className="admin-sidebar-brand"><h2>Categorías</h2></div>{categorias.map(([id,nombre],indice)=><button key={id} type="button" className="admin-sidebar-button" onClick={()=>{location.hash='tienda';window.setTimeout(()=>window.dispatchEvent(new CustomEvent('sidebar-category',{detail:nombre})),0)}}><svg viewBox="0 0 24 24" aria-hidden="true">{iconos[indice]}</svg><span>{nombre}</span></button>)}</aside>,target);
}

function BrandSidebarButton(){
 const [visible,setVisible]=useState(esPaginaTienda(location.hash.slice(1)));
 const [target,setTarget]=useState(null);
 const [user,setUser]=useState(()=>load('u',null));
 useEffect(()=>{const change=()=>{setVisible(esPaginaTienda(location.hash.slice(1)));setUser(load('u',null))};change();window.addEventListener('hashchange',change);window.addEventListener('storage',change);return()=>{window.removeEventListener('hashchange',change);window.removeEventListener('storage',change)}},[]);
 useEffect(()=>{
  if(!visible){setTarget(null);return}
  const find=()=>{const node=document.querySelector('.admin-sidebar');if(node){setTarget(node);return true}return false};
  if(find())return;
  const observer=new MutationObserver(find);observer.observe(document.body,{childList:true,subtree:true});
  return()=>observer.disconnect();
 },[visible]);
 if(user?.rol==='admin'||!visible||!target)return null;
 return createPortal(<a className="admin-sidebar-brand-link" href="#tienda" aria-label="by ISALME"><img src="/assets/banners/logo_A_arena_sin_fondo.svg" alt=""/><span>by ISALME</span></a>,target);
}

function AdminStoreButton(){
 const [visible,setVisible]=useState(esPaginaTienda(location.hash.slice(1)));
 const [target,setTarget]=useState(null);
 const user=load('u',null);
 useEffect(()=>{const change=()=>setVisible(esPaginaTienda(location.hash.slice(1)));change();window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{
  if(!visible){setTarget(null);return}
  const find=()=>{const node=document.querySelector('.admin-sidebar');if(node){setTarget(node);return true}return false};
  if(find())return;
  const observer=new MutationObserver(find);observer.observe(document.body,{childList:true,subtree:true});
  return()=>observer.disconnect();
 },[visible]);
  if(!visible||!target)return null;
  return createPortal(<a className="admin-sidebar-store" href="#tienda" aria-label="Ir a la tienda"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16l-1 11H5L4 9Z"/><path d="M8 9a4 4 0 0 1 8 0"/></svg><span>Tienda</span></a>,target);
}

function AdminSidebarToggle(){
 const [visible,setVisible]=useState(esPaginaTienda(location.hash.slice(1)));
 const [target,setTarget]=useState(null);
 const [collapsed,setCollapsed]=useState(true);
 const user=load('u',null);
 useEffect(()=>{const change=()=>setVisible(esPaginaTienda(location.hash.slice(1)));window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{
  if(!visible){setTarget(null);return}
  const find=()=>{const node=document.querySelector('.admin-sidebar');if(node){setTarget(node);return true}return false};
  if(find())return;
  const observer=new MutationObserver(find);observer.observe(document.body,{childList:true,subtree:true});
  return()=>observer.disconnect();
 },[visible]);
 useEffect(()=>{if(target)target.classList.toggle('is-collapsed',collapsed)},[target,collapsed]);
 useEffect(()=>{
  setCollapsed(true);
  let cierrePendiente;
  const cambiar=event=>{
   if(event.detail){clearTimeout(cierrePendiente);return}
   clearTimeout(cierrePendiente);
   cierrePendiente=setTimeout(()=>{if(target&&!target.matches(':hover'))setCollapsed(true)},150);
  };
  window.addEventListener('sidebar-hover',cambiar);
  return()=>{clearTimeout(cierrePendiente);window.removeEventListener('sidebar-hover',cambiar)};
 },[user?.rol,target]);
 useEffect(()=>{if(collapsed||!target)return;const cerrar=event=>{if(!target.contains(event.target))setCollapsed(true)};document.addEventListener('pointerdown',cerrar);return()=>document.removeEventListener('pointerdown',cerrar)},[collapsed,target]);
  if(!visible||!target)return null;
 return createPortal(<button type="button" className="admin-sidebar-toggle" aria-label={collapsed?'Abrir menú':'Cerrar menú'} aria-expanded={!collapsed} onClick={()=>setCollapsed(actual=>!actual)}><span className="admin-sidebar-mark">A</span><span className="admin-sidebar-toggle-label">Menú</span><span className="admin-sidebar-hamburger" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"></path></svg></span></button>,target);
}

function AdminOrdersGrid(){
 const [active,setActive]=useState(false),[target,setTarget]=useState(null),[pedidos,setPedidos]=useState([]),[productos,setProductos]=useState([]),[departamentos,setDepartamentos]=useState([]),[localidades,setLocalidades]=useState([]),[puntosRetiro,setPuntosRetiro]=useState([]),[modal,setModal]=useState(false),[error,setError]=useState('');
 const [form,setForm]=useState({name:'',email:'',phone:'',address:'',productId:'',quantity:'1',payment:'transferencia'});
 const user=load('u',null);
 useEffect(()=>{
  const sync=()=>setActive(location.hash.slice(1)==='admin'&&document.querySelector('#admin-section')?.value==='pedidos');
  sync();
  const sectionChange=event=>setActive(location.hash.slice(1)==='admin'&&event.detail==='pedidos');
  document.addEventListener('change',sync);
  window.addEventListener('admin-section',sectionChange);
  window.addEventListener('hashchange',sync);
  const observer=new MutationObserver(()=>{sync();const node=document.querySelector('.admin-screen');if(node)setTarget(node)});
  observer.observe(document.body,{childList:true,subtree:true});
  return()=>{document.removeEventListener('change',sync);window.removeEventListener('hashchange',sync);window.removeEventListener('admin-section',sectionChange);observer.disconnect()};
 },[]);
 useEffect(()=>{
  if(!active||user?.rol!=='admin'||!user?.token){setTarget(null);return}
  const node=document.querySelector('.admin-screen');
  if(node)setTarget(node);
  Promise.all([obtenerPedidosAdmin(user.token),obtenerProductosAdmin(user.token),obtenerDepartamentosAdmin(user.token),obtenerPuntosRetiroAdmin(user.token)]).then(([orders,products,departments,pickupPoints])=>{setPedidos(orders);setProductos(products.filter(product=>Number(product.stock)>0&&product.activo!==false));setDepartamentos(departments);setPuntosRetiro(pickupPoints)}).catch(error=>setError(error.message));
 },[active,user?.rol,user?.token]);
 useEffect(()=>{
  const placeholder=[...document.querySelectorAll('.admin-screen .admin-section-card')].find(node=>node.querySelector('h2')?.textContent.trim()==='Pedidos');
  if(placeholder)placeholder.hidden=active;
  return()=>{if(placeholder)placeholder.hidden=false};
 },[active]);
 useEffect(()=>{
  if(!active||!target)return;
  const abrir=()=>{
   const fondo=document.createElement('div');
   fondo.className='modal-backdrop';
   fondo.innerHTML='<div class="product-modal order-modal" role="dialog" aria-modal="true" aria-labelledby="add-order-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><form class="product-edit-form"><h3 id="add-order-title">Agregar pedido</h3><label>Nombre del cliente<input name="name" required></label><label>Email<input name="email" type="email" required></label><label>Teléfono<input name="phone" required></label><label>Dirección<input name="address" required></label><label>Producto<select name="productId" required><option value="">Seleccionar producto</option>'+productos.map(producto=>'<option value="'+producto.id+'">'+producto.nombre+'</option>').join('')+'</select></label><label>Cantidad<input name="quantity" type="number" min="1" value="1" required></label><label>Medio de pago<select name="payment"><option value="transferencia">Transferencia Bancaria</option><option value="mercado_pago">Mercado Pago</option></select></label><p class="err order-form-error"></p><div class="admin-actions"><button class="btn s" type="submit">Guardar pedido</button><button class="btn o s" type="button" data-cancelar>Cancelar</button></div></form></div>';
   const cerrar=()=>fondo.remove();
   fondo.addEventListener('click',event=>{if(event.target===fondo)cerrar()});
   fondo.querySelector('.modal-close').addEventListener('click',cerrar);
   fondo.querySelector('[data-cancelar]').addEventListener('click',cerrar);
   const formulario=fondo.querySelector('form');
   const direccionOriginal=formulario.querySelector('input[name="address"]')?.closest('label');
   const tipoEntrega=document.createElement('label');
   tipoEntrega.textContent='Tipo de entrega';
   tipoEntrega.innerHTML+='<select name="deliveryType"><option value="retiro" selected>Retiro</option><option value="envio">Envío</option></select>';
   formulario.insertBefore(tipoEntrega,direccionOriginal);
   const envioBloque=document.createElement('div');
   envioBloque.className='shipping-fields';
   envioBloque.innerHTML='<label>Departamento<select name="departmentId" required><option value="">Seleccionar departamento</option>'+departamentos.map(departamento=>'<option value="'+departamento.id+'">'+departamento.nombre+'</option>').join('')+'</select></label><label>Localidad<select name="localityId" required disabled><option value="">Seleccionar localidad</option></select></label><label>Dirección<input name="street" required></label><div class="address-number-fields"><label>Número<input name="door" required></label><label>AP<input name="apartment"></label></div><label>Complemento / referencias<textarea name="addressExtra"></textarea></label>';
   const etiquetaGratis=document.createElement('label');
   etiquetaGratis.className='order-free-shipping';
   etiquetaGratis.innerHTML='<input type="checkbox" name="freeShipping"> Envío gratis';
   const envioGratis=etiquetaGratis.querySelector('input');
   envioBloque.append(etiquetaGratis);
   formulario.insertBefore(envioBloque,direccionOriginal);
   const retiroBloque=document.createElement('div');
   retiroBloque.className='pickup-fields';
   retiroBloque.innerHTML='<fieldset><legend>Punto de retiro</legend><div class="pickup-options"></div></fieldset>';
   const opcionesRetiro=retiroBloque.querySelector('.pickup-options');
   const radiosRetiro=puntosRetiro.map(punto=>{
    const tarjeta=document.createElement('label');
    tarjeta.className='pickup-card';
    tarjeta.innerHTML='<input type="radio" name="pickupPointId"><span><strong></strong><span></span><small></small></span>';
    const radio=tarjeta.querySelector('input');
    radio.value=String(punto.id);
    tarjeta.querySelector('strong').textContent=punto.nombre;
    tarjeta.querySelector('span span').textContent=[punto.calle,punto.numero,punto.apartamento&&'Apto. '+punto.apartamento].filter(Boolean).join(' ');
    tarjeta.querySelector('small').textContent=[punto.localidad,punto.departamento].join(', ').toLocaleLowerCase('es-UY');
    const horarios=document.createElement('span');
    horarios.className='pickup-hours';
    horarios.textContent='Horarios: '+(punto.horarios?.trim()||'Sin definir');
    tarjeta.querySelector('span').append(horarios);
    opcionesRetiro.append(tarjeta);
    return radio;
   });
   if(!radiosRetiro.length)opcionesRetiro.textContent='No hay puntos de retiro disponibles.';
   formulario.insertBefore(retiroBloque,envioBloque);
   const inputDireccion=direccionOriginal?.querySelector('input[name="address"]');
   if(direccionOriginal) direccionOriginal.hidden=true;
   if(inputDireccion) inputDireccion.required=false;
   const selectorEntrega=tipoEntrega.querySelector('select');

   const selectorDepartamento=envioBloque.querySelector('select[name="departmentId"]');
   const selectorLocalidad=envioBloque.querySelector('select[name="localityId"]');
   const inputCalle=envioBloque.querySelector('input[name="street"]');
   if(!departamentos.length){
    obtenerDepartamentosAdmin(user.token).then(lista=>{
     selectorDepartamento.innerHTML='<option value="">Seleccionar departamento</option>'+lista.map(departamento=>'<option value="'+departamento.id+'">'+departamento.nombre+'</option>').join('');
    }).catch(error=>{selectorDepartamento.innerHTML='<option value="">No se pudieron cargar los departamentos</option>';console.warn('No se pudieron cargar los departamentos:',error.message)});
   }
   const coordenadas=document.createElement('div');
   coordenadas.innerHTML='<input type="hidden" name="latitude"><input type="hidden" name="longitude">';
   envioBloque.append(coordenadas);
   const inputLatitud=coordenadas.querySelector('input[name="latitude"]');
   const inputLongitud=coordenadas.querySelector('input[name="longitude"]');
   const labelCalle=inputCalle.closest('label');
   const sugerencias=document.createElement('div');
   sugerencias.className='address-suggestions';
   sugerencias.hidden=true;
   labelCalle.append(sugerencias);
   const normalizarTexto=texto=>String(texto||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
   const contieneTerminosBuscados=(calle,texto)=>normalizarTexto(texto).split(/\s+/).filter(Boolean).every(termino=>normalizarTexto(calle).includes(termino));
   let temporizadorSugerencias=null;
   let consultaSugerencias=0;
   let sugerenciasBloqueadasHasta=0;
   const ocultarSugerencias=()=>{sugerencias.hidden=true;sugerencias.innerHTML=''};
   const seleccionarOpcion=(selector,valor)=>{
    if(!valor)return false;
    const normalizado=normalizarTexto(valor);
    const opcion=[...selector.options].find(item=>normalizarTexto(item.textContent)===normalizado);
    if(!opcion)return false;
    selector.value=opcion.value;
    selector.dispatchEvent(new Event('change',{bubbles:true}));
    return true;
   };
   let GooglePlace=null;
   let GoogleAutocompleteSuggestion=null;
   let GoogleAutocompleteSessionToken=null;
   let googleSessionToken=null;
   let googleLocationRestriction=null;
   let localidadPendienteGoogle=null;
   const actualizarDireccionDesdeMapa=async(latitud,longitud)=>{
    try{
     let respuesta={places:[]};
     if(GooglePlace?.searchNearby)respuesta=await GooglePlace.searchNearby({
      fields:['formattedAddress','addressComponents','location'],
      locationRestriction:{center:{lat:Number(latitud),lng:Number(longitud)},radius:80},
      maxResultCount:1,
      language:'es',
      region:'uy'
     });
     const lugar=respuesta.places?.[0];
     let componentes=Object.fromEntries((lugar?.addressComponents||[]).flatMap(componente=>(componente.types||[]).map(tipo=>[tipo,componente.longText||componente.shortText])));
     let direccionFormateada=lugar?.formattedAddress||'';
     if(!componentes.route&&!componentes.street_number){
      const respuestaOpenStreetMap=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitud)}&lon=${encodeURIComponent(longitud)}&zoom=18&addressdetails=1`,{headers:{Accept:'application/json'}});
      if(respuestaOpenStreetMap.ok){
       const lugarOpenStreetMap=await respuestaOpenStreetMap.json();
       const direccion=lugarOpenStreetMap.address||{};
       componentes={route:direccion.road||direccion.pedestrian||direccion.footway||'',street_number:direccion.house_number||'',locality:direccion.city||direccion.town||direccion.village||direccion.suburb||'',administrative_area_level_1:direccion.state||''};
       direccionFormateada=lugarOpenStreetMap.display_name||direccionFormateada;
      }
     }
     const ruta=componentes.route||direccionFormateada;
     const numero=componentes.street_number||'';
     inputLatitud.value=Number(latitud);
     inputLongitud.value=Number(longitud);
     const departamento=(componentes.administrative_area_level_1||componentes.administrative_area_level_2||'').replace(/^DEPARTAMENTO DE /i,'');
     const localidad=componentes.locality||componentes.postal_town||componentes.sublocality||'';
     if(ruta)inputCalle.value=ruta;
     envioBloque.querySelector('input[name="door"]').value=numero;
     localidadPendienteGoogle=localidad||null;
     if(departamento)seleccionarOpcion(selectorDepartamento,departamento);
     sugerenciasBloqueadasHasta=Date.now()+1200;
     ocultarSugerencias();
    }catch(error){console.warn('No se pudo actualizar la dirección desde el mapa:',error.message)}
   };
   const actualizarMapa=async(latitud,longitud)=>{
    const lat=Number(latitud);
    const lng=Number(longitud);
    if(!Number.isFinite(lat)||!Number.isFinite(lng))return;
    try{
     const {Map,AdvancedMarkerElement}=await cargarGoogleMaps()||{};
     if(!Map)return;
     mapaDireccion.hidden=false;
     const posicion={lat,lng};
     if(!googleMap)googleMap=new Map(mapaDireccion,{center:posicion,zoom:17,mapId:'DEMO_MAP_ID',disableDefaultUI:true,zoomControl:true,gestureHandling:'greedy'});
     else googleMap.setCenter(posicion);
     if(AdvancedMarkerElement){
      if(!googleMarker)googleMarker=new AdvancedMarkerElement({map:googleMap,position:posicion,title:'Dirección de entrega'});
      else googleMarker.position=posicion;
      googleMarker.gmpDraggable=true;
      if(!googleMarker.__dragConfigured){
       const actualizarDesdeArrastre=evento=>{
        const position=evento?.latLng||evento?.position||googleMarker.position;
        const lat=typeof position?.lat==='function'?position.lat():position?.lat;
        const lng=typeof position?.lng==='function'?position.lng():position?.lng;
        if(Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))){inputLatitud.value=lat;inputLongitud.value=lng;actualizarDireccionDesdeMapa(lat,lng)}
       };
       if(typeof googleMarker.addListener==='function')googleMarker.addListener('dragend',actualizarDesdeArrastre);
       else googleMarker.addEventListener('dragend',actualizarDesdeArrastre);
       googleMarker.__dragConfigured=true;
      }
     }
    }catch(error){console.warn('No se pudo mostrar el mapa:',error.message)}
   };
   let solicitudRestriccion=0;
   const actualizarRestriccionGoogle=async()=>{
    if(!GooglePlace)return;
    const localidad=selectorLocalidad.selectedOptions[0]?.textContent?.trim();
    const departamento=selectorDepartamento.selectedOptions[0]?.textContent?.trim();
    const solicitudActual=++solicitudRestriccion;
    googleLocationRestriction=null;
    if(!selectorLocalidad.value||!localidad||!departamento)return;
    try{
     const respuesta=await GooglePlace.searchByText({
      textQuery:localidad+', '+departamento+', Uruguay',
      fields:['location','viewport'],
      maxResultCount:1,
      language:'es',
      region:'uy'
     });
     if(solicitudActual!==solicitudRestriccion)return;
     const lugar=respuesta.places?.[0];
     if(lugar?.viewport){
      googleLocationRestriction=lugar.viewport;
     }else if(lugar?.location){
      googleLocationRestriction={center:lugar.location,radius:8000};
     }
    }catch(error){
     console.warn('No se pudo restringir Google Maps a la localidad:',error.message);
    }
   };   const aplicarPrediccionGoogle=async prediccion=>{
    clearTimeout(temporizadorSugerencias);
    consultaSugerencias++;
    sugerenciasBloqueadasHasta=Date.now()+1200;
    ocultarSugerencias();
    const place=prediccion?.toPlace?.();
    if(!place)return;
    await place.fetchFields({fields:['addressComponents','location','formattedAddress']});
    const componentes=Object.fromEntries((place.addressComponents||[]).flatMap(componente=>(componente.types||[]).map(tipo=>[tipo,componente.longText||componente.shortText])));
    const textoSeleccionado=prediccion.text?.text||'';
    const textoDireccion=place.formattedAddress||textoSeleccionado;
    const esInterseccion=/\s(?:y|e|&)\s|\besquina\b|\bintersecci[oó]n\b/i.test(textoSeleccionado||textoDireccion);
    const numeroDesdeTexto=esInterseccion?'':(componentes.street_number||textoDireccion.match(/(?:^|[,\s])([0-9]{1,6})(?:\s|,|$)/)?.[1]||'');
    const calleDesdeTexto=esInterseccion?(textoSeleccionado||textoDireccion):(componentes.route||textoDireccion.replace(/[,\s]+[0-9]{1,6}(?:\s|,|$).*/,'').split(',')[0].trim());
    if(calleDesdeTexto)inputCalle.value=calleDesdeTexto;
    if(esInterseccion)envioBloque.querySelector('input[name="door"]').value='';
    else if(numeroDesdeTexto)envioBloque.querySelector('input[name="door"]').value=numeroDesdeTexto;
    const departamento=(componentes.administrative_area_level_1||componentes.administrative_area_level_2||'').replace(/^DEPARTAMENTO DE /i,'');
    const localidad=componentes.locality||componentes.postal_town;
    localidadPendienteGoogle=localidad||null;
    if(!seleccionarOpcion(selectorDepartamento,departamento))localidadPendienteGoogle=null;
    if(place.location){inputLatitud.value=place.location.lat();inputLongitud.value=place.location.lng()}
    googleSessionToken=null;
    ocultarSugerencias();
   };
   const iniciarGooglePlaces=async()=>{
    try{
     const {Place,AutocompleteSuggestion,AutocompleteSessionToken}=await cargarGooglePlaces()||{};
     GooglePlace=Place;
     GoogleAutocompleteSuggestion=AutocompleteSuggestion;
     GoogleAutocompleteSessionToken=AutocompleteSessionToken;
     actualizarRestriccionGoogle();
    }catch(error){console.warn('Google Maps no disponible:',error.message)}
   };
   iniciarGooglePlaces();
   const buscarSugerencias=async()=>{
    if(Date.now()<sugerenciasBloqueadasHasta){ocultarSugerencias();return}
    const texto=inputCalle.value.trim();
    const localidadSeleccionada=normalizarTexto(selectorLocalidad.selectedOptions[0]?.textContent);
    const departamentoSeleccionado=normalizarTexto(selectorDepartamento.selectedOptions[0]?.textContent);
    if(texto.length<3||!selectorLocalidad.value||!localidadSeleccionada||!departamentoSeleccionado){ocultarSugerencias();return}
    const consultaActual=++consultaSugerencias;
    try{
     if(GoogleAutocompleteSuggestion){
      if(!googleSessionToken&&GoogleAutocompleteSessionToken)googleSessionToken=new GoogleAutocompleteSessionToken();
      const respuestaGoogle=await GoogleAutocompleteSuggestion.fetchAutocompleteSuggestions({input:texto,includedRegionCodes:['uy'],locationRestriction:googleLocationRestriction||undefined,sessionToken:googleSessionToken,language:'es',region:'uy'});
      const predicciones=respuestaGoogle.suggestions?.map(item=>item.placePrediction).filter(Boolean).slice(0,6)||[];
      if(consultaActual!==consultaSugerencias)return;
      if(predicciones.length){
       sugerencias.innerHTML='';
       predicciones.forEach(prediccion=>{
        const boton=document.createElement('button');
        boton.type='button';
        boton.className='address-suggestion';
        boton.textContent=prediccion.text?.text||prediccion.mainText?.text||texto;
        boton.addEventListener('mousedown',event=>{event.preventDefault();aplicarPrediccionGoogle(prediccion).catch(error=>console.warn('No se pudo seleccionar la dirección:',error.message))});
        sugerencias.append(boton);
       });
       sugerencias.hidden=false;
       return;
      }
     }
     let resultados=await obtenerSugerenciasDireccion(texto);
     if(consultaActual!==consultaSugerencias)return;
     const esResultadoValido=resultado=>normalizarTexto(resultado.localidad)===localidadSeleccionada&&normalizarTexto(resultado.departamento)===departamentoSeleccionado&&contieneTerminosBuscados(resultado.calle||resultado.nomVia||resultado.address,texto);
     let filtrados=resultados.filter(esResultadoValido).slice(0,6);
     if(!filtrados.length){
      for(const prefijo of ['AVENIDA','CALLE']){
       const resultadosAlternativos=await obtenerSugerenciasDireccion(prefijo+' '+texto);
       filtrados=resultadosAlternativos.filter(esResultadoValido).slice(0,6);
       if(filtrados.length){resultados=resultadosAlternativos;break}
      }
     }
     sugerencias.innerHTML='';
     filtrados.forEach((resultado,index)=>{
      const boton=document.createElement('button');
      boton.type='button';
      boton.className='address-suggestion';
      boton.textContent=resultado.calle||resultado.nomVia||resultado.address||texto;
      boton.addEventListener('mousedown',event=>{event.preventDefault();inputCalle.value=resultado.calle||resultado.nomVia||resultado.address||texto;if(resultado.portalNumber&&!envioBloque.querySelector('input[name="door"]').value)envioBloque.querySelector('input[name="door"]').value=resultado.portalNumber;ocultarSugerencias()});
      sugerencias.append(boton);
     });
     if(!filtrados.length){
      const boton=document.createElement('button');
      boton.type='button';
      boton.className='address-suggestion address-suggestion-manual';
      boton.textContent='Usar "'+texto+'"';
      boton.addEventListener('mousedown',event=>{event.preventDefault();ocultarSugerencias()});
      sugerencias.append(boton);
     }
     sugerencias.hidden=false;
    }catch(error){ocultarSugerencias()}
   };
   inputCalle.addEventListener('input',()=>{inputLatitud.value='';inputLongitud.value='';clearTimeout(temporizadorSugerencias);temporizadorSugerencias=setTimeout(buscarSugerencias,350)});
   inputCalle.addEventListener('blur',()=>setTimeout(ocultarSugerencias,150));
   selectorLocalidad.addEventListener('change',()=>{buscarSugerencias();actualizarRestriccionGoogle()});
   const actualizarEntrega=()=>{const esEnvio=selectorEntrega.value==='envio';envioBloque.hidden=!esEnvio;envioGratis.disabled=!esEnvio;if(!esEnvio)envioGratis.checked=false;retiroBloque.hidden=esEnvio;envioBloque.querySelectorAll('input,select').forEach(campo=>{campo.required=esEnvio&&campo!==envioGratis});radiosRetiro.forEach(radio=>{radio.disabled=esEnvio;radio.required=!esEnvio});selectorEntrega.setCustomValidity(!esEnvio&&!radiosRetiro.length?'Elegí envío: no hay puntos de retiro disponibles.':'');if(direccionOriginal)direccionOriginal.hidden=true};
   selectorEntrega.addEventListener('change',()=>{actualizarEntrega();if(typeof renderGrillaProductos==='function')renderGrillaProductos()});
   selectorDepartamento.addEventListener('change',async()=>{googleLocationRestriction=null;selectorLocalidad.disabled=true;selectorLocalidad.innerHTML='<option value="">Cargando localidades...</option>';if(!selectorDepartamento.value)return;try{const lista=await obtenerLocalidadesAdmin(user.token,selectorDepartamento.value);selectorLocalidad.innerHTML='<option value="">Seleccionar localidad</option>'+lista.map(localidad=>'<option value="'+localidad.id+'">'+localidad.nombre+'</option>').join('');selectorLocalidad.disabled=false;if(localidadPendienteGoogle){const localidad=localidadPendienteGoogle;localidadPendienteGoogle=null;seleccionarOpcion(selectorLocalidad,localidad)}actualizarRestriccionGoogle()}catch(error){selectorLocalidad.innerHTML='<option value="">No se pudieron cargar</option>'}});
   actualizarEntrega();
   const productoLabel=formulario.querySelector('select[name="productId"]').closest('label');
   const cantidadLabel=formulario.querySelector('input[name="quantity"]').closest('label');
   const stockLabel=document.createElement('label');
   stockLabel.textContent='Stock';
   const stockInput=document.createElement('input');
   stockInput.type='text';
   stockInput.readOnly=true;
   stockInput.value='—';
   stockInput.className='order-product-stock';
   stockLabel.append(stockInput);
   const productosBloque=document.createElement('div');
   productosBloque.className='order-products-field';
   const productosTitulo=document.createElement('strong');
   productosTitulo.textContent='Productos';
   const errorStock=document.createElement('p');
   errorStock.className='err order-product-stock-error';
   errorStock.setAttribute('role','alert');
   const lineas=document.createElement('div');
   lineas.className='order-product-lines';
   const grillaProductos=document.createElement('div');
   grillaProductos.className='order-product-grid';
   const agregarProducto=document.createElement('button');
   agregarProducto.type='button';
   agregarProducto.className='btn o s order-product-add';
   agregarProducto.textContent='Agregar';
   productosBloque.append(productosTitulo,errorStock,lineas,grillaProductos);
   lineas.append(productoLabel,stockLabel,cantidadLabel);
   lineas.append(agregarProducto);
   formulario.insertBefore(productosBloque,formulario.querySelector('select[name="payment"]').closest('label'));
   const resumenPedido=document.createElement('div');
   resumenPedido.className='order-checkout-summary';
   resumenPedido.innerHTML='<div><span>Envío:</span><strong>$U 0</strong></div><div><span>Total:</span><strong>$U 0</strong></div>';
   formulario.querySelector('select[name="payment"]').closest('label').insertAdjacentElement('afterend',resumenPedido);
   const productosAgregados=[];
   const productosOcultos=document.createElement('div');
   productosOcultos.hidden=true;
   productosBloque.append(productosOcultos);
   const sincronizarProductosOcultos=()=>{productosOcultos.innerHTML=productosAgregados.map(item=>'<input type="hidden" name="productId" value="'+item.id+'"><input type="hidden" name="quantity" value="'+item.quantity+'">').join('')};
   envioGratis.addEventListener('change',()=>renderGrillaProductos());
   const renderGrillaProductos=()=>{
    const filasAgregadas=productosAgregados.map((item,index)=>{const producto=productos.find(productoActual=>Number(productoActual.id)===item.id);if(!producto)return '';const precio=Number(producto.precio_rebaja??producto.precio??0);return '<div class="order-product-grid-row"><span>'+producto.nombre+'</span><input class="order-product-quantity" type="number" min="1" step="1" value="'+item.quantity+'" data-quantity-product="'+index+'" aria-label="Cantidad de '+producto.nombre+'"><span>$U '+precio.toLocaleString('es-UY')+'</span><span>$U '+(precio*item.quantity).toLocaleString('es-UY')+'</span><button type="button" class="order-product-remove" data-remove-product="'+index+'" aria-label="Borrar producto">Borrar</button></div>'}).join('');
    grillaProductos.innerHTML='<div class="order-product-grid-head"><b>Producto</b><b>Cantidad</b><b>Precio</b><b>Subtotal</b><b>Acciones</b></div>'+(filasAgregadas||'<p class="muted">Agregar productos.</p>');
    const totalProductos=productosAgregados.reduce((total,item)=>{const producto=productos.find(productoActual=>Number(productoActual.id)===item.id);const precio=Number(producto?.precio_rebaja??producto?.precio??0);return total+precio*item.quantity},0);
    resumenPedido.innerHTML='<div><span>Envío:</span><strong>'+(envioGratis.checked?'Gratis':'A definir')+'</strong></div><div><span>Total:</span><strong>$U '+totalProductos.toLocaleString('es-UY')+'</strong></div>';
    grillaProductos.querySelector('.order-product-total')?.remove();
    if(productosAgregados.length){const totalFila=document.createElement('div');totalFila.className='order-product-total';totalFila.innerHTML='<span>Total</span><strong>$U '+totalProductos.toLocaleString('es-UY')+'</strong>';grillaProductos.append(totalFila)}
    return;
    const selects=[...lineas.querySelectorAll('select[name="productId"]')];
    const cantidades=[...lineas.querySelectorAll('input[name="quantity"]')];
    const filas=selects.map((select,index)=>{const producto=productos.find(item=>Number(item.id)===Number(select.value));if(!producto)return '';const cantidad=Math.max(1,Number(cantidades[index]?.value)||1);const precio=Number(producto.precio_rebaja??producto.precio??0);return '<div class="order-product-grid-row"><span>'+producto.nombre+'</span><span>'+cantidad+'</span><span>$U '+precio.toLocaleString('es-UY')+'</span><span>$U '+(precio*cantidad).toLocaleString('es-UY')+'</span></div>'}).filter(Boolean).join('');
    grillaProductos.innerHTML='<div class="order-product-grid-head"><b>Producto</b><b>Cantidad</b><b>Precio</b><b>Subtotal</b></div>'+(filas||'<p class="muted">Agregar productos.</p>');
   };
   const selectorProducto=productoLabel.querySelector('select');
   const refrescarStock=()=>{
    const id=Number(selectorProducto.value);
    const producto=productos.find(item=>Number(item.id)===id);
    const reservado=productosAgregados.find(item=>item.id===id)?.quantity??0;
    stockInput.value=producto?String(Math.max(0,Number(producto.stock)-reservado)):'—';
    errorStock.textContent='';
   };
   selectorProducto.addEventListener('change',refrescarStock);
   agregarProducto.addEventListener('click',()=>{const id=Number(productoLabel.querySelector('select').value);const quantity=Number(cantidadLabel.querySelector('input').value);const producto=productos.find(item=>Number(item.id)===id);const existente=productosAgregados.find(item=>item.id===id);const cantidadTotal=(existente?.quantity||0)+quantity;errorStock.textContent='';if(!id||!Number.isInteger(quantity)||quantity<1)return;if(producto&&cantidadTotal>Number(producto.stock)){errorStock.textContent='La cantidad supera el stock disponible ('+producto.stock+').';stockInput.value=String(Math.max(0,Number(producto.stock)-(existente?.quantity||0)));return}if(existente)existente.quantity=cantidadTotal;else productosAgregados.push({id,quantity});productoLabel.querySelector('select').value='';stockInput.value='—';cantidadLabel.querySelector('input').value='1';sincronizarProductosOcultos();renderGrillaProductos()});
   grillaProductos.addEventListener('change',event=>{const campo=event.target.closest('[data-quantity-product]');if(!campo)return;const index=Number(campo.dataset.quantityProduct),cantidad=Number(campo.value),item=productosAgregados[index],producto=productos.find(productoActual=>Number(productoActual.id)===item?.id);errorStock.textContent='';if(!Number.isInteger(cantidad)||cantidad<1||producto&&cantidad>Number(producto.stock)){errorStock.textContent=producto?'La cantidad supera el stock disponible ('+producto.stock+').':'Ingresá una cantidad válida.';campo.value=item?.quantity||1;return}item.quantity=cantidad;if(Number(productoLabel.querySelector('select').value)===item.id)stockInput.value=String(Math.max(0,Number(producto.stock)-cantidad));sincronizarProductosOcultos();renderGrillaProductos()});
   grillaProductos.addEventListener('click',event=>{
    const boton=event.target.closest('[data-remove-product]');
    if(!boton)return;
    const [quitado]=productosAgregados.splice(Number(boton.dataset.removeProduct),1);
    if(!selectorProducto.value)selectorProducto.value=String(quitado.id);
    refrescarStock();
    sincronizarProductosOcultos();
    renderGrillaProductos();
   });
   renderGrillaProductos();
   formulario.addEventListener('submit',async event=>{event.preventDefault();event.stopImmediatePropagation();const datos=new FormData(formulario);const ids=datos.getAll('productId'),cantidades=datos.getAll('quantity'),items=ids.map((id,index)=>({id:Number(id),quantity:Number(cantidades[index])})).filter(item=>item.id&&Number.isInteger(item.quantity)&&item.quantity>0);const errorFormulario=fondo.querySelector('.order-form-error');errorFormulario.textContent='';if(!items.length){errorFormulario.textContent='Agregá al menos un producto válido.';return}try{await crearPedido({token:user.token,name:datos.get('name'),email:datos.get('email'),phone:datos.get('phone'),address:datos.get('address'),deliveryType:datos.get('deliveryType'),freeShipping:datos.has('freeShipping'),pickupPointId:Number(datos.get('pickupPointId')),departmentId:Number(datos.get('departmentId')),localityId:Number(datos.get('localityId')),street:datos.get('street'),door:datos.get('door'),apartment:datos.get('apartment'),addressExtra:datos.get('addressExtra'),latitude:datos.get('latitude'),longitude:datos.get('longitude'),payment:datos.get('payment'),items});cerrar();setPedidos(await obtenerPedidosAdmin(user.token))}catch(error){errorFormulario.textContent=error.message}},true);
   fondo.querySelector('form').addEventListener('submit',async event=>{event.preventDefault();const datos=new FormData(event.currentTarget);const errorFormulario=fondo.querySelector('.order-form-error');errorFormulario.textContent='';try{await crearPedido({token:user.token,name:datos.get('name'),email:datos.get('email'),phone:datos.get('phone'),address:datos.get('address'),deliveryType:datos.get('deliveryType'),freeShipping:datos.has('freeShipping'),pickupPointId:Number(datos.get('pickupPointId')),departmentId:Number(datos.get('departmentId')),localityId:Number(datos.get('localityId')),street:datos.get('street'),door:datos.get('door'),apartment:datos.get('apartment'),addressExtra:datos.get('addressExtra'),latitude:datos.get('latitude'),longitude:datos.get('longitude'),payment:datos.get('payment'),items:[{id:Number(datos.get('productId')),quantity:Number(datos.get('quantity'))}]});cerrar();setPedidos(await obtenerPedidosAdmin(user.token))}catch(error){errorFormulario.textContent=error.message}});
   document.body.append(fondo);
   fondo.querySelector('input[name="name"]').focus();
  };
  const click=event=>{if(event.target.closest?.('.add-order-button'))abrir()};
  document.addEventListener('click',click);
  return()=>document.removeEventListener('click',click);
 },[active,target,productos,puntosRetiro,user?.token]);
 if(!active||!target)return null;
 const fecha=valor=>valor?new Date(valor).toLocaleString('es-UY',{dateStyle:'short',timeStyle:'short'}):'—';
 const guardarPedido=async event=>{event.preventDefault();setError('');const item={id:Number(form.productId),quantity:Number(form.quantity)};if(!form.name.trim()||!/^\S+@\S+\.\S+$/.test(form.email)||!form.phone.trim()||!form.address.trim()||!item.id||!Number.isInteger(item.quantity)||item.quantity<1)return setError('Completá los datos del cliente y seleccioná un producto válido.');try{await crearPedido({token:user.token,name:form.name,email:form.email,phone:form.phone,address:form.address,payment:form.payment,items:[item]});setModal(false);setForm({name:'',email:'',phone:'',address:'',productId:'',quantity:'1',payment:'transferencia'});setPedidos(await obtenerPedidosAdmin(user.token))}catch(error){setError(error.message)}};
 return createPortal(<><button type="button" className="btn add-order-button">Agregar pedido</button><section className="box admin-orders"><h2>Pedidos</h2>{error&&<p className="err" role="alert">{error}</p>}<div className="order-grid order-grid-head"><b>Pedido</b><b>Fecha</b><b>Cliente</b><b>Contacto</b><b>Entrega</b><b>Estado</b><b>Pago</b><b>Total</b><b>Productos</b></div>{pedidos.length?pedidos.map(pedido=><div className="order-grid order-grid-row" key={pedido.id}><span><b>#{pedido.id}</b></span><span>{fecha(pedido.fecha)}</span><span><b>{pedido.nombre_cliente||'—'}</b><small>{pedido.email_cliente||'—'}</small></span><span>{pedido.telefono||'—'}<small>{pedido.direccion||'—'}</small></span><span>{pedido.tipo_entrega||'—'}</span><span className="product-status">{pedido.estado||'—'}</span><span>{pedido.metodo_pago||'—'}<small>{pedido.estado_pago||'—'}</small></span><span>$U {Number(pedido.total||0).toLocaleString('es-UY')}</span><span>{pedido.productos?.length?pedido.productos.map(producto=><span className="order-product-line" key={producto.id}>{producto.nombre||'Producto'} × {producto.cantidad}</span>):'—'}</span></div>):<p className="muted">No hay pedidos registrados.</p>}</section></>,target);
}

function AdminApp(){
 const [visible,setVisible]=useState(location.hash.slice(1)==='admin');
 const [target,setTarget]=useState(null);
 const [resumen,setResumen]=useState(null),[clientes,setClientes]=useState([]),[pedidos,setPedidos]=useState([]),[proveedores,setProveedores]=useState([]),[compras,setCompras]=useState([]),[productosAdmin,setProductosAdmin]=useState([]),[error,setError]=useState('');
 const [form,setForm]=useState({nombre:'',descripcion:'',precio:'',stock:'',categoria_id:''});
 const [archivosImagenes,setArchivosImagenes]=useState([]);
 const [editandoId,setEditandoId]=useState(null);
 const [editForm,setEditForm]=useState({nombre:'',descripcion:'',precio:'',stock:'',categoria_id:'',precio_rebaja:''});
 const [editArchivos,setEditArchivos]=useState([]);
 const [seccion,setSeccion]=useState('productos');
 const [creando,setCreando]=useState(false);
 const [imagenPreview,setImagenPreview]=useState(null);
 const [quitarImagenes,setQuitarImagenes]=useState(false);
 const [imagenesQuitadas,setImagenesQuitadas]=useState([]);
 const productoEditando=productosAdmin.find(p=>p.id===editandoId);
 const imagenesEditando=(productoEditando?.imagenes||[]).filter(imagen=>!imagenesQuitadas.includes(imagen.url||imagen));
 const lugaresLibres=Math.max(0,5-imagenesEditando.length);
 const user=load('u',null);
 const cargar=()=>Promise.all([obtenerResumenAdmin(user?.token),obtenerClientesAdmin(user?.token),obtenerProveedoresAdmin(user?.token),obtenerComprasAdmin(user?.token),obtenerProductosAdmin(user?.token)]).then(([r,c,v,co,p])=>{setResumen(r);setClientes(c);setProveedores(v);setCompras(co);setProductosAdmin(p)}).catch(e=>setError(e.message));
 useEffect(()=>{
  const sincronizarFactura=event=>{
   const archivo=event.detail;
   if(!archivo?.id_compra)return;
   setCompras(actuales=>actuales.map(compra=>compra.id_compra===archivo.id_compra?{...compra,archivos:[archivo,...(compra.archivos||[])]}:compra));
  };
  window.addEventListener('factura-compra-subida',sincronizarFactura);
  return()=>window.removeEventListener('factura-compra-subida',sincronizarFactura);
 },[]);
 useEffect(()=>{
  const cambiarSeccion=event=>{if(['productos','compras','proveedores','pedidos','clientes','ventas','envios'].includes(event.detail))setSeccion(event.detail)};
  window.addEventListener('admin-section',cambiarSeccion);
  return()=>window.removeEventListener('admin-section',cambiarSeccion);
 },[]);
 useEffect(()=>{const change=()=>setVisible(location.hash.slice(1)==='admin');window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{const moverBotones=()=>{const vistos=new Set();document.querySelectorAll('.add-provider-button,.add-purchase-button').forEach(boton=>{const esProveedor=boton.classList.contains('add-provider-button');const tipo=esProveedor?'proveedores':'compras';if(vistos.has(tipo)){boton.remove();return}vistos.add(tipo);const corresponde=esProveedor?seccion==='proveedores':seccion==='compras';boton.hidden=!corresponde;const panel=boton.closest('.admin-providers,.admin-purchases');if(panel?.parentElement&&boton.parentElement===panel)panel.parentElement.insertBefore(boton,panel)})};moverBotones();const observer=new MutationObserver(moverBotones);observer.observe(document.body,{childList:true,subtree:true});return()=>observer.disconnect()},[visible,seccion,proveedores.length,compras.length]);
 useEffect(()=>{if(!visible||user?.rol!=='admin')return;let frame=0;const ajustarBotones=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{document.querySelectorAll('.add-product-button,.add-provider-button,.add-purchase-button,.add-order-button').forEach(boton=>{if(boton.hidden)return;const parent=boton.parentElement;const panel=boton.classList.contains('add-order-button')?document.querySelector('.admin-orders'):(parent?.querySelector('.box')||boton.closest('.admin-providers,.admin-purchases'));if(!parent||!panel)return;const parentStyles=getComputedStyle(parent);const inicioContenido=parent.getBoundingClientRect().left+parseFloat(parentStyles.paddingLeft||'0');const rect=panel.getBoundingClientRect();boton.style.width=rect.width+'px';boton.style.maxWidth='none';boton.style.marginLeft=Math.max(0,rect.left-inicioContenido)+'px';boton.style.marginRight='0px'})})};ajustarBotones();const observer=new MutationObserver(ajustarBotones);observer.observe(document.body,{childList:true,subtree:true});const resizeObserver=new ResizeObserver(ajustarBotones);document.querySelectorAll('.admin-screen,.admin-products>.box,.admin-providers,.admin-purchases,.admin-orders').forEach(elemento=>resizeObserver.observe(elemento));return()=>{cancelAnimationFrame(frame);observer.disconnect();resizeObserver.disconnect()}},[visible,seccion,user?.rol,productosAdmin.length,proveedores.length,compras.length]);
 useEffect(()=>setTarget(document.querySelector('#admin-host')),[visible]);
 useEffect(()=>{
  return; /*
  const producto=productosAdmin.find(p=>p.id===editandoId);
  const formElement=document.querySelector('.product-edit-form');
  const input= formElement?.querySelector('input[type="file"]');
  const reemplazarInput=formElement?.querySelector('input[type="checkbox"]');
  if(!producto||!formElement||!input)return;
  input.parentElement.style.display='none';
  const existentes=(producto.imagenes||[]).filter(imagen=>!imagenesQuitadas.includes(imagen.url||imagen));
  const nuevas=editArchivos.map((archivo,slot)=>archivo?({url:URL.createObjectURL(archivo),archivo,slot}):null).filter(Boolean);
  const visibles=[...existentes,...nuevas].slice(0,5);
  const espaciosIniciales=Math.max(0,5-existentes.length);
  const libres=Math.max(0,5-visibles.length);
  const contenedor=document.createElement('div');
  contenedor.className='edit-images';
  contenedor.innerHTML='<span>Imagenes cargadas y lugares disponibles (maximo 5)</span><div class="edit-image-slots">'+existentes.map((imagen,index)=>'<span class="edit-image-slot loaded" data-image-url="'+(imagen.url||imagen)+'"><img src="'+(imagen.url||imagen)+'" alt="Imagen '+(index+1)+'"><button type="button" class="edit-image-remove" data-delete-image aria-label="Quitar imagen">×</button></span>').join('')+Array.from({length:libres},()=>'<span class="edit-image-slot empty"><img src="'+imagenDefault+'" alt="Sin imagen"><button type="button" class="edit-image-add" data-add-image aria-label="Agregar imagen">+</button></span>').join('')+'</div><small>'+existentes.length+' cargadas - '+libres+' lugares libres para agregar.</small>';
  const slots=contenedor.querySelector('.edit-image-slots');
  const faltan=espaciosIniciales-(slots?.querySelectorAll('.edit-image-slot.empty').length||0);
  for(let indice=0;indice<faltan;indice++){const slot=document.createElement('span');slot.className='edit-image-slot empty';slot.innerHTML='<img src="'+imagenDefault+'" alt="Sin imagen"><button type="button" class="edit-image-add" data-add-image aria-label="Agregar imagen">+</button>';slots?.append(slot)}
  slots?.querySelectorAll('.edit-image-slot.empty').forEach((slot,index)=>{if(index<nuevas.length)slot.remove()});
  nuevas.forEach((imagen,index)=>{const slot=document.createElement('span');slot.className='edit-image-slot loaded pending';slot.dataset.pendingIndex=String(index);slot.innerHTML='<img src="'+imagen.url+'" alt="Nueva imagen '+(index+1)+'"><button type="button" class="edit-image-remove" data-delete-pending aria-label="Quitar imagen">×</button>';const primerVacio=slots?.querySelector('.edit-image-slot.empty');if(primerVacio)slots.insertBefore(slot,primerVacio);else slots?.append(slot)});
  const pendientes=[...slots.querySelectorAll('[data-pending-index]')];
  pendientes.forEach(pendiente=>pendiente.remove());
  nuevas.forEach((imagen,index)=>{const pendiente=pendientes[index];if(!pendiente)return;pendiente.dataset.slotIndex=String(imagen.slot);const referencia=slots.children[imagen.slot];if(referencia)slots.insertBefore(pendiente,referencia);else slots.append(pendiente)});
  const contador=contenedor.querySelector('small');
  if(contador)contador.textContent=visibles.length+' cargadas - '+libres+' lugares libres para agregar.';
  input.parentElement.before(contenedor);
  const acumularArchivos=event=>{const archivos=[...event.target.files];if(!archivos.length)return;event.stopImmediatePropagation();const destino=Math.max(0,Number(event.target.dataset.targetSlot||0));setEditArchivos(actuales=>{const siguiente=[...actuales];archivos.forEach((archivo,index)=>{if(destino+index<5)siguiente[destino+index]=archivo});return siguiente.slice(0,5)});event.target.value=''};
  input.addEventListener('change',acumularArchivos,true);
  contenedor.querySelectorAll('[data-image-url]').forEach(b=>b.addEventListener('click',event=>{if(event.target.closest('[data-delete-image]'))return;setImagenPreview(b.dataset.imageUrl)}));
  contenedor.querySelectorAll('[data-delete-image]').forEach(b=>b.addEventListener('click',event=>{event.stopPropagation();const url=b.parentElement.dataset.imageUrl;const actuales=Array.isArray(window.__imagenesQuitadas)?window.__imagenesQuitadas:[];if(actuales.includes(url))return;const siguiente=actuales.concat(url);window.__imagenesQuitadas=siguiente;window.__imagenesConservar=(producto.imagenes||[]).map(imagen=>imagen.url||imagen).filter(url=>!siguiente.includes(url));window.__reemplazarImagenes=true;b.parentElement.remove()}));
  contenedor.querySelectorAll('[data-delete-pending]').forEach(b=>b.addEventListener('click',event=>{event.stopPropagation();setEditArchivos(actuales=>{const siguiente=[...actuales];siguiente[Number(b.parentElement.dataset.slotIndex)]=null;return siguiente})}));
  [...slots.children].forEach((slot,index)=>{slot.dataset.slotIndex=String(index)});
  contenedor.querySelectorAll('[data-add-image]').forEach(b=>b.addEventListener('click',event=>{event.stopPropagation();input.dataset.targetSlot=b.parentElement.dataset.slotIndex;input.click()}));
  const syncReemplazo=()=>{window.__reemplazarImagenes=Boolean(reemplazarInput?.checked)};
  reemplazarInput?.addEventListener('change',syncReemplazo);
  syncReemplazo();
  return()=>{contenedor.remove();nuevas.forEach(imagen=>URL.revokeObjectURL(imagen.url));input.removeEventListener('change',acumularArchivos,true);reemplazarInput?.removeEventListener('change',syncReemplazo);window.__reemplazarImagenes=false};
 */ },[editandoId,productosAdmin,imagenesQuitadas,editArchivos]);
 useEffect(()=>{
  if(!visible||seccion!=='productos')return;
  const productos=document.querySelector('.admin-products');
  const grilla=productos?.querySelector('.product-grid-head');
  if(!productos||!grilla||productos.querySelector('.admin-product-search'))return;
  const barra=document.createElement('form');
  barra.className='admin-product-search';
  barra.innerHTML='<input type="search" placeholder="Buscar producto" aria-label="Buscar producto"><select aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>'+categorias.map(([id,nombre])=>'<option value="'+nombre+'">'+nombre+'</option>').join('')+'</select>';
  grilla.before(barra);
  if(!grilla.querySelector('[data-purchase-value-header]')){
   const encabezadoValor=document.createElement('b');encabezadoValor.dataset.purchaseValueHeader='true';encabezadoValor.textContent='Valor';grilla.insertBefore(encabezadoValor,grilla.children[3]);
   productos.querySelectorAll('.product-grid-row').forEach((fila,index)=>{const producto=productosAdmin[index];const valor=document.createElement('span');valor.dataset.sortValue=producto?.valor_compra??'';valor.textContent=producto?.valor_compra==null?'—':'$U '+Number(producto.valor_compra).toLocaleString('es-UY');fila.insertBefore(valor,fila.children[3])});
  }
  const campo=barra.querySelector('input');
  barra.querySelector('select')?.remove();
  const filtrar=event=>{
   event?.preventDefault();
   aplicarFiltros();
  };
  barra.addEventListener('submit',filtrar);
  campo.addEventListener('input',filtrar);
  const filtros={};
  let orden={columna:null,direccion:0};
  const aplicarFiltros=()=>{
   const terminoGlobal=campo.value.trim().toLowerCase();
   const filas=[...productos.querySelectorAll('.product-grid-row')];
   filas.forEach(fila=>{
    const texto=fila.textContent.toLowerCase();
    const categoriaFila=fila.children[6]?.textContent.toLowerCase()||'';
    const coincideColumnas=Object.entries(filtros).every(([columna,valor])=>{const indice=Number(columna);const celda=fila.children[indice];const numerica=[3,4,5,6].includes(indice);const textoCelda=numerica?String(celda?.dataset.sortValue??''):(celda?.textContent.toLowerCase()||'');const textoFiltro=numerica?valor.replace(/[^0-9.-]/g,''):valor;return numerica?Number(textoCelda)===Number(textoFiltro):textoCelda.includes(textoFiltro)});
   fila.hidden=Boolean((terminoGlobal&&!texto.includes(terminoGlobal))||!coincideColumnas);
   });
   if(orden.columna!==null&&orden.direccion){
    filas.sort((a,b)=>{const celdaA=a.children[orden.columna];const celdaB=b.children[orden.columna];const av=celdaA?.dataset.sortValue??celdaA?.textContent.trim()??'';const bv=celdaB?.dataset.sortValue??celdaB?.textContent.trim()??'';const anTexto=String(av).replace(/[^0-9,.-]/g,'').replace(',','.');const bnTexto=String(bv).replace(/[^0-9,.-]/g,'').replace(',','.');const anValido=/^-?\d+(\.\d+)?$/.test(anTexto);const bnValido=/^-?\d+(\.\d+)?$/.test(bnTexto);const comparacion=anValido&&bnValido?Number(anTexto)-Number(bnTexto):String(av).localeCompare(String(bv),'es',{sensitivity:'base'});return comparacion*orden.direccion});
    filas.forEach(fila=>grilla.parentElement.appendChild(fila));
   }
  };
   const columnas=[0,2,3,4,5,6,7,8];
  const titulos=['Nombre','Descripción','Precio','Rebaja','Stock','Categoría','Estado'];
  const cabeceras=grilla.querySelectorAll('b');
  columnas.forEach((columna,posicion)=>{
   const cabecera=cabeceras[columna];
   if(!cabecera)return;
   const texto=posicion===2?'Valor':titulos[posicion>2?posicion-1:posicion];
   cabecera.textContent='';
   const boton=document.createElement('button');
   boton.type='button';boton.className='grid-filter-trigger';boton.textContent=texto+' ▾';
   cabecera.appendChild(boton);
   boton.addEventListener('click',event=>{
    event.stopPropagation();
    document.querySelectorAll('.grid-filter-menu').forEach(menu=>menu.remove());
     const menu=document.createElement('div');menu.className='grid-filter-menu'+(columna===7?' category-filter-menu':'');
     const esNumerica=[3,4,5,6].includes(columna);
     const esCategoria=columna===7;
     menu.innerHTML=(esCategoria?'<select data-category-filter aria-label="Filtrar por categoría"><option value="">Todas</option>'+categorias.map(([,nombre])=>'<option value="'+nombre.toLowerCase()+'">'+nombre+'</option>').join('')+'</select>':'<input type="search" placeholder="Filtrar">')+'<button type="button" data-sort="1">'+(esNumerica?'Ordenar Menor - Mayor':'Ordenar A-Z')+'</button><button type="button" data-sort="-1">'+(esNumerica?'Ordenar Mayor - Menor':'Ordenar Z-A')+'</button><button type="button" data-clear>Limpiar</button>';
     if(esCategoria){
      const selector=menu.querySelector('select');
      if(selector){selector.hidden=true;selector.setAttribute('aria-hidden','true')}
      menu.insertAdjacentHTML('afterbegin','<button type="button" class="category-filter-root" data-category-root>Todas <span>›</span></button><div class="category-filter-options" hidden>'+categorias.map(([,nombre])=>'<button type="button" data-category-value="'+nombre.toLowerCase()+'">'+nombre+'</button>').join('')+'</div>');
      const raiz=menu.querySelector('[data-category-root]');
      const opciones=menu.querySelector('.category-filter-options');
      raiz.addEventListener('click',()=>{opciones.hidden=!opciones.hidden});
      menu.querySelectorAll('[data-category-value]').forEach(opcion=>opcion.addEventListener('click',()=>{selector.value=opcion.dataset.categoryValue;selector.dispatchEvent(new Event('change'));menu.remove()}));
     }
     cabecera.appendChild(menu);
    const cerrarAlClickAfuera=event=>{if(!menu.contains(event.target)&&event.target!==boton){menu.remove();document.removeEventListener('click',cerrarAlClickAfuera)}};
    document.addEventListener('click',cerrarAlClickAfuera);
    menu.addEventListener('click',event=>event.stopPropagation());
     const entrada=menu.querySelector('input,select');
     entrada.value=filtros[columna]||'';
     entrada.addEventListener(esCategoria?'change':'input',()=>{filtros[columna]=entrada.value.trim().toLowerCase();aplicarFiltros()});
     if(!esCategoria)entrada.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();filtros[columna]=entrada.value.trim().toLowerCase();aplicarFiltros();menu.remove()}});
    menu.querySelectorAll('[data-sort]').forEach(opcion=>opcion.addEventListener('click',()=>{orden={columna,direccion:Number(opcion.dataset.sort)};aplicarFiltros();menu.remove()}));
    menu.querySelector('[data-clear]').addEventListener('click',()=>{delete filtros[columna];orden={columna:null,direccion:0};aplicarFiltros();menu.remove()});
     entrada.focus();
   });
  });
  return()=>{barra.remove();campo.removeEventListener('input',filtrar);document.querySelectorAll('.grid-filter-menu').forEach(menu=>menu.remove())};
 },[visible,seccion,productosAdmin]);
 useEffect(()=>{
  return; /*
  if(!visible||seccion!=='productos')return;
  document.querySelectorAll('.product-thumbnails').forEach(contenedor=>{
   const cargadas=[...contenedor.querySelectorAll('img')];
   if(cargadas.length===5&&contenedor.querySelectorAll('.product-thumb-slot').length===5)return;
   contenedor.textContent='';
   Array.from({length:5},(_,index)=>{
    const slot=document.createElement('span');slot.className='product-thumb-slot '+(cargadas[index]?'loaded':'empty');
    const imagen=cargadas[index]||document.createElement('img');
    if(!cargadas[index]){imagen.src=imagenDefault;imagen.alt='Sin imagen'}
    slot.appendChild(imagen);contenedor.appendChild(slot);
   });
  });
 */ },[visible,seccion,productosAdmin]);
 useEffect(()=>{
  if(!visible||seccion!=='productos')return;
  document.querySelectorAll('.product-grid-row').forEach(fila=>{
   const precio=fila.children[3];
   const rebaja=fila.children[4];
   if(precio)precio.textContent=precio.textContent.replace('$U','$');
   if(rebaja&&rebaja.textContent.trim()!=='—'){const valor=Number(rebaja.textContent.replace(/[^0-9.,-]/g,'').replace(',','.'));if(Number.isFinite(valor))rebaja.textContent='$ '+valor.toLocaleString('es-UY',{maximumFractionDigits:0})}
  });
 },[visible,seccion,productosAdmin]);
 useEffect(()=>{if(visible&&user?.rol==='admin'&&user?.token)cargar()},[visible]);
 useEffect(()=>{
  if(!visible||seccion!=='proveedores')return;
  const pantalla=document.querySelector('.admin-screen');
  if(!pantalla)return;
  const panel=document.createElement('section');
  panel.className='box admin-section-card admin-providers';
  panel.innerHTML='<h2>Proveedores</h2><div class="provider-grid provider-grid-head"><b>Nombre</b><b>RUT</b><b>Teléfono</b><b>Email</b><b>Dirección</b><b>Observaciones</b><b>Estado</b><b>Acciones</b></div>'+(proveedores.length?proveedores.map(proveedor=>'<div class="provider-grid provider-grid-row"><span><b>'+ (proveedor.nombre||'—') +'</b></span><span>'+(proveedor.rut||'—')+'</span><span>'+(proveedor.telefono||'—')+'</span><span>'+(proveedor.email||'—')+'</span><span>'+(proveedor.direccion||'—')+'</span><span>'+(proveedor.observaciones||'—')+'</span><span class="product-status '+(proveedor.activo?'is-active':'is-inactive')+'">'+(proveedor.activo?'Activo':'Inactivo')+'</span><span><button type="button" class="btn s state-toggle '+(proveedor.activo?'is-inactive':'is-active')+'" data-toggle-provider="'+proveedor.id_proveedor+'">'+(proveedor.activo?'Desactivar':'Activar')+'</button></span></div>').join(''):'<p class="muted">No hay proveedores registrados.</p>');
  const botonAgregar=document.createElement('button');botonAgregar.type='button';botonAgregar.className='btn add-provider-button';botonAgregar.textContent='Agregar proveedor';panel.querySelector('h2')?.after(botonAgregar);panel.querySelector('h2')?.remove();
  const abrirFormulario=()=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';fondo.innerHTML='<div class="product-modal provider-modal" role="dialog" aria-modal="true" aria-labelledby="add-provider-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><form class="product-edit-form"><h3 id="add-provider-title">Agregar proveedor</h3><label>Nombre<input name="nombre" required></label><label>RUT<input name="rut" required></label><label>Teléfono<input name="telefono"></label><label>Email<input name="email" type="email"></label><label>Dirección<input name="direccion"></label><label>Observaciones<textarea name="observaciones"></textarea></label><p class="err provider-form-error"></p><div class="admin-actions"><button class="btn s" type="submit">Guardar proveedor</button><button class="btn o s" type="button" data-cancelar>Cancelar</button></div></form></div>';
   const cerrar=()=>fondo.remove();fondo.querySelector('.modal-close').addEventListener('click',cerrar);fondo.querySelector('[data-cancelar]').addEventListener('click',cerrar);fondo.querySelector('form').addEventListener('submit',async event=>{event.preventDefault();const formulario=new FormData(event.currentTarget);const errorFormulario=fondo.querySelector('.provider-form-error');errorFormulario.textContent='';try{await crearProveedorAdmin(user?.token,{nombre:formulario.get('nombre'),rut:formulario.get('rut'),telefono:formulario.get('telefono'),email:formulario.get('email'),direccion:formulario.get('direccion'),observaciones:formulario.get('observaciones')});cerrar();await cargar()}catch(error){errorFormulario.textContent=error.message}});document.body.append(fondo);fondo.querySelector('input[name="nombre"]').focus()};
  const abrirEdicion=proveedor=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';fondo.innerHTML='<div class="product-modal provider-modal" role="dialog" aria-modal="true" aria-labelledby="edit-provider-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><form class="product-edit-form"><h3 id="edit-provider-title">Editar proveedor</h3><label>Nombre<input name="nombre" required></label><label>RUT<input name="rut" required></label><label>Teléfono<input name="telefono"></label><label>Email<input name="email" type="email"></label><label>Dirección<input name="direccion"></label><label>Observaciones<textarea name="observaciones"></textarea></label><p class="err provider-form-error"></p><div class="admin-actions"><button class="btn s" type="submit">Guardar cambios</button><button class="btn o s" type="button" data-cancelar>Cancelar</button></div></form></div>';const formulario=fondo.querySelector('form');formulario.elements.nombre.value=proveedor.nombre||'';formulario.elements.rut.value=proveedor.rut||'';formulario.elements.telefono.value=proveedor.telefono||'';formulario.elements.email.value=proveedor.email||'';formulario.elements.direccion.value=proveedor.direccion||'';formulario.elements.observaciones.value=proveedor.observaciones||'';const cerrar=()=>fondo.remove();fondo.querySelector('.modal-close').addEventListener('click',cerrar);fondo.querySelector('[data-cancelar]').addEventListener('click',cerrar);formulario.addEventListener('submit',async event=>{event.preventDefault();const datos=new FormData(formulario);const errorFormulario=fondo.querySelector('.provider-form-error');errorFormulario.textContent='';try{await actualizarProveedorAdmin(user?.token,proveedor.id_proveedor,{nombre:datos.get('nombre'),rut:datos.get('rut'),telefono:datos.get('telefono'),email:datos.get('email'),direccion:datos.get('direccion'),observaciones:datos.get('observaciones')});cerrar();await cargar()}catch(error){errorFormulario.textContent=error.message}});document.body.append(fondo);formulario.elements.nombre.focus()};
  botonAgregar.addEventListener('click',abrirFormulario);
  panel.querySelectorAll('[data-toggle-provider]').forEach(boton=>{const proveedor=proveedores.find(item=>String(item.id_proveedor)===boton.dataset.toggleProvider);if(!proveedor)return;const editar=document.createElement('button');editar.type='button';editar.className='btn s';editar.textContent='Editar';editar.addEventListener('click',()=>abrirEdicion(proveedor));boton.parentElement.prepend(editar)});
  panel.querySelectorAll('[data-toggle-provider]').forEach(boton=>boton.addEventListener('click',async()=>{const proveedor=proveedores.find(item=>String(item.id_proveedor)===boton.dataset.toggleProvider);if(!proveedor)return;try{await cambiarEstadoProveedorAdmin(user?.token,proveedor.id_proveedor,!proveedor.activo);await cargar()}catch(error){setError(error.message)}}));
   if(false){
    const purchaseHeader=panel.querySelector('.purchase-grid-head');
    if(purchaseHeader){
     const facturaHeader=purchaseHeader.children[2];if(facturaHeader)purchaseHeader.appendChild(facturaHeader);
     const accionesHeader=document.createElement('b');accionesHeader.textContent='Acciones';purchaseHeader.appendChild(accionesHeader);
     panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const compra=compras[index];const factura=fila.children[2];if(factura)fila.appendChild(factura);const acciones=document.createElement('span');acciones.className='admin-actions';const editar=document.createElement('button');editar.type='button';editar.className='btn s';editar.textContent='Editar';editar.addEventListener('click',async()=>{const numeroFactura=window.prompt('Número de factura',compra.numero_factura||'');if(numeroFactura===null)return;try{await actualizarCompraAdmin(user?.token,compra.id_compra,{id_proveedor:compra.id_proveedor,fecha_compra:String(compra.fecha_compra).slice(0,10),numero_factura:numeroFactura,canal_compra:compra.canal_compra,metodo_entrega:compra.metodo_entrega,costo_envio:compra.costo_envio,fecha_entrega_estimada:compra.fecha_entrega_estimada,estado:compra.estado,estado_pago:compra.estado_pago,total:compra.total,observaciones:compra.observaciones});await cargar()}catch(error){setError(error.message)}});const borrar=document.createElement('button');borrar.type='button';borrar.className='btn danger s';borrar.textContent='Borrar';borrar.addEventListener('click',async()=>{if(!window.confirm('¿Borrar esta compra? También se descontará del stock asociado.'))return;try{await borrarCompraAdmin(user?.token,compra.id_compra);await cargar()}catch(error){setError(error.message)}});acciones.append(editar,borrar);fila.appendChild(acciones)});
    }
    const botonAgregar=document.createElement('button');botonAgregar.type='button';botonAgregar.className='btn add-purchase-button';botonAgregar.textContent='Agregar compra';panel.querySelector('h2')?.after(botonAgregar);panel.querySelector('h2')?.remove();
   const abrirFormulario=()=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';const opciones=proveedores.map(proveedor=>'<option value="'+proveedor.id_proveedor+'">'+(proveedor.nombre||'Proveedor sin nombre')+'</option>').join('');const hoy=new Date().toISOString().slice(0,10);fondo.innerHTML='<div class="product-modal provider-modal" role="dialog" aria-modal="true" aria-labelledby="add-purchase-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><form class="product-edit-form"><h3 id="add-purchase-title">Agregar compra</h3><label>Proveedor<select name="id_proveedor" required><option value="">Seleccionar proveedor</option>'+opciones+'</select></label><div class="product-edit-fields"><label>Fecha de compra<input name="fecha_compra" type="date" value="'+hoy+'" required></label><label>Número de factura<input name="numero_factura"></label><label>Total<input name="total" type="number" min="0" step="0.01" value="0" required></label><label>Costo de envío<input name="costo_envio" type="number" min="0" step="0.01"></label></div><label>Canal de compra<input name="canal_compra" placeholder="Ej.: Mayorista, web, local"></label><label>Método de entrega<input name="metodo_entrega"></label><label>Fecha de entrega estimada<input name="fecha_entrega_estimada" type="date"></label><div class="product-edit-fields"><label>Estado<select name="estado"><option value="pendiente">Pendiente</option><option value="en_curso">En curso</option><option value="recibida">Recibida</option><option value="cancelada">Cancelada</option></select></label><label>Estado del pago<select name="estado_pago"><option value="pendiente">Pendiente</option><option value="pagado">Pagado</option><option value="parcial">Parcial</option></select></label></div><label>Observaciones<textarea name="observaciones"></textarea></label><p class="err purchase-form-error"></p><div class="admin-actions"><button class="btn s" type="submit">Guardar compra</button><button class="btn o s" type="button" data-cancelar>Cancelar</button></div></form></div>';const cerrar=()=>fondo.remove();fondo.addEventListener('click',event=>{if(event.target===fondo)cerrar()});fondo.querySelector('.modal-close').addEventListener('click',cerrar);fondo.querySelector('[data-cancelar]').addEventListener('click',cerrar);fondo.querySelector('form').addEventListener('submit',async event=>{event.preventDefault();const formulario=new FormData(event.currentTarget);const errorFormulario=fondo.querySelector('.purchase-form-error');errorFormulario.textContent='';try{await crearCompraAdmin(user?.token,Object.fromEntries(formulario.entries()));cerrar();await cargar()}catch(error){errorFormulario.textContent=error.message}});document.body.append(fondo);fondo.querySelector('select[name="id_proveedor"]').focus()};
    botonAgregar.addEventListener('click',abrirFormulario);
   }
    const encabezadoFinal=panel.querySelector('.purchase-grid-head');
    if(encabezadoFinal&&encabezadoFinal.children.length>=10){const productosEncabezado=encabezadoFinal.children[9];const facturaEncabezado=encabezadoFinal.children[7];const accionesEncabezado=encabezadoFinal.children[8];encabezadoFinal.append(productosEncabezado,facturaEncabezado,accionesEncabezado);panel.querySelectorAll('.purchase-grid-row').forEach(fila=>{if(fila.children.length>=10)fila.append(fila.children[9],fila.children[7],fila.children[8])})}
    pantalla.append(panel);
  return()=>{panel.remove();botonAgregar.remove()};
 },[visible,seccion,proveedores]);
  useEffect(()=>{
   if(!visible||seccion!=='proveedores')return;
   const panel=document.querySelector('.admin-providers');
   const grilla=panel?.querySelector('.provider-grid-head');
   if(!panel||!grilla||panel.querySelector('.admin-provider-search'))return;
   const barra=document.createElement('form');barra.className='admin-product-search admin-provider-search';barra.innerHTML='<input type="search" placeholder="Buscar proveedor" aria-label="Buscar proveedor">';
   grilla.before(barra);
   const campo=barra.querySelector('input');const filtros={};let orden={columna:null,direccion:0};
   const aplicarFiltros=()=>{const termino=campo.value.trim().toLowerCase();const filas=[...panel.querySelectorAll('.provider-grid-row')];filas.forEach(fila=>{const texto=fila.textContent.toLowerCase();const coincide=Object.entries(filtros).every(([columna,valor])=>{const indice=Number(columna);const celda=fila.children[indice];const numerica=[1,2].includes(indice);const original=numerica?String(celda?.textContent||'').replace(/[^0-9.-]/g,''):(celda?.textContent.toLowerCase()||'');return numerica?Number(original)===Number(String(valor).replace(/[^0-9.-]/g,'')):original.includes(valor)});fila.hidden=Boolean((termino&&!texto.includes(termino))||!coincide)});if(orden.columna!==null&&orden.direccion){filas.sort((a,b)=>{const av=a.children[orden.columna]?.textContent.trim()||'';const bv=b.children[orden.columna]?.textContent.trim()||'';const numerica=[1,2].includes(orden.columna);const comparacion=numerica?Number(av.replace(/[^0-9.-]/g,''))-Number(bv.replace(/[^0-9.-]/g,'')):av.localeCompare(bv,'es',{sensitivity:'base'});return comparacion*orden.direccion});filas.forEach(fila=>grilla.parentElement.appendChild(fila))}};
   campo.addEventListener('input',aplicarFiltros);
   const columnas=[0,1,2,3,4,5,6];const titulos=['Nombre','RUT','Teléfono','Email','Dirección','Observaciones','Estado'];const cabeceras=grilla.querySelectorAll('b');
   columnas.forEach((columna,posicion)=>{const cabecera=cabeceras[columna];if(!cabecera)return;const boton=document.createElement('button');boton.type='button';boton.className='grid-filter-trigger';boton.textContent=titulos[posicion]+' ▾';cabecera.textContent='';cabecera.appendChild(boton);boton.addEventListener('click',event=>{event.stopPropagation();document.querySelectorAll('.grid-filter-menu').forEach(menu=>menu.remove());const menu=document.createElement('div');menu.className='grid-filter-menu';const numerica=[1,2].includes(columna);menu.innerHTML='<input type="search" placeholder="Filtrar"><button type="button" data-sort="1">'+(numerica?'Ordenar Menor - Mayor':'Ordenar A-Z')+'</button><button type="button" data-sort="-1">'+(numerica?'Ordenar Mayor - Menor':'Ordenar Z-A')+'</button><button type="button" data-clear>Limpiar</button>';cabecera.appendChild(menu);const cerrar=event=>{if(!menu.contains(event.target)&&event.target!==boton){menu.remove();document.removeEventListener('click',cerrar)}};document.addEventListener('click',cerrar);menu.addEventListener('click',event=>event.stopPropagation());const entrada=menu.querySelector('input');entrada.value=filtros[columna]||'';entrada.addEventListener('input',()=>{filtros[columna]=entrada.value.trim().toLowerCase();aplicarFiltros()});entrada.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();filtros[columna]=entrada.value.trim().toLowerCase();aplicarFiltros();menu.remove()}});menu.querySelectorAll('[data-sort]').forEach(opcion=>opcion.addEventListener('click',()=>{orden={columna,direccion:Number(opcion.dataset.sort)};aplicarFiltros();menu.remove()}));menu.querySelector('[data-clear]').addEventListener('click',()=>{delete filtros[columna];orden={columna:null,direccion:0};aplicarFiltros();menu.remove()});entrada.focus()})});
   return()=>{barra.remove();document.querySelectorAll('.grid-filter-menu').forEach(menu=>menu.remove())};
  },[visible,seccion,proveedores]);
  useEffect(()=>{
   if(!visible||seccion!=='compras')return;
  const pantalla=document.querySelector('.admin-screen');
  if(!pantalla)return;
  const panel=document.createElement('section');
  panel.className='box admin-section-card admin-purchases';
  const money=value=>value==null||value===''?'—':'$ '+Number(value).toLocaleString('es-UY',{maximumFractionDigits:0});
  const fecha=value=>value?new Date(value).toLocaleDateString('es-UY'):'—';
  panel.innerHTML='<h2>Compras</h2><div class="purchase-grid purchase-grid-head"><b>Proveedor</b><b>Fecha</b><b>Factura</b><b>Canal</b><b>Entrega</b><b>Total</b><b>Estado</b><b>Pago</b></div>'+(compras.length?compras.map(compra=>'<div class="purchase-grid purchase-grid-row"><span><b>'+(compra.proveedor_nombre||'Proveedor no disponible')+'</b></span><span>'+fecha(compra.fecha_compra)+'</span><span>'+(compra.numero_factura||'—')+'</span><span>'+(compra.canal_compra||'—')+'</span><span>'+(compra.metodo_entrega||'—')+'</span><span>'+money(compra.total)+'</span><span class="product-status">'+(compra.estado||'—')+'</span><span>'+(compra.estado_pago||'—')+'</span></div>').join(''):'<p class="muted">No hay compras registradas.</p>');
   const botonAgregar=document.createElement('button');botonAgregar.type='button';botonAgregar.className='btn add-purchase-button';botonAgregar.textContent='Agregar compra';panel.querySelector('h2')?.after(botonAgregar);panel.querySelector('h2')?.remove();
   const abrirFormulario=()=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';const opciones=proveedores.map(proveedor=>'<option value="'+proveedor.id_proveedor+'">'+(proveedor.nombre||'Proveedor sin nombre')+'</option>').join('');const hoy=new Date().toISOString().slice(0,10);fondo.innerHTML='<div class="product-modal provider-modal" role="dialog" aria-modal="true" aria-labelledby="add-purchase-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><form class="product-edit-form"><h3 id="add-purchase-title">Agregar compra</h3><label>Proveedor<select name="id_proveedor" required><option value="">Seleccionar proveedor</option>'+opciones+'</select></label><div class="product-edit-fields"><label>Fecha de compra<input name="fecha_compra" type="date" value="'+hoy+'" required></label><label>Número de factura<input name="numero_factura"></label><label>Total<input name="total" type="number" min="0" step="0.01" value="0" required></label><label>Costo de envío<input name="costo_envio" type="number" min="0" step="0.01"></label></div><label>Canal de compra<input name="canal_compra" placeholder="Ej.: Mayorista, web, local"></label><label>Método de entrega<input name="metodo_entrega"></label><label>Fecha de entrega estimada<input name="fecha_entrega_estimada" type="date"></label><div class="product-edit-fields"><label>Estado<select name="estado"><option value="pendiente">Pendiente</option><option value="en_curso">En curso</option><option value="recibida">Recibida</option><option value="cancelada">Cancelada</option></select></label><label>Estado del pago<select name="estado_pago"><option value="pendiente">Pendiente</option><option value="pagado">Pagado</option><option value="parcial">Parcial</option></select></label></div><label>Observaciones<textarea name="observaciones"></textarea></label><p class="err purchase-form-error"></p><div class="admin-actions"><button class="btn s" type="submit">Guardar compra</button><button class="btn o s" type="button" data-cancelar>Cancelar</button></div></form></div>';const cerrar=()=>fondo.remove();fondo.addEventListener('click',event=>{if(event.target===fondo)cerrar()});fondo.querySelector('.modal-close').addEventListener('click',cerrar);fondo.querySelector('[data-cancelar]').addEventListener('click',cerrar);fondo.querySelector('form').addEventListener('submit',async event=>{event.preventDefault();const formulario=new FormData(event.currentTarget);const errorFormulario=fondo.querySelector('.purchase-form-error');errorFormulario.textContent='';try{await crearCompraAdmin(user?.token,Object.fromEntries(formulario.entries()));cerrar();await cargar()}catch(error){errorFormulario.textContent=error.message}});document.body.append(fondo);fondo.querySelector('select[name="id_proveedor"]').focus()};
    botonAgregar.addEventListener('click',abrirFormulario);
    botonAgregar.addEventListener('click',()=>setTimeout(()=>{const dialog=document.querySelector('[aria-labelledby="add-purchase-title"]');const formulario=dialog?.querySelector('form');if(!formulario||formulario.querySelector('[data-purchase-products]'))return;let productosDisponibles=[...productosAdmin];let detalles=[];const bloque=document.createElement('div');bloque.dataset.purchaseProducts='';bloque.className='purchase-product-lines';const oculto=document.createElement('input');oculto.type='hidden';oculto.name='detalles';const actualizarOculto=()=>{oculto.value=JSON.stringify(detalles)};const renderLineas=()=>{bloque.querySelectorAll('.purchase-product-line').forEach(linea=>linea.remove());detalles.forEach((detalle,index)=>{const linea=document.createElement('div');linea.className='purchase-product-line';const selector=document.createElement('select');selector.innerHTML='<option value="">Producto existente</option>'+productosDisponibles.map(producto=>'<option value="'+producto.id+'">'+(producto.nombre||'Producto sin nombre')+'</option>').join('');selector.value=String(detalle.id_producto||'');selector.addEventListener('change',()=>{detalle.id_producto=Number(selector.value)||null;actualizarOculto()});const cantidad=document.createElement('input');cantidad.type='number';cantidad.min='1';cantidad.step='1';cantidad.value=detalle.cantidad||1;cantidad.setAttribute('aria-label','Cantidad');cantidad.addEventListener('input',()=>{detalle.cantidad=Number(cantidad.value)||1;actualizarOculto()});const costo=document.createElement('input');costo.type='number';costo.min='0';costo.step='0.01';costo.value=detalle.costo_unitario??0;costo.setAttribute('aria-label','Costo unitario');costo.addEventListener('input',()=>{detalle.costo_unitario=Number(costo.value)||0;actualizarOculto()});const quitar=document.createElement('button');quitar.type='button';quitar.className='btn o s';quitar.textContent='Quitar';quitar.addEventListener('click',()=>{detalles.splice(index,1);renderLineas()});linea.append(selector,cantidad,costo,quitar);bloque.append(linea)});actualizarOculto()};const agregarExistente=document.createElement('button');agregarExistente.type='button';agregarExistente.className='btn o s';agregarExistente.textContent='Agregar producto existente';agregarExistente.addEventListener('click',()=>{detalles.push({id_producto:null,cantidad:1,costo_unitario:0});renderLineas()});const agregarNuevo=document.createElement('button');agregarNuevo.type='button';agregarNuevo.className='btn o s';agregarNuevo.textContent='Agregar producto nuevo';const nuevo=document.createElement('div');nuevo.className='new-purchase-product';nuevo.hidden=true;nuevo.innerHTML='<label>Nombre del producto<input name="nuevo_nombre" required></label><label>Descripción<textarea name="nuevo_descripcion"></textarea></label><div class="product-edit-fields"><label>Precio de venta<input name="nuevo_precio" type="number" min="0" step="0.01" required></label><label>Stock inicial<input name="nuevo_stock" type="number" min="0" step="1" value="0" required></label></div><button type="button" class="btn s">Guardar producto nuevo</button><p class="err new-product-error"></p>';agregarNuevo.addEventListener('click',()=>{nuevo.hidden=!nuevo.hidden});nuevo.querySelector('button').addEventListener('click',async()=>{const nombre=nuevo.querySelector('[name="nuevo_nombre"]').value.trim();const descripcion=nuevo.querySelector('[name="nuevo_descripcion"]').value.trim();const precio=Number(nuevo.querySelector('[name="nuevo_precio"]').value);const stock=Number(nuevo.querySelector('[name="nuevo_stock"]').value);const errorNuevo=nuevo.querySelector('.new-product-error');errorNuevo.textContent='';if(!nombre||!Number.isFinite(precio)||!Number.isFinite(stock)){errorNuevo.textContent='Completá los datos del producto';return}try{const producto=await crearProductoAdmin(user?.token,{nombre,descripcion,precio,stock,categoria_id:null});productosDisponibles.push(producto);detalles.push({id_producto:producto.id,cantidad:1,costo_unitario:0});renderLineas();nuevo.hidden=true;nuevo.querySelector('form')?.reset()}catch(error){errorNuevo.textContent=error.message}});bloque.append(agregarExistente,agregarNuevo,nuevo,oculto);formulario.querySelector('.purchase-form-error')?.before(bloque);renderLineas()},0));
    const encabezado=panel.querySelector('.purchase-grid-head');const productosHeader=document.createElement('b');productosHeader.textContent='Productos';encabezado?.appendChild(productosHeader);const accionesHeader=document.createElement('b');accionesHeader.textContent='Acciones';encabezado?.appendChild(accionesHeader);
   panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const compra=compras[index];const productos=compra?.productos||[];const productosCelda=document.createElement('span');productosCelda.textContent=productos.length?productos.map(producto=>`${producto.nombre||'Producto'} × ${producto.cantidad||0}`).join(', '):'—';fila.appendChild(productosCelda);const acciones=document.createElement('span');acciones.className='admin-actions';const editar=document.createElement('button');editar.type='button';editar.className='btn s';editar.textContent='Editar';editar.addEventListener('click',async()=>{const numeroFactura=window.prompt('Número de factura',compra.numero_factura||'');if(numeroFactura===null)return;try{await actualizarCompraAdmin(user?.token,compra.id_compra,{id_proveedor:compra.id_proveedor,fecha_compra:String(compra.fecha_compra).slice(0,10),numero_factura:numeroFactura,canal_compra:compra.canal_compra,metodo_entrega:compra.metodo_entrega,costo_envio:compra.costo_envio,fecha_entrega_estimada:compra.fecha_entrega_estimada,estado:compra.estado,estado_pago:compra.estado_pago,total:compra.total,observaciones:compra.observaciones});await cargar()}catch(error){setError(error.message)}});const borrar=document.createElement('button');borrar.type='button';borrar.className='btn danger s';borrar.textContent='Borrar';borrar.addEventListener('click',async()=>{if(!window.confirm('¿Borrar esta compra? También se descontará del stock asociado.'))return;try{await borrarCompraAdmin(user?.token,compra.id_compra);await cargar()}catch(error){setError(error.message)}});acciones.append(editar,borrar);fila.appendChild(acciones)});
   panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const compra=compras[index];const celda=fila.children[8];if(!celda)return;const ver=document.createElement('button');ver.type='button';ver.className='btn o s';ver.textContent='Ver';ver.addEventListener('click',()=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';const productos=compra?.productos||[];const filas=productos.length?productos.map(producto=>'<div><span>'+(producto.nombre||'Producto sin nombre')+'</span><span>'+(producto.cantidad||0)+'</span><span>'+money(producto.costo_unitario)+'</span></div>').join(''):'<p class="muted">Esta compra no tiene productos asociados.</p>';fondo.innerHTML='<div class="product-modal purchase-products-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-products-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><h3 id="purchase-products-title">Productos de la compra</h3>'+(productos.length?'<div class="purchase-detail-grid purchase-detail-head"><b>Producto</b><b>Cantidad</b><b>Valor de compra</b></div><div class="purchase-detail-grid purchase-detail-rows">'+filas+'</div>':filas)+'</div>';const cerrar=()=>fondo.remove();fondo.addEventListener('click',event=>{if(event.target===fondo)cerrar()});fondo.querySelector('.modal-close').addEventListener('click',cerrar);document.body.append(fondo)});celda.textContent='';celda.appendChild(ver)});
   panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const compra=compras[index];const celda=fila.children[2];if(!celda)return;const archivos=compra?.archivos||[];const numero=celda.textContent;celda.classList.add('purchase-invoice-cell');celda.textContent='';const contenido=document.createElement('div');contenido.className='purchase-invoice-content';const numeroSpan=document.createElement('span');numeroSpan.textContent=numero;contenido.appendChild(numeroSpan);const urlArchivo=ruta=>/^https?:\/\//i.test(ruta)?ruta:`http://${location.hostname}:3000${ruta}`;archivos.forEach(archivo=>{const filaArchivo=document.createElement('span');filaArchivo.className='purchase-file-row';const enlace=document.createElement('a');enlace.href=urlArchivo(archivo.ruta_archivo);enlace.target='_blank';enlace.rel='noopener';enlace.textContent=archivo.nombre_archivo||'Ver factura';const borrar=document.createElement('button');borrar.type='button';borrar.className='purchase-file-delete';borrar.textContent='×';borrar.title='Borrar factura';borrar.addEventListener('click',async()=>{if(!window.confirm('¿Borrar esta factura?'))return;try{await borrarFacturaCompraAdmin(user?.token,compra.id_compra,archivo.id_archivo);await cargar()}catch(error){setError(error.message)}});filaArchivo.append(enlace,borrar);contenido.appendChild(filaArchivo)});const input=document.createElement('input');input.type='file';input.accept='application/pdf,image/jpeg,image/png,image/webp,image/gif';input.hidden=true;const cargarArchivo=document.createElement('button');cargarArchivo.type='button';cargarArchivo.className='purchase-file-upload';cargarArchivo.textContent='Cargar';cargarArchivo.addEventListener('click',()=>input.click());input.addEventListener('change',async()=>{const archivo=input.files?.[0];if(!archivo)return;try{await subirFacturaCompraAdmin(user?.token,compra.id_compra,archivo);await cargar()}catch(error){setError(error.message)}finally{input.value=''}});contenido.append(cargarArchivo,input);celda.appendChild(contenido)});
   panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const celda=fila.children[2];const archivos=compras[index]?.archivos||[];if(!celda)return;const carga=celda.querySelector('.purchase-file-upload');const input=celda.querySelector('input[type="file"]');if(archivos.length){if(carga)carga.remove();if(input)input.remove();celda.querySelectorAll('.purchase-file-row a').forEach((enlace,posicion)=>{enlace.textContent=posicion?'Ver '+(posicion+1):'Ver'})}else{celda.querySelectorAll('.purchase-file-row').forEach(filaArchivo=>filaArchivo.remove())}});
   panel.querySelectorAll('.purchase-invoice-content>span:first-child').forEach(numero=>{if(!numero.textContent.trim()||numero.textContent.trim()==='—')numero.remove()});
   panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const compra=compras[index];const celda=fila.children[2];const archivos=compra?.archivos||[];if(!celda||!archivos.length)return;celda.querySelectorAll('.purchase-file-row').forEach(filaArchivo=>filaArchivo.remove());const contenido=celda.querySelector('.purchase-invoice-content');if(!contenido)return;const ver=document.createElement('button');ver.type='button';ver.className='purchase-file-upload';ver.textContent='Ver';ver.addEventListener('click',()=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';fondo.innerHTML='<div class="product-modal purchase-files-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-files-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><h3 id="purchase-files-title">Facturas de la compra</h3><div class="purchase-file-list"></div></div>';const lista=fondo.querySelector('.purchase-file-list');const urlArchivo=ruta=>/^https?:\/\//i.test(ruta)?ruta:`http://${location.hostname}:3000${ruta}`;const cerrar=()=>fondo.remove();archivos.forEach((archivo,posicion)=>{const filaArchivo=document.createElement('div');filaArchivo.className='purchase-file-modal-row';const enlace=document.createElement('a');enlace.href=urlArchivo(archivo.ruta_archivo);enlace.target='_blank';enlace.rel='noopener';enlace.textContent='Archivo '+(posicion+1);const borrar=document.createElement('button');borrar.type='button';borrar.className='purchase-file-delete';borrar.textContent='×';borrar.title='Borrar archivo';borrar.addEventListener('click',async()=>{if(!window.confirm('¿Borrar este archivo?'))return;try{await borrarFacturaCompraAdmin(user?.token,compra.id_compra,archivo.id_archivo);cerrar();await cargar()}catch(error){setError(error.message)}});filaArchivo.append(enlace,borrar);lista.appendChild(filaArchivo)});fondo.addEventListener('click',event=>{if(event.target===fondo)cerrar()});fondo.querySelector('.modal-close').addEventListener('click',cerrar);document.body.append(fondo)});contenido.appendChild(ver)});
   panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const compra=compras[index];const celda=fila.children[2];const contenido=celda?.querySelector('.purchase-invoice-content');if(!celda||!contenido)return;contenido.querySelectorAll('.purchase-file-row,.purchase-file-upload').forEach(elemento=>elemento.remove());const abrirFacturas=()=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';fondo.innerHTML='<div class="product-modal purchase-files-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-files-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><h3 id="purchase-files-title">Facturas de la compra</h3><div class="purchase-file-list"></div><input type="file" class="purchase-file-input" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" hidden><button type="button" class="btn s purchase-file-add">Cargar otros archivos</button></div>';const lista=fondo.querySelector('.purchase-file-list');const input=fondo.querySelector('.purchase-file-input');const urlArchivo=ruta=>/^https?:\/\//i.test(ruta)?ruta:`http://${location.hostname}:3000${ruta}`;const cerrar=()=>fondo.remove();const archivos=compra?.archivos||[];if(!archivos.length)lista.innerHTML='<p class="muted">No hay archivos cargados para esta compra.</p>';archivos.forEach((archivo,posicion)=>{const filaArchivo=document.createElement('div');filaArchivo.className='purchase-file-modal-row';const enlace=document.createElement('a');enlace.href=urlArchivo(archivo.ruta_archivo);enlace.target='_blank';enlace.rel='noopener';enlace.textContent=archivo.nombre_archivo||`Archivo ${posicion+1}`;const borrar=document.createElement('button');borrar.type='button';borrar.className='purchase-file-delete';borrar.textContent='×';borrar.title='Borrar archivo';borrar.addEventListener('click',async()=>{if(!window.confirm('¿Borrar este archivo?'))return;try{await borrarFacturaCompraAdmin(user?.token,compra.id_compra,archivo.id_archivo);cerrar();await cargar()}catch(error){setError(error.message)}});filaArchivo.append(enlace,borrar);lista.appendChild(filaArchivo)});fondo.querySelector('.purchase-file-add').addEventListener('click',()=>input.click());input.addEventListener('change',async()=>{const archivo=input.files?.[0];if(!archivo)return;try{await subirFacturaCompraAdmin(user?.token,compra.id_compra,archivo);cerrar();await cargar()}catch(error){setError(error.message)}finally{input.value=''}});fondo.addEventListener('click',event=>{if(event.target===fondo)cerrar()});fondo.querySelector('.modal-close').addEventListener('click',cerrar);document.body.append(fondo)};const ver=document.createElement('button');ver.type='button';ver.className='purchase-file-upload';ver.textContent='Ver facturas';ver.addEventListener('click',abrirFacturas);contenido.appendChild(ver)});
   panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const compra=compras[index];const contenido=fila.children[2]?.querySelector('.purchase-invoice-content');const anterior=contenido?.querySelector('.purchase-file-upload');if(!contenido||!anterior)return;const ver=document.createElement('button');ver.type='button';ver.className='purchase-file-upload';ver.textContent='Ver';ver.addEventListener('click',()=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';fondo.innerHTML='<div class="product-modal purchase-files-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-files-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><h3 id="purchase-files-title">Facturas de la compra</h3><div class="purchase-file-list"></div><input type="file" class="purchase-file-input" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" hidden><button type="button" class="btn s purchase-file-add">Cargar otros archivos</button></div>';const lista=fondo.querySelector('.purchase-file-list');const input=fondo.querySelector('.purchase-file-input');const urlArchivo=ruta=>/^https?:\/\//i.test(ruta)?ruta:`http://${location.hostname}:3000${ruta}`;const cerrar=()=>fondo.remove();const archivos=[...(compra?.archivos||[])];const renderArchivos=()=>{lista.innerHTML='';if(!archivos.length){lista.innerHTML='<p class="muted">No hay archivos cargados para esta compra.</p>';return}archivos.forEach((archivo,posicion)=>{const filaArchivo=document.createElement('div');filaArchivo.className='purchase-file-modal-row';const enlace=document.createElement('a');enlace.href=urlArchivo(archivo.ruta_archivo);enlace.target='_blank';enlace.rel='noopener';enlace.textContent=archivo.nombre_archivo||`Archivo ${posicion+1}`;const borrar=document.createElement('button');borrar.type='button';borrar.className='purchase-file-delete';borrar.textContent='×';borrar.title='Borrar archivo';borrar.addEventListener('click',async()=>{if(!window.confirm('¿Borrar este archivo?'))return;try{await borrarFacturaCompraAdmin(user?.token,compra.id_compra,archivo.id_archivo);cerrar();await cargar()}catch(error){setError(error.message)}});filaArchivo.append(enlace,borrar);lista.appendChild(filaArchivo)})};renderArchivos();fondo.querySelector('.purchase-file-add').addEventListener('click',()=>input.click());input.addEventListener('change',async()=>{const archivo=input.files?.[0];if(!archivo)return;try{const nuevo=await subirFacturaCompraAdmin(user?.token,compra.id_compra,archivo);if(nuevo)archivos.unshift(nuevo);renderArchivos()}catch(error){setError(error.message)}finally{input.value=''}});fondo.addEventListener('click',event=>{if(event.target===fondo)cerrar()});fondo.querySelector('.modal-close').addEventListener('click',cerrar);document.body.append(fondo)});anterior.replaceWith(ver)});
   panel.querySelectorAll('.purchase-grid-row').forEach((fila,index)=>{const compra=compras[index];const boton=[...fila.querySelectorAll('.admin-actions button')].find(item=>item.textContent==='Editar');if(!boton)return;const editar=document.createElement('button');editar.type='button';editar.className='btn s';editar.textContent='Editar';editar.addEventListener('click',()=>{const fondo=document.createElement('div');fondo.className='modal-backdrop';const opciones=proveedores.map(proveedor=>'<option value="'+proveedor.id_proveedor+'">'+(proveedor.nombre||'Proveedor sin nombre')+'</option>').join('');fondo.innerHTML='<div class="product-modal provider-modal" role="dialog" aria-modal="true" aria-labelledby="edit-purchase-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><form class="product-edit-form"><h3 id="edit-purchase-title">Editar compra</h3><label>Proveedor<select name="id_proveedor" required>'+opciones+'</select></label><div class="product-edit-fields"><label>Fecha<input name="fecha_compra" type="date" required></label><label>Número de factura<input name="numero_factura"></label><label>Total<input name="total" type="number" min="0" step="0.01" required></label><label>Costo de envío<input name="costo_envio" type="number" min="0" step="0.01"></label></div><label>Canal de compra<input name="canal_compra"></label><label>Método de entrega<input name="metodo_entrega"></label><label>Fecha de entrega estimada<input name="fecha_entrega_estimada" type="date"></label><div class="product-edit-fields"><label>Estado<select name="estado"><option value="pendiente">Pendiente</option><option value="en_curso">En curso</option><option value="recibida">Recibida</option><option value="cancelada">Cancelada</option></select></label><label>Estado del pago<select name="estado_pago"><option value="pendiente">Pendiente</option><option value="pagado">Pagado</option><option value="parcial">Parcial</option></select></label></div><label>Observaciones<textarea name="observaciones"></textarea></label><p class="err purchase-form-error"></p><div class="admin-actions"><button class="btn s" type="submit">Guardar cambios</button><button class="btn o s" type="button" data-cancelar>Cancelar</button></div></form></div>';const formulario=fondo.querySelector('form');const valor=(nombre,defecto='')=>{const campo=formulario.elements[nombre];const valorInicial=defecto??'';campo.value=valorInicial;if(campo.tagName==='SELECT'&&campo.value!==String(valorInicial)){const normalizado=String(valorInicial).trim().toLowerCase();const opcion=[...campo.options].find(item=>item.value.toLowerCase()===normalizado);campo.value=opcion?.value||'';}};valor('id_proveedor',compra.id_proveedor);valor('fecha_compra',String(compra.fecha_compra||'').slice(0,10));valor('numero_factura',compra.numero_factura);valor('total',compra.total);valor('costo_envio',compra.costo_envio);valor('canal_compra',compra.canal_compra);valor('metodo_entrega',compra.metodo_entrega);valor('fecha_entrega_estimada',String(compra.fecha_entrega_estimada||'').slice(0,10));valor('estado',compra.estado);valor('estado_pago',compra.estado_pago);valor('observaciones',compra.observaciones);const cerrar=()=>fondo.remove();fondo.addEventListener('click',event=>{if(event.target===fondo)cerrar()});fondo.querySelector('.modal-close').addEventListener('click',cerrar);fondo.querySelector('[data-cancelar]').addEventListener('click',cerrar);formulario.addEventListener('submit',async event=>{event.preventDefault();const errorFormulario=formulario.querySelector('.purchase-form-error');errorFormulario.textContent='';try{await actualizarCompraAdmin(user?.token,compra.id_compra,Object.fromEntries(new FormData(formulario).entries()));cerrar();await cargar()}catch(error){errorFormulario.textContent=error.message}});document.body.append(fondo);formulario.elements.id_proveedor.focus()});boton.replaceWith(editar)});
   if(encabezado&&encabezado.children.length===10){const ordenColumnas=['Proveedor','Fecha','Canal','Entrega','Pago','Productos','Factura','Estado','Total','Acciones'];const celdasEncabezado=[...encabezado.children];const indicePorNombre=new Map(celdasEncabezado.map((celda,indice)=>[celda.textContent.trim(),indice]));const indices=ordenColumnas.map(nombre=>indicePorNombre.get(nombre)).filter(indice=>indice!==undefined);encabezado.append(...indices.map(indice=>celdasEncabezado[indice]));panel.querySelectorAll('.purchase-grid-row').forEach(fila=>{const celdas=[...fila.children];fila.append(...indices.map(indice=>celdas[indice]))})}
   pantalla.append(panel);
   return()=>{panel.remove();botonAgregar.remove()};
   },[visible,seccion,compras]);
  useEffect(()=>{
   if(!visible||seccion!=='compras')return;
   const tipos='application/pdf,image/jpeg,image/png,image/webp,image/gif';
   const prepararFormulario=formulario=>{if(!formulario||formulario.querySelector('.purchase-invoice-upload-field'))return;const contenedor=document.createElement('div');contenedor.className='purchase-invoice-upload-field';const etiqueta=document.createElement('label');etiqueta.className='btn s';etiqueta.textContent='Cargar factura';const input=document.createElement('input');input.type='file';input.accept=tipos;input.hidden=true;const nombre=document.createElement('small');nombre.textContent='Ningún archivo seleccionado';etiqueta.appendChild(input);contenedor.append(nombre,etiqueta);input.addEventListener('change',()=>{nombre.textContent=input.files?.[0]?.name||'Ningún archivo seleccionado'});formulario.querySelector('.purchase-form-error')?.before(contenedor);const compra=compras.find(item=>String(item.id_compra)===String(formulario.dataset.purchaseId));if(compra?.archivos?.length){const existentes=document.createElement('div');existentes.className='purchase-existing-invoices';const titulo=document.createElement('small');titulo.textContent='Facturas cargadas:';existentes.appendChild(titulo);compra.archivos.forEach(archivo=>{const enlace=document.createElement('a');enlace.href=/^https?:\/\//i.test(archivo.ruta_archivo)?archivo.ruta_archivo:`http://${location.hostname}:3000${archivo.ruta_archivo}`;enlace.target='_blank';enlace.rel='noopener';enlace.textContent=archivo.nombre_archivo||'Ver factura';existentes.appendChild(enlace)});formulario.querySelector('.purchase-form-error')?.before(existentes)}};
   const prepararDesdeClick=event=>{const boton=event.target.closest?.('button');if(!boton||!['Agregar compra','Editar'].includes(boton.textContent))return;setTimeout(()=>{const formulario=boton.textContent==='Agregar compra'?document.querySelector('[aria-labelledby="add-purchase-title"] form'):document.querySelector('[aria-labelledby="edit-purchase-title"] form');if(boton.textContent==='Editar'){const fila=boton.closest('.purchase-grid-row');const indice=[...document.querySelectorAll('.purchase-grid-row')].indexOf(fila);if(formulario&&compras[indice])formulario.dataset.purchaseId=String(compras[indice].id_compra)}prepararFormulario(formulario)},0)};
   const prepararBorrado=event=>{const boton=event.target.closest?.('button');if(!boton||boton.textContent!=='Editar')return;setTimeout(()=>{const formulario=document.querySelector('[aria-labelledby="edit-purchase-title"] form');const compra=compras.find(item=>String(item.id_compra)===String(formulario?.dataset.purchaseId));const existentes=formulario?.querySelector('.purchase-existing-invoices');if(!formulario||!compra||!existentes||existentes.dataset.deleteReady)return;existentes.dataset.deleteReady='true';formulario.dataset.deletedFiles='[]';existentes.querySelectorAll('a').forEach(enlace=>{const archivo=compra.archivos?.find(item=>item.nombre_archivo===enlace.textContent);if(!archivo)return;const borrar=document.createElement('button');borrar.type='button';borrar.className='purchase-existing-invoice-delete';borrar.textContent='Borrar';borrar.addEventListener('click',()=>{if(!window.confirm('¿Quitar esta factura al guardar?'))return;const ids=JSON.parse(formulario.dataset.deletedFiles||'[]');if(!ids.includes(archivo.id_archivo))ids.push(archivo.id_archivo);formulario.dataset.deletedFiles=JSON.stringify(ids);enlace.remove();borrar.remove()});enlace.after(borrar)})},20)};
   const prepararSeleccion=event=>{const boton=event.target.closest?.('button');if(!boton||!['Agregar compra','Editar'].includes(boton.textContent))return;setTimeout(()=>{const formulario=boton.textContent==='Agregar compra'?document.querySelector('[aria-labelledby="add-purchase-title"] form'):document.querySelector('[aria-labelledby="edit-purchase-title"] form');const contenedor=formulario?.querySelector('.purchase-invoice-upload-field');const input=contenedor?.querySelector('input[type="file"]');if(!formulario||!contenedor||!input||formulario.querySelector('.purchase-selected-invoices'))return;input.multiple=true;formulario.__facturasSeleccionadas=[];const lista=document.createElement('div');lista.className='purchase-selected-invoices';const titulo=document.createElement('small');titulo.textContent='Facturas cargadas:';lista.appendChild(titulo);contenedor.after(lista);const nombre=contenedor.querySelector('small');const render=()=>{lista.querySelectorAll('.purchase-selected-invoice-row').forEach(fila=>fila.remove());formulario.__facturasSeleccionadas.forEach((archivo,index)=>{const fila=document.createElement('div');fila.className='purchase-selected-invoice-row';const texto=document.createElement('span');texto.textContent=archivo.name;const borrar=document.createElement('button');borrar.type='button';borrar.className='purchase-existing-invoice-delete';borrar.textContent='Borrar';borrar.addEventListener('click',()=>{formulario.__facturasSeleccionadas.splice(index,1);render()});fila.append(texto,borrar);lista.appendChild(fila)});nombre.textContent='Ningún archivo seleccionado'};input.addEventListener('change',()=>{formulario.__facturasSeleccionadas.push(...[...input.files]);input.value='';render()})},30)};
   const guardarConFactura=async event=>{const formulario=event.target;if(!(formulario instanceof HTMLFormElement)||!formulario.closest('[aria-labelledby="add-purchase-title"],[aria-labelledby="edit-purchase-title"]'))return;event.preventDefault();event.stopImmediatePropagation();const error=formulario.querySelector('.purchase-form-error');error.textContent='';const archivosSeleccionados=formulario.__facturasSeleccionadas||[];try{const datos=Object.fromEntries(new FormData(formulario).entries());delete datos.detalles;let compra;if(formulario.closest('[aria-labelledby="add-purchase-title"]')){datos.detalles=formulario.querySelector('input[name="detalles"]')?.value||'[]';compra=await crearCompraAdmin(user?.token,datos)}else{compra=await actualizarCompraAdmin(user?.token,Number(formulario.dataset.purchaseId),datos)}const eliminados=JSON.parse(formulario.dataset.deletedFiles||'[]');if(compra?.id_compra&&eliminados.length)await Promise.all(eliminados.map(id=>borrarFacturaCompraAdmin(user?.token,compra.id_compra,id)));if(compra?.id_compra&&archivosSeleccionados.length)await Promise.all(archivosSeleccionados.map(archivo=>subirFacturaCompraAdmin(user?.token,compra.id_compra,archivo)));formulario.closest('.modal-backdrop')?.remove();await cargar()}catch(errorGuardar){error.textContent=errorGuardar.message}};
   document.addEventListener('click',prepararDesdeClick);document.addEventListener('click',prepararBorrado);document.addEventListener('click',prepararSeleccion);document.addEventListener('submit',guardarConFactura,true);return()=>{document.removeEventListener('click',prepararDesdeClick);document.removeEventListener('click',prepararBorrado);document.removeEventListener('click',prepararSeleccion);document.removeEventListener('submit',guardarConFactura,true)};
  },[visible,seccion,compras]);
 useEffect(()=>{
  if(!visible||seccion!=='compras')return;
  const abrirModalProducto=event=>{const boton=event.target.closest?.('.purchase-product-lines > .btn');if(!boton||!['Agregar producto existente','Agregar producto nuevo'].includes(boton.textContent))return;const bloque=boton.closest('.purchase-product-lines');const dialog=boton.closest('[role="dialog"]');const formulario=dialog?.querySelector('form');if(!bloque||!formulario)return;if(boton.textContent==='Agregar producto existente'){const oculto=formulario.querySelector('input[name="detalles"]');try{const actuales=JSON.parse(oculto?.value||'[]');if(actuales.at(-1)?.id_producto==null){actuales.pop();oculto.value=JSON.stringify(actuales);bloque.querySelector('.purchase-product-line:last-of-type')?.remove()}}catch{}}const fondoProducto=document.createElement('div');fondoProducto.className='modal-backdrop';const esNuevo=boton.textContent==='Agregar producto nuevo';fondoProducto.innerHTML=esNuevo?'<div class="product-modal provider-modal" role="dialog" aria-modal="true" aria-labelledby="new-purchase-product-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><form class="product-edit-form"><h3 id="new-purchase-product-title">Agregar producto nuevo</h3><label>Nombre<input name="nombre" required></label><label>Descripción<textarea name="descripcion"></textarea></label><div class="product-edit-fields"><label>Precio de venta<input name="precio" type="number" min="0" step="0.01" required></label><label>Stock inicial<input name="stock" type="number" min="0" step="1" value="0" required></label></div><p class="err new-purchase-product-error"></p><div class="admin-actions"><button class="btn s" type="submit">Guardar producto y agregar</button><button class="btn o s" type="button" data-cancelar>Cancelar</button></div></form></div>':'<div class="product-modal provider-modal" role="dialog" aria-modal="true" aria-labelledby="existing-purchase-product-title"><button type="button" class="modal-close" aria-label="Cerrar">×</button><form class="product-edit-form"><h3 id="existing-purchase-product-title">Agregar producto existente</h3><label>Producto<select name="id_producto" required><option value="">Seleccionar producto</option>'+productosAdmin.map(producto=>'<option value="'+producto.id+'">'+(producto.nombre||'Producto sin nombre')+'</option>').join('')+'</select></label><div class="product-edit-fields"><label>Cantidad<input name="cantidad" type="number" min="1" step="1" value="1" required></label><label>Costo unitario<input name="costo_unitario" type="number" min="0" step="0.01" value="0" required></label></div><p class="err existing-product-error"></p><div class="admin-actions"><button class="btn s" type="submit">Agregar a la compra</button><button class="btn o s" type="button" data-cancelar>Cancelar</button></div></form></div>';const cerrar=()=>fondoProducto.remove();fondoProducto.addEventListener('click',event=>{if(event.target===fondoProducto)cerrar()});fondoProducto.querySelector('.modal-close').addEventListener('click',cerrar);fondoProducto.querySelector('[data-cancelar]').addEventListener('click',cerrar);fondoProducto.querySelector('form').addEventListener('submit',async submitEvent=>{submitEvent.preventDefault();const datos=new FormData(submitEvent.currentTarget);const error=submitEvent.currentTarget.querySelector('.err');if(esNuevo){const nombre=String(datos.get('nombre')||'').trim();const precio=Number(datos.get('precio'));const stock=Number(datos.get('stock'));if(!nombre||!Number.isFinite(precio)||!Number.isFinite(stock)){error.textContent='Completá los datos del producto';return}try{const producto=await crearProductoAdmin(user?.token,{nombre,descripcion:datos.get('descripcion'),precio,stock,categoria_id:null});const lineas=JSON.parse(formulario.querySelector('input[name="detalles"]')?.value||'[]');lineas.push({id_producto:producto.id,cantidad:1,costo_unitario:0});formulario.querySelector('input[name="detalles"]').value=JSON.stringify(lineas);cerrar()}catch(err){error.textContent=err.message}}else{const idProducto=Number(datos.get('id_producto'));const cantidad=Number(datos.get('cantidad'));const costoUnitario=Number(datos.get('costo_unitario'));if(!Number.isInteger(idProducto)||!Number.isInteger(cantidad)||cantidad<1||!Number.isFinite(costoUnitario)||costoUnitario<0){error.textContent='Completá producto, cantidad y costo';return}const lineas=JSON.parse(formulario.querySelector('input[name="detalles"]')?.value||'[]');lineas.push({id_producto:idProducto,cantidad,costo_unitario:costoUnitario});formulario.querySelector('input[name="detalles"]').value=JSON.stringify(lineas);cerrar()}});document.body.append(fondoProducto);if(!esNuevo)fondoProducto.querySelector('select[name="id_producto"]').focus()};
  const mostrarEncabezados=event=>{const boton=event.target.closest?.('.purchase-product-lines > .btn');if(!boton||boton.textContent!=='Agregar producto existente')return;const bloque=boton.closest('.purchase-product-lines');if(!bloque||bloque.querySelector('.purchase-product-head'))return;const encabezado=document.createElement('div');encabezado.className='purchase-product-head';['Producto','Cantidad','Costo unitario','Acciones'].forEach(texto=>{const celda=document.createElement('span');celda.textContent=texto;encabezado.append(celda)});bloque.prepend(encabezado)};
  const ocultarFormularioInline=event=>{const boton=event.target.closest?.('.purchase-product-lines > .btn');if(!boton||boton.textContent!=='Agregar producto nuevo')return;setTimeout(()=>{boton.closest('.purchase-product-lines')?.querySelector('.new-purchase-product')?.setAttribute('hidden','hidden')},0)};
  document.addEventListener('click',abrirModalProducto);
  document.addEventListener('click',mostrarEncabezados);
  document.addEventListener('click',ocultarFormularioInline);
  return()=>{document.removeEventListener('click',abrirModalProducto);document.removeEventListener('click',mostrarEncabezados);document.removeEventListener('click',ocultarFormularioInline)};
 },[visible,seccion,productosAdmin,user]);
 useEffect(()=>{
  if(!visible||seccion!=='compras')return;
  const mostrarEncabezados=event=>{const boton=event.target.closest?.('.purchase-product-lines > .btn');if(!boton||boton.textContent!=='Agregar producto existente')return;const bloque=boton.closest('.purchase-product-lines');if(!bloque||bloque.querySelector('.purchase-product-head'))return;const encabezado=document.createElement('div');encabezado.className='purchase-product-head';['Producto','Cantidad','Costo unitario','Acciones'].forEach(texto=>{const celda=document.createElement('span');celda.textContent=texto;encabezado.append(celda)});bloque.prepend(encabezado)};
  document.addEventListener('click',mostrarEncabezados);
  return()=>document.removeEventListener('click',mostrarEncabezados);
 },[visible,seccion]);
 useEffect(()=>{
  if(!visible||seccion!=='compras')return;
   const cerrarCalendarios=event=>{if(!event.target.closest('.purchase-calendar')&&!event.target.closest('input[data-date-format="dd/mm/yyyy"]'))document.querySelectorAll('.purchase-calendar').forEach(calendario=>calendario.hidden=true)};
  const aplicarSelectores=()=>{
   const dialog=document.querySelector('[aria-labelledby="add-purchase-title"],[aria-labelledby="edit-purchase-title"]');
   if(!dialog||dialog.dataset.purchaseOptionsReady)return;
   const canal=dialog.querySelector('input[name="canal_compra"]');
   const metodo=dialog.querySelector('input[name="metodo_entrega"]');
   if(!canal||!metodo)return;
   const crearSelector=(name,opciones)=>{const select=document.createElement('select');select.name=name;select.required=true;select.innerHTML=opciones.map(([value,label])=>`<option value="${value}">${label}</option>`).join('');return select};
   canal.replaceWith(crearSelector('canal_compra',[['Web','Web'],['WhatsApp','WhatsApp'],['Local','Local'],['Otro','Otro']]));
   metodo.replaceWith(crearSelector('metodo_entrega',[['envio','Envío'],['retiro','Retiro']]));
   const metodoSelect=dialog.querySelector('select[name="metodo_entrega"]');
   const envioInput=dialog.querySelector('input[name="costo_envio"]');
   const envioLabel=envioInput?.closest('label');
   const actualizarVisibilidadEnvio=()=>{const esRetiro=metodoSelect?.value==='retiro';if(envioLabel)envioLabel.hidden=esRetiro;if(esRetiro&&envioInput)envioInput.value='';};
   metodoSelect?.addEventListener('change',actualizarVisibilidadEnvio);
   actualizarVisibilidadEnvio();
   const form=dialog.querySelector('form');
   const fechaIsoAVisible=valor=>{const partes=String(valor||'').split('-');return partes.length===3?`${partes[2]}/${partes[1]}/${partes[0]}`:''};
   const fechaVisibleAIso=valor=>{const partes=String(valor||'').trim().split('/');return partes.length===3&&partes.every(Boolean)?`${partes[2]}-${partes[1].padStart(2,'0')}-${partes[0].padStart(2,'0')}`:String(valor||'').trim()};
   dialog.querySelectorAll('input[type="date"]').forEach(input=>{const valor=fechaIsoAVisible(input.value);input.type='text';input.value=valor;input.placeholder='dd/mm/yyyy';});
   form?.addEventListener('submit',()=>{form.querySelectorAll('input[data-date-format="dd/mm/yyyy"]').forEach(input=>{input.value=fechaVisibleAIso(input.value);});},true);
   dialog.querySelectorAll('input[placeholder="dd/mm/yyyy"]').forEach(input=>input.dataset.dateFormat='dd/mm/yyyy');
   const nombreMeses=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
   const diasSemana=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
   dialog.querySelectorAll('input[data-date-format="dd/mm/yyyy"]').forEach(input=>{
    const etiqueta=input.closest('label');if(!etiqueta)return;
    const calendario=document.createElement('div');calendario.className='purchase-calendar';calendario.hidden=true;etiqueta.append(calendario);
    const fechaInicial=fechaVisibleAIso(input.value).split('/');let mes=fechaInicial.length===3?new Date(Number(fechaInicial[2]),Number(fechaInicial[1])-1,1):new Date();
    const renderCalendario=()=>{const año=mes.getFullYear();const mesNumero=mes.getMonth();const primerDia=(new Date(año,mesNumero,1).getDay()+6)%7;const cantidadDias=new Date(año,mesNumero+1,0).getDate();calendario.innerHTML='<div class="purchase-calendar-head"><button type="button" data-prev aria-label="Mes anterior">‹</button><strong>'+nombreMeses[mesNumero]+' '+año+'</strong><button type="button" data-next aria-label="Mes siguiente">›</button></div><div class="purchase-calendar-week">'+diasSemana.map(dia=>'<span>'+dia+'</span>').join('')+'</div><div class="purchase-calendar-days">'+Array.from({length:primerDia},()=>'<span></span>').join('')+Array.from({length:cantidadDias},(_,indice)=>{const dia=indice+1;const iso=año+'-'+String(mesNumero+1).padStart(2,'0')+'-'+String(dia).padStart(2,'0');return '<button type="button" data-date="'+iso+'">'+dia+'</button>'}).join('')+'</div>';calendario.querySelector('[data-prev]').onclick=()=>{mes=new Date(año,mesNumero-1,1);renderCalendario()};calendario.querySelector('[data-next]').onclick=()=>{mes=new Date(año,mesNumero+1,1);renderCalendario()};calendario.querySelectorAll('[data-date]').forEach(boton=>boton.onclick=()=>{const partes=boton.dataset.date.split('-');input.value=partes[2]+'/'+partes[1]+'/'+partes[0];calendario.hidden=true;input.dispatchEvent(new Event('input',{bubbles:true}))})};
    input.addEventListener('click',()=>{document.querySelectorAll('.purchase-calendar').forEach(otro=>{if(otro!==calendario)otro.hidden=true});renderCalendario();calendario.hidden=false});
   });
   document.addEventListener('click',cerrarCalendarios);
   const campos=dialog.querySelectorAll('.product-edit-fields');
   const canalLabel=dialog.querySelector('select[name="canal_compra"]')?.closest('label');
   const facturaLabel=dialog.querySelector('input[name="numero_factura"]')?.closest('label');
   if(campos[0]&&canalLabel&&facturaLabel)campos[0].insertBefore(canalLabel,facturaLabel.nextSibling);
   const metodoLabel=dialog.querySelector('select[name="metodo_entrega"]')?.closest('label');
   if(campos[1]&&metodoLabel)campos[1].insertBefore(metodoLabel,campos[1].firstElementChild);
   const fechaCompraLabel=dialog.querySelector('input[name="fecha_compra"]')?.closest('label');
   const fechaEntregaLabel=dialog.querySelector('input[name="fecha_entrega_estimada"]')?.closest('label');
   if(campos[0]&&fechaCompraLabel&&fechaEntregaLabel){if(fechaEntregaLabel.firstChild)fechaEntregaLabel.firstChild.textContent='Fecha de entrega';campos[0].insertBefore(fechaEntregaLabel,fechaCompraLabel.nextSibling)}
   dialog.dataset.purchaseOptionsReady='true';
  };
  const observer=new MutationObserver(aplicarSelectores);
  observer.observe(document.body,{childList:true,subtree:true});
  aplicarSelectores();
  return()=>{observer.disconnect();document.removeEventListener('click',cerrarCalendarios)};
 },[visible,seccion]);
  useEffect(()=>{
   if(!visible||seccion!=='compras')return;
   const convertirMetodoEntrega=()=>{
    document.querySelectorAll('[aria-labelledby="add-purchase-title"],[aria-labelledby="edit-purchase-title"]').forEach(dialog=>{
     const campo=dialog.querySelector('input[name="metodo_entrega"]');
     if(!campo)return;
     const select=document.createElement('select');
     select.name='metodo_entrega';
     select.required=true;
     select.innerHTML='<option value="envio">Envío</option><option value="retiro">Retiro</option>';
     select.value=String(campo.value||'').toLowerCase()==='retiro'?'retiro':'envio';
     campo.replaceWith(select);
    });
   };
   const observer=new MutationObserver(convertirMetodoEntrega);
   observer.observe(document.body,{childList:true,subtree:true});
   convertirMetodoEntrega();
   return()=>observer.disconnect();
  },[visible,seccion]);
  useEffect(()=>{
   if(!visible||seccion!=='compras')return;
   const sincronizarProductosCompra=()=>{
   document.querySelector('[aria-labelledby="new-purchase-product-title"] [name="descripcion"]')?.closest('label')?.remove();
   const etiquetaValorUnitario=document.querySelector('[aria-labelledby="new-purchase-product-title"] [name="precio"]')?.closest('label')?.firstChild;
   if(etiquetaValorUnitario)etiquetaValorUnitario.textContent='Valor unitario';
   document.querySelectorAll('[aria-labelledby="add-purchase-title"] form').forEach(formulario=>{
    const bloque=formulario.querySelector('[data-purchase-products]');
    const oculto=formulario.querySelector('input[name="detalles"]');
    if(!bloque||!oculto)return;
    bloque.querySelectorAll('.new-purchase-product[hidden] input,.new-purchase-product[hidden] textarea').forEach(control=>control.disabled=true);
    const totalInput=formulario.querySelector('input[name="total"]');
    const totalLabel=totalInput?.closest('label');
    if(totalInput){totalInput.readOnly=true;totalInput.setAttribute('aria-readonly','true')}
    const envioInput=formulario.querySelector('input[name="costo_envio"]');
    const envioLabel=envioInput?.closest('label');
    if(envioLabel){envioLabel.classList.add('purchase-total-field');if(envioLabel.firstChild)envioLabel.firstChild.textContent='Envío:';if(envioLabel.previousElementSibling!==bloque)bloque.after(envioLabel)}
    if(totalLabel){totalLabel.classList.add('purchase-total-field');if(totalLabel.previousElementSibling!==envioLabel)(envioLabel||bloque).after(totalLabel)}
    const facturaLabel=formulario.querySelector('input[name="numero_factura"]')?.closest('label');
    const observacionesLabel=formulario.querySelector('textarea[name="observaciones"]')?.closest('label');
    if(totalLabel&&facturaLabel&&observacionesLabel){totalLabel.after(observacionesLabel);observacionesLabel.after(facturaLabel);facturaLabel.classList.add('purchase-invoice-field')}
    const actualizarTotal=()=>{let actuales=[];try{actuales=JSON.parse(oculto.value||'[]')}catch{}const productos=actuales.reduce((total,detalle)=>total+(Number(detalle.cantidad)||0)*(Number(detalle.costo_unitario)||0),0);const envio=Number(envioInput?.value)||0;if(totalInput)totalInput.value=(productos+envio).toFixed(2)};
    if(envioInput&&!envioInput.dataset.totalBound){envioInput.dataset.totalBound='true';envioInput.addEventListener('input',actualizarTotal)}
    const botonExistente=[...bloque.querySelectorAll('.btn')].find(boton=>boton.textContent==='Agregar producto existente');
    if(botonExistente&&!botonExistente.dataset.cleanPendingLine){
     botonExistente.dataset.cleanPendingLine='true';
     botonExistente.addEventListener('click',()=>{try{const actuales=JSON.parse(oculto.value||'[]');const validos=actuales.filter(detalle=>detalle.id_producto!=null);oculto.value=JSON.stringify(validos);bloque.querySelectorAll('.purchase-product-line').forEach(linea=>{const selector=linea.querySelector('select');if(selector&&!selector.value)linea.remove()});if(!validos.length)bloque.querySelectorAll('.purchase-product-head').forEach(encabezado=>encabezado.remove())}catch{}});
    }
    let detalles=[];try{detalles=JSON.parse(oculto.value||'[]')}catch{return}
    const productosVistos=new Set();
    detalles=detalles.filter(detalle=>{if(detalle.id_producto==null)return Boolean(detalle.nuevo_producto);const id=Number(detalle.id_producto);if(productosVistos.has(id))return false;productosVistos.add(id);return true});
    oculto.value=JSON.stringify(detalles);actualizarTotal();
    const firmaDetalles=JSON.stringify(detalles);
    if(bloque.dataset.renderedDetails===firmaDetalles)return;
    bloque.querySelectorAll('.purchase-product-line,.purchase-product-head').forEach(elemento=>elemento.remove());
    bloque.dataset.renderedDetails=firmaDetalles;
    if(!detalles.length)return;
    const encabezado=document.createElement('div');encabezado.className='purchase-product-head';
    ['Nombre','Valor de compra','Cantidad','Acciones'].forEach(texto=>{const celda=document.createElement('span');celda.textContent=texto;encabezado.append(celda)});
    bloque.append(encabezado);
    detalles.forEach((detalle,index)=>{
     const producto=productosAdmin.find(item=>Number(item.id)===Number(detalle.id_producto))||({...detalle,...(detalle.nuevo_producto||{})});
     const linea=document.createElement('div');linea.className='purchase-product-line';
     const valor=(campo,alternativo='—')=>{const dato=producto?.[campo];return dato===null||dato===undefined||dato===''?alternativo:String(dato)};
     const nombre=document.createElement('span');nombre.className='purchase-product-value';nombre.textContent=valor('nombre','Producto');
     const costo=document.createElement('input');costo.type='number';costo.min='0';costo.step='0.01';costo.value=detalle.costo_unitario??0;costo.setAttribute('aria-label','Valor de compra');
     costo.addEventListener('input',()=>{detalle.costo_unitario=Number(costo.value)||0;oculto.value=JSON.stringify(detalles);actualizarTotal()});
     const cantidad=document.createElement('input');cantidad.type='number';cantidad.min='1';cantidad.step='1';cantidad.value=detalle.cantidad||1;cantidad.setAttribute('aria-label','Cantidad');
     cantidad.addEventListener('input',()=>{detalle.cantidad=Number(cantidad.value)||1;oculto.value=JSON.stringify(detalles);actualizarTotal()});
     const quitar=document.createElement('button');quitar.type='button';quitar.className='btn o s';quitar.textContent='Quitar';quitar.addEventListener('click',()=>{detalles.splice(index,1);oculto.value=JSON.stringify(detalles);sincronizarProductosCompra()});
     linea.append(nombre,costo,cantidad,quitar);bloque.append(linea);
    });
   });
  };
  const capturarProductoNuevo=event=>{const formulario=event.target.closest?.('[aria-labelledby="new-purchase-product-title"] form');if(!formulario)return;window.__purchaseNewDraft={nombre:formulario.querySelector('[name="nombre"]')?.value||'Producto nuevo',descripcion:'',precio:formulario.querySelector('[name="precio"]')?.value||0,stock:formulario.querySelector('[name="stock"]')?.value||0}};
  const observer=new MutationObserver(()=>setTimeout(sincronizarProductosCompra,0));observer.observe(document.body,{childList:true,subtree:true});
  document.addEventListener('submit',capturarProductoNuevo,true);
  const timer=setTimeout(sincronizarProductosCompra,0);
  return()=>{clearTimeout(timer);observer.disconnect();document.removeEventListener('submit',capturarProductoNuevo,true);delete window.__purchaseNewDraft};
 },[visible,seccion,productosAdmin]);
 useEffect(()=>{
  if(!visible||seccion!=='compras')return;
  const interceptarProductoNuevo=event=>{
   const formularioNuevo=event.target.closest?.('[aria-labelledby="new-purchase-product-title"] form');
   const formularioExistente=event.target.closest?.('[aria-labelledby="existing-purchase-product-title"] form');
   if(formularioExistente){
    event.preventDefault();event.stopImmediatePropagation();
    const formularioCompra=document.querySelector('[aria-labelledby="add-purchase-title"] form');
    const oculto=formularioCompra?.querySelector('input[name="detalles"]');
    const idProducto=Number(formularioExistente.querySelector('[name="id_producto"]')?.value);
    const cantidad=Number(formularioExistente.querySelector('[name="cantidad"]')?.value);
    const costoUnitario=Number(formularioExistente.querySelector('[name="costo_unitario"]')?.value);
    const error=formularioExistente.querySelector('.err');
    if(!oculto||!Number.isInteger(idProducto)||!Number.isInteger(cantidad)||cantidad<1||!Number.isFinite(costoUnitario)||costoUnitario<0){if(error)error.textContent='Completá producto, cantidad y costo';return}
    let detalles=[];try{detalles=JSON.parse(oculto.value||'[]')}catch{detalles=[]}
    if(detalles.some(detalle=>Number(detalle.id_producto)===idProducto)){if(error)error.textContent='Este producto ya está agregado a la compra';return}
    detalles.push({id_producto:idProducto,cantidad,costo_unitario:costoUnitario});oculto.value=JSON.stringify(detalles);
    formularioExistente.closest('.modal-backdrop')?.remove();return;
   }
   if(!formularioNuevo)return;
   event.preventDefault();event.stopImmediatePropagation();
   const nombre=String(formularioNuevo.querySelector('[name="nombre"]')?.value||'').trim();
   const precio=Number(formularioNuevo.querySelector('[name="precio"]')?.value);
   const stock=Number(formularioNuevo.querySelector('[name="stock"]')?.value);
   const error=formularioNuevo.querySelector('.err');
   if(!nombre||!Number.isFinite(precio)||precio<0||!Number.isInteger(stock)||stock<=0){if(error)error.textContent='Completá nombre, precio y stock inicial';return}
   const formularioCompra=document.querySelector('[aria-labelledby="add-purchase-title"] form');
   const oculto=formularioCompra?.querySelector('input[name="detalles"]');
   if(!oculto)return;
   let detalles=[];try{detalles=JSON.parse(oculto.value||'[]')}catch{detalles=[]}
   detalles.push({id_producto:null,cantidad:stock,costo_unitario:precio,nuevo_producto:{nombre,precio:0}});
   oculto.value=JSON.stringify(detalles);
   formularioNuevo.closest('.modal-backdrop')?.remove();
  };
  document.addEventListener('submit',interceptarProductoNuevo,true);
  return()=>document.removeEventListener('submit',interceptarProductoNuevo,true);
 },[visible,seccion]);
 useEffect(()=>{
  if(!visible||seccion!=='compras')return;
  const limpiarProductoPendiente=event=>{
   const boton=event.target.closest?.('[aria-labelledby="existing-purchase-product-title"] .modal-close,[aria-labelledby="existing-purchase-product-title"] [data-cancelar]');
   if(!boton)return;
   setTimeout(()=>{
    const formulario=document.querySelector('[aria-labelledby="add-purchase-title"] form');
    const oculto=formulario?.querySelector('input[name="detalles"]');
    const bloque=formulario?.querySelector('[data-purchase-products]');
    if(!oculto||!bloque)return;
    let detalles=[];try{detalles=JSON.parse(oculto.value||'[]')}catch{return}
    detalles=detalles.filter(detalle=>detalle.id_producto!=null);oculto.value=JSON.stringify(detalles);bloque.querySelectorAll('.purchase-product-line').forEach(linea=>{const selector=linea.querySelector('select');if(selector&&!selector.value)linea.remove()});if(!detalles.length)bloque.querySelectorAll('.purchase-product-head').forEach(encabezado=>encabezado.remove());
   },0);
  };
  document.addEventListener('click',limpiarProductoPendiente);
  return()=>document.removeEventListener('click',limpiarProductoPendiente);
 },[visible,seccion]);
 useEffect(()=>{
  if(!visible||seccion!=='compras')return;
  const editarProductosCompra=event=>{
   const boton=event.target.closest?.('.purchase-grid-row button');
   const fila=boton?.closest('.purchase-grid-row');
   if(!boton||!fila||fila.children[5]&&!fila.children[5].contains(boton))return;
   const indice=[...document.querySelectorAll('.purchase-grid-row')].indexOf(fila);
   const compra=compras[indice];
   if(!compra)return;
   setTimeout(()=>{
    const modal=document.querySelector('.purchase-products-modal');
    if(!modal||modal.dataset.editable==='true')return;
    modal.dataset.editable='true';
    const productos=compra.productos||[];
    modal.innerHTML='<button type="button" class="modal-close" aria-label="Cerrar">×</button><h3>Productos de la compra</h3>';
    if(!productos.length){modal.innerHTML+='<p class="muted">Esta compra no tiene productos asociados.</p>';modal.querySelector('.modal-close').addEventListener('click',()=>modal.closest('.modal-backdrop')?.remove());return}
    const formulario=document.createElement('form');formulario.className='purchase-products-edit-form';
    const lista=document.createElement('div');lista.className='purchase-product-edit-list';
    productos.forEach(producto=>{
     const filaProducto=document.createElement('div');filaProducto.className='purchase-product-edit-row';
     const nombre=document.createElement('input');nombre.name='nombre';nombre.type='text';nombre.required=true;nombre.value=producto.nombre||'';nombre.setAttribute('aria-label','Nombre del producto');
     const cantidad=document.createElement('input');cantidad.name='cantidad';cantidad.type='number';cantidad.min='1';cantidad.step='1';cantidad.required=true;cantidad.value=producto.cantidad||1;cantidad.setAttribute('aria-label','Cantidad');
     const costo=document.createElement('input');costo.name='costo_unitario';costo.type='number';costo.min='0';costo.step='0.01';costo.required=true;costo.value=producto.costo_unitario??0;costo.setAttribute('aria-label','Valor de compra');
     filaProducto.dataset.idProducto=String(producto.id_producto);filaProducto.append(nombre,cantidad,costo);lista.append(filaProducto);
    });
    const encabezado=document.createElement('div');encabezado.className='purchase-product-edit-head';['Nombre','Cantidad','Valor de compra'].forEach(texto=>{const span=document.createElement('span');span.textContent=texto;encabezado.append(span)});
    const error=document.createElement('p');error.className='err purchase-form-error';
    const acciones=document.createElement('div');acciones.className='admin-actions';acciones.innerHTML='<button class="btn s" type="submit">Guardar cambios</button><button class="btn o s" type="button">Cancelar</button>';
    formulario.append(encabezado,lista,error,acciones);modal.append(formulario);
    const cerrar=()=>modal.closest('.modal-backdrop')?.remove();modal.querySelector('.modal-close').addEventListener('click',cerrar);acciones.querySelector('[type="button"]').addEventListener('click',cerrar);
    formulario.addEventListener('submit',async submitEvent=>{submitEvent.preventDefault();error.textContent='';try{await Promise.all([...lista.children].map(filaProducto=>actualizarProductoCompraAdmin(user?.token,compra.id_compra,Number(filaProducto.dataset.idProducto),{nombre: filaProducto.querySelector('[name="nombre"]').value.trim(),cantidad:Number(filaProducto.querySelector('[name="cantidad"]').value),costo_unitario:Number(filaProducto.querySelector('[name="costo_unitario"]').value)})));cerrar();await cargar()}catch(errorGuardar){error.textContent=errorGuardar.message}});
   },0);
  };
  document.addEventListener('click',editarProductosCompra);
  return()=>document.removeEventListener('click',editarProductosCompra);
 },[visible,seccion,compras]);
 if(!visible||user?.rol!=='admin'||!target)return null;
 const save=async e=>{e.preventDefault();const formulario=e.currentTarget;setError('');if(archivosImagenes.length>5)return setError('Podés seleccionar hasta 5 imágenes.');try{const producto=await crearProductoAdmin(user.token,{...form,precio:Number(form.precio),stock:Number(form.stock),categoria_id:form.categoria_id?Number(form.categoria_id):null});if(archivosImagenes.length)await subirImagenesProductoAdmin(user.token,producto.id,archivosImagenes);setForm({nombre:'',descripcion:'',precio:'',stock:'',categoria_id:''});setArchivosImagenes([]);formulario.reset();setCreando(false);await cargar()}catch(e){setError(e.message)}};
 const iniciarEdicion=p=>{window.__imagenesConservar=null;window.__imagenesQuitadas=[];window.__reemplazarImagenes=false;setEditandoId(p.id);setEditForm({nombre:p.nombre||'',descripcion:p.descripcion||'',precio:String(p.precio??''),stock:String(p.stock??''),categoria_id:p.categoria_id?String(p.categoria_id):'',precio_rebaja:p.precio_rebaja==null?'':String(p.precio_rebaja)});setEditArchivos([]);setImagenesQuitadas([]);setQuitarImagenes(false);setError('')};
 const cancelarEdicion=()=>{window.__imagenesConservar=null;window.__imagenesQuitadas=[];window.__reemplazarImagenes=false;setEditandoId(null);setEditArchivos([]);setImagenesQuitadas([]);setQuitarImagenes(false)};
 const guardarEdicion=async e=>{e.preventDefault();setError('');if(editArchivos.length>5)return setError('Podés seleccionar hasta 5 imágenes.');try{await actualizarProductoAdmin(user.token,editandoId,{...editForm,precio:Number(editForm.precio),stock:Number(editForm.stock),categoria_id:editForm.categoria_id?Number(editForm.categoria_id):null,precio_rebaja:Number(editForm.precio_rebaja)||null});const imagenesActuales=(productoEditando?.imagenes||[]).map(imagen=>imagen.url||imagen);if(imagenesQuitadas.length||quitarImagenes){await actualizarImagenesProductoAdmin(user.token,editandoId,quitarImagenes?[]:imagenesActuales.filter(url=>!imagenesQuitadas.includes(url)));window.__imagenesConservar=null}if(editArchivos.length){window.__reemplazarImagenes=false;await subirImagenesProductoAdmin(user.token,editandoId,editArchivos)}cancelarEdicion();await cargar()}catch(e){setError(e.message)}};
 
 const edit=async(p,field)=>{const value=window.prompt(field==='precio'?'Nuevo precio':'Nuevo stock',String(field==='precio'?p.precio:p.stock));if(value===null)return;try{await actualizarProductoAdmin(user.token,p.id,{nombre:p.nombre,descripcion:p.descripcion||'',precio:field==='precio'?Number(value):Number(p.precio),stock:field==='stock'?Number(value):Number(p.stock),categoria_id:p.categoria_id||null});await cargar()}catch(e){setError(e.message)}};
const toggle=async p=>{try{await cambiarEstadoProductoAdmin(user.token,p.id,!p.activo);await cargar()}catch(e){setError(e.message)}};
 const remove=async p=>{if(!window.confirm('¿Borrar el producto '+p.nombre+'? Esta acción no se puede deshacer.'))return;try{await borrarProductoAdmin(user.token,p.id);await cargar()}catch(e){setError(e.message)}};
 const categorias=[['1','Cocina'],['2','Decoración'],['3','Textiles'],['4','Velas y aromas'],['5','Organización']];
 const secciones=[['productos','Productos'],['proveedores','Proveedores'],['compras','Compras'],['pedidos','Pedidos'],['clientes','Clientes'],['ventas','Ventas'],['categorias','Categoría'],['envios','Envíos']];
 const categoriaSelect=(values,setValues)=><select value={values.categoria_id} onChange={e=>setValues({...values,categoria_id:e.target.value})}><option value="">Sin categoría</option>{categorias.map(([id,nombre])=><option key={id} value={id}>{nombre}</option>)}</select>;
 const fechaPedido=fecha=>fecha?new Date(fecha).toLocaleString('es-UY',{dateStyle:'short',timeStyle:'short'}):'—';
 const pedidosPanel=<section className="box admin-orders"><h2>Pedidos</h2><div className="order-grid order-grid-head"><b>Pedido</b><b>Fecha</b><b>Cliente</b><b>Contacto</b><b>Entrega</b><b>Estado</b><b>Pago</b><b>Total</b><b>Productos</b></div>{pedidos.length?pedidos.map(pedido=><div className="order-grid order-grid-row" key={pedido.id}><span><b>#{pedido.id}</b></span><span>{fechaPedido(pedido.fecha)}</span><span><b>{pedido.nombre_cliente||'—'}</b><small>{pedido.email_cliente||'—'}</small></span><span>{pedido.telefono||'—'}<small>{pedido.direccion||'—'}</small></span><span>{pedido.tipo_entrega||'—'}</span><span className="product-status">{pedido.estado||'—'}</span><span>{pedido.metodo_pago||'—'}<small>{pedido.estado_pago||'—'}</small></span><span>$U {Number(pedido.total||0).toLocaleString('es-UY')}</span><span>{pedido.productos?.length?pedido.productos.map(producto=><span className="order-product-line" key={producto.id}>{producto.nombre||'Producto'} × {producto.cantidad}</span>):'—'}</span></div>):<p className="muted">No hay pedidos registrados.</p>}</section>;
 return createPortal(<div className="admin-screen"><div className="admin-top"><button className="btn o s" onClick={()=>{location.hash='inicio'}}>Volver a la tienda</button></div><div className="admin-menu"><select id="admin-section" value={seccion} onChange={e=>setSeccion(e.target.value)}>{secciones.map(([id,nombre])=><option key={id} value={id}>{nombre}</option>)}</select></div>{error&&<p className="err" role="alert">{error}</p>}{seccion==='productos'&&<div className="admin-products"><button className="btn add-product-button" onClick={()=>setCreando(true)}>Agregar producto</button><section className="box"><div className="product-grid product-grid-head"><b>Nombre</b><b>Imágenes</b><b>Descripción</b><b>Precio</b><b>Rebaja</b><b>Stock</b><b>Categoría</b><b>Estado</b><b>Acciones</b></div>{productosAdmin.map(p=><div className="product-grid product-grid-row" key={p.id}><span><b>{p.nombre}</b></span><span className="product-thumbnails">{Array.from({length:5},(_,index)=>{const imagen=p.imagenes?.[index];const url=imagen?.url||imagen;return <span className={'product-thumb-slot '+(url?'loaded':'empty')} key={url||'empty-'+index}>{url?<img src={url} alt="Vista previa" onClick={()=>setImagenPreview(url)}/>:<img src={imagenDefault} alt="Sin imagen"/>}</span>})}</span><span>{p.descripcion||'—'}</span><span data-sort-value={p.precio}>$U {Number(p.precio).toLocaleString('es-UY')}</span><span data-sort-value={p.precio_rebaja??''}>{p.precio_rebaja||'—'}</span><span data-sort-value={p.stock}>{p.stock}</span><span>{p.categoria||'Sin categoría'}</span><span className={p.activo?'product-status is-active':'product-status is-inactive'}>{p.activo?'Activo':'Inactivo'}</span><span className="admin-actions"><button className="btn s" onClick={()=>iniciarEdicion(p)}>Editar</button><button className={'btn o s state-toggle '+(p.activo?'is-inactive':'is-active')} onClick={()=>toggle(p)}>{p.activo?'Desactivar':'Activar'}</button><button className="btn danger s" onClick={()=>remove(p)}>Borrar</button></span></div>)}{editandoId!==null&&<div className="modal-backdrop" onClick={cancelarEdicion}><div className="product-modal" role="dialog" aria-modal="true" aria-labelledby="edit-product-title" onClick={e=>e.stopPropagation()}><button className="modal-close" type="button" onClick={cancelarEdicion} aria-label="Cerrar">×</button><form className="product-edit-form" onSubmit={guardarEdicion}><h3 id="edit-product-title">Editar producto</h3><label>Nombre<input required value={editForm.nombre} onChange={e=>setEditForm({...editForm,nombre:e.target.value})}/></label><label>Descripción<textarea value={editForm.descripcion} onChange={e=>setEditForm({...editForm,descripcion:e.target.value})}/></label><div className="product-edit-fields"><label>Precio<input required type="number" min="0" value={editForm.precio} onChange={e=>setEditForm({...editForm,precio:e.target.value})}/></label><label>Rebaja<input type="number" min="0" value={editForm.precio_rebaja} onChange={e=>setEditForm({...editForm,precio_rebaja:e.target.value})}/></label><label>Stock<input required type="number" min="0" value={editForm.stock} onChange={e=>setEditForm({...editForm,stock:e.target.value})}/></label><label>Categoría{categoriaSelect(editForm,setEditForm)}</label></div><div className="edit-images"><span>Imágenes del producto (máximo 5)</span><div className="edit-image-slots">{Array.from({length:5},(_,index)=>{const imagen=(productoEditando?.imagenes||[]).filter(item=>!imagenesQuitadas.includes(item.url||item))[index];const archivo=editArchivos[index];const url=imagen?.url||imagen;return <span className={'edit-image-slot '+(url||archivo?'loaded':'empty')} key={url||archivo?.name||'empty-'+index}>{url?<><img src={url} alt={'Imagen '+(index+1)}/><button type="button" className="edit-image-remove" onClick={()=>{setImagenesQuitadas(actuales=>{const siguiente=actuales.includes(url)?actuales:actuales.concat(url);window.__imagenesConservar=(productoEditando?.imagenes||[]).map(item=>item.url||item).filter(item=>!siguiente.includes(item));return siguiente})}} aria-label="Quitar imagen">×</button></>:archivo?<><img src={archivo.preview||imagenDefault} alt={'Imagen pendiente '+(index+1)}/><button type="button" className="edit-image-remove" onClick={()=>setEditArchivos(actuales=>{const siguiente=[...actuales];siguiente[index]=null;return siguiente})} aria-label="Quitar imagen">×</button></>:<><img src={imagenDefault} alt="Sin imagen"/><label className="edit-image-add" aria-label={'Agregar imagen '+(index+1)}>+<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={event=>{const nuevo=event.target.files?.[0];if(!nuevo)return;const archivoConVista=Object.assign(nuevo,{preview:URL.createObjectURL(nuevo)});setEditArchivos(actuales=>{const siguiente=[...actuales];siguiente[index]=archivoConVista;return siguiente.slice(0,5)});event.target.value=''}}/></label></>}</span>})}</div><small>{(productoEditando?.imagenes||[]).filter(item=>!imagenesQuitadas.includes(item.url||item)).length+editArchivos.filter(Boolean).length} cargadas - {Math.max(0,5-(productoEditando?.imagenes||[]).filter(item=>!imagenesQuitadas.includes(item.url||item)).length-editArchivos.filter(Boolean).length)} lugares libres.</small></div><label className="checkbox-label"><input type="checkbox" checked={quitarImagenes} onChange={e=>setQuitarImagenes(e.target.checked)}/> Quitar imágenes actuales</label><div className="admin-actions"><button className="btn s" type="submit">Guardar cambios</button><button className="btn o s" type="button" onClick={cancelarEdicion}>Cancelar</button></div></form></div></div>}{creando&&<div className="modal-backdrop" onClick={()=>setCreando(false)}><div className="product-modal" role="dialog" aria-modal="true" aria-labelledby="add-product-title" onClick={e=>e.stopPropagation()}><button className="modal-close" type="button" onClick={()=>setCreando(false)} aria-label="Cerrar">×</button><form className="product-edit-form" onSubmit={save}><h3 id="add-product-title">Agregar producto</h3>{[['nombre','Nombre'],['descripcion','Descripción'],['precio','Precio'],['stock','Stock']].map(([name,label])=><label key={name}>{label}<input name={name} type={name==='precio'||name==='stock'?'number':'text'} min={name==='precio'||name==='stock'?'0':undefined} required value={form[name]} onChange={e=>setForm({...form,[name]:e.target.value})}/></label>)}<label>Imágenes del producto (máximo 5)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={e=>setArchivosImagenes([...e.target.files].slice(0,5))}/><small>{archivosImagenes.length} seleccionadas</small></label><label>Categoría{categoriaSelect(form,setForm)}</label><button className="btn" type="submit">Guardar producto</button><small>Los productos nuevos se guardan desactivados.</small></form></div></div>}{imagenPreview&&<div className="modal-backdrop" onClick={()=>setImagenPreview(null)}><div className="image-preview-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button className="modal-close" type="button" onClick={()=>setImagenPreview(null)} aria-label="Cerrar">×</button><img src={imagenPreview} alt="Imagen del producto ampliada"/></div></div>}</section></div>}{seccion==='clientes'&&<section className="box"><h2>Clientes registrados</h2>{clientes.length?clientes.map(c=><div className="admin-row" key={c.id}><span><b>{c.nombre}</b><small>{c.email}</small></span><small>{c.fecha_registro?new Date(c.fecha_registro).toLocaleDateString('es-UY'):''}</small></div>):<p>No hay clientes registrados.</p>}</section>}<>{seccion==='pedidos'&&<section className="box admin-section-card"><h2>Pedidos</h2><p>Hay <b>{resumen?.pedidos??0}</b> pedidos registrados.</p><p className="muted">La gestión detallada de pedidos se conectará en esta sección.</p></section>}{seccion==='ventas'&&<section className="box admin-section-card"><h2>Ventas</h2><p>Resumen de ventas disponible próximamente.</p><p className="muted">Aquí se podrán consultar totales, períodos y productos más vendidos.</p></section>}{seccion==='categorias'&&<section className="box admin-section-card"><h2>Categorías</h2><div className="admin-category-list">{categorias.map(([id,nombre])=><div className="admin-row" key={id}><b>{nombre}</b><small>ID: {id}</small></div>)}</div><p className="muted">La creación y edición de categorías se agregará aquí.</p></section>}{seccion==='envios'&&<section className="box admin-section-card"><h2>Envíos</h2><p>Configuración y seguimiento de envíos.</p><p className="muted">Esta sección queda preparada para conectar estados y métodos de entrega.</p></section>}</></div>,target);
}

class AppErrorBoundary extends React.Component{
 state={error:null};
 static getDerivedStateFromError(error){return {error}};
 render(){return this.state.error?<main className="wrap empty"><h2>Ocurrió un error inesperado</h2><p>Recargá la página para intentar nuevamente.</p><button className="btn" onClick={()=>location.reload()}>Recargar</button></main>:this.props.children}
}
createRoot(document.getElementById('root')).render(<AppErrorBoundary><><App/><ProfileMenu/><AdminNav/><AdminApp/><AdminOrdersGrid/><AdminSidebar/><UserSidebar/><BrandSidebarButton/><AdminSidebarToggle/><AdminStoreButton/></></AppErrorBoundary>);
