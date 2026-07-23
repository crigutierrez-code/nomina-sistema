const db = require('../../database/db');

const FestivoModel = {
  getAll() {
    return db.prepare('SELECT * FROM festivos ORDER BY fecha').all();
  },

  create({ fecha, nombre }) {
    const result = db.prepare('INSERT INTO festivos (fecha, nombre) VALUES (?, ?)').run(fecha, nombre);
    return result.lastInsertRowid;
  },

  delete(id) {
    db.prepare('DELETE FROM festivos WHERE id = ?').run(id);
  },

  esFestivo(fecha) {
    return !!db.prepare('SELECT id FROM festivos WHERE fecha = ?').get(fecha);
  },
};

module.exports = FestivoModel;
