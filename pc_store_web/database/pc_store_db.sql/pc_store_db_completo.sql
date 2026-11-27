-- ============================================================================
-- SISTEMA DE GESTION INTEGRAL: TIENDA DE COMPONENTES DE PC Y LAPTOPS (PERU)
-- Base de Datos: pc_store_db (Version Enterprise 2.0)
-- Motor: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- ============================================================================

CREATE DATABASE IF NOT EXISTS pc_store_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pc_store_db;

-- ============================================================================
-- MODULO 1: RECURSOS HUMANOS
-- ============================================================================

CREATE TABLE cargos (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL UNIQUE,
  descripcion VARCHAR(255),
  sueldo_base DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE empleados (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cargo_id TINYINT UNSIGNED NOT NULL,
  tipo_documento ENUM('DNI', 'CE', 'PASAPORTE') NOT NULL DEFAULT 'DNI',
  numero_documento VARCHAR(15) NOT NULL UNIQUE,
  nombres VARCHAR(80) NOT NULL,
  apellidos VARCHAR(80) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  telefono VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  fecha_ingreso DATE NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_empleados_cargo
    FOREIGN KEY (cargo_id) REFERENCES cargos(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- MODULO 2: CATALOGO DE PRODUCTOS
-- ============================================================================

CREATE TABLE categorias (
  id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  categoria_padre_id SMALLINT UNSIGNED NULL,
  nombre VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_categorias_padre
    FOREIGN KEY (categoria_padre_id) REFERENCES categorias(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE marcas (
  id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL UNIQUE,
  pais_origen VARCHAR(50),
  activo BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE productos (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  categoria_id SMALLINT UNSIGNED NOT NULL,
  marca_id SMALLINT UNSIGNED NOT NULL,
  sku VARCHAR(40) NOT NULL UNIQUE,
  codigo_barras VARCHAR(50) UNIQUE,
  nombre VARCHAR(180) NOT NULL,
  modelo VARCHAR(80) NOT NULL,
  especificaciones JSON NULL COMMENT 'Ej: {"socket": "AM5", "ram": "16GB DDR5"}',
  precio_compra DECIMAL(10, 2) NOT NULL,
  precio_venta DECIMAL(10, 2) NOT NULL,
  requiere_serie BOOLEAN NOT NULL DEFAULT TRUE,
  garantia_meses TINYINT UNSIGNED NOT NULL DEFAULT 12,
  stock_minimo SMALLINT UNSIGNED NOT NULL DEFAULT 3,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_productos_categoria
    FOREIGN KEY (categoria_id) REFERENCES categorias(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_productos_marca
    FOREIGN KEY (marca_id) REFERENCES marcas(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- MODULO 3: ALMACEN E INVENTARIO (KARDEX Y SERIES)
-- ============================================================================

CREATE TABLE almacenes (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL UNIQUE,
  direccion VARCHAR(200) NOT NULL,
  ubigeo CHAR(6) NULL,
  telefono VARCHAR(20),
  es_tienda_principal BOOLEAN NOT NULL DEFAULT FALSE,
  activo BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE inventario (
  almacen_id TINYINT UNSIGNED NOT NULL,
  producto_id INT UNSIGNED NOT NULL,
  stock_actual INT NOT NULL DEFAULT 0,
  stock_reservado INT NOT NULL DEFAULT 0,
  ubicacion_pasillo VARCHAR(30) NULL,
  actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (almacen_id, producto_id),
  CONSTRAINT fk_inventario_almacen
    FOREIGN KEY (almacen_id) REFERENCES almacenes(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_inventario_producto
    FOREIGN KEY (producto_id) REFERENCES productos(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE productos_series (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  producto_id INT UNSIGNED NOT NULL,
  almacen_id TINYINT UNSIGNED NOT NULL,
  numero_serie VARCHAR(100) NOT NULL UNIQUE,
  estado ENUM('disponible', 'reservado', 'vendido', 'garantia', 'defectuoso') NOT NULL DEFAULT 'disponible',
  fecha_ingreso TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_series_producto
    FOREIGN KEY (producto_id) REFERENCES productos(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_series_almacen
    FOREIGN KEY (almacen_id) REFERENCES almacenes(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE movimientos_inventario (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  almacen_id TINYINT UNSIGNED NOT NULL,
  producto_id INT UNSIGNED NOT NULL,
  empleado_id INT UNSIGNED NOT NULL,
  tipo_movimiento ENUM('entrada_compra', 'salida_venta', 'ajuste_positivo', 'ajuste_negativo', 'traslado_entrada', 'traslado_salida', 'devolucion') NOT NULL,
  cantidad INT NOT NULL,
  stock_anterior INT NOT NULL,
  stock_nuevo INT NOT NULL,
  referencia_documento VARCHAR(50) NULL,
  observacion VARCHAR(255),
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_mov_almacen FOREIGN KEY (almacen_id) REFERENCES almacenes(id),
  CONSTRAINT fk_mov_producto FOREIGN KEY (producto_id) REFERENCES productos(id),
  CONSTRAINT fk_mov_empleado FOREIGN KEY (empleado_id) REFERENCES empleados(id)
) ENGINE=InnoDB;

-- ============================================================================
-- MODULO 4: PROVEEDORES Y COMPRAS (ABASTECIMIENTO)
-- ============================================================================

CREATE TABLE proveedores (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ruc CHAR(11) NOT NULL UNIQUE,
  razon_social VARCHAR(150) NOT NULL,
  nombre_comercial VARCHAR(120),
  contacto_nombre VARCHAR(100),
  telefono VARCHAR(20),
  email VARCHAR(120),
  direccion VARCHAR(200),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE compras (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  proveedor_id INT UNSIGNED NOT NULL,
  almacen_id TINYINT UNSIGNED NOT NULL,
  empleado_id INT UNSIGNED NOT NULL,
  tipo_comprobante ENUM('FACTURA', 'BOLETA', 'GUIA_REMISION', 'INVOICE_IMPORT') NOT NULL DEFAULT 'FACTURA',
  numero_comprobante VARCHAR(30) NOT NULL,
  moneda CHAR(3) NOT NULL DEFAULT 'USD',
  tipo_cambio DECIMAL(6, 3) NOT NULL DEFAULT 3.750,
  subtotal DECIMAL(10, 2) NOT NULL,
  igv DECIMAL(10, 2) NOT NULL,
  total DECIMAL(10, 2) NOT NULL,
  estado ENUM('pendiente', 'recibido', 'anulado') NOT NULL DEFAULT 'recibido',
  fecha_compra DATE NOT NULL,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_compra_proveedor (proveedor_id, tipo_comprobante, numero_comprobante),
  CONSTRAINT fk_compras_proveedor FOREIGN KEY (proveedor_id) REFERENCES proveedores(id),
  CONSTRAINT fk_compras_almacen FOREIGN KEY (almacen_id) REFERENCES almacenes(id),
  CONSTRAINT fk_compras_empleado FOREIGN KEY (empleado_id) REFERENCES empleados(id)
) ENGINE=InnoDB;

CREATE TABLE detalle_compras (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  compra_id BIGINT UNSIGNED NOT NULL,
  producto_id INT UNSIGNED NOT NULL,
  cantidad SMALLINT UNSIGNED NOT NULL,
  costo_unitario DECIMAL(10, 2) NOT NULL,
  subtotal_linea DECIMAL(10, 2) NOT NULL,
  CONSTRAINT fk_det_compra FOREIGN KEY (compra_id) REFERENCES compras(id) ON DELETE CASCADE,
  CONSTRAINT fk_det_compra_prod FOREIGN KEY (producto_id) REFERENCES productos(id)
) ENGINE=InnoDB;

-- ============================================================================
-- MODULO 5: CLIENTES Y VENTAS
-- ============================================================================

CREATE TABLE clientes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tipo_documento ENUM('DNI', 'RUC', 'CE', 'PASAPORTE') NOT NULL DEFAULT 'DNI',
  numero_documento VARCHAR(15) NOT NULL UNIQUE,
  nombre_razon_social VARCHAR(150) NOT NULL,
  direccion_fiscal VARCHAR(200),
  email VARCHAR(120),
  telefono VARCHAR(20),
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE metodos_pago (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE,
  activo BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE ventas (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  almacen_id TINYINT UNSIGNED NOT NULL,
  cliente_id INT UNSIGNED NOT NULL,
  empleado_id INT UNSIGNED NOT NULL,
  tipo_comprobante ENUM('BOLETA', 'FACTURA', 'NOTA_VENTA') NOT NULL DEFAULT 'BOLETA',
  serie_comprobante VARCHAR(4) NOT NULL,
  correlativo_comprobante INT UNSIGNED NOT NULL,
  moneda CHAR(3) NOT NULL DEFAULT 'PEN',
  tipo_cambio DECIMAL(6, 3) NOT NULL DEFAULT 1.000,
  subtotal DECIMAL(10, 2) NOT NULL,
  igv DECIMAL(10, 2) NOT NULL,
  descuento_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total DECIMAL(10, 2) NOT NULL,
  estado ENUM('pendiente_pago', 'pagado', 'anulado') NOT NULL DEFAULT 'pagado',
  fecha_venta TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_comprobante (tipo_comprobante, serie_comprobante, correlativo_comprobante),
  CONSTRAINT fk_ventas_almacen FOREIGN KEY (almacen_id) REFERENCES almacenes(id),
  CONSTRAINT fk_ventas_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id),
  CONSTRAINT fk_ventas_empleado FOREIGN KEY (empleado_id) REFERENCES empleados(id)
) ENGINE=InnoDB;

CREATE TABLE detalle_ventas (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  venta_id BIGINT UNSIGNED NOT NULL,
  producto_id INT UNSIGNED NOT NULL,
  serie_id BIGINT UNSIGNED NULL,
  cantidad SMALLINT UNSIGNED NOT NULL,
  precio_unitario DECIMAL(10, 2) NOT NULL,
  descuento_unitario DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  subtotal_linea DECIMAL(10, 2) NOT NULL,
  CONSTRAINT fk_detalle_venta FOREIGN KEY (venta_id) REFERENCES ventas(id) ON DELETE CASCADE,
  CONSTRAINT fk_detalle_producto FOREIGN KEY (producto_id) REFERENCES productos(id),
  CONSTRAINT fk_detalle_serie FOREIGN KEY (serie_id) REFERENCES productos_series(id)
) ENGINE=InnoDB;

CREATE TABLE pagos_venta (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  venta_id BIGINT UNSIGNED NOT NULL,
  metodo_pago_id TINYINT UNSIGNED NOT NULL,
  monto DECIMAL(10, 2) NOT NULL,
  numero_operacion VARCHAR(50) NULL,
  fecha_pago TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pagos_venta FOREIGN KEY (venta_id) REFERENCES ventas(id) ON DELETE CASCADE,
  CONSTRAINT fk_pagos_metodo FOREIGN KEY (metodo_pago_id) REFERENCES metodos_pago(id)
) ENGINE=InnoDB;

-- ============================================================================
-- MODULO 6: SERVICIO TECNICO, ENSAMBLAJE Y GARANTIAS (RMA)
-- ============================================================================

CREATE TABLE ordenes_servicio (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  almacen_id TINYINT UNSIGNED NOT NULL,
  cliente_id INT UNSIGNED NOT NULL,
  tecnico_id INT UNSIGNED NOT NULL,
  venta_origen_id BIGINT UNSIGNED NULL,
  serie_id BIGINT UNSIGNED NULL,
  tipo_servicio ENUM('garantia_rma', 'ensamblaje_pc', 'mantenimiento', 'diagnostico') NOT NULL,
  equipo_descripcion VARCHAR(180) NOT NULL,
  problema_reportado TEXT NOT NULL,
  diagnostico_tecnico TEXT NULL,
  estado ENUM('recibido', 'en_diagnostico', 'esperando_repuesto', 'reparado', 'entregado', 'rechazado') NOT NULL DEFAULT 'recibido',
  costo_servicio DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  fecha_ingreso TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  fecha_entrega TIMESTAMP NULL,
  CONSTRAINT fk_os_almacen FOREIGN KEY (almacen_id) REFERENCES almacenes(id),
  CONSTRAINT fk_os_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id),
  CONSTRAINT fk_os_tecnico FOREIGN KEY (tecnico_id) REFERENCES empleados(id),
  CONSTRAINT fk_os_venta FOREIGN KEY (venta_origen_id) REFERENCES ventas(id),
  CONSTRAINT fk_os_serie FOREIGN KEY (serie_id) REFERENCES productos_series(id)
) ENGINE=InnoDB;

CREATE TABLE historial_orden_servicio (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  orden_id BIGINT UNSIGNED NOT NULL,
  empleado_id INT UNSIGNED NOT NULL,
  estado_anterior VARCHAR(30) NULL,
  estado_nuevo VARCHAR(30) NOT NULL,
  comentario TEXT NOT NULL,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_hist_os FOREIGN KEY (orden_id) REFERENCES ordenes_servicio(id) ON DELETE CASCADE,
  CONSTRAINT fk_hist_emp FOREIGN KEY (empleado_id) REFERENCES empleados(id)
) ENGINE=InnoDB;

-- ============================================================================
-- INDICES DE RENDIMIENTO
-- ============================================================================
CREATE INDEX idx_productos_nombre ON productos(nombre);
CREATE INDEX idx_ventas_fecha ON ventas(fecha_venta);
CREATE INDEX idx_series_estado ON productos_series(estado);
CREATE INDEX idx_compras_fecha ON compras(fecha_compra);
CREATE INDEX idx_os_estado ON ordenes_servicio(estado);

-- ============================================================================
-- AUTOMATIZACION: TRIGGERS Y PROCEDIMIENTOS ALMACENADOS
-- ============================================================================

DELIMITER //

-- 1. Trigger: Actualizar stock, kardex y estado de serie al registrar detalle de venta
CREATE TRIGGER trg_after_insert_detalle_venta
AFTER INSERT ON detalle_ventas
FOR EACH ROW
BEGIN
  DECLARE v_almacen_id TINYINT UNSIGNED;
  DECLARE v_empleado_id INT UNSIGNED;
  DECLARE v_comprobante VARCHAR(25);
  DECLARE v_stock_actual INT DEFAULT 0;

  SELECT almacen_id, empleado_id, CONCAT(serie_comprobante, '-', LPAD(correlativo_comprobante, 8, '0'))
    INTO v_almacen_id, v_empleado_id, v_comprobante
    FROM ventas WHERE id = NEW.venta_id;

  SELECT stock_actual INTO v_stock_actual
    FROM inventario WHERE almacen_id = v_almacen_id AND producto_id = NEW.producto_id;

  UPDATE inventario
     SET stock_actual = stock_actual - NEW.cantidad
   WHERE almacen_id = v_almacen_id AND producto_id = NEW.producto_id;

  INSERT INTO movimientos_inventario (
    almacen_id, producto_id, empleado_id, tipo_movimiento, cantidad,
    stock_anterior, stock_nuevo, referencia_documento, observacion
  ) VALUES (
    v_almacen_id, NEW.producto_id, v_empleado_id, 'salida_venta', NEW.cantidad,
    v_stock_actual, (v_stock_actual - NEW.cantidad), v_comprobante, 'Salida automatica por venta'
  );

  IF NEW.serie_id IS NOT NULL THEN
    UPDATE productos_series
       SET estado = 'vendido'
     WHERE id = NEW.serie_id;
  END IF;
END//

-- 2. Trigger: Incrementar stock y registrar kardex al ingresar detalle de compra
CREATE TRIGGER trg_after_insert_detalle_compra
AFTER INSERT ON detalle_compras
FOR EACH ROW
BEGIN
  DECLARE v_almacen_id TINYINT UNSIGNED;
  DECLARE v_empleado_id INT UNSIGNED;
  DECLARE v_comprobante VARCHAR(40);
  DECLARE v_stock_actual INT DEFAULT 0;

  SELECT almacen_id, empleado_id, numero_comprobante
    INTO v_almacen_id, v_empleado_id, v_comprobante
    FROM compras WHERE id = NEW.compra_id;

  INSERT INTO inventario (almacen_id, producto_id, stock_actual)
  VALUES (v_almacen_id, NEW.producto_id, 0)
  ON DUPLICATE KEY UPDATE almacen_id = almacen_id;

  SELECT stock_actual INTO v_stock_actual
    FROM inventario WHERE almacen_id = v_almacen_id AND producto_id = NEW.producto_id;

  UPDATE inventario
     SET stock_actual = stock_actual + NEW.cantidad
   WHERE almacen_id = v_almacen_id AND producto_id = NEW.producto_id;

  INSERT INTO movimientos_inventario (
    almacen_id, producto_id, empleado_id, tipo_movimiento, cantidad,
    stock_anterior, stock_nuevo, referencia_documento, observacion
  ) VALUES (
    v_almacen_id, NEW.producto_id, v_empleado_id, 'entrada_compra', NEW.cantidad,
    v_stock_actual, (v_stock_actual + NEW.cantidad), v_comprobante, 'Ingreso automatico por compra a proveedor'
  );
END//

-- 3. Trigger: Cambiar estado de serie a 'garantia' al abrir RMA
CREATE TRIGGER trg_after_insert_orden_servicio
AFTER INSERT ON ordenes_servicio
FOR EACH ROW
BEGIN
  IF NEW.tipo_servicio = 'garantia_rma' AND NEW.serie_id IS NOT NULL THEN
    UPDATE productos_series
       SET estado = 'garantia'
     WHERE id = NEW.serie_id;
  END IF;
END//

-- 4. Procedimiento Almacenado: Traslado seguro de mercaderia entre almacenes
CREATE PROCEDURE sp_trasladar_producto(
  IN p_almacen_origen TINYINT UNSIGNED,
  IN p_almacen_destino TINYINT UNSIGNED,
  IN p_producto_id INT UNSIGNED,
  IN p_cantidad INT,
  IN p_empleado_id INT UNSIGNED,
  IN p_serie_id BIGINT UNSIGNED,
  IN p_observacion VARCHAR(255)
)
BEGIN
  DECLARE v_stock_origen INT DEFAULT 0;
  DECLARE v_stock_destino INT DEFAULT 0;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT stock_actual INTO v_stock_origen
    FROM inventario WHERE almacen_id = p_almacen_origen AND producto_id = p_producto_id FOR UPDATE;

  IF v_stock_origen < p_cantidad THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Stock insuficiente en almacen origen';
  END IF;

  INSERT INTO inventario (almacen_id, producto_id, stock_actual)
  VALUES (p_almacen_destino, p_producto_id, 0)
  ON DUPLICATE KEY UPDATE almacen_id = almacen_id;

  SELECT stock_actual INTO v_stock_destino
    FROM inventario WHERE almacen_id = p_almacen_destino AND producto_id = p_producto_id FOR UPDATE;

  UPDATE inventario SET stock_actual = stock_actual - p_cantidad
   WHERE almacen_id = p_almacen_origen AND producto_id = p_producto_id;

  UPDATE inventario SET stock_actual = stock_actual + p_cantidad
   WHERE almacen_id = p_almacen_destino AND producto_id = p_producto_id;

  IF p_serie_id IS NOT NULL THEN
    UPDATE productos_series SET almacen_id = p_almacen_destino WHERE id = p_serie_id;
  END IF;

  INSERT INTO movimientos_inventario (almacen_id, producto_id, empleado_id, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, observacion)
  VALUES (p_almacen_origen, p_producto_id, p_empleado_id, 'traslado_salida', p_cantidad, v_stock_origen, v_stock_origen - p_cantidad, p_observacion);

  INSERT INTO movimientos_inventario (almacen_id, producto_id, empleado_id, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, observacion)
  VALUES (p_almacen_destino, p_producto_id, p_empleado_id, 'traslado_entrada', p_cantidad, v_stock_destino, v_stock_destino + p_cantidad, p_observacion);

  COMMIT;
END//

DELIMITER ;

-- ============================================================================
-- DATOS DE PRUEBA REALISTAS (SEED DATA)
-- ============================================================================

INSERT INTO cargos (nombre, descripcion, sueldo_base) VALUES
('Administrador General', 'Control total de operaciones, finanzas e inventario', 4500.00),
('Asesor de Ventas Hardware', 'Atencion al cliente, cotizaciones y facturacion', 2200.00),
('Tecnico Especialista RMA', 'Ensamblaje de PCs, diagnostico y gestion de garantias', 2600.00),
('Jefe de Almacen', 'Recepcion de importaciones, control de series y despachos', 2500.00);

INSERT INTO empleados (cargo_id, tipo_documento, numero_documento, nombres, apellidos, email, telefono, password_hash, fecha_ingreso) VALUES
(1, 'DNI', '45891234', 'Carlos Alberto', 'Mendoza Rios', 'cmendoza@pcstore.pe', '987654321', '$2y$10$hashdemo1234567890admin', '2024-01-15'),
(2, 'DNI', '71234567', 'Valeria Sofia', 'Quispe Huaman', 'vquispe@pcstore.pe', '912345678', '$2y$10$hashdemo1234567890ventas', '2024-06-01'),
(3, 'DNI', '72345678', 'Jorge Luis', 'Salazar Paredes', 'jsalazar@pcstore.pe', '923456789', '$2y$10$hashdemo1234567890tecnico', '2024-08-10');

INSERT INTO categorias (categoria_padre_id, nombre, slug) VALUES
(NULL, 'Componentes PC', 'componentes-pc'),
(NULL, 'Laptops', 'laptops'),
(1, 'Procesadores', 'procesadores'),
(1, 'Tarjetas Graficas', 'tarjetas-graficas'),
(1, 'Memorias RAM', 'memorias-ram'),
(1, 'Almacenamiento SSD', 'almacenamiento-ssd'),
(2, 'Laptops Gamer', 'laptops-gamer');

INSERT INTO marcas (nombre, pais_origen) VALUES
('AMD', 'Estados Unidos'),
('NVIDIA', 'Estados Unidos'),
('ASUS', 'Taiwan'),
('Corsair', 'Estados Unidos'),
('Samsung', 'Corea del Sur'),
('Lenovo', 'China');

INSERT INTO productos (categoria_id, marca_id, sku, codigo_barras, nombre, modelo, especificaciones, precio_compra, precio_venta, requiere_serie, garantia_meses, stock_minimo) VALUES
(3, 1, 'CPU-AMD-7800X3D', '730143314930', 'Procesador AMD Ryzen 7 7800X3D 4.2GHz AM5', '100-100000910WOF', '{"socket": "AM5", "nucleos": 8, "hilos": 16, "cache_l3": "96MB", "tdp": "120W"}', 1350.00, 1690.00, TRUE, 36, 4),
(4, 3, 'GPU-ASU-4070S', '4711387421901', 'Tarjeta de Video ASUS Dual GeForce RTX 4070 SUPER 12GB GDDR6X', 'DUAL-RTX4070S-O12G', '{"chipset": "RTX 4070 SUPER", "vram": "12GB GDDR6X", "bus": "192-bit", "psu_rec": "750W"}', 2380.00, 2890.00, TRUE, 36, 2),
(5, 4, 'RAM-COR-32D5', '840006661238', 'Memoria RAM Corsair Vengeance RGB 32GB (2x16GB) DDR5 6000MHz', 'CMH32GX5M2E6000C36', '{"tipo": "DDR5", "capacidad": "32GB", "velocidad": "6000MHz", "latencia": "CL36"}', 410.00, 520.00, TRUE, 24, 5),
(6, 5, 'SSD-SAM-990P1T', '8806094215014', 'Unidad SSD Samsung 990 PRO 1TB NVMe M.2 PCIe 4.0', 'MZ-V9P1T0B/AM', '{"interfaz": "PCIe 4.0 x4 NVMe", "formato": "M.2 2280", "lectura": "7450 MB/s"}', 340.00, 445.00, TRUE, 36, 6),
(7, 6, 'LAP-LEN-LOQ15', '197532819042', 'Laptop Gamer Lenovo LOQ 15IRX9 Core i7-13650HX 16GB 512GB RTX 4060', '83DV0042LM', '{"cpu": "i7-13650HX", "ram": "16GB DDR5", "ssd": "512GB NVMe", "gpu": "RTX 4060 8GB", "pantalla": "15.6 FHD 144Hz"}', 3850.00, 4590.00, TRUE, 12, 2);

INSERT INTO almacenes (nombre, direccion, ubigeo, telefono, es_tienda_principal) VALUES
('Tienda Principal - Compuplaza Lima', 'Av. Garcilaso de la Vega 1251, Tda 204, Cercado de Lima', '150101', '01-4289910', TRUE),
('Almacen Central - San Martin de Porres', 'Av. Universitaria 3420, San Martin de Porres, Lima', '150135', '01-5341120', FALSE);

INSERT INTO proveedores (ruc, razon_social, nombre_comercial, contacto_nombre, telefono, email, direccion) VALUES
('20100049181', 'DELTRON S.A.', 'Grupo Deltron', 'Ricardo Vargas', '01-6120000', 'rvargas@deltron.com.pe', 'Calle Raul Rebagliati 170, La Victoria, Lima'),
('20504892115', 'INTCOMEX PERU S.A.C.', 'Intcomex Peru', 'Mariana Torres', '01-7114400', 'mtorres@intcomex.com', 'Av. Argentina 2430, Cercado de Lima');

INSERT INTO metodos_pago (nombre) VALUES
('Efectivo'),
('Tarjeta Credito/Debito POS'),
('Yape / Plin'),
('Transferencia Bancaria BCP/BBVA');

INSERT INTO clientes (tipo_documento, numero_documento, nombre_razon_social, direccion_fiscal, email, telefono) VALUES
('DNI', '47859612', 'Diego Armando Fernandez Rojas', 'Jr. Las Magnolias 450, Los Olivos, Lima', 'diego.fernandez@gmail.com', '999888777'),
('RUC', '20608945123', 'ESTUDIO CREATIVO PIXEL ART S.A.C.', 'Av. Javier Prado Este 2850, San Borja, Lima', 'compras@pixelart.pe', '01-2258899');

-- Ingreso inicial por compra a proveedor (dispara trigger de stock y kardex)
INSERT INTO compras (proveedor_id, almacen_id, empleado_id, tipo_comprobante, numero_comprobante, moneda, tipo_cambio, subtotal, igv, total, fecha_compra) VALUES
(1, 1, 1, 'FACTURA', 'F001-00045892', 'PEN', 1.000, 14661.02, 2638.98, 17300.00, '2026-11-20');

INSERT INTO detalle_compras (compra_id, producto_id, cantidad, costo_unitario, subtotal_linea) VALUES
(1, 1, 5, 1350.00, 6750.00),
(1, 2, 2, 2380.00, 4760.00),
(1, 5, 1, 3850.00, 3850.00);

-- Registro de numeros de serie fisicos ingresados
INSERT INTO productos_series (producto_id, almacen_id, numero_serie, estado) VALUES
(1, 1, 'SN-AMD7800-001', 'disponible'),
(1, 1, 'SN-AMD7800-002', 'disponible'),
(2, 1, 'SN-RTX4070S-901', 'disponible'),
(5, 1, 'SN-LENLOQ-778899', 'disponible');

-- Venta de prueba (dispara trigger de descuento de stock, kardex y marca serie como 'vendido')
INSERT INTO ventas (almacen_id, cliente_id, empleado_id, tipo_comprobante, serie_comprobante, correlativo_comprobante, moneda, subtotal, igv, total) VALUES
(1, 1, 2, 'BOLETA', 'B001', 1, 'PEN', 3881.36, 698.64, 4580.00);

INSERT INTO detalle_ventas (venta_id, producto_id, serie_id, cantidad, precio_unitario, subtotal_linea) VALUES
(1, 1, 1, 1, 1690.00, 1690.00),
(1, 2, 3, 1, 2890.00, 2890.00);

INSERT INTO pagos_venta (venta_id, metodo_pago_id, monto, numero_operacion) VALUES
(1, 2, 3000.00, 'POS-994812'),
(1, 3, 1580.00, 'YAPE-441209');

-- Orden de servicio tecnico (ensamblaje PC)
INSERT INTO ordenes_servicio (almacen_id, cliente_id, tecnico_id, venta_origen_id, tipo_servicio, equipo_descripcion, problema_reportado, diagnostico_tecnico, estado, costo_servicio) VALUES
(1, 1, 3, 1, 'ensamblaje_pc', 'PC Gamer Ryzen 7 7800X3D + RTX 4070 SUPER', 'Solicitud de ensamblaje completo, actualizacion BIOS y pruebas de estres', 'Ensamblaje finalizado, temperaturas estables bajo carga (68C GPU / 72C CPU)', 'entregado', 120.00);
