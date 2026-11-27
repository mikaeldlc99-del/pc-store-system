# PC Store Admin — Sistema de Gestión para Tienda de Hardware y Laptops

Sistema Full Stack desarrollado con **Node.js, Express, MySQL 8.0+ y JavaScript Vanilla (HTML5/CSS3)** para la administración integral de una tienda de componentes de PC y laptops.

## Módulos Implementados
- **Dashboard Principal:** KPIs en tiempo real (ventas diarias, ingresos mensuales, alertas de stock crítico y tickets RMA abiertos).
- **Punto de Venta (POS):** Emisión de Boletas/Facturas, cálculo automático de IGV (18%), pagos mixtos y asignación exacta de números de serie (S/N).
- **Catálogo de Hardware:** Gestión de productos, categorías, marcas y especificaciones técnicas en formato `JSON`.
- **Almacén e Inventario:** Control multi-sede, ubicación por pasillo/estante, trazabilidad de series y Kardex auditable.
- **Compras y Proveedores:** Registro de facturas de mayoristas con ingreso automático de lotes y números de serie.
- **Servicio Técnico (RMA):** Gestión de garantías por número de serie e historial de estados.
- **Recursos Humanos:** Administración de cargos y empleados con encriptación de contraseñas (`bcryptjs`).

## Instalación Local
1. Clonar el repositorio:
   ```bash
   git clone https://github.com
   ```
2. Importar el archivo `database/pc_store_db.sql` en tu servidor **MySQL**.
3. Instalar dependencias de Node.js:
   ```bash
   npm install
   ```
4. Configurar tus credenciales de MySQL en `server.js` y ejecutar:
   ```bash
   node server.js
   ```
5. Abrir en el navegador: `http://localhost:3000/`
