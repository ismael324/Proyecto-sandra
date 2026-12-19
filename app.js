// Catálogo (AJAX), detalles, contacto y carrito
const $ = s => document.querySelector(s);
const pesos = n => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
let productos = [];

function pintar() {
  const q = $('#buscar').value.trim().toLowerCase(), cat = $('#categoria').value;
  $('#productos').innerHTML = productos
    .filter(p => (!cat || p.categoria === cat) && p.nombre.toLowerCase().includes(q))
    .map(p => `<article data-c="${p.categoria}"><div class="icono" data-foto="${p.id}">${p.icono}</div><small>${p.categoria}</small>
      <h3>${p.nombre}</h3><strong>${pesos(p.precio)}</strong>
      <button class="boton" data-agregar="${p.id}">Agregar al carrito</button>
      <button class="boton claro" data-ver="${p.id}">Ver detalles</button></article>`)
    .join('') || '<p>No hay productos con esa búsqueda.</p>';
  ponerFotos();
}

async function pintarCarrito() {
  const items = await db('carrito', 'getAll');
  $('#contador').textContent = items.reduce((t, i) => t + i.cantidad, 0);
  if (!$('#lista')) return;
  const total = items.reduce((t, i) => t + i.cantidad * i.precio, 0);
  $('#lista').innerHTML = items.length ? items.map(i => `
    <div class="fila"><span>${i.icono} ${i.nombre} (${pesos(i.precio)})</span>
      <span><button class="boton claro" data-id="${i.id}" data-paso="-1" aria-label="Restar">−</button>
      <b>${i.cantidad}</b>
      <button class="boton claro" data-id="${i.id}" data-paso="1" aria-label="Sumar">+</button></span>
      <strong>${pesos(i.precio * i.cantidad)}</strong>
      <button class="boton claro" data-quitar="${i.id}">Eliminar</button></div>`).join('') +
    `<h3>Total: ${pesos(total)}</h3><button class="boton" data-vaciar>Vaciar / Cancelar compra</button>`
    : '<p>Tu carrito está vacío. <a href="index.html#catalogo">Ver inventario</a></p>';
}

document.addEventListener('click', async e => {
  const d = e.target.dataset;
  if (d.ver) {
    const p = productos.find(p => p.id == d.ver);
    $('#detalle h3').textContent = p.nombre;
    $('#detalle dl').innerHTML = ['categoria', 'precio', 'modelo', 'conexion', 'color', 'garantia', 'compatibilidad', 'material']
      .map(c => `<dt>${c}</dt><dd>${c === 'precio' ? pesos(p[c]) : p[c]}</dd>`).join('');
    $('#preguntar').href = `contacto.html?producto=${p.id}`;
    return $('#detalle').showModal();
  }
  if (d.agregar) {
    const p = productos.find(p => p.id == d.agregar);
    const previo = await db('carrito', 'get', p.id);
    await db('carrito', 'put', { id: p.id, nombre: p.nombre, icono: p.icono, precio: p.precio,
      cantidad: Math.min((previo?.cantidad || 0) + 1, 99) });
    aviso('Producto agregado al carrito');
  } else if (d.paso) {
    const item = await db('carrito', 'get', Number(d.id));
    item.cantidad = Math.max(1, Math.min(99, item.cantidad + Number(d.paso)));
    await db('carrito', 'put', item);
  } else if (d.quitar) await db('carrito', 'delete', Number(d.quitar));
  else if ('vaciar' in d) await db('carrito', 'clear');
  else return;
  pintarCarrito();
});

function prepararContacto() {
  const form = $('#f-contacto');
  form.producto.innerHTML = '<option value="">Consulta general</option>' +
    productos.map(p => `<option value="${p.id}">${p.nombre}</option>`).join('');
  const escribir = () => {
    const p = productos.find(p => p.id == form.producto.value);
    form.mensaje.value = p ? `Hola, me interesa el producto "${p.nombre}". ¿Me pueden enviar más información?`
      : 'Hola, tengo una consulta sobre sus productos.';
  };
  form.producto.value = new URLSearchParams(location.search).get('producto') || '';
  escribir();
  form.producto.onchange = escribir;
  form.onreset = () => setTimeout(escribir);
  form.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    if (![d.nombre, d.email, d.mensaje].every(v => v.trim())) return aviso('Todos los campos son obligatorios');
    await db('mensajes', 'add', d);
    form.reset();
    aviso('Mensaje enviado correctamente');
  };
}

async function iniciar() {
  mostrarSesion();
  pintarCarrito();
  if (!$('#productos') && !$('#f-contacto')) return;
  try {
    const res = await fetch('productos.json'); // AJAX
    if (!res.ok) throw new Error(res.status);
    productos = await res.json();
    // Usa las fotos de la carpeta imagenes; si falta alguna, muestra la ilustración
    if ($('#productos')) await Promise.all(productos.map(p => new Promise(listo => {
      const archivo = 'imagenes/' + (p.foto || p.id + '.jpg'), prueba = new Image();
      p.src = arte[p.id - 1];
      prueba.onload = () => { p.src = archivo; listo(); };
      prueba.onerror = listo;
      prueba.src = archivo;
    })));
  } catch {
    return aviso('No se pudo cargar el catálogo. Usa Live Server.');
  }
  if ($('#f-contacto')) return prepararContacto();
  $('#categoria').innerHTML = '<option value="">Todas las categorías</option>' +
    [...new Set(productos.map(p => p.categoria))].map(c => `<option>${c}</option>`).join('');
  $('#buscar').oninput = $('#categoria').onchange = pintar;
  $('#cerrar').onclick = () => $('#detalle').close();
  pintar();
}
iniciar();

document.addEventListener('click', e => {
  const paso = e.target.dataset.mover;
  if (paso) $('#galeria').scrollBy({ left: paso * $('#galeria').clientWidth * 0.7, behavior: 'smooth' });
});

// Fotos de productos guardadas en la carpeta imagenes
function ponerFotos() {
  productos.forEach(p => p.icono = `<img class="mini" alt="" src="${p.src}">`);
  document.querySelectorAll('[data-foto]').forEach(caja => {
    const p = productos.find(p => p.id == caja.dataset.foto);
    if (p) caja.innerHTML = `<img alt="${p.nombre}" src="${p.src}">`;
  });
}

document.addEventListener('click', e => {
  const boton = e.target.closest('[data-cat]');
  if (!boton) return;
  $('#categoria').value = boton.dataset.cat;
  pintar();
  $('#catalogo').scrollIntoView();
});

document.addEventListener('click', e => {
  const b = e.target.closest('button, .icono');
  if (!b) return;
  if (b.dataset.agregar) {
    b.textContent = '✓ Agregado';
    setTimeout(() => b.textContent = 'Agregar al carrito', 1200);
    const n = $('#contador');
    n.animate([{ scale: 1 }, { scale: 1.8 }, { scale: 1 }], 400);
  }
  if (b.matches('article .icono')) b.parentElement.querySelector('[data-ver]').click();
  if (b.dataset.ver) {
    $('#detalle .grande-img')?.remove();
    const img = new Image();
    img.className = 'grande-img';
    img.src = productos.find(p => p.id == b.dataset.ver).src;
    $('#detalle').prepend(img);
  }
  if ('cat' in b.dataset) document.querySelectorAll('.chips button')
    .forEach(x => x.classList.toggle('activo', x.dataset.cat === b.dataset.cat));
});
