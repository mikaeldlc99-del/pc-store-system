let seriesVendidasCache = [];
const modalNuevoRMA = document.getElementById('modalNuevoRMA');
const modalGestionRMA = document.getElementById('modalGestionRMA');

document.addEventListener('DOMContentLoaded', () => {
    cargarCombosRMA();
    cargarTicketsRMA();
});

async function cargarCombosRMA() {
    const [resSeries, resCli, resProd, resEmp] = await Promise.all([
        fetch('/api/rma/series-vendidas'),
        fetch('/api/clientes'),
        fetch('/api/productos'),
        fetch('/api/empleados')
    ]);

    seriesVendidasCache = await resSeries.json();
    const clientes = await resCli.json();
    const productos = await resProd.json();
    const empleados = await resEmp.json();

    document.getElementById('rma_serie_select').innerHTML =
        '<option value="">-- Buscar serie vendida o llenar manualmente --</option>' +
        seriesVendidasCache.map(s =>
            '<option value="' + s.serie_id + '">' + escaparHTML(s.numero_serie) + ' — ' + escaparHTML(s.producto) + ' (' + escaparHTML(s.cliente) + ')</option>'
        ).join('');

    document.getElementById('rma_cliente').innerHTML = clientes.map(c =>
        '<option value="' + c.id + '">' + escaparHTML(c.nombre_razon_social) + '</option>'
    ).join('');

    document.getElementById('rma_producto').innerHTML = productos.map(p =>
        '<option value="' + p.id + '">[' + escaparHTML(p.sku) + '] ' + escaparHTML(p.nombre) + '</option>'
    ).join('');

    const optEmp = empleados.filter(e => e.activo).map(e =>
        '<option value="' + e.id + '">' + escaparHTML(e.nombres) + ' ' + escaparHTML(e.apellidos) + '</option>'
    ).join('');
    document.getElementById('rma_tecnico').innerHTML = optEmp;
    document.getElementById('gest_empleado').innerHTML = optEmp;
}

// Autocompletar cliente, producto y venta al elegir una serie vendida
document.getElementById('rma_serie_select').addEventListener('change', (e) => {
    const item = seriesVendidasCache.find(s => s.serie_id == e.target.value);
    if (!item) return;
    document.getElementById('rma_cliente').value = item.cliente_id;
    document.getElementById('rma_producto').value = item.producto_id;
    document.getElementById('rma_venta_id').value = item.venta_id || '';
});

async function cargarTicketsRMA() {
    const res = await fetch('/api/rma');
    const tickets = await res.json();

    if (tickets.length === 0) {
        document.getElementById('tablaRMA').innerHTML =
            '<tr><td colspan="7" style="text-align:center;">No hay tickets de garantía registrados.</td></tr>';
        return;
    }

    document.getElementById('tablaRMA').innerHTML = tickets.map(t => {
        const badgeClass = (t.estado === 'entregado' || t.estado === 'reparado') ? 'badge-activo' : 'badge-inactivo';
        const serieTxt = t.numero_serie ? '<br><code>' + escaparHTML(t.numero_serie) + '</code>' : '';
        return '<tr>' +
            '<td><strong>#RMA-' + String(t.id).padStart(4, '0') + '</strong></td>' +
            '<td>' + t.fecha + '</td>' +
            '<td>' + escaparHTML(t.cliente) + '</td>' +
            '<td>' + escaparHTML(t.producto) + serieTxt + '</td>' +
            '<td>' + escaparHTML(t.descripcion_falla) + '</td>' +
            '<td><span class="badge ' + badgeClass + '">' + t.estado.toUpperCase() + '</span></td>' +
            '<td class="texto-derecha"><button class="btn btn-editar" onclick=\'abrirGestionRMA(' + JSON.stringify(t) + ')\'>Gestionar</button></td>' +
        '</tr>';
    }).join('');
}

document.getElementById('btnNuevoRMA').addEventListener('click', () => {
    document.getElementById('formNuevoRMA').reset();
    modalNuevoRMA.showModal();
});

document.getElementById('formNuevoRMA').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        serie_id: document.getElementById('rma_serie_select').value || null,
        cliente_id: document.getElementById('rma_cliente').value,
        producto_id: document.getElementById('rma_producto').value,
        empleado_id: document.getElementById('rma_tecnico').value,
        venta_id: document.getElementById('rma_venta_id').value || null,
        descripcion_falla: document.getElementById('rma_falla').value.trim()
    };

    const res = await fetch('/api/rma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    modalNuevoRMA.close();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        cargarCombosRMA();
        cargarTicketsRMA();
    } else {
        mostrarAlerta(data.error, true);
    }
});

async function abrirGestionRMA(ticket) {
    document.getElementById('tituloGestionRMA').textContent = 'Gestionar Ticket #RMA-' + String(ticket.id).padStart(4, '0');
    document.getElementById('gest_rma_id').value = ticket.id;
    document.getElementById('gest_estado').value = ticket.estado;
    document.getElementById('gest_costo').value = ticket.costo_reparacion || 0;
    document.getElementById('gest_diagnostico').value = ticket.diagnostico_tecnico || '';
    document.getElementById('gest_notas').value = '';

    const res = await fetch('/api/rma/' + ticket.id + '/historial');
    const hist = await res.json();

    document.getElementById('tablaHistorialRMA').innerHTML = hist.map(h =>
        '<tr>' +
            '<td>' + h.fecha + '</td>' +
            '<td>' + (h.estado_anterior || 'Inicio') + ' → <strong>' + h.estado_nuevo + '</strong></td>' +
            '<td>' + escaparHTML(h.tecnico) + '</td>' +
            '<td>' + escaparHTML(h.notas || '') + '</td>' +
        '</tr>'
    ).join('');

    modalGestionRMA.showModal();
}

document.getElementById('formGestionRMA').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('gest_rma_id').value;
    const payload = {
        estado: document.getElementById('gest_estado').value,
        costo_reparacion: document.getElementById('gest_costo').value,
        diagnostico_tecnico: document.getElementById('gest_diagnostico').value.trim(),
        empleado_id: document.getElementById('gest_empleado').value,
        notas: document.getElementById('gest_notas').value.trim()
    };

    const res = await fetch('/api/rma/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    modalGestionRMA.close();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        cargarTicketsRMA();
    } else {
        mostrarAlerta(data.error, true);
    }
});
