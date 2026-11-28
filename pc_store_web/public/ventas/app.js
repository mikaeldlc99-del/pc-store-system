let inventarioSede = [];
let carrito = [];

const selectAlmacen = document.getElementById('pos_almacen');
const selectProducto = document.getElementById('pos_producto');
const selectSerie = document.getElementById('pos_serie');
const inputCantidad = document.getElementById('pos_cantidad');
const tablaCarrito = document.getElementById('tablaCarrito');
const modalCliente = document.getElementById('modalCliente');
const modalDetalleVenta = document.getElementById('modalDetalleVenta');

document.addEventListener('DOMContentLoaded', async () => {
    await cargarDatosIniciales();
    cargarHistorialVentas();
});

async function cargarDatosIniciales() {
    const [resAlm, resCli, resEmp, resMet] = await Promise.all([
        fetch('/api/almacenes'),
        fetch('/api/clientes'),
        fetch('/api/empleados'),
        fetch('/api/metodos-pago')
    ]);

    const almacenes = await resAlm.json();
    const clientes = await resCli.json();
    const empleados = await resEmp.json();
    const metodos = await resMet.json();

    selectAlmacen.innerHTML = almacenes.map(a => `<option value="${a.id}">${escaparHTML(a.nombre)}</option>`).join('');
    
    document.getElementById('pos_cliente').innerHTML = clientes.map(c =>
        `<option value="${c.id}">[${c.tipo_documento}: ${c.numero_documento}] ${escaparHTML(c.nombre_razon_social)}</option>`
    ).join('');

    document.getElementById('pos_vendedor').innerHTML = empleados.filter(e => e.activo).map(e =>
        `<option value="${e.id}">${escaparHTML(e.nombres)} ${escaparHTML(e.apellidos)}</option>`
    ).join('');

    document.getElementById('pos_metodo_pago').innerHTML = metodos.map(m =>
        `<option value="${m.id}">${escaparHTML(m.nombre)}</option>`
    ).join('');

    if (almacenes.length > 0) {
        await cargarProductosConStock(selectAlmacen.value);
    }
}

// Al cambiar de tienda, recargar productos con stock disponible en esa sede y limpiar carrito
selectAlmacen.addEventListener('change', async () => {
    carrito = [];
    renderizarCarrito();
    await cargarProductosConStock(selectAlmacen.value);
});

async function cargarProductosConStock(almacenId) {
    const [resInv, resProd] = await Promise.all([
        fetch(`/api/inventario?almacen_id=${almacenId}`),
        fetch('/api/productos')
    ]);
    const inv = await resInv.json();
    const prods = await resProd.json();

    // Unir inventario de la sede con precio_venta del catálogo
    inventarioSede = inv
        .filter(i => i.stock_actual > 0)
        .map(i => {
            const p = prods.find(prod => prod.id === i.producto_id);
            return { ...i, precio_venta: p ? Number(p.precio_venta) : 0 };
        });

    selectProducto.innerHTML = '<option value="">-- Seleccione producto disponible --</option>' +
        inventarioSede.map(i =>
            `<option value="${i.producto_id}">[${escaparHTML(i.sku)}] ${escaparHTML(i.producto_nombre)} (Stock: ${i.stock_actual}) — S/ ${i.precio_venta.toFixed(2)}</option>`
        ).join('');
}

// Al elegir producto, si requiere serie cargar sus S/N libres
selectProducto.addEventListener('change', async () => {
    const prodId = Number(selectProducto.value);
    const prod = inventarioSede.find(p => p.producto_id === prodId);
    const grupoSerie = document.getElementById('grupoSeriePOS');
    const grupoCant = document.getElementById('grupoCantidadPOS');

    if (!prod) {
        grupoSerie.style.display = 'none';
        return;
    }

    if (prod.requiere_serie) {
        grupoSerie.style.display = 'flex';
        grupoCant.style.display = 'none';
        inputCantidad.value = 1;

        const res = await fetch(`/api/series-disponibles?producto_id=${prodId}&almacen_id=${selectAlmacen.value}`);
        const series = await res.json();
        // Excluir series que ya estén puestas en el carrito actual
        const seriesEnCarrito = carrito.map(c => c.serie_id);
        const libres = series.filter(s => !seriesEnCarrito.includes(s.id));

        selectSerie.innerHTML = libres.length === 0
            ? '<option value="">Sin series libres</option>'
            : libres.map(s => `<option value="${s.id}" data-sn="${escaparHTML(s.numero_serie)}">${escaparHTML(s.numero_serie)}</option>`).join('');
    } else {
        grupoSerie.style.display = 'none';
        grupoCant.style.display = 'flex';
        inputCantidad.max = prod.stock_actual;
        inputCantidad.value = 1;
    }
});

// Agregar ítem al carrito
document.getElementById('btnAgregarItem').addEventListener('click', () => {
    const prodId = Number(selectProducto.value);
    const prod = inventarioSede.find(p => p.producto_id === prodId);
    if (!prod) return mostrarAlerta('Selecciona un producto primero.', true);

    if (prod.requiere_serie) {
        const serieId = Number(selectSerie.value);
        if (!serieId) return mostrarAlerta('No hay números de serie disponibles para este producto.', true);
        const numeroSerie = selectSerie.options[selectSerie.selectedIndex].dataset.sn;

        carrito.push({
            producto_id: prod.producto_id,
            sku: prod.sku,
            nombre: prod.producto_nombre,
            serie_id: serieId,
            numero_serie: numeroSerie,
            cantidad: 1,
            precio_unitario: prod.precio_venta
        });
        // Refrescar lista de series para quitar la recién agregada
        selectProducto.dispatchEvent(new Event('change'));
    } else {
        const cant = Number(inputCantidad.value);
        if (cant < 1 || cant > prod.stock_actual) {
            return mostrarAlerta(`Cantidad inválida (Stock máximo: ${prod.stock_actual}).`, true);
        }
        const existente = carrito.find(c => c.producto_id === prod.producto_id);
        if (existente) {
            if (existente.cantidad + cant > prod.stock_actual) {
                return mostrarAlerta('Superas el stock disponible en tienda.', true);
            }
            existente.cantidad += cant;
        } else {
            carrito.push({
                producto_id: prod.producto_id,
                sku: prod.sku,
                nombre: prod.producto_nombre,
                serie_id: null,
                numero_serie: null,
                cantidad: cant,
                precio_unitario: prod.precio_venta
            });
        }
    }
    renderizarCarrito();
});

function renderizarCarrito() {
    if (carrito.length === 0) {
        tablaCarrito.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--texto-secundario);">Carrito vacío</td></tr>';
        actualizarTotales(0);
        return;
    }

    let total = 0;
    tablaCarrito.innerHTML = carrito.map((item, idx) => {
        const sub = item.precio_unitario * item.cantidad;
        total += sub;
        return `
        <tr>
            <td><strong>${escaparHTML(item.nombre)}</strong></td>
            <td>${item.numero_serie ? `<code>${escaparHTML(item.numero_serie)}</code>` : '-'}</td>
            <td>${item.cantidad}</td>
            <td>S/ ${item.precio_unitario.toFixed(2)}</td>
            <td><strong>S/ ${sub.toFixed(2)}</strong></td>
            <td><button type="button" class="btn btn-eliminar" onclick="quitarItem(${idx})">X</button></td>
        </tr>`;
    }).join('');

    actualizarTotales(total);
}

function quitarItem(index) {
    carrito.splice(index, 1);
    renderizarCarrito();
    selectProducto.dispatchEvent(new Event('change'));
}

function actualizarTotales(total) {
    const subtotal = total / 1.18;
    const igv = total - subtotal;
    document.getElementById('lblSubtotal').textContent = `S/ ${subtotal.toFixed(2)}`;
    document.getElementById('lblIgv').textContent = `S/ ${igv.toFixed(2)}`;
    document.getElementById('lblTotal').textContent = `S/ ${total.toFixed(2)}`;
}

// Emitir Venta
document.getElementById('formVenta').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (carrito.length === 0) return mostrarAlerta('Agrega al menos un producto al carrito.', true);

    const total = carrito.reduce((acc, i) => acc + (i.precio_unitario * i.cantidad), 0);
    const payload = {
        almacen_id: selectAlmacen.value,
        cliente_id: document.getElementById('pos_cliente').value,
        empleado_id: document.getElementById('pos_vendedor').value,
        tipo_comprobante: document.getElementById('pos_comprobante').value,
        items: carrito,
        pagos: [{
            metodo_pago_id: document.getElementById('pos_metodo_pago').value,
            monto: total,
            numero_operacion: document.getElementById('pos_operacion').value.trim()
        }]
    };

    const res = await fetch('/api/ventas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        imprimirTicket(data.ventaId); // <-- Abre el ticket PDF automáticamente al vender
        carrito = [];
        renderizarCarrito();
        document.getElementById('pos_operacion').value = '';
        await cargarProductosConStock(selectAlmacen.value);
        cargarHistorialVentas();
    } else {
        mostrarAlerta(data.error, true);
    }
});

// Historial y Detalle de Ventas
async function cargarHistorialVentas() {
    const res = await fetch('/api/ventas');
    const ventas = await res.json();

    document.getElementById('tablaVentas').innerHTML = ventas.map(v => `
        <tr>
            <td><strong>${v.tipo_comprobante} ${v.serie_comprobante}-${v.correlativo}</strong></td>
            <td>${v.fecha}</td>
            <td>
                <div>${escaparHTML(v.cliente)}</div>
                <small style="color:var(--texto-secundario)">Doc: ${v.numero_documento}</small>
            </td>
            <td>
                <div>${escaparHTML(v.almacen)}</div>
                <small style="color:var(--texto-secundario)">Vend: ${escaparHTML(v.vendedor)}</small>
            </td>
            <td><strong>S/ ${parseFloat(v.total).toFixed(2)}</strong></td>
            <td><span class="badge badge-activo">${v.estado}</span></td>
            <td class="texto-derecha">
                <button class="btn btn-editar" onclick="verDetalleVenta(${v.id}, '${v.serie_comprobante}-${v.correlativo}')">Ver</button>
                <button class="btn btn-secundario" style="padding:0.4rem 0.7rem; font-size:0.82rem;" onclick="imprimirTicket(${v.id})">Ticket</button>
            </td>
        </tr>
    `).join('');
}


async function verDetalleVenta(id, nroDoc) {
    document.getElementById('tituloDetalleVenta').textContent = `Detalle Comprobante ${nroDoc}`;
    const res = await fetch(`/api/ventas/${id}`);
    const { items, pagos } = await res.json();

    document.getElementById('tablaDetalleItems').innerHTML = items.map(i => {
        const serieHtml = i.numero_serie ? '<code>' + escaparHTML(i.numero_serie) + '</code>' : '-';
        return '<tr>' +
            '<td>' + escaparHTML(i.producto) + '</td>' +
            '<td>' + serieHtml + '</td>' +
            '<td>' + i.cantidad + '</td>' +
            '<td>S/ ' + parseFloat(i.subtotal_linea).toFixed(2) + '</td>' +
        '</tr>';
    }).join('');

    document.getElementById('infoPagosVenta').innerHTML = '<strong>Pagos registrados:</strong> ' +
        pagos.map(p => `${p.metodo} (S/ ${parseFloat(p.monto).toFixed(2)}${p.numero_operacion ? ' - Op: ' + p.numero_operacion : ''})`).join(', ');

    modalDetalleVenta.showModal();
}

// Modal Nuevo Cliente
document.getElementById('btnNuevoCliente').addEventListener('click', () => {
    document.getElementById('formCliente').reset();
    modalCliente.showModal();
});

document.getElementById('formCliente').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        tipo_documento: document.getElementById('cli_tipo').value,
        numero_documento: document.getElementById('cli_num').value,
        nombre_razon_social: document.getElementById('cli_nombre').value,
        direccion_fiscal: document.getElementById('cli_direccion').value,
        telefono: document.getElementById('cli_telefono').value,
        email: document.getElementById('cli_email').value
    };
    const res = await fetch('/api/clientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    modalCliente.close();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        await cargarDatosIniciales();
        document.getElementById('pos_cliente').value = data.id;
    } else {
        mostrarAlerta(data.error, true);
    }
});


let ventaActualModalId = null;

// Modifica el inicio de verDetalleVenta para guardar el ID actual
const verDetalleOriginal = verDetalleVenta;
verDetalleVenta = async function(id, nroDoc) {
    ventaActualModalId = id;
    await verDetalleOriginal(id, nroDoc);
};

document.getElementById('btnImprimirTicketModal').addEventListener('click', () => {
    if (ventaActualModalId) imprimirTicket(ventaActualModalId);
});

// Genera e imprime el Ticket Térmico 80mm / PDF
async function imprimirTicket(ventaId) {
    const res = await fetch('/api/ventas/' + ventaId + '/ticket');
    const { cabecera, items, pagos } = await res.json();

    const filasItems = items.map(i => {
        const sn = i.numero_serie ? '<br><small>S/N: ' + escaparHTML(i.numero_serie) + ' (Gar: ' + i.garantia_meses + 'm)</small>' : '';
        return '<tr>' +
            '<td style="padding:4px 0;">' + i.cantidad + 'x ' + escaparHTML(i.producto) + sn + '</td>' +
            '<td style="text-align:right; vertical-align:top;">S/ ' + parseFloat(i.subtotal_linea).toFixed(2) + '</td>' +
        '</tr>';
    }).join('');

    const filasPagos = pagos.map(p =>
        '<div>' + escaparHTML(p.metodo) + ': S/ ' + parseFloat(p.monto).toFixed(2) +
        (p.numero_operacion ? ' (Op: ' + escaparHTML(p.numero_operacion) + ')' : '') + '</div>'
    ).join('');

    const ventana = window.open('', '_blank', 'width=380,height=650');
    ventana.document.write(
        '<!DOCTYPE html><html><head><title>Ticket ' + cabecera.serie_comprobante + '-' + cabecera.correlativo + '</title>' +
        '<style>' +
            '@page { margin: 4mm; }' +
            'body { font-family: "Courier New", monospace; width: 76mm; margin: 0 auto; font-size: 12px; color: #000; }' +
            '.centro { text-align: center; }' +
            '.linea { border-top: 1px dashed #000; margin: 8px 0; }' +
            'table { width: 100%; border-collapse: collapse; }' +
            '.totales td { padding: 2px 0; }' +
        '</style></head><body>' +
            '<div class="centro">' +
                '<strong style="font-size:15px;">PC STORE PERÚ S.A.C.</strong><br>' +
                'RUC: 20601234567<br>' +
                escaparHTML(cabecera.almacen) + '<br>' +
                escaparHTML(cabecera.almacen_direccion || '') + '<br>' +
                'Tel: ' + escaparHTML(cabecera.almacen_telefono || '-') +
            '</div>' +
            '<div class="linea"></div>' +
            '<div class="centro">' +
                '<strong>' + cabecera.tipo_comprobante + ' ELECTRÓNICA</strong><br>' +
                '<strong>' + cabecera.serie_comprobante + '-' + cabecera.correlativo + '</strong>' +
            '</div>' +
            '<div class="linea"></div>' +
            '<div>' +
                '<strong>Fecha:</strong> ' + cabecera.fecha + '<br>' +
                '<strong>Cliente:</strong> ' + escaparHTML(cabecera.cliente) + '<br>' +
                '<strong>' + cabecera.tipo_documento + ':</strong> ' + cabecera.numero_documento + '<br>' +
                (cabecera.direccion_fiscal ? '<strong>Dir:</strong> ' + escaparHTML(cabecera.direccion_fiscal) + '<br>' : '') +
                '<strong>Cajero:</strong> ' + escaparHTML(cabecera.vendedor) +
            '</div>' +
            '<div class="linea"></div>' +
            '<table>' +
                '<thead><tr><th style="text-align:left;">DESCRIPCIÓN</th><th style="text-align:right;">IMPORTE</th></tr></thead>' +
                '<tbody>' + filasItems + '</tbody>' +
            '</table>' +
            '<div class="linea"></div>' +
            '<table class="totales">' +
                '<tr><td>OP. GRAVADA:</td><td style="text-align:right;">S/ ' + parseFloat(cabecera.subtotal).toFixed(2) + '</td></tr>' +
                '<tr><td>IGV (18%):</td><td style="text-align:right;">S/ ' + parseFloat(cabecera.igv).toFixed(2) + '</td></tr>' +
                '<tr style="font-size:14px;"><td><strong>TOTAL A PAGAR:</strong></td><td style="text-align:right;"><strong>S/ ' + parseFloat(cabecera.total).toFixed(2) + '</strong></td></tr>' +
            '</table>' +
            '<div class="linea"></div>' +
            '<div><strong>FORMA DE PAGO:</strong>' + filasPagos + '</div>' +
            '<div class="linea"></div>' +
            '<div class="centro" style="font-size:11px;">' +
                'Conserve este comprobante para hacer efectiva su garantía.<br>' +
                '¡Gracias por su compra en PC Store!' +
            '</div>' +
            '<script>' +
                'window.onload = function() { window.print(); };' +
                'window.onafterprint = function() { window.close(); };' +
            '<\/script>' +
        '</body></html>'
    );
    ventana.document.close();
}
