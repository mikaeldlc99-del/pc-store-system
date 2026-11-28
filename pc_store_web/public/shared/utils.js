// 1. Verificar sesión antes de mostrar cualquier pantalla interna
const usuarioSesion = JSON.parse(localStorage.getItem('pcstore_usuario') || 'null');
if (!usuarioSesion && !window.location.pathname.includes('/login')) {
    window.location.href = '/login/';
}

// 2. Dibujar barra de navegación con el usuario logueado y botón Salir
document.addEventListener('DOMContentLoaded', () => {
    if (!usuarioSesion) return;

    const rutaActual = window.location.pathname;
    const navHTML = `
        <nav class="navbar">
            <a href="/" class="marca">PC Store Admin</a>
            <div class="enlaces">
                <a href="/" class="${rutaActual === '/' ? 'activo' : ''}">Inicio</a>
                <a href="/ventas/" class="${rutaActual.includes('/ventas') ? 'activo' : ''}">Ventas (POS)</a>
                <a href="/productos/" class="${rutaActual.includes('/productos') ? 'activo' : ''}">Productos</a>
                <a href="/inventario/" class="${rutaActual.includes('/inventario') ? 'activo' : ''}">Inventario</a>
                <a href="/compras/" class="${rutaActual.includes('/compras') ? 'activo' : ''}">Compras</a>
                <a href="/rma/" class="${rutaActual.includes('/rma') ? 'activo' : ''}">Garantías (RMA)</a>
                <a href="/empleados/" class="${rutaActual.includes('/empleados') ? 'activo' : ''}">Empleados</a>
                <a href="/cargos/" class="${rutaActual.includes('/cargos') ? 'activo' : ''}">Cargos</a>
            </div>
            <div style="display:flex; align-items:center; gap:0.75rem;">
                <span style="font-size:0.85rem; color:var(--texto-secundario);">
                    <strong style="color:var(--texto-principal);">${escaparHTML(usuarioSesion.nombres)}</strong> (${escaparHTML(usuarioSesion.cargo)})
                </span>
                <button id="btnCerrarSesion" class="btn btn-eliminar" style="padding:0.35rem 0.7rem; font-size:0.8rem;">Salir</button>
            </div>
        </nav>
    `;
    document.body.insertAdjacentHTML('afterbegin', navHTML);

    document.getElementById('btnCerrarSesion').addEventListener('click', () => {
        localStorage.removeItem('pcstore_usuario');
        window.location.href = '/login/';
    });
});

function mostrarAlerta(mensaje, esError = false) {
    const alerta = document.getElementById('alerta');
    if (!alerta) return;
    alerta.textContent = mensaje;
    alerta.className = esError ? 'alerta error' : 'alerta';
    setTimeout(() => alerta.classList.add('oculto'), 4000);
}

function escaparHTML(texto) {
    if (!texto) return '';
    const div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
}
