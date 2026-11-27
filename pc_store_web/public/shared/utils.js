// Dibuja el menú superior automáticamente en todas las páginas
document.addEventListener("DOMContentLoaded", () => {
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
        </nav>
    `;
  document.body.insertAdjacentHTML("afterbegin", navHTML);
});

// Función global para alertas
function mostrarAlerta(mensaje, esError = false) {
  const alerta = document.getElementById("alerta");
  if (!alerta) return;
  alerta.textContent = mensaje;
  alerta.className = esError ? "alerta error" : "alerta";
  setTimeout(() => alerta.classList.add("oculto"), 4000);
}

// Función global para evitar inyección HTML
function escaparHTML(texto) {
  if (!texto) return "";
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}
