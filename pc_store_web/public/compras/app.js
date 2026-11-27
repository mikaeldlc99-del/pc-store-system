let productosCatalogo = [];
let lineasCompra = [];

const selectProd = document.getElementById('comp_producto');
const tablaDetalle = document.getElementById('tablaDetalleCompra');
const modalProveedor = document.getElementById('modalProveedor');
const modalDetalleCompra = document.getElementById('modalDetalleCompra');

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('comp_fecha').value = new Date().toISOString().split('T')[0];
    cargarCombos();
    cargarHistorialCompras();
});

async function cargarCombos() {
    const [resProv, resAlm, resEmp, resProd] = await Promise.all([
        fetch('/api/proveedores'),
        fetch('/api/almacenes'),
        fetch('/api/empleados'),
        fetch('/api/productos')
    ]);

    const proveedores = await resProv.json();
    const almacenes = await resAlm.json();
    const empleados = await resEmp.json();
    productosCatalogo = await resProd.json();

    document.getElementById('comp_proveedor').innerHTML = proveedores.map(p =>
        '<option value="' + p.id + '">[' + p.ruc + '] ' + escaparHTML(p.razon_social) + '</option>'
    ).join('');

    document.getElementById('comp_almacen').innerHTML = almacenes.map(a =>
        '<option value="' + a.id + '">' + escaparHTML(a.nombre) + '</option>'
    ).join('');

    document.getElementById('comp_empleado').innerHTML = empleados.filter(e => e.activo).map(e =>
        '<option value="' + e.id + '">' + escaparHTML(e.nombres) + ' ' + escaparHTML(e.apellidos) + '</option>'
    ).join('');

    selectProd.innerHTML = '<option value="">-- Seleccione producto --</option>' +
        productosCatalogo.map(p => '<option value="' + p.id + '">[' + escaparHTML(p.sku) + '] ' + escaparHTML(p.nombre) + '</option>').join('');
}

selectProd.addEventListener('change', () => {
    const prod = productosCatalogo.find(p => p.id == selectProd.value);
    const bloqueSeries = document.getElementById('bloqueSeriesCompra');
    if (!prod) {
        bloqueSeries.style.display = 'none';
        return;
    }
    document.getElementById('comp_costo').value = prod.precio_compra;
    bloqueSeries.style.display = prod.requiere_serie ? 'flex' : 'none';
    document.getElementById('comp_series').value = '';
});

document.getElementById('btnAgregarLinea').addEventListener('click', () => {
    const prod = productosCatalogo.find(p => p.id == selectProd.value);
    if (!prod) return mostrarAlerta('Selecciona un producto del catálogo.', true);

    const cantidad = Number(document.getElementById('comp_cantidad').value);
    const costo = Number(document.getElementById('comp_costo').value);
    if (cantidad < 1 || costo <= 0) return mostrarAlerta('Verifica cantidad y costo.', true);

    let seriesArr = [];
    if (prod.requiere_serie) {
        seriesArr = document.getElementById('comp_series').value
            .split('\n').map(s => s.trim()).filter(s => s !== '');
        if (seriesArr.length !== cantidad) {
            return mostrarAlerta(`Debes ingresar ${cantidad} números de serie (ingresaste ${seriesArr.length}).`, true);
        }
    }

    lineasCompra.push({
        producto_id: prod.id,
        sku: prod.sku,
        nombre: prod.nombre,
        cantidad: cantidad,
        precio_unitario: costo,
        series: seriesArr
    });

    document.getElementById('comp_series').value = '';
    renderizarLineas();
});

function renderizarLineas() {
    if (lineasCompra.length === 0) {
        tablaDetalle.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--texto-secundario);">Sin ítems agregados</td></tr>';
        actualizarTotalesCompra(0);
        return;
    }

    let total = 0;
    tablaDetalle.innerHTML = lineasCompra.map((item, idx) => {
        const sub = item.cantidad * item.precio_unitario;
        total += sub;
        const badgeSeries = item.series.length > 0 ? '<br><small style="color:var(--azul-primario)">' + item.series.length + ' series cargadas</small>' : '';
        return '<tr>' +
            '<td><strong>' + escaparHTML(item.nombre) + '</strong>' + badgeSeries + '</td>' +
            '<td>' + item.cantidad + '</td>' +
            '<td>S/ ' + item.precio_unitario.toFixed(2) + '</td>' +
            '<td><strong>S/ ' + sub.toFixed(2) + '</strong></td>' +
            '<td><button type="button" class="btn btn-eliminar" onclick="quitarLineaCompra(' + idx + ')">X</button></td>' +
        '</tr>';
    }).join('');

    actualizarTotalesCompra(total);
}

function quitarLineaCompra(idx) {
    lineasCompra.splice(idx, 1);
    renderizarLineas();
}

function actualizarTotalesCompra(total) {
    const sub = total / 1.18;
    const igv = total - sub;
    document.getElementById('lblSubCompra').textContent = `S/ ${sub.toFixed(2)}`;
    document.getElementById('lblIgvCompra').textContent = `S/ ${igv.toFixed(2)}`;
    document.getElementById('lblTotCompra').textContent = `S/ ${total.toFixed(2)}`;
}

document.getElementById('formCompra').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (lineasCompra.length === 0) return mostrarAlerta('Agrega al menos un producto a la compra.', true);

    const payload = {
        proveedor_id: document.getElementById('comp_proveedor').value,
        almacen_id: document.getElementById('comp_almacen').value,
        empleado_id: document.getElementById('comp_empleado').value,
        tipo_comprobante: document.getElementById('comp_tipo').value,
        serie_comprobante: document.getElementById('comp_serie').value,
        correlativo_comprobante: document.getElementById('comp_correlativo').value,
        fecha_compra: document.getElementById('comp_fecha').value,
        items: lineasCompra
    };

    const res = await fetch('/api/compras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        lineasCompra = [];
        renderizarLineas();
        document.getElementById('comp_correlativo').value = '';
        cargarHistorialCompras();
    } else {
        mostrarAlerta(data.error, true);
    }
});

async function cargarHistorialCompras() {
    const res = await fetch('/api/compras');
    const compras = await res.json();

    document.getElementById('tablaCompras').innerHTML = compras.map(c =>
        '<tr>' +
            '<td><strong>' + c.tipo_comprobante + ' ' + escaparHTML(c.serie_comprobante) + '-' + escaparHTML(c.correlativo_comprobante) + '</strong></td>' +
            '<td>' + c.fecha + '</td>' +
            '<td><div>' + escaparHTML(c.proveedor) + '</div><small style="color:var(--texto-secundario)">RUC: ' + c.ruc + '</small></td>' +
            '<td>' + escaparHTML(c.almacen) + '</td>' +
            '<td><strong>S/ ' + parseFloat(c.total).toFixed(2) + '</strong></td>' +
            '<td><span class="badge badge-activo">' + c.estado + '</span></td>' +
            '<td class="texto-derecha"><button class="btn btn-editar" onclick="verDetalleCompra(' + c.id + ')">Ver</button></td>' +
        '</tr>'
    ).join('');
}

async function verDetalleCompra(id) {
    const res = await fetch(`/api/compras/${id}`);
    const items = await res.json();
    document.getElementById('tablaItemsCompra').innerHTML = items.map(i =>
        '<tr>' +
            '<td><code>' + escaparHTML(i.sku) + '</code></td>' +
            '<td>' + escaparHTML(i.producto) + '</td>' +
            '<td>' + i.cantidad + '</td>' +
            '<td>S/ ' + parseFloat(i.subtotal_linea).toFixed(2) + '</td>' +
        '</tr>'
    ).join('');
    modalDetalleCompra.showModal();
}

document.getElementById('btnNuevoProveedor').addEventListener('click', () => {
    document.getElementById('formProveedor').reset();
    modalProveedor.showModal();
});

document.getElementById('formProveedor').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        ruc: document.getElementById('prov_ruc').value,
        razon_social: document.getElementById('prov_razon').value,
        direccion: document.getElementById('prov_dir').value,
        telefono: document.getElementById('prov_tel').value,
        contacto_nombre: document.getElementById('prov_contacto').value,
        contacto_email: document.getElementById('prov_email').value
    };
    const res = await fetch('/api/proveedores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    modalProveedor.close();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        await cargarCombos();
        document.getElementById('comp_proveedor').value = data.id;
    } else {
        mostrarAlerta(data.error, true);
    }
});
