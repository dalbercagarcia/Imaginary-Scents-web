// Imaginary Scents — Buscador: botón "borrar todo" + sugerencias al escribir.
// Sugiere nombres de perfumes y marcas cuyo inicio (o el de alguna palabra) coincide.

const SUG_MAX = 6;
let sugActivo = -1;

// Texto "compacto": sin tildes, mayúsculas, apóstrofes, comillas, guiones, espacios ni signos; "&" = "and"
function sugCompacto(t) {
  return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
}

// Busca dónde el texto EMPIEZA (o alguna de sus palabras empieza) con lo escrito.
// Devuelve [inicio, fin] en el texto original, o null. Ignora signos al comparar.
function sugBuscarSpan(texto, qCompacto) {
  if (!qCompacto) return null;
  const inicios = [0];
  for (let i = 1; i < texto.length; i++) if (/[\s\-]/.test(texto[i - 1]) && !/[\s\-]/.test(texto[i])) inicios.push(i);
  for (const s of inicios) {
    let acc = '';
    for (let i = s; i < texto.length; i++) {
      acc += sugCompacto(texto[i]);
      const n = Math.min(acc.length, qCompacto.length);
      if (acc.slice(0, n) !== qCompacto.slice(0, n)) break;
      if (acc.length >= qCompacto.length) return [s, i + 1];
    }
  }
  return null;
}

function sugCalcular(textoCrudo) {
  const qc = sugCompacto(textoCrudo);
  if (!qc) return [];
  const empiezaTodo = (t) => { const s = sugBuscarSpan(t, qc); return s && s[0] === 0 ? 1 : 0; };
  const marcas = [...new Set(PRODUCTS.map((p) => p.marca))]
    .filter((m) => sugBuscarSpan(m, qc))
    .sort((a, b) => empiezaTodo(b) - empiezaTodo(a) || a.localeCompare(b, 'es'))
    .slice(0, 2)
    .map((m) => ({ tipo: 'marca', texto: m, extra: 'Marca', span: sugBuscarSpan(m, qc) }));
  const perfumes = PRODUCTS
    .map((p) => {
      let span = sugBuscarSpan(p.nombre, qc);
      let ok = !!span;
      // también por "marca + nombre" (ej. "guerlain vetiver")
      if (!ok) ok = !!sugBuscarSpan(p.marca + ' ' + p.nombre, qc);
      return ok ? { p, span } : null;
    })
    .filter(Boolean)
    .sort((a, b) => empiezaTodo(b.p.nombre) - empiezaTodo(a.p.nombre) || Number(!!b.span) - Number(!!a.span) || a.p.nombre.localeCompare(b.p.nombre, 'es'))
    .map(({ p, span }) => ({ tipo: 'perfume', texto: p.nombre, extra: p.marca, span }));
  return [...marcas, ...perfumes].slice(0, SUG_MAX);
}

function sugResaltar(item) {
  const f = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (!item.span) return f(item.texto);
  const [a, z] = item.span;
  return f(item.texto.slice(0, a)) + '<mark>' + f(item.texto.slice(a, z)) + '</mark>' + f(item.texto.slice(z));
}

function initBuscadorExtra() {
  const input = document.getElementById('buscador');
  const wrap = input && input.closest('.site-header__search-wrap');
  if (!input || !wrap) return;

  // Botón de borrar todo (también en celular)
  const limpiar = document.createElement('button');
  limpiar.type = 'button';
  limpiar.className = 'buscador-limpiar';
  limpiar.setAttribute('aria-label', 'Borrar búsqueda');
  limpiar.innerHTML = '&times;';
  limpiar.hidden = true;
  wrap.appendChild(limpiar);

  // Lista de sugerencias
  const lista = document.createElement('ul');
  lista.className = 'buscador-sugerencias';
  lista.id = 'buscador-sugerencias';
  lista.setAttribute('role', 'listbox');
  lista.hidden = true;
  wrap.appendChild(lista);
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('aria-controls', 'buscador-sugerencias');

  function cerrar() { lista.hidden = true; sugActivo = -1; }

  function pintar() {
    const items = sugCalcular(input.value);
    if (!items.length) return cerrar();
    lista.innerHTML = items.map((s, i) => `
      <li role="option" class="buscador-sug ${s.tipo === 'marca' ? 'buscador-sug--marca' : ''}" data-texto="${s.texto.replace(/"/g, '&quot;')}" data-i="${i}">
        <span class="buscador-sug__texto">${sugResaltar(s)}</span>
        <span class="buscador-sug__extra">${s.extra}</span>
      </li>`).join('');
    sugActivo = -1;
    lista.hidden = false;
  }

  function aplicar(texto) {
    input.value = texto;
    busquedaActual = texto;
    aplicarFiltros();
    cerrar();
    limpiar.hidden = false;
    input.blur();
    document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth' });
  }

  function resaltarActivo() {
    [...lista.children].forEach((li, i) => li.classList.toggle('is-active', i === sugActivo));
  }

  input.addEventListener('input', () => { limpiar.hidden = input.value === ''; pintar(); });
  input.addEventListener('focus', () => { if (input.value.trim()) pintar(); });
  input.addEventListener('keydown', (e) => {
    if (lista.hidden) return;
    const n = lista.children.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); sugActivo = (sugActivo + 1) % n; resaltarActivo(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sugActivo = (sugActivo - 1 + n) % n; resaltarActivo(); }
    else if (e.key === 'Enter' && sugActivo >= 0) { e.preventDefault(); aplicar(lista.children[sugActivo].dataset.texto); }
    else if (e.key === 'Escape') cerrar();
  });

  // pointerdown evita que el input pierda el foco antes del clic
  lista.addEventListener('pointerdown', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    e.preventDefault();
    aplicar(li.dataset.texto);
  });

  limpiar.addEventListener('click', () => {
    input.value = '';
    busquedaActual = '';
    aplicarFiltros();
    limpiar.hidden = true;
    cerrar();
    input.focus();
  });

  document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) cerrar(); });

  // Si el texto se cambia desde fuera (menú Marcas, "limpiar filtros"), sincroniza el botón
  setInterval(() => { limpiar.hidden = input.value === ''; }, 400);
}

document.addEventListener('DOMContentLoaded', initBuscadorExtra);
