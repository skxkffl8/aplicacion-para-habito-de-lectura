import { CATEGORIAS, SIN_CLASE, normal, clasificar, deLink, deTexto } from './importar.js';

const $ = i => document.getElementById(i), vista = $('vista');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set(k, v) { localStorage.setItem(k, JSON.stringify(v)) } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const aLineas = t => String(t).split('\n').map(x => x.trim()).filter(Boolean);
const seguro = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : '' } catch { return '' } };
const sitio = u => new URL(u).hostname.replace(/^www\./, '');
const tiempo = m => !m ? '' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '');
let relojAviso;
const aviso = t => { $('aviso').textContent = t; $('aviso').hidden = false; clearTimeout(relojAviso); relojAviso = setTimeout(() => $('aviso').hidden = true, 5000) };

let recetas = [], cargado = false, nube = null; // nube: colección de la cuenta; sin ella, este navegador
let borrador = null, montado = '';
const filtro = { q: '', cat: '', rapidas: false }, marcados = new Map();
const receta = id => recetas.find(r => r.id === id);
const clase = r => r.cat || SIN_CLASE;

// ---------- Guardado ----------
async function guardar({ id, ...x }) {
  if (!cargado) throw Error('cargando');
  if (nube) return nube.guardar(id, x);
  const l = [...recetas.filter(r => r.id !== id), { id, ...x }];
  LS.set('recetas.data', l); recetas = l;
}
async function borrar(id) {
  if (nube) return nube.borrar(id);
  const l = recetas.filter(r => r.id !== id); LS.set('recetas.data', l); recetas = l;
}
const fallo = e => aviso(e?.message === 'cargando' ? 'Tus recetas aún se están cargando. Prueba en unos segundos.' : 'No se pudo guardar. Comprueba la conexión y vuelve a intentarlo.');

// ---------- Índice ----------
function verIndice() {
  if (!cargado) return vista.innerHTML = '<p class="suave">Cargando tus recetas…</p>';
  if (!recetas.length) { vista.innerHTML = `<div class="hoja"><h1>Guarda tu primera receta</h1>${cajaPegar()}</div>`; return activarPegar() }
  vista.innerHTML = `<h1 style="margin-bottom:22px">¿Qué cocinamos?</h1><div class="indice">
    <div class="buscar"><input id="q" type="search" placeholder="Busca por nombre o ingrediente" aria-label="Buscar recetas" value="${esc(filtro.q)}"><button id="rapidas" aria-pressed="${filtro.rapidas}">Hasta 30 min</button></div>
    <div class="clases" id="clases" role="group" aria-label="Categorías"></div><div id="lista"></div></div>`;
  $('q').oninput = e => { filtro.q = e.target.value; pintarLista() };
  $('rapidas').onclick = e => { filtro.rapidas = !filtro.rapidas; e.target.setAttribute('aria-pressed', filtro.rapidas); pintarLista() };
  $('clases').onclick = e => { const b = e.target.closest('button'); if (!b) return; filtro.cat = b.dataset.c; pintarLista(); [...$('clases').children].find(x => x.dataset.c === filtro.cat)?.focus() };
  $('lista').onclick = async e => {
    const b = e.target.closest('.fav'); if (!b) return;
    const r = receta(b.dataset.id);
    try { await guardar({ ...r, fav: !r.fav }); pintarLista(); document.querySelector(`.fav[data-id="${CSS.escape(r.id)}"]`)?.focus() } catch (x) { fallo(x) }
  };
  pintarLista();
}
function ordenClases() {
  const propias = [...new Set(recetas.map(clase))].filter(c => c !== SIN_CLASE && !CATEGORIAS.includes(c)).sort((a, b) => a.localeCompare(b, 'es'));
  return [...CATEGORIAS, ...propias, SIN_CLASE];
}
function pintarLista() {
  const palabras = normal(filtro.q).split(/\s+/).filter(Boolean);
  const pasan = recetas.filter(r => { const t = normal([r.title, clase(r), ...r.ingredients].join(' ')); return palabras.every(p => t.includes(p)) && (!filtro.rapidas || r.time && r.time <= 30) });
  const usadas = ordenClases().filter(c => recetas.some(r => clase(r) === c));
  if (filtro.cat && filtro.cat !== '*' && !usadas.includes(filtro.cat)) filtro.cat = '';
  $('clases').innerHTML = [['', 'Todas', pasan.length], ['*', 'Favoritas', pasan.filter(r => r.fav).length], ...usadas.map(c => [c, c, pasan.filter(r => clase(r) === c).length])]
    .map(([v, n, k]) => `<button data-c="${esc(v)}" aria-pressed="${v === filtro.cat}"><span>${esc(n)}</span><span>${k}</span></button>`).join('');
  const l = pasan.filter(r => !filtro.cat || (filtro.cat === '*' ? r.fav : clase(r) === filtro.cat)).sort((a, b) => a.title.localeCompare(b.title, 'es'));
  $('lista').innerHTML = usadas.filter(c => l.some(r => clase(r) === c)).map(c => `<section class="grupo"><h2>${esc(c)}</h2>${l.filter(r => clase(r) === c).map(r =>
    `<div class="receta"><a href="#/receta/${esc(r.id)}"><b>${esc(r.title)}</b><span class="suave">${tiempo(r.time)}</span></a><button class="fav" data-id="${esc(r.id)}" aria-pressed="${!!r.fav}" aria-label="Favorita: ${esc(r.title)}">${r.fav ? '★' : '☆'}</button></div>`).join('')}</section>`).join('')
    || `<p class="suave">${filtro.cat === '*' && !palabras.length && !filtro.rapidas ? 'Toca la estrella de una receta para tenerla aquí.' : 'Ninguna receta coincide. Prueba con otra palabra o quita algún filtro.'}</p>`;
}

// ---------- Receta ----------
function verReceta(id) {
  const r = receta(id);
  if (!r) return vista.innerHTML = cargado ? '<p>Esta receta ya no existe. <a href="#/">Ver todas</a></p>' : '<p class="suave">Cargando la receta…</p>';
  const m = marcados.get(id) || marcados.set(id, new Set()).get(id), u = seguro(r.url), sub = t => t.endsWith(':') && t.length < 80;
  vista.innerHTML = `<article class="ficha"><p><a href="#/">Todas las recetas</a></p><h1>${esc(r.title)}</h1>
    <p>${[clase(r), tiempo(r.time), r.servings].filter(Boolean).map(esc).join(' · ')}</p>${u ? `<p class="suave">Copiada de <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(sitio(u))}</a></p>` : ''}
    <div class="cuerpo"><section class="ingredientes"><h2>Ingredientes</h2><ul>${r.ingredients.map((t, i) => sub(t) ? `<li class="sub">${esc(t)}</li>` : `<li><label><input type="checkbox" data-i="${i}" ${m.has(i) ? 'checked' : ''}><span>${esc(t)}</span></label></li>`).join('')}</ul></section>
    <section><h2>Preparación</h2><ol class="pasos">${r.steps.map(t => `<li${sub(t) ? ' class="sub"' : ''}><span>${esc(t)}</span></li>`).join('')}</ol></section></div>
    ${r.notes ? `<h2 style="margin-bottom:8px">Notas</h2><p class="notas">${esc(r.notes)}</p>` : ''}
    <div class="fila"><button id="fav" aria-pressed="${!!r.fav}">${r.fav ? '★ Favorita' : '☆ Marcar como favorita'}</button><a class="boton" href="#/editar/${esc(id)}">Editar</a><button class="enlace" id="borrar">Eliminar</button></div></article>`;
  vista.querySelector('.ingredientes').onchange = e => { const i = +e.target.dataset.i; e.target.checked ? m.add(i) : m.delete(i) };
  $('fav').onclick = async () => { try { await guardar({ ...r, fav: !r.fav }); verReceta(id); $('fav').focus() } catch (x) { fallo(x) } };
  $('borrar').onclick = async e => {
    const b = e.target; if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Pulsa otra vez para eliminar'; return }
    try { await borrar(id); aviso('Receta eliminada'); location.hash = '#/' } catch (x) { fallo(x) }
  };
}

// ---------- Añadir ----------
const cajaPegar = () => `<form id="pegar"><label for="origen">Pega el link o el texto de la receta<textarea id="origen" required placeholder="https://…"></textarea><small>Se copian solo el nombre, los ingredientes y los pasos. Podrás revisarlo antes de guardar.</small></label>
  <div class="fila"><button class="principal" id="seguir">Continuar</button><a href="#/escribir">Prefiero escribirla yo</a></div></form><div id="estado" role="status"></div>`;
function activarPegar() {
  let url = '';
  const estado = t => $('estado').innerHTML = t ? `<p class="mensaje">${t}</p>` : '';
  $('pegar').onsubmit = async e => {
    e.preventDefault();
    const t = $('origen').value.trim(), solo = t.match(/https?:\/\/\S+/i)?.[0], esLink = solo ? t.length - solo.length < 120 && !t.includes('\n') : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t);
    if (!t) return;
    if (!esLink) return revisar({ ...deTexto(t), url });
    url = seguro(solo || 'https://' + t);
    if (!url) return estado('Ese link no parece correcto. Cópialo otra vez desde la barra del navegador.');
    const ya = recetas.find(r => r.url === url);
    if (ya) return estado(`Ya tienes esta receta guardada: <a href="#/receta/${esc(ya.id)}">${esc(ya.title)}</a>`);
    const falla = m => { estado(m); const o = $('origen'); o.value = ''; o.placeholder = 'Pega aquí el texto de la receta'; o.focus() };
    if (/(^|\.)(instagram|tiktok|facebook|youtube|youtu|pinterest|x|twitter)\.\w+$/.test(new URL(url).hostname))
      return falla('Las redes sociales no dejan copiar desde el link. Copia la descripción de la publicación y pégala aquí: la ordeno yo y guardo el link.');
    const b = $('seguir'), caja = $('pegar'); b.disabled = $('origen').readOnly = true; estado('Copiando la receta… Puede tardar unos segundos.');
    const r = await deLink(url);
    if (!caja.isConnected) return; // ya está en otra pantalla
    b.disabled = $('origen').readOnly = false;
    if (r) return revisar({ ...r, url });
    falla(`No he podido copiar la receta de <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">esta página</a>. Ábrela, copia el texto y pégalo aquí: lo separo en ingredientes y pasos.`);
  };
}
function revisar(r) { borrador = r; location.hash = '#/escribir' }

function verFormulario(id) {
  if (id && !receta(id)) return vista.innerHTML = cargado ? '<p>Esta receta ya no existe. <a href="#/">Ver todas</a></p>' : '<p class="suave">Cargando la receta…</p>';
  const importada = !id && borrador, r = { title: '', cat: '', servings: '', time: 0, ingredients: [], steps: [], notes: '', url: '', ...(id ? receta(id) : borrador) };
  borrador = null; montado = location.hash;
  const falta = importada && [!r.ingredients.length && 'los ingredientes', !r.steps.length && 'los pasos'].filter(Boolean).join(' y ');
  const cats = ordenClases().filter(c => c !== SIN_CLASE);
  vista.innerHTML = `<div class="hoja"><h1>${id ? 'Editar receta' : importada ? 'Revisa y guarda' : 'Escribe tu receta'}</h1>
    ${falta ? `<p class="mensaje">No he encontrado ${falta}. Complétalo antes de guardar.</p>` : ''}
    <form id="form"><label>Nombre<input name="title" required maxlength="160" value="${esc(r.title)}"></label>
    <div class="tres"><label>Categoría<select name="cat"><option value="">${SIN_CLASE}</option>${cats.map(c => `<option ${c === r.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="+">Crear categoría…</option></select></label>
    <label>Minutos<input name="time" type="number" inputmode="numeric" min="0" max="99999" value="${r.time || ''}"></label><label>Raciones<input name="servings" maxlength="60" value="${esc(r.servings)}"></label></div>
    <label id="nueva" hidden>Nombre de la nueva categoría<input name="nuevacat" maxlength="40"></label>
    <label>Ingredientes<textarea name="ingredients" required rows="6">${esc(r.ingredients.join('\n'))}</textarea><small>Uno en cada línea.</small></label>
    <label>Preparación<textarea name="steps" rows="7">${esc(r.steps.join('\n'))}</textarea><small>Un paso en cada línea. Se numeran solos.</small></label>
    <label>Notas<textarea name="notes" rows="2" style="min-height:80px">${esc(r.notes)}</textarea></label>
    <label>Link de origen<input name="url" type="url" value="${esc(r.url)}"></label>
    <div class="fila"><button class="principal">Guardar receta</button><a href="#/${id ? 'receta/' + esc(id) : ''}">Cancelar</a></div></form></div>`;
  const f = $('form').elements; let tocada = !!r.cat;
  f.cat.onchange = () => { tocada = true; $('nueva').hidden = f.cat.value !== '+'; f.nuevacat.required = f.cat.value === '+'; if (f.cat.value === '+') f.nuevacat.focus() };
  f.title.onchange = () => { if (!tocada) f.cat.value = clasificar(f.title.value) };
  $('form').onsubmit = async e => {
    e.preventDefault();
    let cat = f.cat.value;
    if (cat === '+') { const n = f.nuevacat.value.trim(); cat = cats.find(c => normal(c) === normal(n)) || n }
    if (cat === SIN_CLASE) cat = '';
    const x = { id: id || uid(), title: f.title.value.trim(), cat, time: Math.max(0, Math.round(+f.time.value || 0)), servings: f.servings.value.trim(), ingredients: aLineas(f.ingredients.value), steps: aLineas(f.steps.value),
      notes: f.notes.value.trim(), url: seguro(f.url.value), fav: !!(id && receta(id)?.fav), at: r.at || new Date().toISOString() };
    const b = $('form').querySelector('.principal'); b.disabled = true;
    try { await guardar(x); marcados.delete(x.id); aviso('Receta guardada'); location.replace('#/receta/' + x.id) } catch (y) { b.disabled = false; fallo(y) }
  };
}

// ---------- Navegación ----------
function ruta(nueva) {
  const [, p, id] = location.hash.split('/');
  // Los datos que llegan de la nube no deben borrar lo que se está escribiendo
  if (!nueva && ($('pegar') && $('origen').value || montado && montado === location.hash)) return;
  montado = '';
  if (p === 'receta') verReceta(id);
  else if (p === 'nueva') { vista.innerHTML = `<div class="hoja"><h1>Añadir receta</h1>${cajaPegar()}</div>`; activarPegar() }
  else if (p === 'escribir') verFormulario();
  else if (p === 'editar') verFormulario(id);
  else if (!nueva && $('lista') && recetas.length) pintarLista();
  else verIndice();
  document.title = (p === 'receta' && receta(id)?.title + ' · ' || '') + 'Mis recetas';
  if (nueva) { scrollTo(0, 0); vista.focus({ preventScroll: true }) }
}
addEventListener('hashchange', () => ruta(true));

// ---------- Cuenta (el mismo Firebase y las mismas reglas que la app de lectura) ----------
const FB = { apiKey: 'AIzaSyADP-yJh_5_neFWsuk6T-MTDAgVE8GqwtY', authDomain: 'habito-de-lectura-213.firebaseapp.com', projectId: 'habito-de-lectura-213', storageBucket: 'habito-de-lectura-213.firebasestorage.app', messagingSenderId: '77773906583', appId: '1:77773906583:web:14ae1cf681746a9efdffd2' };
const CDN = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
function enNavegador() { recetas = LS.get('recetas.data') || []; cargado = true; ruta() }
function pendientes() {
  const n = (LS.get('recetas.data') || []).length;
  $('cuenta').hidden = $('pasar').hidden = !n;
  $('cuenta-texto').textContent = n === 1 ? 'Hay 1 receta en este navegador que no está en tu cuenta.' : `Hay ${n} recetas en este navegador que no están en tu cuenta.`;
}
async function conectar() {
  let U, D, auth, db;
  try {
    let A; [A, U, D] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(CDN + m + '.js')));
    const app = A.initializeApp(FB); auth = U.getAuth(app);
    db = D.initializeFirestore(app, { localCache: D.persistentLocalCache({ tabManager: D.persistentMultipleTabManager() }) });
  } catch {
    if (!LS.get('lectura.sesion')) return enNavegador();
    $('cuenta').hidden = false; $('cuenta-texto').textContent = 'No hay conexión con tu cuenta. Vuelve a abrir la página cuando tengas internet.'; return;
  }
  // Sin conexión, Firestore guarda en el dispositivo y confirma más tarde: no bloquear el formulario
  const pronto = p => { let tarde = false; p.catch(e => { if (tarde) fallo(e) }); return Promise.race([p, new Promise(r => setTimeout(() => { tarde = true; r() }, 2000))]) };
  let quien;
  U.onAuthStateChanged(auth, u => {
    if (quien && quien !== u?.uid) return location.reload();
    quien = u?.uid || null; try { LS.set('lectura.sesion', !!u) } catch { }
    $('salir').hidden = !u; $('entrar').hidden = !!u; $('cuenta').hidden = !!u;
    if (!u) { $('cuenta-texto').textContent = 'Entra para guardar tus recetas en tu cuenta y verlas en todos tus dispositivos.'; return enNavegador() }
    $('quien').textContent = `Guardadas en la cuenta ${u.email || 'de Google'}.`;
    const col = D.collection(db, 'users', u.uid, 'recetas');
    recetas = []; cargado = false;
    nube = { guardar: (id, x) => pronto(D.setDoc(D.doc(col, id), JSON.parse(JSON.stringify(x)))), borrar: id => pronto(D.deleteDoc(D.doc(col, id))) };
    ruta();
    D.onSnapshot(col, { includeMetadataChanges: true }, s => {
      if (!cargado && s.empty && s.metadata.fromCache) return; // todavía no ha contestado el servidor
      recetas = s.docs.map(d => ({ title: '', ingredients: [], steps: [], ...d.data(), id: d.id })); cargado = true; ruta(); pendientes();
    }, () => { $('cuenta').hidden = false; $('cuenta-texto').textContent = 'No se pudieron cargar tus recetas. Recarga la página.' });
  });
  $('entrar').onclick = async () => {
    try { const g = new U.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); await U.signInWithPopup(auth, g) }
    catch (e) { if (!/popup-closed|cancelled-popup/.test(e?.code)) aviso(e?.code === 'auth/popup-blocked' ? 'El navegador ha bloqueado la ventana de Google. Permítela y vuelve a probar.' : 'No se pudo entrar. Vuelve a intentarlo.') }
  };
  $('salir').onclick = () => U.signOut(auth).catch(() => aviso('No se pudo cerrar la sesión.'));
  $('pasar').onclick = async e => {
    e.target.disabled = true;
    try { for (const r of LS.get('recetas.data') || []) if (!receta(r.id)) await guardar(r); localStorage.removeItem('recetas.data'); pendientes(); aviso('Recetas pasadas a tu cuenta') } catch (x) { fallo(x) }
    e.target.disabled = false;
  };
}
ruta(); conectar();
