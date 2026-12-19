// Registro, login y contraseñas protegidas con hash (PBKDF2 + sal)
const aviso = text => Toastify({ text, duration: 2500, style: { background: '#0b7f8c' } }).showToast();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

async function cifrar(password, sal) {
  const texto = new TextEncoder();
  const llave = await crypto.subtle.importKey('raw', texto.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: texto.encode(sal), iterations: 100000 }, llave, 256));
}

function mostrarSesion() {
  const nombre = sessionStorage.getItem('usuario');
  document.querySelector('#usuario').textContent = nombre ? `Hola, ${nombre}` : '';
  document.querySelector('#btn-salir').hidden = !nombre;
  document.querySelector('#btn-login').hidden = document.querySelector('#btn-registro').hidden = !!nombre;
}

(document.querySelector('#f-registro') || {}).onsubmit = async e => {
  e.preventDefault();
  const form = e.target;
  const d = Object.fromEntries(new FormData(form));
  d.nombre = d.nombre.trim();
  d.email = d.email.trim().toLowerCase();
  if (!d.nombre) return aviso('Escribe tu nombre');
  if (await db('usuarios', 'get', d.email)) return aviso('Ese email ya está registrado');
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  await db('usuarios', 'add', { nombre: d.nombre, email: d.email, sal, hash: await cifrar(d.password, sal) });
  form.reset();
  aviso('¡Registro exitoso!');
  setTimeout(() => location.href = 'login.html', 1500);
};

(document.querySelector('#f-login') || {}).onsubmit = async e => {
  e.preventDefault();
  const form = e.target, error = form.querySelector('.error');
  const d = Object.fromEntries(new FormData(form));
  const u = await db('usuarios', 'get', d.email.trim().toLowerCase());
  if (!u || u.hash !== await cifrar(d.password, u.sal)) {
    error.textContent = 'Email o contraseña incorrectos';
    return;
  }
  error.textContent = '';
  form.reset();
  sessionStorage.setItem('usuario', u.nombre);
  mostrarSesion();
  location.href = 'index.html';
};

document.querySelector('#btn-salir').onclick = () => {
  sessionStorage.removeItem('usuario');
  mostrarSesion();
};
