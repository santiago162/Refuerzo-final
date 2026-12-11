const postgres = require('postgres');

let client;
function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada');
  if (!client) {
    client = postgres(process.env.DATABASE_URL, {
      ssl: 'require', prepare: false, max: 8, connect_timeout: 10
    });
  }
  return client;
}

const repository = {
  async listClients() {
    return db()`SELECT id, nombre, correo, direccion, ciudad, latitud, longitud
      FROM servicios_publicos.clientes WHERE estado = 1 ORDER BY id`;
  },
  async getClient(id) {
    const rows = await db()`SELECT id, nombre, correo, direccion, ciudad, latitud, longitud
      FROM servicios_publicos.clientes WHERE id = ${id} AND estado = 1`;
    if (!rows[0]) return null;
    const servicios = await db()`SELECT id, tipo, activo FROM servicios_publicos.servicios_contratados
      WHERE cliente_id = ${id} ORDER BY id`;
    return { ...rows[0], servicios };
  },
  async createClient(data) {
    const rows = await db()`INSERT INTO servicios_publicos.clientes
      (nombre, correo, direccion, ciudad, latitud, longitud)
      VALUES (${data.nombre}, ${data.correo}, ${data.direccion}, ${data.ciudad}, ${data.latitud}, ${data.longitud})
      RETURNING id, nombre, correo, direccion, ciudad, latitud, longitud`;
    return rows[0];
  },
  async updateClient(id, data) {
    const rows = await db()`UPDATE servicios_publicos.clientes SET nombre = ${data.nombre},
      correo = ${data.correo}, direccion = ${data.direccion}, ciudad = ${data.ciudad},
      latitud = ${data.latitud}, longitud = ${data.longitud}
      WHERE id = ${id} AND estado = 1
      RETURNING id, nombre, correo, direccion, ciudad, latitud, longitud`;
    return rows[0] || null;
  },
  async deleteClient(id) {
    const rows = await db()`UPDATE servicios_publicos.clientes SET estado = 0
      WHERE id = ${id} AND estado = 1 RETURNING id`;
    return rows.length === 1;
  },
  async listServices() {
    return db()`SELECT s.id, s.cliente_id, s.tipo, s.activo, c.nombre AS cliente
      FROM servicios_publicos.servicios_contratados s
      JOIN servicios_publicos.clientes c ON c.id = s.cliente_id
      WHERE s.activo = TRUE AND c.estado = 1 ORDER BY s.id`;
  },
  async listServicesForClient(clientId) {
    return db()`SELECT id, cliente_id, tipo, activo FROM servicios_publicos.servicios_contratados
      WHERE cliente_id = ${clientId} AND activo = TRUE ORDER BY id`;
  },
  async createService(clientId, type) {
    const rows = await db()`INSERT INTO servicios_publicos.servicios_contratados(cliente_id, tipo)
      SELECT id, ${type} FROM servicios_publicos.clientes WHERE id = ${clientId} AND estado = 1
      RETURNING id, cliente_id, tipo, activo`;
    return rows[0] || null;
  },
  async updateService(id, clientId, type, active) {
    const rows = await db()`UPDATE servicios_publicos.servicios_contratados
      SET cliente_id = ${clientId}, tipo = ${type}, activo = ${active}
      WHERE id = ${id}
      RETURNING id, cliente_id, tipo, activo`;
    return rows[0] || null;
  },
  async serviceHasRecords(id) {
    const rows = await db()`SELECT EXISTS (
      SELECT 1 FROM servicios_publicos.consumos WHERE servicio_id = ${id}
    ) AS has_records`;
    return rows[0].has_records;
  },
  async deleteService(id) {
    const rows = await db()`DELETE FROM servicios_publicos.servicios_contratados WHERE id = ${id} RETURNING id`;
    return rows.length === 1;
  },
  async getServiceLocation(serviceId) {
    const rows = await db()`SELECT s.id, s.cliente_id, s.tipo, c.latitud, c.longitud, c.estado
      FROM servicios_publicos.servicios_contratados s
      JOIN servicios_publicos.clientes c ON c.id = s.cliente_id
      WHERE s.id = ${serviceId} AND s.activo = TRUE AND c.estado = 1`;
    return rows[0] || null;
  },
  async createConsumptionAndBill({ service, period, readDate, quantity, temperature, rate, total }) {
    return db().begin(async (tx) => {
      const rows = await tx`INSERT INTO servicios_publicos.consumos
        (servicio_id, periodo, lectura_fecha, cantidad, temperatura_c)
        VALUES (${service.id}, ${period}, ${readDate}, ${quantity}, ${temperature})
        RETURNING id, servicio_id, periodo, lectura_fecha, cantidad, temperatura_c`;
      const consumption = rows[0];
      const bills = await tx`INSERT INTO servicios_publicos.facturas(consumo_id, tarifa, valor_total)
        VALUES (${consumption.id}, ${rate}, ${total})
        RETURNING id, consumo_id, tarifa, valor_total, pagada`;
      return { consumo: consumption, factura: bills[0] };
    });
  },
  async listConsumptions(serviceId) {
    return db()`SELECT id, servicio_id, periodo, lectura_fecha, cantidad, temperatura_c
      FROM servicios_publicos.consumos WHERE servicio_id = ${serviceId} ORDER BY periodo DESC`;
  },
  async getConsumptionContext(id) {
    const rows = await db()`SELECT co.id, co.servicio_id, s.tipo
      FROM servicios_publicos.consumos co
      JOIN servicios_publicos.servicios_contratados s ON s.id = co.servicio_id
      WHERE co.id = ${id}`;
    return rows[0] || null;
  },
  async updateConsumptionAndBill(id, quantity, readDate, rate, total) {
    return db().begin(async (tx) => {
      const rows = await tx`UPDATE servicios_publicos.consumos SET cantidad = ${quantity}, lectura_fecha = ${readDate}
        WHERE id = ${id}
        RETURNING id, servicio_id, periodo, lectura_fecha, cantidad, temperatura_c`;
      if (!rows[0]) return null;
      await tx`UPDATE servicios_publicos.facturas SET tarifa = ${rate}, valor_total = ${total}
        WHERE consumo_id = ${id}`;
      return rows[0];
    });
  },
  async deleteConsumption(id) {
    return db().begin(async (tx) => {
      await tx`DELETE FROM servicios_publicos.facturas WHERE consumo_id = ${id} RETURNING id`;
      const consumption = await tx`DELETE FROM servicios_publicos.consumos WHERE id = ${id} RETURNING id`;
      return consumption.length === 1;
    });
  },
  async listBillsForClient(clientId) {
    return db()`SELECT f.id, c.id AS cliente_id, c.nombre AS cliente, s.tipo AS servicio,
      co.periodo, co.cantidad AS consumo, f.tarifa, f.valor_total, f.pagada
      FROM servicios_publicos.facturas f
      JOIN servicios_publicos.consumos co ON co.id = f.consumo_id
      JOIN servicios_publicos.servicios_contratados s ON s.id = co.servicio_id
      JOIN servicios_publicos.clientes c ON c.id = s.cliente_id
      WHERE c.id = ${clientId} AND c.estado = 1 ORDER BY co.periodo DESC`;
  },
  async markBillPaid(id) {
    const rows = await db()`UPDATE servicios_publicos.facturas SET pagada = TRUE
      WHERE id = ${id} RETURNING id, consumo_id, tarifa, valor_total, pagada`;
    return rows[0] || null;
  },
  async getBill(id) {
    const rows = await db()`SELECT f.id AS factura_id, c.id AS cliente_id, c.nombre,
      c.correo, c.direccion, s.tipo AS servicio, co.periodo, co.cantidad AS consumo,
      f.tarifa, f.valor_total, f.pagada
      FROM servicios_publicos.facturas f
      JOIN servicios_publicos.consumos co ON co.id = f.consumo_id
      JOIN servicios_publicos.servicios_contratados s ON s.id = co.servicio_id
      JOIN servicios_publicos.clientes c ON c.id = s.cliente_id
      WHERE f.id = ${id} AND c.estado = 1`;
    return rows[0] || null;
  },
  async listConsumptionsForClient(clientId) {
    return db()`SELECT co.id, co.periodo, co.lectura_fecha, co.cantidad, co.temperatura_c,
      s.tipo AS servicio, s.id AS servicio_id
      FROM servicios_publicos.consumos co
      JOIN servicios_publicos.servicios_contratados s ON s.id = co.servicio_id
      JOIN servicios_publicos.clientes c ON c.id = s.cliente_id
      WHERE c.id = ${clientId} AND c.estado = 1 ORDER BY co.periodo DESC`;
  },
  async listPqrs() {
    return db()`SELECT p.id, p.cliente_id, c.nombre AS cliente, p.tipo, p.descripcion,
      p.estado, p.respuesta, p.created_at, p.responded_at
      FROM servicios_publicos.pqrs p JOIN servicios_publicos.clientes c ON c.id = p.cliente_id
      WHERE c.estado = 1 ORDER BY p.created_at DESC`;
  },
  async getPqrs(id) {
    const rows = await db()`SELECT p.id, p.cliente_id, c.nombre AS cliente, p.tipo,
      p.descripcion, p.estado, p.respuesta, p.created_at, p.responded_at
      FROM servicios_publicos.pqrs p JOIN servicios_publicos.clientes c ON c.id = p.cliente_id
      WHERE p.id = ${id} AND c.estado = 1`;
    return rows[0] || null;
  },
  async createPqrs(clientId, type, description) {
    const rows = await db()`INSERT INTO servicios_publicos.pqrs(cliente_id, tipo, descripcion)
      SELECT id, ${type}, ${description} FROM servicios_publicos.clientes
      WHERE id = ${clientId} AND estado = 1
      RETURNING id, cliente_id, tipo, descripcion, estado, created_at`;
    return rows[0] || null;
  },
  async respondPqrs(id, answer) {
    const rows = await db()`UPDATE servicios_publicos.pqrs SET respuesta = ${answer},
      estado = 'respondida', responded_at = NOW()
      WHERE id = ${id} AND estado = 'abierta'
      RETURNING id, cliente_id, tipo, descripcion, estado, respuesta, created_at, responded_at`;
    return rows[0] || null;
  },
  async updatePqrs(id, clientId, type, description) {
    const rows = await db()`UPDATE servicios_publicos.pqrs SET cliente_id = ${clientId},
      tipo = ${type}, descripcion = ${description}
      WHERE id = ${id} AND estado = 'abierta'
      RETURNING id, cliente_id, tipo, descripcion, estado, respuesta, created_at`;
    return rows[0] || null;
  },
  async deletePqrs(id) {
    const rows = await db()`DELETE FROM servicios_publicos.pqrs WHERE id = ${id} AND estado = 'abierta'
      RETURNING id`;
    return rows.length === 1;
  }
};

module.exports = repository;
