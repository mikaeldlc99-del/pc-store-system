// Importación de librerías necesarias
const express = require('express');
const mysql = require('mysql2/promise'); // Versión con promesas (async/await)
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();

// Middlewares: permiten recibir datos en formato JSON y habilitar CORS
app.use(cors());
app.use(express.json());

// Sirve automáticamente los archivos HTML, CSS y JS dentro de la carpeta "public"
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================================
// CONFIGURACIÓN DE CONEXIÓN A MYSQL
// ==========================================================
const pool = mysql.createPool({
    host: '127.0.0.1',
    port: 3306,               // Puerto por defecto de MySQL
    user: 'root',             // Tu usuario de MySQL
    password: '',             // IMPORTANTE: Escribe aquí tu clave de MySQL si tienes una
    database: 'pc_store_db',  // Nombre de la base de datos que ya creaste
    waitForConnections: true,
    connectionLimit: 10
});

// Prueba rápida al iniciar para confirmar que MySQL respondió
pool.getConnection()
    .then(conn => {
        console.log('Conectado exitosamente a MySQL (pc_store_db)');
        conn.release();
    })
    .catch(err => {
        console.error('Error conectando a MySQL:', err.message);
    });

// ==========================================================
// RUTAS DE LA API REST PARA LA TABLA: CARGOS
// ==========================================================

// 1. OBTENER TODOS LOS CARGOS (GET /api/cargos)
app.get('/api/cargos', async (req, res) => {
    try {
        const [filas] = await pool.query('SELECT * FROM cargos ORDER BY id ASC');
        res.json(filas); // Devuelve el arreglo de cargos en formato JSON
    } catch (error) {
        res.status(500).json({ error: 'Error al consultar los cargos: ' + error.message });
    }
});

// 2. CREAR UN NUEVO CARGO (POST /api/cargos)
app.post('/api/cargos', async (req, res) => {
    const { nombre, descripcion, sueldo_base } = req.body;
    try {
        // Los signos "?" protegen contra inyección SQL
        await pool.query(
            'INSERT INTO cargos (nombre, descripcion, sueldo_base) VALUES (?, ?, ?)',
            [nombre, descripcion, sueldo_base]
        );
        res.status(201).json({ mensaje: 'Cargo registrado correctamente.' });
    } catch (error) {
        // El código ER_DUP_ENTRY ocurre si intentan repetir un nombre UNIQUE
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Ya existe un cargo registrado con ese nombre.' });
        }
        res.status(400).json({ error: 'No se pudo registrar el cargo.' });
    }
});

// 3. ACTUALIZAR UN CARGO EXISTENTE (PUT /api/cargos/:id)
app.put('/api/cargos/:id', async (req, res) => {
    const { id } = req.params; // Captura el ID que viene en la URL
    const { nombre, descripcion, sueldo_base } = req.body;
    try {
        await pool.query(
            'UPDATE cargos SET nombre = ?, descripcion = ?, sueldo_base = ? WHERE id = ?',
            [nombre, descripcion, sueldo_base, id]
        );
        res.json({ mensaje: 'Cargo actualizado correctamente.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Ya existe otro cargo con ese nombre.' });
        }
        res.status(400).json({ error: 'No se pudo actualizar el cargo.' });
    }
});

// 4. ELIMINAR UN CARGO (DELETE /api/cargos/:id)
app.delete('/api/cargos/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await pool.query('DELETE FROM cargos WHERE id = ?', [id]);
        res.json({ mensaje: 'Cargo eliminado correctamente.' });
    } catch (error) {
        // El código ER_ROW_IS_REFERENCED_2 salta por la regla ON DELETE RESTRICT de MySQL
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(400).json({ 
                error: 'No se puede eliminar: existen empleados asignados a este puesto.' 
            });
        }
        res.status(400).json({ error: 'Error al eliminar el cargo.' });
    }
});

// ==========================================================
// RUTAS DE LA API REST PARA LA TABLA: EMPLEADOS
// ==========================================================
// 1. LISTAR EMPLEADOS CON EL NOMBRE DE SU CARGO (JOIN)
app.get('/api/empleados', async (req, res) => {
    try {
        const sql = `
            SELECT e.id, e.cargo_id, c.nombre AS cargo_nombre, 
                   e.tipo_documento, e.numero_documento, e.nombres, e.apellidos, 
                   e.email, e.telefono, DATE_FORMAT(e.fecha_ingreso, '%Y-%m-%d') AS fecha_ingreso, e.activo
            FROM empleados e
            INNER JOIN cargos c ON e.cargo_id = c.id
            ORDER BY e.id ASC
        `;
        const [filas] = await pool.query(sql);
        res.json(filas);
    } catch (error) {
        res.status(500).json({ error: 'Error al consultar empleados: ' + error.message });
    }
});

// 2. CREAR NUEVO EMPLEADO (POST)
app.post('/api/empleados', async (req, res) => {
    const { cargo_id, tipo_documento, numero_documento, nombres, apellidos, email, telefono, password, fecha_ingreso } = req.body;
    try {
        // Encriptamos la contraseña antes de guardarla en MySQL
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(password, salt);

        await pool.query(
            `INSERT INTO empleados (cargo_id, tipo_documento, numero_documento, nombres, apellidos, email, telefono, password_hash, fecha_ingreso)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [cargo_id, tipo_documento, numero_documento, nombres, apellidos, email, telefono, password_hash, fecha_ingreso]
        );
        res.status(201).json({ mensaje: 'Empleado registrado correctamente.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'El número de documento o correo ya está registrado.' });
        }
        res.status(400).json({ error: 'Error al registrar empleado: ' + error.message });
    }
});

// 3. ACTUALIZAR EMPLEADO (PUT)
app.put('/api/empleados/:id', async (req, res) => {
    const { id } = req.params;
    const { cargo_id, tipo_documento, numero_documento, nombres, apellidos, email, telefono, password, fecha_ingreso, activo } = req.body;
    try {
        if (password && password.trim() !== '') {
            // Si escribió una nueva clave, la encriptamos y actualizamos
            const password_hash = await bcrypt.hash(password, 10);
            await pool.query(
                `UPDATE empleados SET cargo_id=?, tipo_documento=?, numero_documento=?, nombres=?, apellidos=?, email=?, telefono=?, password_hash=?, fecha_ingreso=?, activo=? WHERE id=?`,
                [cargo_id, tipo_documento, numero_documento, nombres, apellidos, email, telefono, password_hash, fecha_ingreso, activo, id]
            );
        } else {
            // Si dejó la clave vacía, mantenemos su contraseña anterior
            await pool.query(
                `UPDATE empleados SET cargo_id=?, tipo_documento=?, numero_documento=?, nombres=?, apellidos=?, email=?, telefono=?, fecha_ingreso=?, activo=? WHERE id=?`,
                [cargo_id, tipo_documento, numero_documento, nombres, apellidos, email, telefono, fecha_ingreso, activo, id]
            );
        }
        res.json({ mensaje: 'Empleado actualizado correctamente.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'El documento o correo pertenece a otro empleado.' });
        }
        res.status(400).json({ error: 'Error al actualizar empleado.' });
    }
});

// 4. ELIMINAR EMPLEADO (DELETE)
app.delete('/api/empleados/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await pool.query('DELETE FROM empleados WHERE id = ?', [id]);
        res.json({ mensaje: 'Empleado eliminado correctamente.' });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(400).json({ 
                error: 'No se puede eliminar: este empleado tiene ventas o movimientos registrados. Márcalo como Inactivo en Editar.' 
            });
        }
        res.status(400).json({ error: 'Error al eliminar empleado.' });
    }
});

// ==========================================================
// RUTAS DE LA API REST PARA CATÁLOGO (CATEGORÍAS, MARCAS, PRODUCTOS)
// ==========================================================

// 1. LISTAR CATEGORÍAS Y MARCAS (Para llenar los <select>)
app.get('/api/categorias', async (req, res) => {
    const [filas] = await pool.query('SELECT id, nombre FROM categorias WHERE activo = 1 ORDER BY nombre ASC');
    res.json(filas);
});

app.post('/api/categorias', async (req, res) => {
    const { nombre, categoria_padre_id } = req.body;
    const slug = nombre.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
    try {
        const [result] = await pool.query(
            'INSERT INTO categorias (nombre, slug, categoria_padre_id) VALUES (?, ?, ?)',
            [nombre.trim(), slug, categoria_padre_id || null]
        );
        res.status(201).json({ id: result.insertId, nombre: nombre.trim() });
    } catch (error) {
        res.status(400).json({ error: 'Esa categoría ya existe.' });
    }
});


app.get('/api/marcas', async (req, res) => {
    const [filas] = await pool.query('SELECT id, nombre FROM marcas WHERE activo = 1 ORDER BY nombre ASC');
    res.json(filas);
});

app.post('/api/marcas', async (req, res) => {
    const { nombre, pais_origen } = req.body;
    try {
        const [result] = await pool.query('INSERT INTO marcas (nombre, pais_origen) VALUES (?, ?)', [nombre.trim(), pais_origen || null]);
        res.status(201).json({ id: result.insertId, nombre: nombre.trim() });
    } catch (error) {
        res.status(400).json({ error: 'Esa marca ya existe.' });
    }
});

// 2. LISTAR PRODUCTOS CON CATEGORÍA, MARCA Y STOCK TOTAL (JOIN)
app.get('/api/productos', async (req, res) => {
    try {
        const sql = `
            SELECT p.*, c.nombre AS categoria_nombre, m.nombre AS marca_nombre,
                   COALESCE(SUM(i.stock_actual), 0) AS stock_total
            FROM productos p
            INNER JOIN categorias c ON p.categoria_id = c.id
            INNER JOIN marcas m ON p.marca_id = m.id
            LEFT JOIN inventario i ON p.id = i.producto_id
            GROUP BY p.id
            ORDER BY p.id DESC
        `;
        const [filas] = await pool.query(sql);
        res.json(filas);
    } catch (error) {
        res.status(500).json({ error: 'Error al listar productos: ' + error.message });
    }
});

// 3. CREAR PRODUCTO (POST)
app.post('/api/productos', async (req, res) => {
    const {
        categoria_id, marca_id, sku, codigo_barras, nombre, modelo,
        especificaciones, precio_compra, precio_venta, requiere_serie,
        garantia_meses, stock_minimo
    } = req.body;

    try {
        const jsonSpecs = especificaciones ? JSON.stringify(especificaciones) : null;
        await pool.query(
            `INSERT INTO productos 
            (categoria_id, marca_id, sku, codigo_barras, nombre, modelo, especificaciones, precio_compra, precio_venta, requiere_serie, garantia_meses, stock_minimo)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                categoria_id, marca_id, sku, codigo_barras || null, nombre, modelo,
                jsonSpecs, precio_compra, precio_venta, requiere_serie ? 1 : 0,
                garantia_meses, stock_minimo
            ]
        );
        res.status(201).json({ mensaje: 'Producto registrado en el catálogo.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'El SKU o código de barras ya pertenece a otro producto.' });
        }
        res.status(400).json({ error: 'Error al guardar producto: ' + error.message });
    }
});

// 4. ACTUALIZAR PRODUCTO (PUT)
app.put('/api/productos/:id', async (req, res) => {
    const { id } = req.params;
    const {
        categoria_id, marca_id, sku, codigo_barras, nombre, modelo,
        especificaciones, precio_compra, precio_venta, requiere_serie,
        garantia_meses, stock_minimo, activo
    } = req.body;

    try {
        const jsonSpecs = especificaciones ? JSON.stringify(especificaciones) : null;
        await pool.query(
            `UPDATE productos SET 
                categoria_id=?, marca_id=?, sku=?, codigo_barras=?, nombre=?, modelo=?,
                especificaciones=?, precio_compra=?, precio_venta=?, requiere_serie=?,
                garantia_meses=?, stock_minimo=?, activo=?
             WHERE id=?`,
            [
                categoria_id, marca_id, sku, codigo_barras || null, nombre, modelo,
                jsonSpecs, precio_compra, precio_venta, requiere_serie ? 1 : 0,
                garantia_meses, stock_minimo, activo ? 1 : 0, id
            ]
        );
        res.json({ mensaje: 'Producto actualizado correctamente.' });
    } catch (error) {
        res.status(400).json({ error: 'Error al actualizar producto: ' + error.message });
    }
});

// 5. ELIMINAR PRODUCTO (DELETE)
app.delete('/api/productos/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM productos WHERE id = ?', [req.params.id]);
        res.json({ mensaje: 'Producto eliminado del catálogo.' });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(400).json({ error: 'No se puede eliminar: tiene movimientos, compras o ventas asociadas.' });
        }
        res.status(400).json({ error: 'Error al eliminar producto.' });
    }
});

// ==========================================================
// RUTAS DE LA API REST PARA ALMACÉN E INVENTARIO
// ==========================================================

// 1. LISTAR ALMACENES ACTIVOS
app.get('/api/almacenes', async (req, res) => {
    const [filas] = await pool.query('SELECT * FROM almacenes WHERE activo = 1 ORDER BY id ASC');
    res.json(filas);
});

// 2. CREAR NUEVO ALMACÉN / SEDE
app.post('/api/almacenes', async (req, res) => {
    const { nombre, direccion, telefono, es_tienda_principal } = req.body;
    try {
        await pool.query(
            'INSERT INTO almacenes (nombre, direccion, telefono, es_tienda_principal) VALUES (?, ?, ?, ?)',
            [nombre.trim(), direccion.trim(), telefono || null, es_tienda_principal ? 1 : 0]
        );
        res.status(201).json({ mensaje: 'Almacén registrado correctamente.' });
    } catch (error) {
        res.status(400).json({ error: 'Ya existe un almacén con ese nombre.' });
    }
});

// 3. CONSULTAR STOCK POR ALMACÉN (O TODOS)
app.get('/api/inventario', async (req, res) => {
    const { almacen_id } = req.query;
    try {
        let sql = `
            SELECT i.almacen_id, a.nombre AS almacen_nombre,
                   i.producto_id, p.sku, p.nombre AS producto_nombre, p.requiere_serie, p.stock_minimo,
                   i.stock_actual, i.stock_reservado, i.ubicacion_pasillo,
                   DATE_FORMAT(i.actualizado_en, '%d/%m/%Y %H:%i') AS actualizado_en
            FROM inventario i
            INNER JOIN almacenes a ON i.almacen_id = a.id
            INNER JOIN productos p ON i.producto_id = p.id
        `;
        const params = [];
        if (almacen_id) {
            sql += ' WHERE i.almacen_id = ?';
            params.push(almacen_id);
        }
        sql += ' ORDER BY a.id ASC, p.nombre ASC';

        const [filas] = await pool.query(sql, params);
        res.json(filas);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 4. ACTUALIZAR UBICACIÓN EN PASILLO/ESTANTE
app.put('/api/inventario/ubicacion', async (req, res) => {
    const { almacen_id, producto_id, ubicacion_pasillo } = req.body;
    try {
        await pool.query(
            'UPDATE inventario SET ubicacion_pasillo = ? WHERE almacen_id = ? AND producto_id = ?',
            [ubicacion_pasillo.trim(), almacen_id, producto_id]
        );
        res.json({ mensaje: 'Ubicación de estante actualizada.' });
    } catch (error) {
        res.status(400).json({ error: 'No se pudo actualizar la ubicación.' });
    }
});

// 5. VER NÚMEROS DE SERIE POR PRODUCTO Y ALMACÉN
app.get('/api/series', async (req, res) => {
    const { producto_id, almacen_id } = req.query;
    try {
        const [filas] = await pool.query(
            `SELECT id, numero_serie, estado, DATE_FORMAT(fecha_ingreso, '%d/%m/%Y') AS fecha_ingreso
             FROM productos_series
             WHERE producto_id = ? AND almacen_id = ?
             ORDER BY estado ASC, id DESC`,
            [producto_id, almacen_id]
        );
        res.json(filas);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 6. INGRESO DIRECTO DE STOCK / SERIES (Con transacción SQL)
app.post('/api/inventario/ingreso', async (req, res) => {
    const { almacen_id, producto_id, empleado_id, cantidad, series, observacion } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        // Obtener stock anterior
        const [invRows] = await conn.query(
            'SELECT stock_actual FROM inventario WHERE almacen_id = ? AND producto_id = ? FOR UPDATE',
            [almacen_id, producto_id]
        );
        const stockAnterior = invRows.length > 0 ? invRows[0].stock_actual : 0;
        const stockNuevo = stockAnterior + Number(cantidad);

        // Insertar o actualizar tabla inventario
        await conn.query(
            `INSERT INTO inventario (almacen_id, producto_id, stock_actual)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE stock_actual = stock_actual + ?`,
            [almacen_id, producto_id, cantidad, cantidad]
        );

        // Si enviaron números de serie, registrarlos en productos_series
        if (Array.isArray(series) && series.length > 0) {
            for (const sn of series) {
                await conn.query(
                    'INSERT INTO productos_series (producto_id, almacen_id, numero_serie, estado) VALUES (?, ?, ?, "disponible")',
                    [producto_id, almacen_id, sn.trim()]
                );
            }
        }

        // Registrar movimiento en el Kardex
        await conn.query(
            `INSERT INTO movimientos_inventario 
            (almacen_id, producto_id, empleado_id, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, observacion)
            VALUES (?, ?, ?, 'ajuste_positivo', ?, ?, ?, ?)`,
            [almacen_id, producto_id, empleado_id, cantidad, stockAnterior, stockNuevo, observacion || 'Ingreso manual de almacén']
        );

        await conn.commit();
        res.status(201).json({ mensaje: 'Stock e ingreso registrados correctamente en Kardex.' });
    } catch (error) {
        await conn.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Uno de los números de serie ya existe en el sistema.' });
        }
        res.status(400).json({ error: 'Error en ingreso: ' + error.message });
    } finally {
        conn.release();
    }
});

// 7. CONSULTAR ÚLTIMOS 30 MOVIMIENTOS DEL KARDEX
app.get('/api/kardex', async (req, res) => {
    try {
        const sql = `
            SELECT m.id, DATE_FORMAT(m.creado_en, '%d/%m/%Y %H:%i') AS fecha,
                   a.nombre AS almacen, p.sku, p.nombre AS producto,
                   m.tipo_movimiento, m.cantidad, m.stock_anterior, m.stock_nuevo,
                   CONCAT(e.nombres, ' ', e.apellidos) AS empleado, m.observacion
            FROM movimientos_inventario m
            INNER JOIN almacenes a ON m.almacen_id = a.id
            INNER JOIN productos p ON m.producto_id = p.id
            INNER JOIN empleados e ON m.empleado_id = e.id
            ORDER BY m.id DESC LIMIT 30
        `;
        const [filas] = await pool.query(sql);
        res.json(filas);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================================
// RUTAS DE LA API REST PARA VENTAS (POS), CLIENTES Y PAGOS
// ==========================================================

// 1. LISTAR CLIENTES Y CREAR CLIENTE RÁPIDO
app.get('/api/clientes', async (req, res) => {
    const [filas] = await pool.query('SELECT * FROM clientes ORDER BY id DESC');
    res.json(filas);
});

app.post('/api/clientes', async (req, res) => {
    const { tipo_documento, numero_documento, nombre_razon_social, direccion_fiscal, email, telefono } = req.body;
    try {
        const [result] = await pool.query(
            `INSERT INTO clientes (tipo_documento, numero_documento, nombre_razon_social, direccion_fiscal, email, telefono)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [tipo_documento, numero_documento.trim(), nombre_razon_social.trim(), direccion_fiscal || null, email || null, telefono || null]
        );
        res.status(201).json({ id: result.insertId, mensaje: 'Cliente registrado.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Ya existe un cliente con ese DNI/RUC.' });
        }
        res.status(400).json({ error: 'Error al registrar cliente: ' + error.message });
    }
});

// 2. LISTAR MÉTODOS DE PAGO ACTIVOS
app.get('/api/metodos-pago', async (req, res) => {
    const [filas] = await pool.query('SELECT id, nombre FROM metodos_pago WHERE activo = 1 ORDER BY id ASC');
    res.json(filas);
});

// 3. OBTENER SERIES DISPONIBLES EN UNA SEDE (Para el carrito de ventas)
app.get('/api/series-disponibles', async (req, res) => {
    const { producto_id, almacen_id } = req.query;
    const [filas] = await pool.query(
        `SELECT id, numero_serie FROM productos_series 
         WHERE producto_id = ? AND almacen_id = ? AND estado = 'disponible'
         ORDER BY id ASC`,
        [producto_id, almacen_id]
    );
    res.json(filas);
});

// 4. HISTORIAL DE VENTAS EMITIDAS
app.get('/api/ventas', async (req, res) => {
    try {
        const sql = `
            SELECT v.id, v.tipo_comprobante, v.serie_comprobante, LPAD(v.correlativo_comprobante, 6, '0') AS correlativo,
                   DATE_FORMAT(v.fecha_venta, '%d/%m/%Y %H:%i') AS fecha,
                   c.nombre_razon_social AS cliente, c.numero_documento,
                   a.nombre AS almacen, CONCAT(e.nombres, ' ', e.apellidos) AS vendedor,
                   v.subtotal, v.igv, v.total, v.estado
            FROM ventas v
            INNER JOIN clientes c ON v.cliente_id = c.id
            INNER JOIN almacenes a ON v.almacen_id = a.id
            INNER JOIN empleados e ON v.empleado_id = e.id
            ORDER BY v.id DESC LIMIT 50
        `;
        const [filas] = await pool.query(sql);
        res.json(filas);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 5. VER DETALLE Y PAGOS DE UNA VENTA ESPECÍFICA
app.get('/api/ventas/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [items] = await pool.query(`
            SELECT dv.cantidad, dv.precio_unitario, dv.subtotal_linea,
                   p.sku, p.nombre AS producto, ps.numero_serie
            FROM detalle_ventas dv
            INNER JOIN productos p ON dv.producto_id = p.id
            LEFT JOIN productos_series ps ON dv.serie_id = ps.id
            WHERE dv.venta_id = ?
        `, [id]);

        const [pagos] = await pool.query(`
            SELECT pv.monto, pv.numero_operacion, mp.nombre AS metodo
            FROM pagos_venta pv
            INNER JOIN metodos_pago mp ON pv.metodo_pago_id = mp.id
            WHERE pv.venta_id = ?
        `, [id]);

        res.json({ items, pagos });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


// Obtener datos completos de una venta para imprimir Ticket / PDF
app.get('/api/ventas/:id/ticket', async (req, res) => {
    const { id } = req.params;
    try {
        const [[cabecera]] = await pool.query(`
            SELECT v.id, v.tipo_comprobante, v.serie_comprobante,
                   LPAD(v.correlativo_comprobante, 6, '0') AS correlativo,
                   DATE_FORMAT(v.fecha_venta, '%d/%m/%Y %H:%i:%s') AS fecha,
                   v.subtotal, v.igv, v.total,
                   c.tipo_documento, c.numero_documento, c.nombre_razon_social AS cliente, c.direccion_fiscal,
                   a.nombre AS almacen, a.direccion AS almacen_direccion, a.telefono AS almacen_telefono,
                   CONCAT(e.nombres, ' ', e.apellidos) AS vendedor
            FROM ventas v
            INNER JOIN clientes c ON v.cliente_id = c.id
            INNER JOIN almacenes a ON v.almacen_id = a.id
            INNER JOIN empleados e ON v.empleado_id = e.id
            WHERE v.id = ?
        `, [id]);

        const [items] = await pool.query(`
            SELECT dv.cantidad, dv.precio_unitario, dv.subtotal_linea,
                   p.sku, p.nombre AS producto, p.garantia_meses, ps.numero_serie
            FROM detalle_ventas dv
            INNER JOIN productos p ON dv.producto_id = p.id
            LEFT JOIN productos_series ps ON dv.serie_id = ps.id
            WHERE dv.venta_id = ?
        `, [id]);

        const [pagos] = await pool.query(`
            SELECT pv.monto, pv.numero_operacion, mp.nombre AS metodo
            FROM pagos_venta pv
            INNER JOIN metodos_pago mp ON pv.metodo_pago_id = mp.id
            WHERE pv.venta_id = ?
        `, [id]);

        res.json({ cabecera, items, pagos });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});




// 6. REGISTRAR NUEVA VENTA COMPLETA (Cabecera + Detalle + Pagos con Transacción)
app.post('/api/ventas', async (req, res) => {
    const { almacen_id, cliente_id, empleado_id, tipo_comprobante, items, pagos } = req.body;
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();

        // Definir serie según comprobante (B001, F001 o NV01)
        const serie = tipo_comprobante === 'FACTURA' ? 'F001' : (tipo_comprobante === 'BOLETA' ? 'B001' : 'NV01');

        // Calcular siguiente correlativo seguro
        const [corrRows] = await conn.query(
            'SELECT COALESCE(MAX(correlativo_comprobante), 0) + 1 AS siguiente FROM ventas WHERE tipo_comprobante = ? AND serie_comprobante = ? FOR UPDATE',
            [tipo_comprobante, serie]
        );
        const correlativo = corrRows.siguiente;

        // Calcular totales (los precios de catálogo incluyen IGV 18%)
        const total = items.reduce((acc, item) => acc + (Number(item.precio_unitario) * Number(item.cantidad)), 0);
        const subtotal = +(total / 1.18).toFixed(2);
        const igv = +(total - subtotal).toFixed(2);

        // Insertar cabecera en ventas
        const [ventaRes] = await conn.query(
            `INSERT INTO ventas (almacen_id, cliente_id, empleado_id, tipo_comprobante, serie_comprobante, correlativo_comprobante, subtotal, igv, total, estado)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pagado')`,
            [almacen_id, cliente_id, empleado_id, tipo_comprobante, serie, correlativo, subtotal, igv, total]
        );
        const ventaId = ventaRes.insertId;

        // Insertar líneas en detalle_ventas (El Trigger de MySQL descontará el stock y marcará la serie)
        for (const item of items) {
            const subLinea = Number(item.precio_unitario) * Number(item.cantidad);
            await conn.query(
                `INSERT INTO detalle_ventas (venta_id, producto_id, serie_id, cantidad, precio_unitario, subtotal_linea)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [ventaId, item.producto_id, item.serie_id || null, item.cantidad, item.precio_unitario, subLinea]
            );
        }

        // Insertar pagos en pagos_venta
        for (const pago of pagos) {
            await conn.query(
                `INSERT INTO pagos_venta (venta_id, metodo_pago_id, monto, numero_operacion)
                 VALUES (?, ?, ?, ?)`,
                [ventaId, pago.metodo_pago_id, pago.monto, pago.numero_operacion || null]
            );
        }

        await conn.commit();
        res.status(201).json({
            ventaId: ventaId,
            mensaje: `Venta ${serie}-${String(correlativo).padStart(6, '0')} emitida correctamente.`
        });
    } catch (error) {
        await conn.rollback();
        res.status(400).json({ error: 'No se pudo procesar la venta: ' + error.message });
    } finally {
        conn.release();
    }
});

// ==========================================================
// RUTAS DE LA API REST PARA PROVEEDORES Y COMPRAS
// ==========================================================

// 1. LISTAR PROVEEDORES Y CREAR NUEVO PROVEEDOR
app.get('/api/proveedores', async (req, res) => {
    const [filas] = await pool.query('SELECT * FROM proveedores WHERE activo = 1 ORDER BY razon_social ASC');
    res.json(filas);
});

app.post('/api/proveedores', async (req, res) => {
    const { ruc, razon_social, direccion, telefono, contacto_nombre, contacto_email } = req.body;
    try {
        const [result] = await pool.query(
            `INSERT INTO proveedores (ruc, razon_social, direccion, telefono, contacto_nombre, contacto_email)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [ruc.trim(), razon_social.trim(), direccion || null, telefono || null, contacto_nombre || null, contacto_email || null]
        );
        res.status(201).json({ id: result.insertId, mensaje: 'Proveedor registrado correctamente.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Ya existe un proveedor con ese RUC.' });
        }
        res.status(400).json({ error: 'Error al registrar proveedor: ' + error.message });
    }
});

// 2. HISTORIAL DE COMPRAS REGISTRADAS
app.get('/api/compras', async (req, res) => {
    try {
        const sql = `
            SELECT c.id, c.tipo_comprobante, c.serie_comprobante, c.correlativo_comprobante,
                   DATE_FORMAT(c.fecha_compra, '%d/%m/%Y') AS fecha,
                   p.razon_social AS proveedor, p.ruc,
                   a.nombre AS almacen, CONCAT(e.nombres, ' ', e.apellidos) AS empleado,
                   c.subtotal, c.igv, c.total, c.estado
            FROM compras c
            INNER JOIN proveedores p ON c.proveedor_id = p.id
            INNER JOIN almacenes a ON c.almacen_id = a.id
            INNER JOIN empleados e ON c.empleado_id = e.id
            ORDER BY c.id DESC LIMIT 50
        `;
        const [filas] = await pool.query(sql);
        res.json(filas);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 3. VER DETALLE DE UNA COMPRA
app.get('/api/compras/:id', async (req, res) => {
    try {
        const [items] = await pool.query(`
            SELECT dc.cantidad, dc.precio_unitario, dc.subtotal_linea,
                   pr.sku, pr.nombre AS producto
            FROM detalle_compras dc
            INNER JOIN productos pr ON dc.producto_id = pr.id
            WHERE dc.compra_id = ?
        `, [req.params.id]);
        res.json(items);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 4. REGISTRAR COMPRA COMPLETA (Cabecera + Detalle + Series + Kardex)
app.post('/api/compras', async (req, res) => {
    const {
        proveedor_id, almacen_id, empleado_id, tipo_comprobante,
        serie_comprobante, correlativo_comprobante, fecha_compra, items
    } = req.body;

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const total = items.reduce((acc, i) => acc + (Number(i.precio_unitario) * Number(i.cantidad)), 0);
        const subtotal = +(total / 1.18).toFixed(2);
        const igv = +(total - subtotal).toFixed(2);

        // Insertar cabecera de compra
        const [compraRes] = await conn.query(
            `INSERT INTO compras (proveedor_id, almacen_id, empleado_id, tipo_comprobante, serie_comprobante, correlativo_comprobante, fecha_compra, subtotal, igv, total, estado)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'recibido')`,
            [proveedor_id, almacen_id, empleado_id, tipo_comprobante, serie_comprobante.trim(), correlativo_comprobante.trim(), fecha_compra, subtotal, igv, total]
        );
        const compraId = compraRes.insertId;

        // Insertar líneas de detalle (El trigger de MySQL sumará stock y registrará Kardex)
        for (const item of items) {
            const subLinea = Number(item.precio_unitario) * Number(item.cantidad);
            await conn.query(
                `INSERT INTO detalle_compras (compra_id, producto_id, cantidad, precio_unitario, subtotal_linea)
                 VALUES (?, ?, ?, ?, ?)`,
                [compraId, item.producto_id, item.cantidad, item.precio_unitario, subLinea]
            );

            // Si el producto requiere números de serie, guardarlos como disponibles en ese almacén
            if (Array.isArray(item.series) && item.series.length > 0) {
                for (const sn of item.series) {
                    await conn.query(
                        'INSERT INTO productos_series (producto_id, almacen_id, numero_serie, estado) VALUES (?, ?, ?, "disponible")',
                        [item.producto_id, almacen_id, sn.trim()]
                    );
                }
            }
        }

        await conn.commit();
        res.status(201).json({ mensaje: 'Compra registrada y stock actualizado en almacén.' });
    } catch (error) {
        await conn.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Comprobante duplicado para este proveedor o número de serie ya existente.' });
        }
        res.status(400).json({ error: 'Error al registrar compra: ' + error.message });
    } finally {
        conn.release();
    }
});

// ==========================================================
// RUTAS DE LA API REST PARA SERVICIO TÉCNICO Y GARANTÍAS (RMA)
// ==========================================================

app.get('/api/rma/series-vendidas', async (req, res) => {
    const sql = `
        SELECT ps.id AS serie_id, ps.numero_serie, ps.producto_id, p.nombre AS producto,
               v.id AS venta_id, v.cliente_id, c.nombre_razon_social AS cliente
        FROM productos_series ps
        INNER JOIN productos p ON ps.producto_id = p.id
        LEFT JOIN detalle_ventas dv ON dv.serie_id = ps.id
        LEFT JOIN ventas v ON dv.venta_id = v.id
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE ps.estado = 'vendido'
        ORDER BY ps.id DESC
    `;
    const [filas] = await pool.query(sql);
    res.json(filas);
});

app.get('/api/rma', async (req, res) => {
    const sql = `
        SELECT g.*, DATE_FORMAT(g.fecha_recepcion, '%d/%m/%Y %H:%i') AS fecha,
               c.nombre_razon_social AS cliente, p.nombre AS producto, ps.numero_serie
        FROM garantias_rma g
        INNER JOIN clientes c ON g.cliente_id = c.id
        INNER JOIN productos p ON g.producto_id = p.id
        LEFT JOIN productos_series ps ON g.serie_id = ps.id
        ORDER BY g.id DESC
    `;
    const [filas] = await pool.query(sql);
    res.json(filas);
});

app.post('/api/rma', async (req, res) => {
    const { venta_id, producto_id, serie_id, cliente_id, empleado_id, descripcion_falla } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [rmaRes] = await conn.query(
            `INSERT INTO garantias_rma (venta_id, producto_id, serie_id, cliente_id, empleado_id, descripcion_falla, estado)
             VALUES (?, ?, ?, ?, ?, ?, 'recibido')`,
            [venta_id || null, producto_id, serie_id || null, cliente_id, empleado_id, descripcion_falla]
        );

        await conn.query(
            `INSERT INTO historial_rma (garantia_rma_id, empleado_id, estado_anterior, estado_nuevo, notas)
             VALUES (?, ?, NULL, 'recibido', 'Recepción inicial en servicio técnico')`,
            [rmaRes.insertId, empleado_id]
        );

        await conn.commit();
        res.status(201).json({ mensaje: 'Ticket RMA abierto correctamente.' });
    } catch (error) {
        await conn.rollback();
        res.status(400).json({ error: 'Error al abrir RMA: ' + error.message });
    } finally {
        conn.release();
    }
});

app.get('/api/rma/:id/historial', async (req, res) => {
    const sql = `
        SELECT h.estado_anterior, h.estado_nuevo, h.notas,
               DATE_FORMAT(h.creado_en, '%d/%m/%Y %H:%i') AS fecha,
               CONCAT(e.nombres, ' ', e.apellidos) AS tecnico
        FROM historial_rma h
        INNER JOIN empleados e ON h.empleado_id = e.id
        WHERE h.garantia_rma_id = ?
        ORDER BY h.id ASC
    `;
    const [filas] = await pool.query(sql, [req.params.id]);
    res.json(filas);
});

app.put('/api/rma/:id', async (req, res) => {
    const { id } = req.params;
    const { estado, diagnostico_tecnico, costo_reparacion, empleado_id, notas } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [actual] = await conn.query('SELECT estado FROM garantias_rma WHERE id = ? FOR UPDATE', [id]);
        const estadoAnterior = actual.estado;

        const fechaEntrega = estado === 'entregado' ? new Date() : null;
        await conn.query(
            `UPDATE garantias_rma SET estado = ?, diagnostico_tecnico = ?, costo_reparacion = ?, fecha_entrega = COALESCE(?, fecha_entrega) WHERE id = ?`,
            [estado, diagnostico_tecnico || null, costo_reparacion || 0, fechaEntrega, id]
        );

        await conn.query(
            `INSERT INTO historial_rma (garantia_rma_id, empleado_id, estado_anterior, estado_nuevo, notas)
             VALUES (?, ?, ?, ?, ?)`,
            [id, empleado_id, estadoAnterior, estado, notas]
        );

        await conn.commit();
        res.json({ mensaje: 'Ticket RMA actualizado.' });
    } catch (error) {
        await conn.rollback();
        res.status(400).json({ error: 'Error al actualizar RMA: ' + error.message });
    } finally {
        conn.release();
    }
});

// ==========================================================
// RUTA DE LA API REST PARA EL DASHBOARD PRINCIPAL
// ==========================================================
app.get('/api/dashboard', async (req, res) => {
    try {
        // 1. Ventas de hoy
        const [[hoy]] = await pool.query(`
            SELECT COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS total
            FROM ventas
            WHERE DATE(fecha_venta) = CURDATE() AND estado = 'pagado'
        `);

        // 2. Ventas del mes actual
        const [[mes]] = await pool.query(`
            SELECT COALESCE(SUM(total), 0) AS total
            FROM ventas
            WHERE YEAR(fecha_venta) = YEAR(CURDATE())
              AND MONTH(fecha_venta) = MONTH(CURDATE())
              AND estado = 'pagado'
        `);

        // 3. Tickets RMA aún abiertos (no entregados ni rechazados)
        const [[rma]] = await pool.query(`
            SELECT COUNT(*) AS abiertos
            FROM garantias_rma
            WHERE estado NOT IN ('entregado', 'rechazado')
        `);

        // 4. Productos cuyo stock actual es menor o igual al stock mínimo
        const [criticos] = await pool.query(`
            SELECT p.sku, p.nombre AS producto, p.stock_minimo,
                   a.nombre AS almacen, i.stock_actual
            FROM inventario i
            INNER JOIN productos p ON i.producto_id = p.id
            INNER JOIN almacenes a ON i.almacen_id = a.id
            WHERE i.stock_actual <= p.stock_minimo AND p.activo = 1
            ORDER BY i.stock_actual ASC
        `);

        res.json({
            ventasHoy: hoy,
            ventasMes: mes.total,
            rmaAbiertos: rma.abiertos,
            productosCriticos: criticos
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================================
// RUTA DE AUTENTICACIÓN (LOGIN DE EMPLEADOS)
// ==========================================================
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const sql = `
            SELECT e.id, e.nombres, e.apellidos, e.email, e.password_hash, e.activo,
                   c.nombre AS cargo
            FROM empleados e
            INNER JOIN cargos c ON e.cargo_id = c.id
            WHERE e.email = ?
        `;
        const [filas] = await pool.query(sql, [email]);

        if (filas.length === 0) {
            return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
        }

        const emp = filas[0];
        if (!emp.activo) {
            return res.status(403).json({ error: 'Tu usuario se encuentra inactivo. Contacta al administrador.' });
        }

        // Comparar contraseña ingresada con el hash encriptado en MySQL
        const esValida = await bcrypt.compare(password, emp.password_hash);
        if (!esValida) {
            return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
        }

        res.json({
            usuario: {
                id: emp.id,
                nombres: emp.nombres,
                apellidos: emp.apellidos,
                email: emp.email,
                cargo: emp.cargo
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Error en servidor: ' + error.message });
    }
});



// ==========================================================
// ENCENDER EL SERVIDOR EN EL PUERTO 3000
// ==========================================================
const PUERTO = 3000;
app.listen(PUERTO, () => {
    console.log(`Servidor web listo en: http://localhost:${PUERTO}/cargos/`);
});