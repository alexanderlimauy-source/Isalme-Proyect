const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const pool = require("./db");

const app = express();
const productUploadsDir = path.join(__dirname, "uploads", "productos");
const invoiceUploadsDir = path.join(__dirname, "uploads", "facturas");
fs.mkdirSync(productUploadsDir, { recursive: true });
fs.mkdirSync(invoiceUploadsDir, { recursive: true });

const localProductImagePath = imageUrl => {
  try {
    const pathname = new URL(String(imageUrl), "http://localhost").pathname;
    const uploadsPrefix = "/uploads/productos/";
    if (!pathname.startsWith(uploadsPrefix)) return null;
    const uploadsRoot = path.resolve(productUploadsDir);
    const imagePath = path.resolve(uploadsRoot, decodeURIComponent(pathname.slice(uploadsPrefix.length)));
    if (!imagePath.startsWith(`${uploadsRoot}${path.sep}`)) return null;
    return imagePath;
  } catch {
    return null;
  }
};

const productFolderName = id => String(id);

const productUploadDirectory = id => {
  const directory = path.join(productUploadsDir, productFolderName(id));
  fs.mkdirSync(directory, { recursive: true });
  return directory;
};

const removeProductUploadDirectory = id => {
  try {
    fs.rmSync(path.join(productUploadsDir, productFolderName(id)), { recursive: true, force: true });
  } catch (error) {
    console.error("No se pudo borrar la carpeta del producto:", error.message);
  }
};

const invoiceUploadDirectory = id => {
  const directory = path.join(invoiceUploadsDir, String(id));
  fs.mkdirSync(directory, { recursive: true });
  const keepFile = path.join(directory, ".gitkeep");
  if (!fs.existsSync(keepFile)) fs.writeFileSync(keepFile, "");
  return directory;
};

const invoiceFileName = (purchaseId, extension, fileNumber = 1) => {
  const now = new Date();
  const part = value => String(value).padStart(2, "0");
  return [
    "compra",
    purchaseId,
    now.getFullYear(),
    part(now.getMonth() + 1),
    part(now.getDate()),
    part(now.getHours()),
    part(now.getMinutes()),
    part(now.getSeconds()),
    fileNumber
  ].join("_") + extension;
};

const productFileName = (productId, extension, imageIndex) => {
  const now = new Date();
  const part = value => String(value).padStart(2, "0");
  return [
    "productos",
    productId,
    now.getFullYear(),
    part(now.getMonth() + 1),
    part(now.getDate()),
    part(now.getHours()),
    part(now.getMinutes()),
    part(now.getSeconds()),
    imageIndex + 1
  ].join("_") + extension;
};

const removeProductImageFiles = imageUrls => {
  let removed = 0;
  for (const imageUrl of imageUrls) {
    const imagePath = localProductImagePath(imageUrl);
    if (!imagePath) continue;
    try {
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
        removed += 1;
      }
    } catch (error) {
      console.error("No se pudo borrar la imagen del producto:", error.message);
    }
  }
  return removed;
};
const AUTH_SECRET = process.env.AUTH_SECRET || "isalme-dev-secret-change-me";
const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173"
]);

const encodeTokenPart = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const signToken = payload => {
  const body = encodeTokenPart({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 });
  const signature = crypto.createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
  return `${body}.${signature}`;
};
const readToken = token => {
  const [body, signature] = String(token || "").split(".");
  if (!body || !signature) return null;
  const expected = crypto.createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
  if (signature !== expected) return null;
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  return payload.exp > Date.now() ? payload : null;
};
const requireAuth = (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const user = readToken(token);
    if (!user) return res.status(401).json({ error: "Sesión inválida o expirada" });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "Sesión inválida o expirada" });
  }
};
const optionalAuth = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return next();
  try {
    const user = readToken(token);
    if (user) req.user = user;
    next();
  } catch {
    next();
  }
};
const requireAdmin = (req, res, next) => {
  if (req.user?.rol !== "admin") return res.status(403).json({ error: "Se requiere una cuenta administradora" });
  next();
};

const ensureProductSkuPrefixTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "Productos_SKU_Prefijo" (
      categoria_id INTEGER PRIMARY KEY REFERENCES categorias(id) ON DELETE CASCADE,
      prefijo VARCHAR(8) NOT NULL UNIQUE CHECK (prefijo = UPPER(prefijo) AND length(prefijo) BETWEEN 2 AND 8)
    )
  `);
  await pool.query(`
    INSERT INTO "Productos_SKU_Prefijo" (categoria_id, prefijo)
    SELECT valores.categoria_id, valores.prefijo
    FROM (VALUES (1, 'COC'), (2, 'DEC'), (3, 'TEX'), (4, 'VEL'), (5, 'ORG')) AS valores(categoria_id, prefijo)
    WHERE EXISTS (SELECT 1 FROM categorias c WHERE c.id = valores.categoria_id)
    ON CONFLICT (categoria_id) DO NOTHING
  `);
};
const crearSkuProducto = async (productoId, categoriaId) => {
  const resultadoPrefijo = await pool.query(`SELECT prefijo FROM "Productos_SKU_Prefijo" WHERE categoria_id = $1`, [categoriaId]);
  const prefijo = resultadoPrefijo.rows[0]?.prefijo || "PRO";
  const sku = `${prefijo}-${String(productoId).padStart(6, "0")}`;
  await pool.query(
    `INSERT INTO "Productos_SKU" (producto_id, sku) VALUES ($1, $2) ON CONFLICT (producto_id) DO UPDATE SET sku = EXCLUDED.sku`,
    [productoId, sku]
  );
  return sku;
};
const ensureProductSkuTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "Productos_SKU" (
      id SERIAL PRIMARY KEY,
      producto_id INTEGER NOT NULL UNIQUE REFERENCES productos(id) ON DELETE CASCADE,
      sku VARCHAR(32) NOT NULL UNIQUE,
      fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const productosSinSku = await pool.query(`
    SELECT p.id, p.categoria_id
    FROM productos p
    ORDER BY p.id
  `);
  for (const producto of productosSinSku.rows) await crearSkuProducto(producto.id, producto.categoria_id);
};

const ensureProductImagesTable = async () => {
  await pool.query(`ALTER TABLE productos ADD COLUMN IF NOT EXISTS precio_rebaja NUMERIC(10, 2)`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS producto_imagenes (
      id SERIAL PRIMARY KEY,
      producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
      url TEXT NOT NULL CHECK (length(trim(url)) > 0),
      orden SMALLINT NOT NULL CHECK (orden BETWEEN 1 AND 5),
      fecha_registro TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (producto_id, orden),
      UNIQUE (producto_id, url)
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_producto_imagenes_producto_id
      ON producto_imagenes (producto_id, orden)
  `);
};

const ensureOrderTotalsColumns = async () => {
  await pool.query(`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12, 2)`);
  await pool.query(`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS costo_envio NUMERIC(12, 2)`);
  await pool.query(`UPDATE pedidos SET subtotal = COALESCE(subtotal, total) WHERE subtotal IS NULL`);
};

const ensureShipmentsTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS envios (
      id SERIAL PRIMARY KEY,
      pedido_id INTEGER NOT NULL UNIQUE REFERENCES pedidos(id) ON DELETE CASCADE,
      departamento_id INTEGER REFERENCES departamentos(id),
      localidad_id INTEGER REFERENCES localidades(id),
      departamento TEXT,
      ciudad TEXT,
      calle TEXT,
      numero_puerta TEXT,
      apartamento TEXT,
      direccion_completa TEXT NOT NULL,
      codigo_postal TEXT,
      latitud NUMERIC(10, 7),
      longitud NUMERIC(10, 7),
      estado_envio TEXT NOT NULL DEFAULT 'pendiente',
      empresa TEXT,
      numero_seguimiento TEXT,
      fecha_envio TIMESTAMPTZ,
      fecha_entrega TIMESTAMPTZ,
      observaciones TEXT,
      fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`ALTER TABLE envios ADD COLUMN IF NOT EXISTS departamento_id INTEGER REFERENCES departamentos(id)`);
  await pool.query(`ALTER TABLE envios ADD COLUMN IF NOT EXISTS localidad_id INTEGER REFERENCES localidades(id)`);
  await pool.query(`ALTER TABLE envios ADD COLUMN IF NOT EXISTS apartamento TEXT`);
  await pool.query(`
    INSERT INTO envios (pedido_id, direccion_completa, estado_envio)
    SELECT p.id, p.direccion, 'pendiente'
    FROM pedidos p
    WHERE p.tipo_entrega <> 'retiro'
      AND NOT EXISTS (SELECT 1 FROM envios e WHERE e.pedido_id = p.id)
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_envios_estado ON envios (estado_envio)`);
};

const ensureDepartmentsTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS departamentos (
      id INTEGER PRIMARY KEY,
      nombre TEXT NOT NULL UNIQUE
    )
  `);
  await pool.query(`
    INSERT INTO departamentos (id, nombre) VALUES
      (1, 'MONTEVIDEO'),
      (2, 'ARTIGAS'),
      (3, 'CANELONES'),
      (4, 'CERRO LARGO'),
      (5, 'COLONIA'),
      (6, 'DURAZNO'),
      (7, 'FLORES'),
      (8, 'FLORIDA'),
      (9, 'LAVALLEJA'),
      (10, 'MALDONADO'),
      (11, 'PAYSANDU'),
      (12, 'RIO NEGRO'),
      (13, 'RIVERA'),
      (14, 'ROCHA'),
      (15, 'SALTO'),
      (16, 'SAN JOSE'),
      (17, 'SORIANO'),
      (18, 'TACUAREMBO'),
      (19, 'TREINTA Y TRES')
    ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre
  `);
};

const ensureLocalitiesTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS localidades (
      id SERIAL PRIMARY KEY,
      departamento_id INTEGER NOT NULL REFERENCES departamentos(id) ON DELETE RESTRICT,
      nombre TEXT NOT NULL,
      codigo_postal TEXT,
      activo BOOLEAN NOT NULL DEFAULT TRUE,
      UNIQUE (departamento_id, nombre)
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_localidades_departamento_id
      ON localidades (departamento_id, nombre)
  `);
  // Las localidades se cargan con backend/seed-localities.js y quedan persistidas en la base.
  return;
  const cerroLargo = [
    ['ACEGUA', 37000], ['ARACHANIA', 37000], ['ARBOLITO', 37000], ['AREVALO', 37000],
    ['BAÑADO DE MEDINA', 37000], ['BARRIO LOPEZ BENITEZ', 37000], ['CASARONE', 37100],
    ['CASERIO LAS CAÑAS', 37000], ['CENTURION', 37000], ['CERRO DE LAS CUENTAS', 36200],
    ['CERRO LARGO RURAL', 0], ['ESPERANZA', 35300], ['FRAILE MUERTO', 36200],
    ['GETULIO VARGAS', 37100], ['ISIDORO NOBLIA', 37000], ['LAGO MERIN', 37100],
    ['LA MICAELA', 37000], ['LA PEDRERA', 37000], ['MANGRULLO', 37000], ['MELO', 37000],
    ['NANDO', 37000], ['ÑANGAPIRE', 37000], ['PLACIDO ROSAS', 37100],
    ['POBLADO URUGUAY', 37100], ['QUEBRACHO', 36200], ['RAMON TRIGO', 37000],
    ['RIO BRANCO', 37100], ['SOTO GORO', 37000], ['TOLEDO', 36200], ['TRES ISLAS', 36200],
    ['TUPAMBAE', 36100]
  ];
  for (const [nombre, codigoPostal] of cerroLargo) {
    await pool.query(
      `INSERT INTO localidades (departamento_id, nombre, codigo_postal)
       VALUES (4, $1, $2)
       ON CONFLICT (departamento_id, nombre)
       DO UPDATE SET codigo_postal = EXCLUDED.codigo_postal, activo = TRUE`,
      [nombre, String(codigoPostal)]
    );
  }
  const localidadesCargadas = await pool.query('SELECT COUNT(*)::int AS total FROM localidades');
  if (localidadesCargadas.rows[0].total > cerroLargo.length) return;
  const departamentos = await pool.query('SELECT id, nombre FROM departamentos ORDER BY id');
  for (const departamento of departamentos.rows) {
    try {
      const respuesta = await fetch(`https://direcciones.ide.uy/api/v0/geocode/localidades?departamento=${encodeURIComponent(departamento.nombre)}&alias=true`);
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      const localidades = await respuesta.json();
      for (const localidad of localidades) {
        await pool.query(
          `INSERT INTO localidades (departamento_id, nombre, codigo_postal)
           VALUES ($1, $2, $3)
           ON CONFLICT (departamento_id, nombre)
           DO UPDATE SET codigo_postal = EXCLUDED.codigo_postal, activo = TRUE`,
          [departamento.id, localidad.nombre, localidad.codigoPostal ? String(localidad.codigoPostal) : null]
        );
      }
      console.log(`Localidades cargadas para ${departamento.nombre}: ${localidades.length}`);
    } catch (error) {
      console.warn(`No se pudieron cargar las localidades de ${departamento.nombre}: ${error.message}`);
    }
  }
};

const ensurePickupPointsTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS puntos_retiro (
      id SERIAL PRIMARY KEY,
      nombre TEXT NOT NULL,
      departamento_id INTEGER NOT NULL REFERENCES departamentos(id),
      localidad_id INTEGER NOT NULL REFERENCES localidades(id),
      calle TEXT NOT NULL,
      numero TEXT NOT NULL,
      apartamento TEXT,
      activo BOOLEAN NOT NULL DEFAULT TRUE,
      fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`ALTER TABLE puntos_retiro ADD COLUMN IF NOT EXISTS horarios TEXT`);
  await pool.query(`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS punto_retiro_id INTEGER REFERENCES puntos_retiro(id)`);
};

const ensureRetirementsTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS retiros (
      id SERIAL PRIMARY KEY,
      pedido_id INTEGER NOT NULL UNIQUE REFERENCES pedidos(id) ON DELETE CASCADE,
      punto_retiro_id INTEGER NOT NULL REFERENCES puntos_retiro(id),
      fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
};

const ensureCategoryNames = async () => {
  await pool.query(`
    UPDATE categorias
    SET nombre = CASE id
      WHEN 1 THEN 'Cocina'
      WHEN 2 THEN 'Decoración'
      WHEN 3 THEN 'Textiles'
      ELSE nombre
    END
    WHERE id IN (1, 2, 3)
  `);
};

const normalizarCanalCompra = value => {
  const canales = { web: "Web", whatsapp: "WhatsApp", local: "Local", otro: "Otro" };
  return canales[String(value || "").trim().toLowerCase()] || "Otro";
};

const ensurePurchaseChannelConstraint = async () => {
  const restricciones = await pool.query(`
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'compras_proveedores'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%canal_compra%'
  `);
  for (const restriccion of restricciones.rows) {
    const nombre = String(restriccion.conname).replace(/"/g, '""');
    await pool.query(`ALTER TABLE compras_proveedores DROP CONSTRAINT IF EXISTS "${nombre}"`);
  }
  await pool.query(`
    UPDATE compras_proveedores
    SET canal_compra = CASE LOWER(canal_compra)
      WHEN 'web' THEN 'Web'
      WHEN 'whatsapp' THEN 'WhatsApp'
      WHEN 'local' THEN 'Local'
      ELSE 'Otro'
    END
  `);
  await pool.query(`
    ALTER TABLE compras_proveedores
    ADD CONSTRAINT compras_proveedores_canal_compra_check
    CHECK (canal_compra IN ('Web', 'WhatsApp', 'Local', 'Otro'))
  `);
};

const hashPassword = password => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
};

const verifyPassword = (password, stored) => {
  const [salt, storedHash] = String(stored).split(":");
  if (!salt || !storedHash) return false;
  const hash = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, "hex");
  return expected.length === hash.length && crypto.timingSafeEqual(hash, expected);
};

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin) || /^http:\/\/192\.168\.\d+\.\d+:5173$/.test(origin)) return callback(null, true);
    callback(new Error("Origen no permitido por CORS"));
  }
}));

app.use(express.json({ limit: "25mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Ruta para comprobar el servidor
app.get("/api", (req, res) => {
  res.json({
    mensaje: "API de Isalme Deco funcionando correctamente"
  });
});

app.post("/api/auth/register", async (req, res) => {
  const nombre = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!nombre || !/^\S+@\S+\.\S+$/.test(email) || password.length < 6) {
    return res.status(400).json({ error: "Nombre, email válido y contraseña de al menos 6 caracteres son obligatorios" });
  }

  /*
  const detallesNormalizados=[];
  for (const detalle of detalles) {
    const cantidad=Number(detalle?.cantidad);
    const costoUnitario=Number(detalle?.costo_unitario);
    const nuevo=detalle?.nuevo_producto;
    if (!Number.isInteger(cantidad) || cantidad <= 0 || !Number.isFinite(costoUnitario) || costoUnitario < 0) return res.status(400).json({ error: "Revisá los productos, cantidades y costos de la compra" });
    if (nuevo) {
      const nombre=String(nuevo.nombre||"").trim();
      const precio=Number(nuevo.precio);
      if (!nombre || !Number.isFinite(precio) || precio < 0) return res.status(400).json({ error: "Revisá los datos del producto nuevo" });
      detallesNormalizados.push({cantidad,costoUnitario,nuevo:{nombre,precio,descripcion:"",categoriaId:null}});
    } else {
      const idProducto=Number(detalle?.id_producto);
      if (!Number.isInteger(idProducto)) return res.status(400).json({ error: "Seleccioná un producto válido" });
      detallesNormalizados.push({idProducto,cantidad,costoUnitario});
    }
  }
  const cliente=await pool.connect();
  */
   try {
     const resultado = await pool.query(
      `INSERT INTO usuarios (nombre, email, password_hash, rol)
       VALUES ($1, $2, $3, 'cliente')
       RETURNING id, nombre, email, rol`,
      [nombre, email, hashPassword(password)]
    );
    const user = resultado.rows[0];
    res.status(201).json({ user, token: signToken({ id: user.id, email: user.email, rol: user.rol }) });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Ya existe una cuenta con ese email" });
    console.error("Error al registrar usuario:", error.message);
    res.status(500).json({ error: "No se pudo crear la cuenta" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const identificador = String(req.body?.identifier ?? req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  try {
    const resultado = await pool.query(
      `SELECT id, nombre, email, rol, password_hash
       FROM usuarios
       WHERE LOWER(email) = $1 OR LOWER(nombre) = $1
       ORDER BY (LOWER(email) = $1) DESC, (rol = 'admin') DESC, id DESC
       LIMIT 1`,
      [identificador]
    );
    const usuario = resultado.rows[0];
    if (!usuario || !verifyPassword(password, usuario.password_hash)) {
      return res.status(401).json({ error: "Usuario, email o contraseña incorrectos" });
    }
    const { password_hash, ...user } = usuario;
    res.json({ user, token: signToken({ id: user.id, email: user.email, rol: user.rol }) });
  } catch (error) {
    console.error("Error al iniciar sesión:", error.message);
    res.status(500).json({ error: "No se pudo iniciar sesión" });
  }
});

app.post("/api/pedidos", optionalAuth, async (req, res) => {
  const userId = req.user?.id || null;
  const nombre = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const telefono = String(req.body?.phone || "").trim();
  const tipoEntrega = req.body?.deliveryType === "retiro" ? "retiro" : "envio";
  const departamentoId = Number(req.body?.departmentId);
  const localidadId = Number(req.body?.localityId);
  const puntoRetiroId = Number(req.body?.pickupPointId);
  const calle = String(req.body?.street || req.body?.address || "").trim();
  const numeroPuerta = String(req.body?.door || "").trim();
  const apartamento = String(req.body?.apartment || "").trim();
  const observacionesEnvio = String(req.body?.addressExtra || "").trim();
  const latitud = Number(req.body?.latitude);
  const longitud = Number(req.body?.longitude);
  let puntoRetiro = null;
  if (tipoEntrega === "retiro" && Number.isInteger(puntoRetiroId)) {
    const resultadoPunto = await pool.query(
      `SELECT pr.id, pr.nombre, pr.calle, pr.numero, pr.apartamento, d.nombre AS departamento, l.nombre AS localidad
       FROM puntos_retiro pr
       JOIN departamentos d ON d.id = pr.departamento_id
       JOIN localidades l ON l.id = pr.localidad_id
       WHERE pr.id = $1 AND pr.activo = TRUE`,
      [puntoRetiroId]
    );
    puntoRetiro = resultadoPunto.rows[0] || null;
  }
  const direccion = tipoEntrega === "retiro"
    ? puntoRetiro ? [puntoRetiro.calle, puntoRetiro.numero, puntoRetiro.apartamento ? `AP ${puntoRetiro.apartamento}` : "", puntoRetiro.localidad, puntoRetiro.departamento].filter(Boolean).join(", ") : ""
    : [calle, numeroPuerta, apartamento ? `AP ${apartamento}` : ""].filter(Boolean).join(" ");
  const solicitado = String(req.body?.payment || "").trim().toLowerCase();
  const metodoPago = new Map([
    ["transferencia", "Transferencia Bancaria"],
    ["transferencia bancaria", "Transferencia Bancaria"],
    ["mercado_pago", "Mercado Pago"],
    ["mercado pago", "Mercado Pago"]
  ]).get(solicitado);
  if (!metodoPago) return res.status(400).json({ error: "Seleccioná Transferencia Bancaria o Mercado Pago" });
  const items = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!nombre || !/^\S+@\S+\.\S+$/.test(email) || !telefono || !direccion || !items.length || (tipoEntrega === "envio" && (!Number.isInteger(departamentoId) || !Number.isInteger(localidadId) || !calle || !numeroPuerta)) || (tipoEntrega === "retiro" && !puntoRetiro)) {
    return res.status(400).json({ error: "Faltan datos del cliente o del pedido" });
  }

  const cantidades = new Map();
  for (const item of items) {
    const id = Number(item.id);
    const cantidad = Number(item.quantity);
    if (!Number.isInteger(id) || !Number.isInteger(cantidad) || cantidad < 1) {
      return res.status(400).json({ error: "El pedido contiene productos inválidos" });
    }
    cantidades.set(id, (cantidades.get(id) || 0) + cantidad);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ids = [...cantidades.keys()];
    const productos = await client.query(
      "SELECT id, COALESCE(precio_rebaja, precio) AS precio, stock FROM productos WHERE activo = TRUE AND id = ANY($1::int[]) FOR UPDATE",
      [ids]
    );
    if (productos.rows.length !== ids.length) throw Object.assign(new Error("Producto no disponible"), { status: 409 });

    let subtotal = 0;
    for (const producto of productos.rows) {
      const cantidad = cantidades.get(producto.id);
      if (producto.stock < cantidad) throw Object.assign(new Error(`Stock insuficiente para el producto ${producto.id}`), { status: 409 });
      subtotal += Number(producto.precio) * cantidad;
    }
    const costoEnvio = tipoEntrega === "envio" && req.user?.rol === "admin" && req.body?.freeShipping === true ? 0 : null;
    const total = subtotal;

    const pedido = await client.query(
      `INSERT INTO pedidos (usuario_id, nombre_cliente, email_cliente, telefono, direccion, tipo_entrega, estado, subtotal, costo_envio, total)
       VALUES ($1, $2, $3, $4, $5, $6, 'pendiente', $7, $8, $9)
       RETURNING id, fecha, subtotal, costo_envio, total, estado`,
      [userId, nombre, email, telefono, direccion, tipoEntrega, subtotal, costoEnvio, total]
    );
    const pedidoId = pedido.rows[0].id;

    if (tipoEntrega === "retiro") {
      await client.query(
        "INSERT INTO retiros (pedido_id, punto_retiro_id) VALUES ($1, $2)",
        [pedidoId, puntoRetiro.id]
      );
    } else {
      await client.query(
        `INSERT INTO envios (pedido_id, departamento_id, localidad_id, calle, numero_puerta, apartamento, direccion_completa, latitud, longitud, estado_envio, observaciones)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pendiente', $10)`,
        [pedidoId, departamentoId, localidadId, calle, numeroPuerta, apartamento || null, direccion, Number.isFinite(latitud) ? latitud : null, Number.isFinite(longitud) ? longitud : null, observacionesEnvio || null]
      );
    }

    for (const producto of productos.rows) {
      const cantidad = cantidades.get(producto.id);
      await client.query(
        "INSERT INTO pedido_detalles (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)",
        [pedidoId, producto.id, cantidad, producto.precio]
      );
      await client.query("UPDATE productos SET stock = stock - $1 WHERE id = $2", [cantidad, producto.id]);
    }

    await client.query(
      "INSERT INTO pagos (pedido_id, metodo, estado) VALUES ($1, $2, 'pendiente')",
      [pedidoId, metodoPago]
    );
    await client.query("COMMIT");
    res.status(201).json({ order: pedido.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error al crear pedido:", error.message);
    res.status(error.status || 500).json({ error: error.status ? error.message : "No se pudo crear el pedido" });
  } finally {
    client.release();
  }
});

app.get("/api/pedidos", requireAuth, async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT id, fecha, total, estado
       FROM pedidos WHERE usuario_id = $1 ORDER BY fecha DESC, id DESC`,
      [req.user.id]
    );
    res.json(resultado.rows);
  } catch (error) {
    console.error("Error al consultar pedidos:", error.message);
    res.status(500).json({ error: "No se pudieron consultar los pedidos" });
  }
});

app.get("/api/admin/resumen", requireAuth, requireAdmin, async (req, res) => {
  try {
    const [pedidos, clientes, productos] = await Promise.all([
      pool.query("SELECT COUNT(*)::int AS total FROM pedidos"),
      pool.query("SELECT COUNT(*)::int AS total FROM usuarios WHERE rol = 'cliente'"),
      pool.query("SELECT COUNT(*)::int AS total FROM productos WHERE activo = TRUE")
    ]);
    res.json({ pedidos: pedidos.rows[0].total, clientes: clientes.rows[0].total, productos: productos.rows[0].total });
  } catch (error) {
    console.error("Error en resumen admin:", error.message);
    res.status(500).json({ error: "No se pudo cargar el resumen" });
  }
});

app.get("/api/admin/clientes", requireAuth, requireAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT id, nombre, email, fecha_registro
       FROM usuarios WHERE rol = 'cliente' ORDER BY fecha_registro DESC NULLS LAST, id DESC`
    );
    res.json(resultado.rows);
  } catch (error) {
    console.error("Error al consultar clientes:", error.message);
    res.status(500).json({ error: "No se pudieron cargar los clientes" });
  }
});

app.get("/api/admin/departamentos", requireAuth, requireAdmin, async (req, res) => {
  try {
    const resultado = await pool.query("SELECT id, nombre FROM departamentos ORDER BY id");
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: "No se pudieron cargar los departamentos" });
  }
});

app.get("/api/admin/localidades", requireAuth, requireAdmin, async (req, res) => {
  const departamentoId = Number(req.query.departamento_id);
  if (!Number.isInteger(departamentoId)) return res.status(400).json({ error: "Departamento inválido" });
  try {
    const resultado = await pool.query(
      "SELECT id, nombre, codigo_postal FROM localidades WHERE departamento_id = $1 AND activo = TRUE ORDER BY nombre",
      [departamentoId]
    );
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: "No se pudieron cargar las localidades" });
  }
});

app.get("/api/admin/puntos-retiro", requireAuth, requireAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT pr.id, pr.nombre, pr.departamento_id, pr.localidad_id,
             d.nombre AS departamento, l.nombre AS localidad,
             pr.calle, pr.numero, pr.apartamento, pr.horarios
      FROM puntos_retiro pr
      JOIN departamentos d ON d.id = pr.departamento_id
      JOIN localidades l ON l.id = pr.localidad_id
      WHERE pr.activo = TRUE
      ORDER BY pr.nombre
    `);
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: "No se pudieron cargar los puntos de retiro" });
  }
});

app.get("/api/admin/pedidos", requireAuth, requireAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT pe.id, pe.usuario_id, pe.nombre_cliente, pe.email_cliente, pe.telefono,
             pe.direccion, pe.tipo_entrega, pe.estado, pe.subtotal, pe.costo_envio, pe.total, pe.fecha,
             re.id AS retiro_id, re.punto_retiro_id,
             pr.nombre AS punto_retiro_nombre,
             en.id AS envio_id, en.departamento, en.ciudad, en.calle,
             en.numero_puerta, en.apartamento, en.direccion_completa, en.codigo_postal,
             en.latitud, en.longitud, en.estado_envio, en.empresa,
             en.numero_seguimiento, en.fecha_envio, en.fecha_entrega,
             en.observaciones AS observaciones_envio,
             COALESCE(pa.metodo, 'pendiente') AS metodo_pago,
             COALESCE(pa.estado, 'pendiente') AS estado_pago,
             COALESCE((
               SELECT json_agg(json_build_object(
                 'id', d.id,
                 'producto_id', d.producto_id,
                 'nombre', pr.nombre,
                 'cantidad', d.cantidad,
                 'precio_unitario', d.precio_unitario
               ) ORDER BY d.id)
               FROM pedido_detalles d
               LEFT JOIN productos pr ON pr.id = d.producto_id
               WHERE d.pedido_id = pe.id
             ), '[]'::json) AS productos
      FROM pedidos pe
      LEFT JOIN retiros re ON re.pedido_id = pe.id
      LEFT JOIN puntos_retiro pr ON pr.id = re.punto_retiro_id
      LEFT JOIN envios en ON en.pedido_id = pe.id
      LEFT JOIN LATERAL (
        SELECT metodo, estado
        FROM pagos
        WHERE pedido_id = pe.id
        ORDER BY fecha DESC NULLS LAST, id DESC
        LIMIT 1
      ) pa ON TRUE
      ORDER BY pe.fecha DESC NULLS LAST, pe.id DESC
    `);
    res.json(resultado.rows);
  } catch (error) {
    console.error("Error al consultar pedidos administrativos:", error.message);
    res.status(500).json({ error: "No se pudieron cargar los pedidos" });
  }
});

app.get("/api/admin/proveedores", requireAuth, requireAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT id_proveedor, nombre, rut, telefono, email, direccion, observaciones, activo, fecha_creacion
      FROM proveedores
      ORDER BY nombre ASC, id_proveedor ASC
    `);
    res.json(resultado.rows);
  } catch (error) {
    console.error("Error al consultar proveedores:", error.message);
    res.status(500).json({ error: "No se pudieron cargar los proveedores" });
  }
});

app.get("/api/admin/compras", requireAuth, requireAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT cp.id_compra, cp.id_proveedor, p.nombre AS proveedor_nombre,
             cp.fecha_compra, cp.numero_factura, cp.canal_compra, cp.metodo_entrega,
             cp.costo_envio, cp.fecha_entrega_estimada, cp.fecha_recepcion,
             cp.estado, cp.estado_pago, cp.total, cp.observaciones, cp.fecha_creacion,
             COALESCE((
               SELECT json_agg(json_build_object(
                 'id_producto', d.id_producto,
                 'nombre', prod.nombre,
                 'cantidad', d.cantidad,
                 'costo_unitario', d.costo_unitario,
                 'subtotal', d.subtotal
               ) ORDER BY prod.nombre)
               FROM detalle_compras_proveedores d
               LEFT JOIN productos prod ON prod.id = d.id_producto
               WHERE d.id_compra = cp.id_compra
             ), '[]'::json) AS productos,
             COALESCE((
               SELECT json_agg(json_build_object(
                 'id_archivo', a.id_archivo,
                 'nombre_archivo', a.nombre_archivo,
                 'ruta_archivo', a.ruta_archivo,
                 'tipo_archivo', a.tipo_archivo,
                 'tipo_documento', a.tipo_documento,
                 'fecha_carga', a.fecha_carga
               ) ORDER BY a.fecha_carga DESC, a.id_archivo DESC)
               FROM archivos_compras_proveedores a
               WHERE a.id_compra = cp.id_compra
             ), '[]'::json) AS archivos
      FROM compras_proveedores cp
      LEFT JOIN proveedores p ON p.id_proveedor = cp.id_proveedor
      ORDER BY cp.fecha_compra DESC NULLS LAST, cp.id_compra DESC
    `);
    res.json(resultado.rows);
  } catch (error) {
    console.error("Error al consultar compras a proveedores:", error.message);
    res.status(500).json({ error: "No se pudieron cargar las compras" });
  }
});

app.post("/api/admin/compras", requireAuth, requireAdmin, async (req, res) => {
  const idProveedor = Number(req.body?.id_proveedor);
  const fechaCompra = String(req.body?.fecha_compra || "").trim();
  const numeroFactura = String(req.body?.numero_factura || "").trim() || null;
  const canalCompra = normalizarCanalCompra(req.body?.canal_compra);
  const metodoSolicitado = String(req.body?.metodo_entrega || "retiro").trim().toLowerCase();
  const metodoEntrega = ["envio", "retiro"].includes(metodoSolicitado) ? metodoSolicitado : "retiro";
  const costoEnvio = req.body?.costo_envio === "" || req.body?.costo_envio == null ? 0 : Number(req.body.costo_envio);
  const fechaEntregaEstimada = String(req.body?.fecha_entrega_estimada || "").trim() || null;
  const estadoSolicitado = String(req.body?.estado || "pendiente").trim().toLowerCase();
  const estado = ["pendiente", "recibida", "cancelada"].includes(estadoSolicitado) ? estadoSolicitado : "pendiente";
  const pagoSolicitado = String(req.body?.estado_pago || "pendiente").trim().toLowerCase();
  const estadoPago = ["pendiente", "parcial", "pagado"].includes(pagoSolicitado) ? pagoSolicitado : "pendiente";
  const total = req.body?.total === "" || req.body?.total == null ? 0 : Number(req.body.total);
  const observaciones = String(req.body?.observaciones || "").trim() || null;
  const client = await pool.connect();
  let detalles = [];
  const detallesNormalizados=[];
  for (const detalle of detalles) {
    const cantidad=Number(detalle?.cantidad);
    const costoUnitario=Number(detalle?.costo_unitario);
    const nuevo=detalle?.nuevo_producto;
    if (!Number.isInteger(cantidad) || cantidad <= 0 || !Number.isFinite(costoUnitario) || costoUnitario < 0) return res.status(400).json({ error: "Revisá los productos, cantidades y costos de la compra" });
    if (nuevo) {
      const nombreNuevo=String(nuevo.nombre||"").trim();
      const precioNuevo=Number(nuevo.precio);
      if (!nombreNuevo || !Number.isFinite(precioNuevo) || precioNuevo < 0) return res.status(400).json({ error: "Revisá los datos del producto nuevo" });
      detallesNormalizados.push({cantidad,costoUnitario,nuevo:{nombre:nombreNuevo,precio:precioNuevo,descripcion:"",categoriaId:null}});
    } else {
      const idProducto=Number(detalle?.id_producto);
      if (!Number.isInteger(idProducto)) return res.status(400).json({ error: "Seleccioná un producto válido" });
      detallesNormalizados.push({idProducto,cantidad,costoUnitario});
    }
  }
  try { detalles = typeof req.body?.detalles === "string" ? JSON.parse(req.body.detalles || "[]") : (Array.isArray(req.body?.detalles) ? req.body.detalles : []); } catch { return res.status(400).json({ error: "Los productos de la compra no son válidos" }); }
  if (!Number.isInteger(idProveedor)) return res.status(400).json({ error: "Seleccioná un proveedor" });
  for (const detalle of detalles) {
    const cantidad=Number(detalle?.cantidad);
    const costoUnitario=Number(detalle?.costo_unitario);
    const nuevo=detalle?.nuevo_producto;
    if (!Number.isInteger(cantidad) || cantidad <= 0 || !Number.isFinite(costoUnitario) || costoUnitario < 0) return res.status(400).json({ error: "Revisá los productos, cantidades y costos de la compra" });
    if (nuevo) {
      const nombreNuevo=String(nuevo.nombre||"").trim();
      const precioNuevo=Number(nuevo.precio);
      if (!nombreNuevo || !Number.isFinite(precioNuevo) || precioNuevo < 0) return res.status(400).json({ error: "Revisá los datos del producto nuevo" });
      detallesNormalizados.push({cantidad,costoUnitario,nuevo:{nombre:nombreNuevo,precio:precioNuevo,descripcion:"",categoriaId:null}});
    } else {
      const idProducto=Number(detalle?.id_producto);
      if (!Number.isInteger(idProducto)) return res.status(400).json({ error: "Seleccioná un producto válido" });
      detallesNormalizados.push({idProducto,cantidad,costoUnitario});
    }
  }
  if (!fechaCompra) return res.status(400).json({ error: "La fecha de compra es obligatoria" });
  if (!Number.isFinite(total) || total < 0 || (costoEnvio !== null && (!Number.isFinite(costoEnvio) || costoEnvio < 0))) return res.status(400).json({ error: "Los importes deben ser números válidos" });
  try {
    await client.query("BEGIN");
    const resultado = await client.query(
      `INSERT INTO compras_proveedores
       (id_proveedor, fecha_compra, numero_factura, canal_compra, metodo_entrega, costo_envio, fecha_entrega_estimada, estado, estado_pago, total, observaciones)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [idProveedor, fechaCompra, numeroFactura, canalCompra, metodoEntrega, costoEnvio, fechaEntregaEstimada, estado, estadoPago, total, observaciones]
    );
    for (const detalle of detallesNormalizados) {
      let idProducto = detalle.idProducto;
      if (detalle.nuevo) {
        const productoNuevo=await client.query(
          `INSERT INTO productos (nombre, descripcion, precio, precio_rebaja, stock, categoria_id, imagen, activo)
           VALUES ($1, $2, 0, NULL, 0, $3, NULL, FALSE)
           RETURNING id`,
          [detalle.nuevo.nombre,detalle.nuevo.descripcion,detalle.nuevo.categoriaId]
        );
        idProducto=productoNuevo.rows[0].id;
      }
      const cantidad=detalle.cantidad;
      const costoUnitario=detalle.costoUnitario;
      if (!Number.isInteger(idProducto) || !Number.isInteger(cantidad) || cantidad <= 0 || !Number.isFinite(costoUnitario) || costoUnitario < 0) return res.status(400).json({ error: "Revisá los productos, cantidades y costos de la compra" });
      await client.query(
        `INSERT INTO detalle_compras_proveedores (id_compra, id_producto, cantidad, costo_unitario)
         VALUES ($1, $2, $3, $4)`,
        [resultado.rows[0].id_compra, idProducto, cantidad, costoUnitario]
      );
      const stockActualizado=await client.query("UPDATE productos SET stock = stock + $1 WHERE id = $2",[cantidad,idProducto]);
      if (!stockActualizado.rowCount) throw Object.assign(new Error("Producto inexistente"),{code:"PRODUCT_NOT_FOUND"});
    }
    await client.query("COMMIT");
    invoiceUploadDirectory(resultado.rows[0].id_compra);
    res.status(201).json(resultado.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "PRODUCT_NOT_FOUND") return res.status(400).json({ error: "Uno de los productos seleccionados no existe" });
    if (error.code === "23503") return res.status(400).json({ error: "El proveedor o producto seleccionado no existe" });
    console.error("Error al crear compra a proveedor:", error.message);
    res.status(500).json({ error: "No se pudo registrar la compra" });
  } finally {
    client.release();
  }
});

app.post("/api/admin/compras/:id/archivos", requireAuth, requireAdmin, async (req, res) => {
  const idCompra = Number(req.params.id);
  const archivo = req.body?.archivo;
  if (!Number.isInteger(idCompra) || !archivo?.data) return res.status(400).json({ error: "Seleccioná un archivo" });
  const compra = await pool.query("SELECT id_compra FROM compras_proveedores WHERE id_compra = $1", [idCompra]);
  if (!compra.rowCount) return res.status(404).json({ error: "Compra no encontrada" });
  const match = String(archivo.data).match(/^data:(application\/pdf|image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!match) return res.status(400).json({ error: "La factura debe ser PDF o imagen" });
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > 15 * 1024 * 1024) return res.status(400).json({ error: "El archivo supera el máximo de 15 MB" });
  const extensiones = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };
  const tipoArchivo = match[1];
  const nombreOriginal = path.basename(String(archivo.nombre || "factura"));
  const invoiceUploadDir = invoiceUploadDirectory(idCompra);
  const extension = extensiones[tipoArchivo];
  const nombreBase = invoiceFileName(idCompra, extension, 1);
  let nombreArchivo = nombreBase;
  let repeticion = 2;
  while (fs.existsSync(path.join(invoiceUploadDir, nombreArchivo))) {
    nombreArchivo = `${nombreBase.slice(0, -extension.length)}_${repeticion}${extension}`;
    repeticion += 1;
  }
  const rutaFisica = path.join(invoiceUploadDir, nombreArchivo);
  const rutaPublica = `/uploads/facturas/${idCompra}/${nombreArchivo}`;
  try {
    fs.writeFileSync(rutaFisica, buffer);
    const resultado = await pool.query(
      `INSERT INTO archivos_compras_proveedores (id_compra, nombre_archivo, ruta_archivo, tipo_archivo, tipo_documento)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_archivo, id_compra, nombre_archivo, ruta_archivo, tipo_archivo, tipo_documento, fecha_carga`,
      [idCompra, nombreOriginal, rutaPublica, tipoArchivo, "factura"]
    );
    res.status(201).json(resultado.rows[0]);
  } catch (error) {
    try { fs.unlinkSync(rutaFisica); } catch {}
    console.error("Error al guardar archivo de compra:", error.message);
    res.status(error.code === "23514" ? 400 : 500).json({ error: error.code === "23514" ? "El tipo de documento no es válido" : "No se pudo guardar la factura" });
  }
});

app.delete("/api/admin/compras/:id/archivos/:archivoId", requireAuth, requireAdmin, async (req, res) => {
  const idCompra = Number(req.params.id);
  const idArchivo = Number(req.params.archivoId);
  if (!Number.isInteger(idCompra) || !Number.isInteger(idArchivo)) return res.status(400).json({ error: "Archivo inválido" });
  try {
    const resultado = await pool.query("DELETE FROM archivos_compras_proveedores WHERE id_archivo = $1 AND id_compra = $2 RETURNING ruta_archivo", [idArchivo, idCompra]);
    if (!resultado.rowCount) return res.status(404).json({ error: "Archivo no encontrado" });
    const ruta = String(resultado.rows[0].ruta_archivo || "");
    if (ruta.startsWith("/uploads/facturas/")) {
      const rutaRelativa = ruta.slice("/uploads/facturas/".length);
      const rutaFisica = path.resolve(invoiceUploadsDir, decodeURIComponent(rutaRelativa));
      const facturasRoot = path.resolve(invoiceUploadsDir);
      if (rutaFisica.startsWith(`${facturasRoot}${path.sep}`)) {
        try { fs.unlinkSync(rutaFisica); } catch {}
      }
    }
    res.json({ id_archivo: idArchivo });
  } catch (error) {
    console.error("Error al borrar archivo de compra:", error.message);
    res.status(500).json({ error: "No se pudo borrar la factura" });
  }
});

app.patch("/api/admin/compras/:id", requireAuth, requireAdmin, async (req, res) => {
  const idCompra=Number(req.params.id);
  const idProveedor=Number(req.body?.id_proveedor);
  const fechaCompra=String(req.body?.fecha_compra||'').trim();
  const numeroFactura=String(req.body?.numero_factura||'').trim()||null;
  const canalCompra=normalizarCanalCompra(req.body?.canal_compra);
  const metodoEntrega=['envio','retiro'].includes(String(req.body?.metodo_entrega||'').toLowerCase())?String(req.body.metodo_entrega).toLowerCase():'retiro';
  const costoEnvio=Number(req.body?.costo_envio||0);
  const fechaEntrega=String(req.body?.fecha_entrega_estimada||'').trim()||null;
  const estado=['pendiente','recibida','cancelada'].includes(String(req.body?.estado||'').toLowerCase())?String(req.body.estado).toLowerCase():'pendiente';
  const estadoPago=['pendiente','parcial','pagado'].includes(String(req.body?.estado_pago||'').toLowerCase())?String(req.body.estado_pago).toLowerCase():'pendiente';
  const total=Number(req.body?.total||0);
  const observaciones=String(req.body?.observaciones||'').trim()||null;
  if(!Number.isInteger(idCompra)||!Number.isInteger(idProveedor)||!fechaCompra||!Number.isFinite(costoEnvio)||costoEnvio<0||!Number.isFinite(total)||total<0)return res.status(400).json({error:'Revisá los datos de la compra'});
  try{const resultado=await pool.query(`UPDATE compras_proveedores SET id_proveedor=$1,fecha_compra=$2,numero_factura=$3,canal_compra=$4,metodo_entrega=$5,costo_envio=$6,fecha_entrega_estimada=$7,estado=$8,estado_pago=$9,total=$10,observaciones=$11 WHERE id_compra=$12 RETURNING *`,[idProveedor,fechaCompra,numeroFactura,canalCompra,metodoEntrega,costoEnvio,fechaEntrega,estado,estadoPago,total,observaciones,idCompra]);if(!resultado.rowCount)return res.status(404).json({error:'Compra no encontrada'});res.json(resultado.rows[0])}catch(error){console.error('Error al actualizar compra:',error.message);res.status(error.code==='23503'?400:500).json({error:error.code==='23503'?'El proveedor seleccionado no existe':'No se pudo actualizar la compra'})}
});

app.patch("/api/admin/compras/:id/productos/:idProducto", requireAuth, requireAdmin, async (req, res) => {
  const idCompra = Number(req.params.id);
  const idProducto = Number(req.params.idProducto);
  const nombre = String(req.body?.nombre || "").trim();
  const cantidad = Number(req.body?.cantidad);
  const costoUnitario = Number(req.body?.costo_unitario);
  if (!Number.isInteger(idCompra) || !Number.isInteger(idProducto) || !nombre || !Number.isInteger(cantidad) || cantidad < 1 || !Number.isFinite(costoUnitario) || costoUnitario < 0) {
    return res.status(400).json({ error: "Revisá nombre, cantidad y valor de compra" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const detalle = await client.query(
      `SELECT d.cantidad, d.costo_unitario
       FROM detalle_compras_proveedores d
       WHERE d.id_compra = $1 AND d.id_producto = $2
       FOR UPDATE`,
      [idCompra, idProducto]
    );
    if (!detalle.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Producto no encontrado en esta compra" });
    }
    const diferenciaCantidad = cantidad - detalle.rows[0].cantidad;
    const actualizado = await client.query(
      `UPDATE productos
       SET nombre = $1, stock = stock + $2
       WHERE id = $3 AND stock + $2 >= 0
       RETURNING id, nombre, stock`,
      [nombre, diferenciaCantidad, idProducto]
    );
    if (!actualizado.rowCount) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "El stock actual no permite reducir esa cantidad" });
    }
    const resultado = await client.query(
      `UPDATE detalle_compras_proveedores
       SET cantidad = $1, costo_unitario = $2
       WHERE id_compra = $3 AND id_producto = $4
       RETURNING id_compra, id_producto, cantidad, costo_unitario, subtotal`,
      [cantidad, costoUnitario, idCompra, idProducto]
    );
    const totalCompra = await client.query(
      `UPDATE compras_proveedores cp
       SET total = COALESCE((SELECT SUM(d.subtotal) FROM detalle_compras_proveedores d WHERE d.id_compra = cp.id_compra), 0) + cp.costo_envio
       WHERE cp.id_compra = $1
       RETURNING total`,
      [idCompra]
    );
    await client.query("COMMIT");
    res.json({ ...resultado.rows[0], nombre: actualizado.rows[0].nombre, stock: actualizado.rows[0].stock, total: totalCompra.rows[0]?.total });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error al actualizar producto de compra:", error.message);
    res.status(500).json({ error: "No se pudo actualizar el producto de la compra" });
  } finally {
    client.release();
  }
});

app.delete("/api/admin/compras/:id", requireAuth, requireAdmin, async (req, res) => {
  const idCompra=Number(req.params.id);if(!Number.isInteger(idCompra))return res.status(400).json({error:'Compra inválida'});
  const client=await pool.connect();
  try{await client.query('BEGIN');const existe=await client.query('SELECT id_compra FROM compras_proveedores WHERE id_compra=$1 FOR UPDATE',[idCompra]);if(!existe.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Compra no encontrada'})}const detalles=await client.query('SELECT id_producto,cantidad FROM detalle_compras_proveedores WHERE id_compra=$1 FOR UPDATE',[idCompra]);for(const detalle of detalles.rows){const actualizado=await client.query('UPDATE productos SET stock=stock-$1 WHERE id=$2 AND stock >= $1',[detalle.cantidad,detalle.id_producto]);if(!actualizado.rowCount)throw Object.assign(new Error('Stock insuficiente'),{code:'STOCK_ERROR'})}await client.query('DELETE FROM detalle_compras_proveedores WHERE id_compra=$1',[idCompra]);await client.query('DELETE FROM compras_proveedores WHERE id_compra=$1',[idCompra]);await client.query('COMMIT');res.json({id_compra:idCompra})}catch(error){await client.query('ROLLBACK');console.error('Error al borrar compra:',error.message);res.status(error.code==='STOCK_ERROR'?400:500).json({error:error.code==='STOCK_ERROR'?'El stock no permite eliminar esta compra':'No se pudo borrar la compra'})}finally{client.release()}
});

app.post("/api/admin/proveedores", requireAuth, requireAdmin, async (req, res) => {
  const nombre = String(req.body?.nombre || "").trim();
  const rut = String(req.body?.rut || "").trim();
  const telefono = String(req.body?.telefono || "").trim();
  const email = String(req.body?.email || "").trim() || null;
  const direccion = String(req.body?.direccion || "").trim() || null;
  const observaciones = String(req.body?.observaciones || "").trim() || null;
  if (!nombre || !rut) return res.status(400).json({ error: "Nombre y RUT son obligatorios" });
  try {
    const resultado = await pool.query(
      `INSERT INTO proveedores (nombre, rut, telefono, email, direccion, observaciones, activo)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING id_proveedor, nombre, rut, telefono, email, direccion, observaciones, activo, fecha_creacion`,
      [nombre, rut, telefono || null, email, direccion, observaciones]
    );
    res.status(201).json(resultado.rows[0]);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Ya existe un proveedor con ese RUT" });
    console.error("Error al crear proveedor:", error.message);
    res.status(500).json({ error: "No se pudo crear el proveedor" });
  }
});

app.patch("/api/admin/proveedores/:id", requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const nombre = String(req.body?.nombre || "").trim();
  const rut = String(req.body?.rut || "").trim();
  const telefono = String(req.body?.telefono || "").trim();
  const email = String(req.body?.email || "").trim() || null;
  const direccion = String(req.body?.direccion || "").trim() || null;
  const observaciones = String(req.body?.observaciones || "").trim() || null;
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Proveedor inválido" });
  if (!nombre || !rut) return res.status(400).json({ error: "Nombre y RUT son obligatorios" });
  try {
    const resultado = await pool.query(
      `UPDATE proveedores
       SET nombre = $1, rut = $2, telefono = $3, email = $4, direccion = $5, observaciones = $6
       WHERE id_proveedor = $7
       RETURNING id_proveedor, nombre, rut, telefono, email, direccion, observaciones, activo, fecha_creacion`,
      [nombre, rut, telefono || null, email, direccion, observaciones, id]
    );
    if (!resultado.rowCount) return res.status(404).json({ error: "Proveedor no encontrado" });
    res.json(resultado.rows[0]);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Ya existe un proveedor con ese RUT" });
    console.error("Error al actualizar proveedor:", error.message);
    res.status(500).json({ error: "No se pudo actualizar el proveedor" });
  }
});

app.patch("/api/admin/proveedores/:id/estado", requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Proveedor inválido" });
  try {
    const resultado = await pool.query(
      "UPDATE proveedores SET activo = $1 WHERE id_proveedor = $2 RETURNING id_proveedor, activo",
      [Boolean(req.body?.activo), id]
    );
    if (!resultado.rowCount) return res.status(404).json({ error: "Proveedor no encontrado" });
    res.json(resultado.rows[0]);
  } catch (error) {
    console.error("Error al cambiar estado del proveedor:", error.message);
    res.status(500).json({ error: "No se pudo cambiar el estado del proveedor" });
  }
});

app.get("/api/admin/productos", requireAuth, requireAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT p.id, p.nombre, p.descripcion, p.precio, p.precio_rebaja, p.stock, p.imagen,
             (SELECT d.costo_unitario
              FROM detalle_compras_proveedores d
              JOIN compras_proveedores cp ON cp.id_compra = d.id_compra
              WHERE d.id_producto = p.id
              ORDER BY cp.fecha_compra DESC NULLS LAST, cp.id_compra DESC
              LIMIT 1) AS valor_compra,
             p.activo, p.categoria_id,
             (SELECT s.sku FROM "Productos_SKU" s WHERE s.producto_id = p.id) AS sku,
             CASE c.id WHEN 1 THEN 'Cocina' WHEN 2 THEN 'Decoración' WHEN 3 THEN 'Textiles' ELSE c.nombre END AS categoria,
             COALESCE((
               SELECT json_agg(json_build_object('id', pi.id, 'url', pi.url, 'orden', pi.orden) ORDER BY pi.orden)
               FROM producto_imagenes pi WHERE pi.producto_id = p.id
             ), '[]'::json) AS imagenes
      FROM productos p
      LEFT JOIN categorias c ON p.categoria_id = c.id
      ORDER BY p.id
    `);
    res.json(resultado.rows);
  } catch (error) {
    console.error("Error al consultar productos admin:", error.message);
    res.status(500).json({ error: "No se pudieron cargar los productos" });
  }
});

app.post("/api/admin/productos", requireAuth, requireAdmin, async (req, res) => {
  const nombre = String(req.body?.nombre || "").trim();
  const descripcion = String(req.body?.descripcion || "").trim();
  const precio = Number(req.body?.precio);
  const stock = Number(req.body?.stock);
  const precioRebaja = req.body?.precio_rebaja === null || req.body?.precio_rebaja === undefined || req.body?.precio_rebaja === ""
    ? null
    : Number(req.body.precio_rebaja);
  const imagen = String(req.body?.imagen || "").trim() || null;
  const categoriaId = req.body?.categoria_id ? Number(req.body.categoria_id) : null;
  if (!nombre || !Number.isFinite(precio) || precio < 0 || !Number.isInteger(stock) || stock < 0 || (precioRebaja !== null && (!Number.isFinite(precioRebaja) || precioRebaja < 0 || precioRebaja >= precio))) {
    return res.status(400).json({ error: "Nombre, precio, stock o rebaja inválidos" });
  }
  try {
    const resultado = await pool.query(
      `INSERT INTO productos (nombre, descripcion, precio, precio_rebaja, stock, categoria_id, imagen, activo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)
       RETURNING id, nombre, descripcion, precio, precio_rebaja, stock, categoria_id, imagen, activo`,
      [nombre, descripcion, precio, precioRebaja, stock, categoriaId, imagen]
    );
    resultado.rows[0].sku = await crearSkuProducto(resultado.rows[0].id, categoriaId);
    productUploadDirectory(resultado.rows[0].id);
    res.status(201).json(resultado.rows[0]);
  } catch (error) {
    console.error("Error al crear producto:", error.message);
    res.status(500).json({ error: "No se pudo crear el producto" });
  }
});

app.put("/api/admin/productos/:id/imagenes", requireAuth, requireAdmin, async (req, res) => {
  const productoId = Number(req.params.id);
  const imagenes = Array.isArray(req.body?.imagenes)
    ? [...new Set(req.body.imagenes.map(imagen => String(imagen || "").trim()).filter(Boolean))]
    : null;
  if (!Number.isInteger(productoId) || !imagenes || imagenes.length > 5) {
    return res.status(400).json({ error: "Un producto puede tener entre 0 y 5 imágenes" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const producto = await client.query("SELECT id FROM productos WHERE id = $1", [productoId]);
    if (!producto.rowCount) throw Object.assign(new Error("Producto no encontrado"), { status: 404 });
    const imagenesAnteriores = await client.query(
      "SELECT url FROM producto_imagenes WHERE producto_id = $1",
      [productoId]
    );
    await client.query("DELETE FROM producto_imagenes WHERE producto_id = $1", [productoId]);
    for (const [indice, url] of imagenes.entries()) {
      await client.query(
        "INSERT INTO producto_imagenes (producto_id, url, orden) VALUES ($1, $2, $3)",
        [productoId, url, indice + 1]
      );
    }
    await client.query("COMMIT");
    const directorioProducto = path.resolve(productUploadsDir, productFolderName(productoId));
    const imagenesEliminadas = removeProductImageFiles(
      imagenesAnteriores.rows
        .map(row => row.url)
        .filter(url => {
          const imagePath = localProductImagePath(url);
          return imagePath && path.dirname(imagePath) === directorioProducto && !imagenes.includes(url);
        })
    );
    res.json({ producto_id: productoId, imagenes: imagenes.map((url, indice) => ({ url, orden: indice + 1 })), imagenes_eliminadas: imagenesEliminadas });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error al actualizar imágenes del producto:", error.message);
    res.status(error.status || 500).json({ error: error.status ? error.message : "No se pudieron actualizar las imágenes" });
  } finally {
    client.release();
  }
});

app.post("/api/admin/productos/:id/imagenes/upload", requireAuth, requireAdmin, async (req, res) => {
  const productoId = Number(req.params.id);
  const archivos = Array.isArray(req.body?.imagenes) ? req.body.imagenes : null;
  const reemplazar = req.body?.reemplazar !== false;
  const extensiones = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
  if (!Number.isInteger(productoId) || !archivos || archivos.length > 5) {
    return res.status(400).json({ error: "Seleccioná entre 0 y 5 imágenes" });
  }

  const archivosProcesados = [];
  try {
    const productoArchivo = await pool.query("SELECT nombre FROM productos WHERE id = $1", [productoId]);
    if (!productoArchivo.rowCount) throw Object.assign(new Error("Producto no encontrado"), { status: 404 });
    const carpetaProducto = productFolderName(productoId);
    const productUploadDir = productUploadDirectory(productoId);

    for (const [indice, archivo] of archivos.entries()) {
      const match = String(archivo?.data || "").match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
      if (!match) throw Object.assign(new Error("Solo se permiten imágenes JPG, PNG, WEBP o GIF"), { status: 400 });
      const buffer = Buffer.from(match[2], "base64");
      if (buffer.length > 5 * 1024 * 1024) throw Object.assign(new Error("Cada imagen puede pesar hasta 5 MB"), { status: 400 });
      const extension = `.${extensiones[match[1]]}`;
      const nombreBase = productFileName(productoId, extension, indice);
      let nombre = nombreBase;
      let repeticion = 2;
      while (fs.existsSync(path.join(productUploadDir, nombre))) {
        nombre = `${nombreBase.slice(0, -extension.length)}_${repeticion}${extension}`;
        repeticion += 1;
      }
      fs.writeFileSync(path.join(productUploadDir, nombre), buffer);
      archivosProcesados.push(`http://${req.get("host")}/uploads/productos/${carpetaProducto}/${nombre}`);
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const producto = await client.query("SELECT id FROM productos WHERE id = $1", [productoId]);
      if (!producto.rowCount) throw Object.assign(new Error("Producto no encontrado"), { status: 404 });
      const existentes = await client.query(
        "SELECT url FROM producto_imagenes WHERE producto_id = $1 ORDER BY orden, id",
        [productoId]
      );
      if (!reemplazar && existentes.rowCount + archivosProcesados.length > 5) {
        throw Object.assign(new Error("Un producto puede tener como máximo 5 imágenes"), { status: 400 });
      }
      if (reemplazar) {
        await client.query("DELETE FROM producto_imagenes WHERE producto_id = $1", [productoId]);
      }
      const ordenInicial = reemplazar ? 0 : existentes.rowCount;
      for (const [indice, url] of archivosProcesados.entries()) {
        await client.query(
          "INSERT INTO producto_imagenes (producto_id, url, orden) VALUES ($1, $2, $3)",
          [productoId, url, ordenInicial + indice + 1]
        );
      }
      await client.query("COMMIT");
      const imagenes = reemplazar
        ? archivosProcesados.map((url, indice) => ({ url, orden: indice + 1 }))
        : existentes.rows.map((imagen, indice) => ({ url: imagen.url, orden: indice + 1 })).concat(
            archivosProcesados.map((url, indice) => ({ url, orden: existentes.rowCount + indice + 1 }))
          );
      res.json({ producto_id: productoId, imagenes });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Error al subir imágenes del producto:", error.message);
    res.status(error.status || 500).json({ error: error.status ? error.message : "No se pudieron guardar las imágenes" });
  }
});

app.patch("/api/admin/productos/:id", requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const nombre = String(req.body?.nombre || "").trim();
  const descripcion = String(req.body?.descripcion || "").trim();
  const precio = Number(req.body?.precio);
  const stock = Number(req.body?.stock);
  const precioRebaja = req.body?.precio_rebaja === null || req.body?.precio_rebaja === undefined || req.body?.precio_rebaja === ""
    ? null
    : Number(req.body.precio_rebaja);
  const categoriaId = req.body?.categoria_id ? Number(req.body.categoria_id) : null;
  if (!Number.isInteger(id) || !nombre || !Number.isFinite(precio) || precio < 0 || !Number.isInteger(stock) || stock < 0 || (precioRebaja !== null && (!Number.isFinite(precioRebaja) || precioRebaja < 0 || precioRebaja >= precio)) || (categoriaId !== null && !Number.isInteger(categoriaId))) {
    return res.status(400).json({ error: "Nombre, precio, stock, rebaja o categoría inválidos" });
  }
  try {
    const resultado = await pool.query(
      "UPDATE productos SET nombre = $1, descripcion = $2, precio = $3, precio_rebaja = $4, stock = $5, categoria_id = $6 WHERE id = $7 RETURNING id, nombre, descripcion, precio, precio_rebaja, stock, categoria_id, activo",
      [nombre, descripcion, precio, precioRebaja, stock, categoriaId, id]
    );
    if (!resultado.rowCount) return res.status(404).json({ error: "Producto no encontrado" });
    res.json(resultado.rows[0]);
  } catch (error) {
    console.error("Error al actualizar producto:", error.message);
    res.status(500).json({ error: "No se pudo actualizar el producto" });
  }
});

app.patch("/api/admin/productos/:id/estado", requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const activo = req.body?.activo;
  if (!Number.isInteger(id) || typeof activo !== "boolean") {
    return res.status(400).json({ error: "Estado de producto inválido" });
  }
  try {
    const resultado = await pool.query(
      "UPDATE productos SET activo = $1 WHERE id = $2 RETURNING id, nombre, activo",
      [activo, id]
    );
    if (!resultado.rowCount) return res.status(404).json({ error: "Producto no encontrado" });
    res.json(resultado.rows[0]);
  } catch (error) {
    console.error("Error al cambiar estado del producto:", error.message);
    res.status(500).json({ error: "No se pudo cambiar el estado del producto" });
  }
});

app.delete("/api/admin/productos/:id", requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Producto inválido" });
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const imagenesProducto = await client.query(
      `SELECT p.nombre, p.imagen, COALESCE(array_agg(pi.url) FILTER (WHERE pi.url IS NOT NULL), '{}') AS imagenes
       FROM productos p
       LEFT JOIN producto_imagenes pi ON pi.producto_id = p.id
       WHERE p.id = $1
       GROUP BY p.id, p.nombre, p.imagen`,
      [id]
    );
    if (!imagenesProducto.rowCount) {
      await client.query("ROLLBACK");
      client.release();
      return res.status(404).json({ error: "Producto no encontrado" });
    }
    const imagenes = [imagenesProducto.rows[0].imagen, ...imagenesProducto.rows[0].imagenes].filter(Boolean);
    await client.query("DELETE FROM productos WHERE id = $1", [id]);
    const imagenesRestantes = await client.query(
      "SELECT url FROM producto_imagenes WHERE url = ANY($1::text[])",
      [imagenes]
    );
    const urlsRestantes = new Set(imagenesRestantes.rows.map(row => row.url));
    await client.query("COMMIT");
    client.release();

    const imagenesEliminadas = removeProductImageFiles(imagenes.filter(url => !urlsRestantes.has(url)));
    removeProductUploadDirectory(id);
    res.json({ id, eliminado: true, imagenes_eliminadas: imagenesEliminadas });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
      client.release();
    }
    console.error("Error al borrar producto:", error.message);
    if (error.code === "23503") {
      return res.status(409).json({ error: "No se puede borrar este producto porque tiene pedidos asociados. Desactivalo en su lugar." });
    }
    if (error.status === 404) return res.status(404).json({ error: error.message });
    res.status(409).json({ error: "No se puede borrar este producto porque tiene pedidos asociados. Desactivalo en su lugar." });
  }
});

// Ruta para obtener productos de PostgreSQL
app.get("/api/productos", async (req, res) => {
  try {
    const resultado = await pool.query(`
  SELECT
    p.id,
    p.nombre,
    p.descripcion,
    p.precio,
    p.precio_rebaja,
    p.stock,
    p.imagen,
    p.activo,
    p.categoria_id,
    (SELECT s.sku FROM "Productos_SKU" s WHERE s.producto_id = p.id) AS sku,
    CASE c.id WHEN 1 THEN 'Cocina' WHEN 2 THEN 'Decoración' WHEN 3 THEN 'Textiles' ELSE c.nombre END AS categoria,
    COALESCE((
      SELECT json_agg(
        json_build_object('id', pi.id, 'url', pi.url, 'orden', pi.orden)
        ORDER BY pi.orden
      )
      FROM producto_imagenes pi
      WHERE pi.producto_id = p.id
    ), '[]'::json) AS imagenes
  FROM productos p
  LEFT JOIN categorias c
    ON p.categoria_id = c.id
  WHERE p.activo = TRUE
  ORDER BY p.id
`);
    res.json(resultado.rows);

  } catch (error) {
    console.error("Error PostgreSQL:", error.message);

    res.status(500).json({
      error: "Error al consultar productos"
    });
  }
});

const PORT = process.env.PORT || 3000;

ensureProductSkuPrefixTable()
  .then(ensureProductSkuTable)
  .then(ensureProductImagesTable)
  .then(ensureOrderTotalsColumns)
  .then(ensureDepartmentsTable)
  .then(ensureLocalitiesTable)
  .then(ensurePickupPointsTable)
  .then(ensureRetirementsTable)
  .then(ensureShipmentsTable)
  .then(ensureCategoryNames)
  .then(ensurePurchaseChannelConstraint)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Servidor funcionando en puerto ${PORT}`);
    });
  })
  .catch(error => {
    console.error("No se pudo preparar la tabla de imágenes de productos:", error.message);
    process.exitCode = 1;
  });
