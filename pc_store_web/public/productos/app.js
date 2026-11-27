const API_PRODUCTOS = '/api/productos';
const API_CATEGORIAS = '/api/categorias';
const API_MARCAS = '/api/marcas';

// Referencias a tablas y modales
const tablaProductos = document.getElementById('tablaProductos');
const modalProducto = document.getElementById('modalProducto');
const formProducto = document.getElementById('formProducto');

const modalCategoria = document.getElementById('modalCategoria');
const formCategoria = document.getElementById('formCategoria');
const modalMarca = document.getElementById('modalMarca');
const formMarca = document.getElementById('formMarca');

document.addEventListener('DOMContentLoaded', () => {
    cargarCatalogosAuxiliares();
    cargarProductos();
});

// ==========================================================
// 1. CARGAR CATEGORÍAS Y MARCAS EN LOS <SELECT>
// ==========================================================
async function cargarCatalogosAuxiliares() {
    const [resCat, resMar] = await Promise.all([
        fetch(API_CATEGORIAS),
        fetch(API_MARCAS)
    ]);
    const categorias = await resCat.json();
    const marcas = await resMar.json();

    // Select del formulario de Productos
    document.getElementById('categoria_id').innerHTML =
        '<option value="">-- Seleccione --</option>' +
        categorias.map(c => `<option value="${c.id}">${escaparHTML(c.nombre)}</option>`).join('');

    // Select de Categoría Padre dentro del modal de Nueva Categoría
    document.getElementById('cat_padre').innerHTML =
        '<option value="">Ninguna (Categoría Principal)</option>' +
        categorias.map(c => `<option value="${c.id}">${escaparHTML(c.nombre)}</option>`).join('');

    // Select de Marcas
    document.getElementById('marca_id').innerHTML =
        '<option value="">-- Seleccione --</option>' +
        marcas.map(m => `<option value="${m.id}">${escaparHTML(m.nombre)}</option>`).join('');
}

// ==========================================================
// 2. LISTAR PRODUCTOS EN LA TABLA
// ==========================================================
async function cargarProductos() {
    const res = await fetch(API_PRODUCTOS);
    const productos = await res.json();

    tablaProductos.innerHTML = productos.map(p => {
        const stockBajo = Number(p.stock_total) <= Number(p.stock_minimo);
        return `
        <tr>
            <td><code>${escaparHTML(p.sku)}</code></td>
            <td>
                <strong>${escaparHTML(p.nombre)}</strong>
                <div style="font-size:0.8rem; color:var(--texto-secundario)">Modelo: ${escaparHTML(p.modelo)}</div>
            </td>
            <td>
                <div>${escaparHTML(p.marca_nombre)}</div>
                <small style="color:var(--texto-secundario)">${escaparHTML(p.categoria_nombre)}</small>
            </td>
            <td>S/ ${parseFloat(p.precio_compra).toFixed(2)}</td>
            <td><strong>S/ ${parseFloat(p.precio_venta).toFixed(2)}</strong></td>
            <td>
                <span class="badge ${stockBajo ? 'badge-inactivo' : 'badge-activo'}">
                    ${p.stock_total} unid.
                </span>
            </td>
            <td>${p.requiere_serie ? 'S/N' : 'Lote'}</td>
            <td class="texto-derecha">
                <button class="btn btn-editar" onclick='abrirEditar(${JSON.stringify(p)})'>Editar</button>
                <button class="btn btn-eliminar" onclick="eliminarProducto(${p.id})">Eliminar</button>
            </td>
        </tr>`;
    }).join('');
}

// ==========================================================
// 3. MODALES PROPIOS PARA CATEGORÍA Y MARCA (SIN PROMPT)
// ==========================================================
document.getElementById('btnNuevaCat').addEventListener('click', () => {
    formCategoria.reset();
    modalCategoria.showModal();
});

formCategoria.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        nombre: document.getElementById('cat_nombre').value.trim(),
        categoria_padre_id: document.getElementById('cat_padre').value || null
    };
    const res = await fetch(API_CATEGORIAS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    modalCategoria.close();
    if (res.ok) {
        mostrarAlerta(`Categoría "${data.nombre}" creada.`);
        cargarCatalogosAuxiliares();
    } else {
        mostrarAlerta(data.error, true);
    }
});

document.getElementById('btnNuevaMarca').addEventListener('click', () => {
    formMarca.reset();
    modalMarca.showModal();
});

formMarca.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        nombre: document.getElementById('marca_nombre').value.trim(),
        pais_origen: document.getElementById('marca_pais').value.trim()
    };
    const res = await fetch(API_MARCAS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    modalMarca.close();
    if (res.ok) {
        mostrarAlerta(`Marca "${data.nombre}" creada.`);
        cargarCatalogosAuxiliares();
    } else {
        mostrarAlerta(data.error, true);
    }
});

// ==========================================================
// 4. CRUD DE PRODUCTOS (CREAR, EDITAR, ELIMINAR)
// ==========================================================
document.getElementById('btnNuevo').addEventListener('click', () => {
    formProducto.reset();
    document.getElementById('productoId').value = '';
    document.getElementById('tituloModal').textContent = 'Nuevo Producto';
    document.getElementById('grupoActivo').style.display = 'none';
    modalProducto.showModal();
});

document.getElementById('btnCancelar').addEventListener('click', () => modalProducto.close());

function abrirEditar(prod) {
    document.getElementById('productoId').value = prod.id;
    document.getElementById('categoria_id').value = prod.categoria_id;
    document.getElementById('marca_id').value = prod.marca_id;
    document.getElementById('sku').value = prod.sku;
    document.getElementById('codigo_barras').value = prod.codigo_barras || '';
    document.getElementById('nombre').value = prod.nombre;
    document.getElementById('modelo').value = prod.modelo;
    document.getElementById('precio_compra').value = prod.precio_compra;
    document.getElementById('precio_venta').value = prod.precio_venta;
    document.getElementById('garantia_meses').value = prod.garantia_meses;
    document.getElementById('stock_minimo').value = prod.stock_minimo;
    document.getElementById('requiere_serie').value = prod.requiere_serie ? '1' : '0';
    document.getElementById('activo').value = prod.activo ? '1' : '0';
    document.getElementById('grupoActivo').style.display = 'flex';

    if (prod.especificaciones) {
        const obj = typeof prod.especificaciones === 'string'
            ? JSON.parse(prod.especificaciones)
            : prod.especificaciones;
        document.getElementById('especificaciones').value = JSON.stringify(obj, null, 2);
    } else {
        document.getElementById('especificaciones').value = '';
    }

    document.getElementById('tituloModal').textContent = `Editar Producto (${prod.sku})`;
    modalProducto.showModal();
}

formProducto.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('productoId').value;
    const rawSpecs = document.getElementById('especificaciones').value.trim();

    let specsObj = null;
    if (rawSpecs !== '') {
        try {
            specsObj = JSON.parse(rawSpecs);
        } catch (err) {
            mostrarAlerta('El JSON de especificaciones tiene un error de sintaxis. Ej: {"ram": "16GB"}', true);
            return;
        }
    }

    const payload = {
        categoria_id: document.getElementById('categoria_id').value,
        marca_id: document.getElementById('marca_id').value,
        sku: document.getElementById('sku').value.trim(),
        codigo_barras: document.getElementById('codigo_barras').value.trim(),
        nombre: document.getElementById('nombre').value.trim(),
        modelo: document.getElementById('modelo').value.trim(),
        precio_compra: document.getElementById('precio_compra').value,
        precio_venta: document.getElementById('precio_venta').value,
        garantia_meses: document.getElementById('garantia_meses').value,
        stock_minimo: document.getElementById('stock_minimo').value,
        requiere_serie: document.getElementById('requiere_serie').value === '1',
        activo: document.getElementById('activo').value === '1',
        especificaciones: specsObj
    };

    const res = await fetch(id ? `${API_PRODUCTOS}/${id}` : API_PRODUCTOS, {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const data = await res.json();
    modalProducto.close();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        cargarProductos();
    } else {
        mostrarAlerta(data.error, true);
    }
});

async function eliminarProducto(id) {
    if (!confirm('¿Eliminar este producto del catálogo?')) return;
    const res = await fetch(`${API_PRODUCTOS}/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
        mostrarAlerta(data.mensaje);
        cargarProductos();
    } else {
        mostrarAlerta(data.error, true);
    }
}
