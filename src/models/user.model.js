const db = require('../../database/db');

const UserModel = {
  findByEmail(email) {
    return db.prepare('SELECT u.*, r.nombre as rol FROM usuarios u JOIN roles r ON u.rol_id = r.id WHERE u.email = ? AND u.activo = 1').get(email);
  },

  findById(id) {
    return db.prepare('SELECT u.id, u.nombre, u.email, r.nombre as rol FROM usuarios u JOIN roles r ON u.rol_id = r.id WHERE u.id = ?').get(id);
  },

  create({ nombre, email, password_hash, rol_id }) {
    const result = db.prepare('INSERT INTO usuarios (nombre, email, password_hash, rol_id) VALUES (?, ?, ?, ?)').run(nombre, email, password_hash, rol_id || 1);
    return result.lastInsertRowid;
  },
};

module.exports = UserModel;
