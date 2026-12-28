// Convierte un link o un texto pegado en una receta: solo la parte escrita, sin fotos ni anuncios.

export const CATEGORIAS = ['Desayunos y meriendas', 'Entrantes y tapas', 'Ensaladas y verduras', 'Sopas y cremas', 'Arroces y pasta', 'Legumbres y guisos', 'Carnes', 'Pescados y mariscos', 'Panes y masas', 'Salsas', 'Postres y dulces', 'Bebidas'];
export const SIN_CLASE = 'Sin clasificar';

export const normal = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// ---------- Clasificación ----------
// Decide la palabra que aparece antes: «arroz con pollo» es un arroz y «pollo con arroz», una carne.
const PISTAS = [
  ['Postres y dulces', 'crema (catalana|pastelera)|arroz con leche|tarta|bizcocho|galletas?|flan|natillas|brownies?|cookies?|helado|mousse|cheesecake|pastel de (chocolate|manzana|zanahoria)|magdalenas?|cupcakes?|torrijas?|rosquillas?|tiramisu|pudin|postres?|dulces?|turron|trufas|leche frita|roscon|bunuelos|sorbete|coulant|mermelada|cakes?|desserts?|compota|carrot'],
  ['Desayunos y meriendas', 'desayunos?|meriendas?|tortitas|pancakes?|granola|porridge|gachas|gofres?|crepes?|tostadas?|muesli|breakfast|muffins?|churros'],
  ['Bebidas', 'batidos?|smoothies?|zumos?|cocteles?|coctel|limonada|sangria|bebidas?|horchata|chocolate a la taza|infusion|licor|mojito|te helado|drinks?'],
  ['Salsas', 'salsas?|mayonesa|alioli|pesto|vinagreta|mojo|bechamel|chimichurri|ketchup|sofrito|guacamole|sauces?|dips?'],
  ['Sopas y cremas', 'sopas?|cremas? de|vichyssoise|gazpacho|salmorejo|caldos?|pure|consome|ajoblanco|ramen|soups?'],
  ['Ensaladas y verduras', 'ensaladas?|ensaladilla|verduras?|berenjenas?|calabacin(es)?|pisto|menestra|espinacas|brocoli|coliflor|alcachofas?|esparragos|parrillada de verduras|setas|champinones|judias verdes|acelgas|pimientos|patatas|boniato|tabule|salads?|escalivada'],
  ['Arroces y pasta', 'arroz|arroces|paella|risotto|pasta|espaguetis?|spaghetti|macarrones|lasana|fideos|fideua|canelones|raviolis?|tallarines|noquis|noodles|cuscus|quinoa|carbonara|rice'],
  ['Legumbres y guisos', 'lentejas|garbanzos|alubias|judias|fabada|cocido|potaje|legumbres|guisos?|estofados?|chili|marmitako|frijoles|habas|curry|callos|puchero'],
  ['Pescados y mariscos', 'pescados?|salmon|merluza|bacalao|atun|bonito|lubina|dorada|sardinas|boquerones|gambas|langostinos|mejillones|almejas|calamares|chipirones|pulpo|sepia|mariscos?|trucha|rape|anchoas|ceviche|fish|seafood'],
  ['Carnes', 'carnes?|pollo|ternera|cerdo|cordero|pavo|conejo|solomillo|lomo|costillas|albondigas|hamburguesas?|carrilleras|chuletas|pechugas?|filetes?|escalopes?|secreto|pato|chicken|beef|pork|rabo de toro|entrecot|muslos'],
  ['Panes y masas', 'pan(es)?|pizzas?|focaccia|masas?|empanadas?|bollos|brioche|coca|hojaldre|bread|quiche|naan|bagels?'],
  ['Entrantes y tapas', 'entrantes?|tapas?|aperitivos?|croquetas|tortilla|huevos|hummus|empanadillas|montaditos|canapes|pate|pinchos?|bocadillos?|sandwich(es)?|tacos|fajitas|burritos?|quesadillas|nachos|appetizers?|rollitos'],
].map(([c, r]) => [c, new RegExp('\\b(' + r + ')\\b')]);

export function clasificar(titulo, pistas = '') {
  for (const t of [titulo, pistas].map(normal)) {
    let mejor = null, pos = Infinity;
    for (const [c, r] of PISTAS) { const i = t.search(r); if (i >= 0 && i < pos) { mejor = c; pos = i } }
    if (mejor) return mejor;
  }
  return '';
}

// ---------- Limpieza ----------
const BLOQUE = 'p,br,li,ul,ol,div,h1,h2,h3,h4,h5,h6,tr,section,article,main,dt,dd,label,blockquote';
function textoDe(nodo) {
  const doc = nodo.ownerDocument, n = nodo.cloneNode(true);
  n.querySelectorAll('script,style,noscript,template,nav,footer,aside,form,iframe,figure,button,svg,select').forEach(x => x.remove());
  const w = doc.createTreeWalker(n, 4);
  while (w.nextNode()) w.currentNode.data = w.currentNode.data.replace(/\s+/g, ' ');
  n.querySelectorAll(BLOQUE).forEach(x => { x.before('\n'); x.after('\n') });
  return n.textContent;
}
function limpio(v) {
  let t = String(v ?? '');
  for (let i = 0; i < 2 && /<\w|&#?\w+;/.test(t); i++) t = textoDe(new DOMParser().parseFromString(t.replace(/\r?\n/g, '<br>'), 'text/html').body);
  return t.replace(/[^\S\n]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim();
}
const una = v => limpio(v).replace(/\n/g, ' ');
const lineas = v => limpio(v).split('\n').map(x => x.trim()).filter(Boolean);
const lista = v => v == null ? [] : Array.isArray(v) ? v : [v];
const sinVineta = t => t.replace(/^[\s•·▪◦‣▢□☐✓✔*–—-]+/, '').trim();
const sinNumero = t => sinVineta(t).replace(/^(paso\s*)?\d{1,2}\s*[.):ºª-]+\s*(?=\D)/i, '').replace(/^paso\s+\d+\s*/i, '').trim();

export function minutos(v) {
  const t = String(v ?? '').trim();
  let m = t.match(/^P(?:(\d+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?(?:[\d.]+S)?)?$/i);
  if (m) return Math.round((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0));
  const h = t.match(/([\d.,]+)\s*h/i), n = t.match(/(\d+)\s*(?:m|')/i);
  return Math.round((h ? parseFloat(h[1].replace(',', '.')) * 60 : 0) + (n ? +n[1] : 0));
}

// ---------- Datos de receta que incluyen casi todas las webs de cocina (schema.org) ----------
function buscarReceta(x, prof = 0) {
  if (!x || typeof x !== 'object' || prof > 8) return null;
  if (Array.isArray(x)) { for (const y of x) { const r = buscarReceta(y, prof + 1); if (r) return r } return null }
  if (lista(x['@type']).some(t => /(^|\/)Recipe$/.test(t))) return x;
  return buscarReceta(Object.values(x).filter(y => y && typeof y === 'object'), prof + 1);
}
function pasosDe(v) {
  return lista(v).flatMap(s => {
    if (!s) return [];
    if (typeof s !== 'object') return lineas(s).flatMap(t => t.split(/\s+(?=\d{1,2}[.)]\s+[A-ZÁÉÍÓÚÑ¡¿])/)).map(sinNumero).filter(Boolean);
    if (s.itemListElement) {
      const dentro = pasosDe(s.itemListElement), n = una(s.name);
      return n && /section/i.test(s['@type']) ? [n.replace(/:?$/, ':'), ...dentro] : dentro;
    }
    return pasosDe(s.text || s.name || s.description || '');
  });
}
function deDatos(d) {
  const r = una(lista(d.recipeYield).sort((a, b) => String(b).length - String(a).length)[0]);
  const pistas = [d.recipeCategory, d.keywords].flatMap(lista).map(una).join(' ');
  const title = una(d.name);
  return {
    title, servings: r,
    time: minutos(d.totalTime) || minutos(d.prepTime) + minutos(d.cookTime),
    ingredients: lista(d.recipeIngredient || d.ingredients).flatMap(lineas).map(sinVineta).filter(Boolean),
    steps: pasosDe(d.recipeInstructions), cat: clasificar(title, pistas),
  };
}

// ---------- Texto corriente ----------
const ES_ING = /^(los |lista de )?(ingredientes?|ingredients)\b.{0,50}$/i;
const ES_PASOS = /^(((modo|forma|método|metodo) de )?(preparaci[oó]n|elaboraci[oó]n)|instrucciones|procedimiento|pasos|paso a paso|c[oó]mo (se )?(hacer|preparar|hace|prepara|elaborar)|instructions|directions|method)\b.{0,70}$/i;
const ES_FIN = /^(comentarios?|deja (un|tu)|informaci[oó]n nutricional|valor(es)? nutricional|valoraci[oó]n|comparte|compartir|recetas? (relacionadas?|similares)|tambi[eé]n te|te puede|etiquetas|otras recetas|suscr[ií]bete|newsletter|m[aá]s recetas|nutrition|comments|related)/i;
const ES_NOTAS = /^(notas?|consejos?|trucos?|tips?|sugerencias?|notes)\b.{0,30}$/i;
const CANTIDAD = /^(\d|[½¼¾⅓⅔]|un[ao]?s?\s|medi[ao]\s|sal\b|pimienta\b|aceite\b|una pizca)/i;

export function deTexto(texto, titulo = '') {
  const L = String(texto).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|__/g, '')
    .replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').split('\n').map(t => t.trim().replace(/^#+\s*/, ''))
    // «Ingredientes: huevos, harina» en una sola línea
    .flatMap(t => { const m = t.match(/^(ingredientes|preparaci[oó]n|elaboraci[oó]n|instrucciones)\s*:\s*(\S.*)$/i); return !m ? [t] : [m[1], ...(/^ing/i.test(m[1]) ? m[2].split(/,\s+|;\s*/) : [m[2]])] })
    .filter(t => sinVineta(t));
  const cab = t => sinVineta(t).replace(/^[^\p{L}\d]+/u, '');
  let mejor = null;
  L.forEach((t, i) => {
    if (!ES_ING.test(cab(t))) return;
    const j = L.findIndex((x, k) => k > i + 1 && k < i + 70 && ES_PASOS.test(cab(x)));
    if (j < 0) return;
    const ing = L.slice(i + 1, j), nota = ing.filter(x => CANTIDAD.test(sinVineta(x))).length + 1 / ing.length;
    if (!mejor || nota > mejor.nota) mejor = { i, j, nota };
  });
  const receta = (title, ing, pasos, notes, resto) => {
    title = una(title).slice(0, 160);
    const r = resto.match(/(?:para|raciones|porciones|comensales|personas)\s*:?\s*(\d+)(?:\s*(?:personas|raciones|porciones|comensales))?|(\d+)\s*(?:personas|raciones|porciones|comensales)/i);
    const t = resto.match(/tiempo[^\n\d]{0,30}\n?\s*(\d[^\n]{0,20})/i);
    return { title, servings: r ? (r[1] || r[2]) + ' raciones' : '', time: t ? minutos(t[1]) : 0, ingredients: ing.map(sinVineta).filter(Boolean),
      steps: pasos.map(sinNumero).filter(x => x && !/^\d+$/.test(x)), notes: notes.join('\n'), cat: clasificar(title) };
  };
  if (mejor) {
    const { i, j } = mejor, tras = L.slice(j + 1);
    let fin = tras.findIndex(t => ES_FIN.test(cab(t))); if (fin < 0) fin = tras.length;
    const n = tras.slice(0, fin).findIndex(t => ES_NOTAS.test(cab(t)));
    return receta(titulo || (i ? L[0] : ''), L.slice(i + 1, j), tras.slice(0, Math.min(n < 0 ? fin : n, 60)), n < 0 ? [] : tras.slice(n + 1, Math.min(fin, n + 12)), L.slice(0, j).join('\n'));
  }
  // Sin apartados: las líneas cortas con cantidades son ingredientes y el resto, pasos
  const cuerpo = titulo ? L : L.slice(1), numerada = t => /^\d{1,2}\s*[.)º]\s*\S/.test(t);
  const esIng = t => !numerada(t) && t.length < 70 && CANTIDAD.test(sinVineta(t));
  return receta(titulo || L[0] || '', cuerpo.filter(esIng), cuerpo.filter(t => !esIng(t) && !ES_ING.test(cab(t)) && !ES_PASOS.test(cab(t))), [], L.join('\n'));
}

// ---------- Página web ----------
const completa = r => r && r.ingredients.length > 0 && r.steps.length > 0;

export function deHTML(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let parcial = null;
  for (const s of doc.querySelectorAll('script[type*="ld+json"]')) {
    let d; const t = s.textContent.trim().replace(/^<!--|-->$/g, '');
    try { d = JSON.parse(t) } catch { try { d = JSON.parse(t.replace(/[\u0000-\u001f]+/g, ' ')) } catch { continue } }
    const x = buscarReceta(d), r = x && deDatos(x);
    if (completa(r)) return r;
    parcial ||= r;
  }
  const m = doc.querySelector('[itemtype*="schema.org/Recipe"]');
  if (m) {
    const p = n => [...m.querySelectorAll(`[itemprop~="${n}"]`)], v = n => { const e = p(n)[0]; return e ? e.getAttribute('content') || e.getAttribute('datetime') || textoDe(e) : '' };
    const r = deDatos({ name: v('name'), recipeYield: v('recipeYield'), totalTime: v('totalTime'), prepTime: v('prepTime'), cookTime: v('cookTime'), recipeCategory: v('recipeCategory'),
      recipeIngredient: [...p('recipeIngredient'), ...p('ingredients')].map(e => una(textoDe(e))), recipeInstructions: p('recipeInstructions').map(textoDe) });
    if (completa(r)) return r;
    parcial ||= r;
  }
  const h1 = una(doc.querySelector('h1')?.textContent || doc.title);
  const r = doc.body ? deTexto(textoDe(doc.body), parcial?.title || h1) : null;
  // Sin apartados reconocibles, una página entera no es una receta
  if (completa(r) && [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6,p,strong,b,div,span')].some(e => e.textContent.length < 80 && ES_ING.test(e.textContent.trim())))
    return parcial?.ingredients.length ? { ...parcial, steps: r.steps } : r;
  return parcial?.ingredients.length ? parcial : null;
}

async function leer(res) {
  const b = await res.arrayBuffer(), ini = new TextDecoder('latin1').decode(b.slice(0, 3000));
  const c = (res.headers.get('content-type') || '').match(/charset=([\w-]+)/i)?.[1] || ini.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] || 'utf-8';
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b) } catch { }
  try { return new TextDecoder(c).decode(b) } catch { return new TextDecoder().decode(b) }
}

// Un navegador no puede leer otra web directamente: hacen falta servicios públicos que la descargan.
// Se prueban varios porque son gratuitos y cualquiera puede fallar.
const LECTORES = [
  u => fetchHTML('https://api.codetabs.com/v1/proxy/?quest=' + encodeURIComponent(u)),
  u => fetchHTML('https://api.allorigins.win/raw?url=' + encodeURIComponent(u)),
  u => fetchHTML('https://r.jina.ai/' + u, { 'X-Return-Format': 'html' }),
];
let control;
const fetchHTML = async (u, headers) => { const r = await fetch(u, { headers, signal: control.signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw Error(r.status); return leer(r) };

export async function deLink(url) {
  const mio = control = new AbortController(), tope = setTimeout(() => mio.abort(), 25000);
  let parcial = null;
  try {
    return await Promise.any(LECTORES.map(async (l, i) => {
      if (i) await new Promise(r => setTimeout(r, i * 3000));
      if (mio.signal.aborted) throw Error('cancelado');
      const r = deHTML(await l(url));
      if (completa(r)) return r;
      if (r) parcial = r;
      throw Error('sin receta');
    }));
  } catch { return parcial }
  finally { clearTimeout(tope); mio.abort() }
}
