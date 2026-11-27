const tablaInventario = document.getElementById('tablaInventario');
const filtroAlmacen = document.getElementById('filtroAlmacen');
const modalIngreso = document.getElementById('modalIngreso');
const modalSeries = document.getElementById('modalSeries');
const modalUbicacion = document.getElementById('modalUbicacion');
const modalAlmacen = document.getElementById('modalAlmacen');
const modalKardex = document.getElementById('modalKardex');

let listaProductosCache = [];

document.addEventListener('DOMContentLoaded', () => {
    cargarCombos();
    cargarInventario();
});

filtroAlmacen.addEventListener('change', () => cargarInventario(filtroAlmacen.value));

async function cargarCombos() {
    const [resAlm, resProd, resEmp] = await Promise.all([
        fetch('/api/almacenes'),
        fetch('/api/productos'),
        fetch('/api/empleados')
    ]);
    const almacenes = await resAlm.json();
    listaProductosCache = await resProd.json();
    const empleados = await resEmp.json();

    const optAlmacenes = almacenes.map(a => `<option value="${a.id}">${escaparHTML(a.nombre)}</option>`).join('');
    filtroAlmacen.innerHTML = '<option value="">Todos los almacenes</option>' + optAlmacenes;
    document.getElementById('ing_almacen').innerHTML = optAlmacenes;

    document.getElementById('ing_producto').innerHTML =
        '<option value="">-- Seleccione producto --</option>' +
        listaProductosCache.map(p => `<option value="${p.id}">[${escaparHTML(p.sku)}] ${escaparHTML(p.nombre)}</option>`).join('');

    document.getElementById('ing_empleado').innerHTML =
        empleados.map(e => `<option value="${e.id}">${escaparHTML(e.nombres)} ${escaparHTML(e.apellidos)}</option>`).join('');
}

async function cargarInventario(almacenId = '') {
    const url = almacenId ? `/api/inventario?almacen_id=${almacenId}` : '/api/inventario';
    const res = await fetch(url);
    const items = await res.json();

    if (items.length === 0) {
        tablaInventario.innerHTML = '<tr><td colspan="7" style="text-align:center;">No hay stock registrado en este almacén. Usa "+ Ingresar Stock".</td></tr>';
        return;
    }

    tablaInventario.innerHTML = items.map(item => {
        const critico = item.stock_actual <= item.stock_minimo;
        return `
        <tr>
            <td><strong>${escaparHTML(item.almacen_nombre)}</strong></td>
            <td><code>${escaparHTML(item.sku)}</code></td>
            <td>${escaparHTML(item.producto_nombre)}</td>
            <td>${item.ubicacion_pasillo ? escaparHTML(item.ubicacion_pasillo) : '<span style="color:#64748b">Sin asignar</span>'}</td>
            <td>
                <span class="badge ${critico ? 'badge-inactivo' : 'badge-activo'}">
                    ${item.stock_actual} unid.
                </span>
            </td>
            <td>${item.stock_reservado} unid.</td>
            <td class="texto-derecha">
                ${item.requiere_serie ? `<button class="btn btn-editar" onclick="verSeries(${item.producto_id}, ${item.almacen_id}, '${escaparHTML(item.sku)}')">Series</button>` : ''}
                <button class="btn btn-secundario" style="padding:0.4rem 0.7rem; font-size:0.82rem;"
                    onclick="abrirUbicacion(${item.almacen_id}, ${item.producto_id}, '${escaparHTML(item.ubicacion_pasillo || '')}')">
                    Ubicación
                </button>
            </td>
        </tr>`;
    }).join('');
}

// Mostrar/ocultar textarea de números de serie según el producto elegido
document.getElementById('ing_producto').addEventListener('change', (e) => {
    const prod = listaProductosCache.find(p => p.id == e.target.value);
    const bloqueSeries = document.getElementById('bloqueSeries');
    const txtSeries = document.getElementById('ing_series');
    if (prod && prod.requiere_serie) {
        bloqueSeries.style.display = 'flex';
        txtSeries.required = true;
    } else {
        bloqueSeries.style.display = 'none';
        txtSeries.required = false;
        txtSeries.value = '';
    }
});

// Modal Ingreso de Stock
document.getElementById('btnIngreso').addEventListener('click', () => {
    document.getElementById('formIngreso').reset();
    document.getElementById('bloqueSeries').style.display = 'none';
    modalIngreso.showModal();
});

document.getElementById('formIngreso').addEventListener('submit', async (e) => {
    e.preventDefault();
    const productoId = document.getElementById('ing_producto').value;
    const cantidad = Number(document.getElementById('ing_cantidad').value);
    const prod = listaProductosCache.find(p => p.id == productoId);

    let seriesArray = [];
    if (prod && prod.requiere_serie) {
        seriesArray = document.getElementById('ing_series').value
            .split('\n')
            .map(s => s.trim())
            .filter(s => s !== '');

        if (seriesArray.length !== cantidad) {
            mostrarAlerta(`Debes ingresar exactamente ${cantidad} números de serie (ingresaste ${seriesArray.length}).`, true);
            return;
        }
    }

    const payload = {
        almacen_id: document.getElementById('ing_almacen').value,
        producto_id: productoId,
        empleado_id: document.getElementById('ing_empleado').value,
        cantidad: cantidad,
        series: seriesArray,
        observacion: document.getElementById('ing_observacion').value.trim()
    };

    const res = await fetch('/api/inventario/ingreso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    modalIngreso.close();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        cargarInventario(filtroAlmacen.value);
    } else {
        mostrarAlerta(data.error, true);
    }
});

// Ver Series
async function verSeries(productoId, almacenId, sku) {
    document.getElementById('tituloSeries').textContent = `Números de Serie — ${sku}`;
    const res = await fetch(`/api/series?producto_id=${productoId}&almacen_id=${almacenId}`);
    const series = await res.json();

    document.getElementById('tablaSeries').innerHTML = series.length === 0
        ? '<tr><td colspan="3" style="text-align:center;">Sin series registradas</td></tr>'
        : series.map(s => `
            <tr>
                <td><code>${escaparHTML(s.numero_serie)}</code></td>
                <td><span class="badge ${s.estado === 'disponible' ? 'badge-activo' : 'badge-inactivo'}">${s.estado}</span></td>
                <td>${s.fecha_ingreso}</td>
            </tr>
        `).join('');
    modalSeries.showModal();
}

// Editar Ubicación
function abrirUbicacion(almacenId, productoId, actual) {
    document.getElementById('ubi_almacen').value = almacenId;
    document.getElementById('ubi_producto').value = productoId;
    document.getElementById('ubi_texto').value = actual;
    modalUbicacion.showModal();
}

document.getElementById('formUbicacion').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch('/api/inventario/ubicacion', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            almacen_id: document.getElementById('ubi_almacen').value,
            producto_id: document.getElementById('ubi_producto').value,
            ubicacion_pasillo: document.getElementById('ubi_texto').value
        })
    });
    const data = await res.json();
    modalUbicacion.close();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        cargarInventario(filtroAlmacen.value);
    }
});

// Nuevo Almacén
document.getElementById('btnNuevoAlmacen').addEventListener('click', () => {
    document.getElementById('formAlmacen').reset();
    modalAlmacen.showModal();
});

document.getElementById('formAlmacen').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch('/api/almacenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            nombre: document.getElementById('alm_nombre').value,
            direccion: document.getElementById('alm_direccion').value,
            telefono: document.getElementById('alm_telefono').value,
            es_tienda_principal: document.getElementById('alm_principal').value === '1'
        })
    });
    const data = await res.json();
    modalAlmacen.close();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        cargarCombos();
    } else {
        mostrarAlerta(data.error, true);
    }
});

// Ver Kardex
document.getElementById('btnVerKardex').addEventListener('click', async () => {
    const res = await fetch('/api/kardex');
    const movs = await res.json();
    document.getElementById('tablaKardex').innerHTML = movs.map(m => `
        <tr>
            <td>${m.fecha}</td>
            <td>${escaparHTML(m.almacen)}</td>
            <td><code>${escaparHTML(m.sku)}</code> ${escaparHTML(m.producto)}</td>
            <td>${m.tipo_movimiento}</td>
            <td><strong>${m.cantidad}</strong></td>
            <td>${m.stock_anterior} → <strong>${m.stock_nuevo}</strong></td>
            <td>${escaparHTML(m.empleado)}</td>
        </tr>
    `).join('');
    modalKardex.showModal();
});
