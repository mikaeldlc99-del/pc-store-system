document.addEventListener('DOMContentLoaded', cargarDashboard);

async function cargarDashboard() {
    try {
        const res = await fetch('/api/dashboard');
        const data = await res.json();

        document.getElementById('kpiVentasHoy').textContent = 'S/ ' + parseFloat(data.ventasHoy.total).toFixed(2);
        document.getElementById('kpiCantidadVentas').textContent = data.ventasHoy.cantidad + ' comprobantes emitidos';
        document.getElementById('kpiVentasMes').textContent = 'S/ ' + parseFloat(data.ventasMes).toFixed(2);
        document.getElementById('kpiStockBajo').textContent = data.productosCriticos.length;
        document.getElementById('kpiRmaAbiertos').textContent = data.rmaAbiertos;

        const tbody = document.getElementById('tablaAlertasStock');
        if (data.productosCriticos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#4ade80;">Todo el inventario tiene stock saludable.</td></tr>';
            return;
        }

        tbody.innerHTML = data.productosCriticos.map(item =>
            '<tr>' +
                '<td><code>' + escaparHTML(item.sku) + '</code></td>' +
                '<td><strong>' + escaparHTML(item.producto) + '</strong></td>' +
                '<td>' + escaparHTML(item.almacen) + '</td>' +
                '<td><span class="badge badge-inactivo">' + item.stock_actual + ' unid.</span></td>' +
                '<td>' + item.stock_minimo + ' unid.</td>' +
                '<td class="texto-derecha"><a href="/compras/" class="btn btn-editar">Reponer</a></td>' +
            '</tr>'
        ).join('');
    } catch (error) {
        console.error('Error cargando dashboard:', error);
    }
}
