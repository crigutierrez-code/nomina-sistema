const API_BASE = '/api';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('token');
  }

  setToken(token) {
    this.token = token;
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  }

  async request(method, path, body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;

    const config = { method, headers };
    if (body) config.body = JSON.stringify(body);

    const res = await fetch(`${API_BASE}${path}`, config);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Error de servidor');
    return data;
  }

  // Auth
  login(email, password) { return this.request('POST', '/auth/login', { email, password }); }
  me() { return this.request('GET', '/auth/me'); }

  // Empleados
  getEmpleados(params = '') { return this.request('GET', `/empleados?${params}`); }
  getEmpleado(id) { return this.request('GET', `/empleados/${id}`); }
  createEmpleado(data) { return this.request('POST', '/empleados', data); }
  updateEmpleado(id, data) { return this.request('PUT', `/empleados/${id}`, data); }

  // Asistencia
  getAsistencia(params = '') { return this.request('GET', `/asistencia?${params}`); }
  createAsistencia(data) { return this.request('POST', '/asistencia', data); }

  // Períodos
  getPeriodos(params = '') { return this.request('GET', `/periodos?${params}`); }
  createPeriodo(data) { return this.request('POST', '/periodos', data); }
  cerrarPeriodo(id) { return this.request('POST', `/periodos/${id}/cerrar`); }

  // Novedades
  getNovedades(params = '') { return this.request('GET', `/novedades?${params}`); }
  getTiposNovedad() { return this.request('GET', '/novedades/tipos'); }
  createNovedad(data) { return this.request('POST', '/novedades', data); }
  aprobarNovedad(id) { return this.request('POST', `/novedades/${id}/aprobar`); }
  rechazarNovedad(id, motivo) { return this.request('POST', `/novedades/${id}/rechazar`, { motivo }); }

  // Nómina
  calcularNomina(empleado_id, periodo_id) { return this.request('POST', '/nomina/calcular', { empleado_id, periodo_id }); }
  calcularYGuardarNomina(empleado_id, periodo_id) { return this.request('POST', '/nomina/calcular-guardar', { empleado_id, periodo_id }); }
  getNominaPeriodo(periodo_id) { return this.request('GET', `/nomina/periodo/${periodo_id}`); }
  aprobarNomina(id) { return this.request('POST', `/nomina/${id}/aprobar`); }

  // Liquidaciones
  calcularLiquidacion(empleado_id, fecha) { return this.request('POST', '/liquidaciones/calcular', { empleado_id, fecha_liquidacion: fecha }); }

  // Parámetros
  getTiposParametro() { return this.request('GET', '/parametros/tipos'); }
  getParametros(params = '') { return this.request('GET', `/parametros?${params}`); }
  actualizarParametro(data) { return this.request('PUT', '/parametros', data); }
  getHistorialParametros(params = '') { return this.request('GET', `/parametros/historial?${params}`); }

  // Configuración
  getTiposContrato() { return this.request('GET', '/parametros/contratos'); }

  // Reportes
  getCostoPeriodo(periodo_id) { return this.request('GET', `/reportes/costo/periodo/${periodo_id}`); }
  getEstadisticas() { return this.request('GET', '/reportes/estadisticas'); }

  // Festivos
  getFestivos() { return this.request('GET', '/festivos'); }
  createFestivo(data) { return this.request('POST', '/festivos', data); }
}

window.api = new ApiClient();

// XSS protection
window.escapeHtml = function(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};
