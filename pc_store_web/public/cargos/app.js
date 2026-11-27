// Ruta base de nuestra API en server.js
const API_URL = '/api/cargos';

// Referencias a los elementos del DOM
const tablaCargos = document.getElementById('tablaCargos');
const modalCargo = document.getElementById('modalCargo');
const formCargo = document.getElementById('formCargo');
const alerta = document.getElementById('alerta');

// Al terminar de cargar el HTML, pedimos los cargos a MySQL
document.addEventListener('DOMContentLoaded', cargarCargos);

// ==========================================================
// 1. LEER Y DIBUJAR LA TABLA (GET)
// ==========================================================
async function cargarCargos() {
    try {
        const respuesta = await fetch(API_URL);
        const cargos = await respuesta.json();

        if (cargos.length === 0) {
            tablaCargos.innerHTML = `
                <tr><td colspan="5" style="text-align:center;">No hay cargos registrados.</td></tr>
            `;
            return;
        }

        // Convertimos cada objeto cargo en una fila <tr>
        tablaCargos.innerHTML = cargos.map(cargo => `
            <tr>
                <td>${cargo.id}</td>
                <td><strong>${escaparHTML(cargo.nombre)}</strong></td>
                <td>${cargo.descripcion ? escaparHTML(cargo.descripcion) : '<span style="color:#64748b">Sin descripción</span>'}</td>
                <td>S/ ${parseFloat(cargo.sueldo_base).toFixed(2)}</td>
                <td class="texto-derecha">
                    <button class="btn btn-editar" onclick='abrirModalEditar(${JSON.stringify(cargo)})'>Editar</button>
                    <button class="btn btn-eliminar" onclick="eliminarCargo(${cargo.id})">Eliminar</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        mostrarAlerta('No se pudo conectar con el servidor.', true);
    }
}

// ==========================================================
// 2. ABRIR MODAL (MODO CREAR O MODO EDITAR)
// ==========================================================
document.getElementById('btnNuevo').addEventListener('click', () => {
    formCargo.reset();
    document.getElementById('cargoId').value = ''; // ID vacío indica INSERT
    document.getElementById('tituloModal').textContent = 'Nuevo Cargo';
    modalCargo.showModal();
});

document.getElementById('btnCancelar').addEventListener('click', () => {
    modalCargo.close();
});

function abrirModalEditar(cargo) {
    document.getElementById('cargoId').value = cargo.id; // ID lleno indica UPDATE
    document.getElementById('nombre').value = cargo.nombre;
    document.getElementById('descripcion').value = cargo.descripcion || '';
    document.getElementById('sueldo_base').value = cargo.sueldo_base;
    document.getElementById('tituloModal').textContent = `Editar Cargo #${cargo.id}`;
    modalCargo.showModal();
}

// ==========================================================
// 3. GUARDAR DATOS AL ENVIAR EL FORMULARIO (POST / PUT)
// ==========================================================
formCargo.addEventListener('submit', async (evento) => {
    evento.preventDefault(); // Evita que la página se recargue

    const id = document.getElementById('cargoId').value;
    const datos = {
        nombre: document.getElementById('nombre').value.trim(),
        descripcion: document.getElementById('descripcion').value.trim(),
        sueldo_base: parseFloat(document.getElementById('sueldo_base').value)
    };

    // Si hay ID usamos PUT (actualizar); si no hay ID usamos POST (crear)
    const url = id ? `${API_URL}/${id}` : API_URL;
    const metodo = id ? 'PUT' : 'POST';

    try {
        const respuesta = await fetch(url, {
            method: metodo,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datos)
        });

        const resultado = await respuesta.json();
        modalCargo.close();

        if (respuesta.ok) {
            mostrarAlerta(resultado.mensaje);
            cargarCargos(); // Refresca la tabla automáticamente
        } else {
            mostrarAlerta(resultado.error, true);
        }
    } catch (error) {
        mostrarAlerta('Error de red al guardar los datos.', true);
    }
});

// ==========================================================
// 4. ELIMINAR REGISTRO (DELETE)
// ==========================================================
async function eliminarCargo(id) {
    const confirmado = confirm('¿Estás seguro de eliminar este cargo?');
    if (!confirmado) return;

    try {
        const respuesta = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        const resultado = await respuesta.json();

        if (respuesta.ok) {
            mostrarAlerta(resultado.mensaje);
            cargarCargos();
        } else {
            mostrarAlerta(resultado.error, true);
        }
    } catch (error) {
        mostrarAlerta('Error de red al intentar eliminar.', true);
    }
}

// ==========================================================
// FUNCIONES AUXILIARES
// ==========================================================
function mostrarAlerta(mensaje, esError = false) {
    alerta.textContent = mensaje;
    alerta.className = esError ? 'alerta error' : 'alerta';
    setTimeout(() => {
        alerta.classList.add('oculto');
    }, 4000);
}

// Evita problemas si alguien escribe símbolos como < o > en el texto
function escaparHTML(texto) {
    const div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
}
