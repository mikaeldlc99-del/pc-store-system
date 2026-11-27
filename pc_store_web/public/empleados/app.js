const API_EMPLEADOS = '/api/empleados';
const API_CARGOS = '/api/cargos';

const tablaEmpleados = document.getElementById('tablaEmpleados');
const modalEmpleado = document.getElementById('modalEmpleado');
const formEmpleado = document.getElementById('formEmpleado');
const selectCargo = document.getElementById('cargo_id');

document.addEventListener('DOMContentLoaded', () => {
    cargarSelectCargos();
    cargarEmpleados();
});

// 1. Llenar el <select> con los cargos desde MySQL
async function cargarSelectCargos() {
    const res = await fetch(API_CARGOS);
    const cargos = await res.json();
    selectCargo.innerHTML = '<option value="">-- Seleccione un cargo --</option>' +
        cargos.map(c => `<option value="${c.id}">${escaparHTML(c.nombre)} (S/ ${c.sueldo_base})</option>`).join('');
}

// 2. Listar empleados en la tabla
async function cargarEmpleados() {
    const res = await fetch(API_EMPLEADOS);
    const empleados = await res.json();

    tablaEmpleados.innerHTML = empleados.map(emp => `
        <tr>
            <td>${emp.id}</td>
            <td><strong>${emp.tipo_documento}:</strong> ${escaparHTML(emp.numero_documento)}</td>
            <td>${escaparHTML(emp.nombres)} ${escaparHTML(emp.apellidos)}</td>
            <td>${escaparHTML(emp.cargo_nombre)}</td>
            <td>
                <div>${escaparHTML(emp.email)}</div>
                <small style="color: var(--texto-secundario)">${escaparHTML(emp.telefono || '')}</small>
            </td>
            <td>
                <span class="badge ${emp.activo ? 'badge-activo' : 'badge-inactivo'}">
                    ${emp.activo ? 'Activo' : 'Inactivo'}
                </span>
            </td>
            <td class="texto-derecha">
                <button class="btn btn-editar" onclick='abrirEditar(${JSON.stringify(emp)})'>Editar</button>
                <button class="btn btn-eliminar" onclick="eliminarEmpleado(${emp.id})">Eliminar</button>
            </td>
        </tr>
    `).join('');
}

// 3. Abrir Modal Nuevo
document.getElementById('btnNuevo').addEventListener('click', () => {
    formEmpleado.reset();
    document.getElementById('empleadoId').value = '';
    document.getElementById('tituloModal').textContent = 'Nuevo Empleado';
    document.getElementById('password').required = true;
    document.getElementById('labelPassword').textContent = 'Contraseña *';
    document.getElementById('grupoEstado').style.display = 'none';
    document.getElementById('fecha_ingreso').value = new Date().toISOString().split('T')[0];
    modalEmpleado.showModal();
});

document.getElementById('btnCancelar').addEventListener('click', () => modalEmpleado.close());

// 4. Abrir Modal Editar
function abrirEditar(emp) {
    document.getElementById('empleadoId').value = emp.id;
    document.getElementById('tipo_documento').value = emp.tipo_documento;
    document.getElementById('numero_documento').value = emp.numero_documento;
    document.getElementById('nombres').value = emp.nombres;
    document.getElementById('apellidos').value = emp.apellidos;
    document.getElementById('cargo_id').value = emp.cargo_id;
    document.getElementById('fecha_ingreso').value = emp.fecha_ingreso;
    document.getElementById('email').value = emp.email;
    document.getElementById('telefono').value = emp.telefono || '';
    
    // Al editar, la contraseña es opcional
    document.getElementById('password').value = '';
    document.getElementById('password').required = false;
    document.getElementById('labelPassword').textContent = 'Nueva Contraseña (opcional)';
    
    document.getElementById('grupoEstado').style.display = 'flex';
    document.getElementById('activo').value = emp.activo ? '1' : '0';
    document.getElementById('tituloModal').textContent = `Editar Empleado #${emp.id}`;
    modalEmpleado.showModal();
}

// 5. Guardar (POST o PUT)
formEmpleado.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('empleadoId').value;

    const datos = {
        cargo_id: document.getElementById('cargo_id').value,
        tipo_documento: document.getElementById('tipo_documento').value,
        numero_documento: document.getElementById('numero_documento').value.trim(),
        nombres: document.getElementById('nombres').value.trim(),
        apellidos: document.getElementById('apellidos').value.trim(),
        email: document.getElementById('email').value.trim(),
        telefono: document.getElementById('telefono').value.trim(),
        password: document.getElementById('password').value,
        fecha_ingreso: document.getElementById('fecha_ingreso').value,
        activo: document.getElementById('activo').value === '1'
    };

    const res = await fetch(id ? `${API_EMPLEADOS}/${id}` : API_EMPLEADOS, {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    });

    const resultado = await res.json();
    modalEmpleado.close();
    if (res.ok) {
        mostrarAlerta(resultado.mensaje);
        cargarEmpleados();
    } else {
        mostrarAlerta(resultado.error, true);
    }
});

// 6. Eliminar
async function eliminarEmpleado(id) {
    if (!confirm('¿Deseas eliminar este empleado?')) return;
    const res = await fetch(`${API_EMPLEADOS}/${id}`, { method: 'DELETE' });
    const resultado = await res.json();
    if (res.ok) {
        mostrarAlerta(resultado.mensaje);
        cargarEmpleados();
    } else {
        mostrarAlerta(resultado.error, true);
    }
}
