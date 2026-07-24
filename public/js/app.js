// App principal
(function() {
  // ===== AUTH =====
  const loginForm = document.getElementById('login-form');
  const loginView = document.getElementById('login-view');
  const mainView = document.getElementById('main-view');
  const loginError = document.getElementById('login-error');

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.textContent = '';
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
      const data = await api.login(email, password);
      api.setToken(data.token);
      document.getElementById('user-name').textContent = data.user.nombre;
      loginView.classList.remove('active');
      mainView.classList.add('active');
      loadDashboard();
    } catch (err) {
      loginError.textContent = err.message;
    }
  });

  // Check existing token
  if (api.token) {
    api.me().then(user => {
      document.getElementById('user-name').textContent = user.nombre;
      loginView.classList.remove('active');
      mainView.classList.add('active');
      loadDashboard();
    }).catch(() => {
      api.setToken(null);
    });
  }

  // ===== NAVIGATION =====
  document.querySelectorAll('.nav-menu a').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const section = e.target.dataset.section;
      document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
      document.querySelectorAll('.nav-menu a').forEach(a => a.classList.remove('active'));
      document.getElementById(`section-${section}`).classList.add('active');
      e.target.classList.add('active');
      loadSection(section);
    });
  });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', () => {
    api.setToken(null);
    mainView.classList.remove('active');
    loginView.classList.add('active');
  });

  // ===== DASHBOARD =====
  async function loadDashboard() {
    try {
      const empleados = await api.getEmpleados();
      document.getElementById('stat-empleados').textContent = empleados.length;

      const periodos = await api.getPeriodos('estado=abierto');
      document.getElementById('stat-periodos').textContent = periodos.length;

      const novedades = await api.getNovedades('estado=pendiente');
      document.getElementById('stat-novedades').textContent = novedades.length;
    } catch (err) {
      console.error('Dashboard error:', err);
    }
  }

  // ===== SECTION LOADER =====
  async function loadSection(section) {
    switch (section) {
      case 'dashboard': loadDashboard(); break;
      case 'empleados': loadEmpleados(); break;
      case 'asistencia': loadAsistencia(); break;
      case 'periodos': loadPeriodos(); break;
      case 'novedades': loadNovedades(); break;
      case 'nomina': loadNomina(); break;
      case 'liquidaciones': loadLiquidaciones(); break;
      case 'configuracion': loadConfiguracion(); break;
    }
  }

  // ===== EMPLEADOS =====
  async function loadEmpleados() {
    const container = document.getElementById('empleados-list');
    try {
      const empleados = await api.getEmpleados();
      const tiposContrato = await api.getTiposContrato();

      let html = `
        <div class="toolbar">
          <input type="text" id="buscar-empleado" placeholder="Buscar por nombre, cédula o rol...">
          <button class="btn btn-primary" onclick="showModalEmpleado()">+ Nuevo Empleado</button>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Cédula</th>
              <th>Rol</th>
              <th>Tipo Contrato</th>
              <th>Ingreso</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
      `;

      for (const e of empleados) {
        html += `
          <tr>
            <td>${escapeHtml(e.nombre)}</td>
            <td>${escapeHtml(e.cedula)}</td>
            <td>${escapeHtml(e.rol)}</td>
            <td>${escapeHtml(e.tipo_contrato_nombre)}</td>
            <td>${escapeHtml(e.fecha_ingreso)}</td>
            <td><span class="badge badge-success">Activo</span></td>
            <td>
              <button class="btn btn-secondary" onclick="editarEmpleado(${e.id})">Editar</button>
            </td>
          </tr>
        `;
      }

      html += '</tbody></table>';
      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `<p>Error: ${err.message}</p>`;
    }
  }

  window.showModalEmpleado = async function() {
    const tiposContrato = await api.getTiposContrato();
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal">
        <h3>Nuevo Empleado</h3>
        <form id="form-empleado">
          <div class="form-group">
            <label>Nombre completo</label>
            <input type="text" id="emp-nombre" required>
          </div>
          <div class="form-group">
            <label>Cédula</label>
            <input type="text" id="emp-cedula" required>
          </div>
          <div class="form-group">
            <label>Teléfono</label>
            <input type="text" id="emp-telefono">
          </div>
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="emp-email">
          </div>
          <div class="form-group">
            <label>Fecha de nacimiento</label>
            <input type="date" id="emp-fecha-nacimiento">
          </div>
          <div class="form-group">
            <label>Fecha de ingreso</label>
            <input type="date" id="emp-fecha-ingreso" required>
          </div>
          <div class="form-group">
            <label>Tipo de contrato</label>
            <select id="emp-tipo-contrato" required>
              ${tiposContrato.map(t => `<option value="${t.id}">${t.nombre} (${t.periodicidad})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Rol / Cargo</label>
            <input type="text" id="emp-rol" placeholder="Ej: Auxiliar cocina, Mesero" required>
          </div>
          <div class="form-group">
            <label>Salario base</label>
            <input type="number" id="emp-salario">
          </div>
          <div style="text-align:right; margin-top:20px">
            <button type="button" class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#form-empleado').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.createEmpleado({
          nombre: document.getElementById('emp-nombre').value,
          cedula: document.getElementById('emp-cedula').value,
          telefono: document.getElementById('emp-telefono').value,
          email: document.getElementById('emp-email').value,
          fecha_nacimiento: document.getElementById('emp-fecha-nacimiento').value,
          fecha_ingreso: document.getElementById('emp-fecha-ingreso').value,
          tipo_contrato_id: parseInt(document.getElementById('emp-tipo-contrato').value),
          rol: document.getElementById('emp-rol').value,
          salario_base: parseFloat(document.getElementById('emp-salario').value) || 0,
        });
        modal.remove();
        loadEmpleados();
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.editarEmpleado = async function(id) {
    const emp = await api.getEmpleado(id);
    const tiposContrato = await api.getTiposContrato();
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal">
        <h3>Editar Empleado</h3>
        <form id="form-edit-empleado">
          <div class="form-group">
            <label>Nombre completo</label>
            <input type="text" id="emp-nombre" value="${emp.nombre}" required>
          </div>
          <div class="form-group">
            <label>Teléfono</label>
            <input type="text" id="emp-telefono" value="${emp.telefono || ''}">
          </div>
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="emp-email" value="${emp.email || ''}">
          </div>
          <div class="form-group">
            <label>Tipo de contrato</label>
            <select id="emp-tipo-contrato" required>
              ${tiposContrato.map(t => `<option value="${t.id}" ${t.id === emp.tipo_contrato_id ? 'selected' : ''}>${t.nombre} (${t.periodicidad})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Rol / Cargo</label>
            <input type="text" id="emp-rol" value="${emp.rol}" required>
          </div>
          <div class="form-group">
            <label>Salario base</label>
            <input type="number" id="emp-salario" value="${emp.salario_base || 0}">
          </div>
          <div style="text-align:right; margin-top:20px">
            <button type="button" class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Actualizar</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#form-edit-empleado').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.updateEmpleado(id, {
          nombre: document.getElementById('emp-nombre').value,
          telefono: document.getElementById('emp-telefono').value,
          email: document.getElementById('emp-email').value,
          tipo_contrato_id: parseInt(document.getElementById('emp-tipo-contrato').value),
          rol: document.getElementById('emp-rol').value,
          salario_base: parseFloat(document.getElementById('emp-salario').value) || 0,
        });
        modal.remove();
        loadEmpleados();
      } catch (err) {
        alert(err.message);
      }
    });
  };

  // ===== ASISTENCIA =====
  async function loadAsistencia() {
    const container = document.getElementById('asistencia-list');
    try {
      const empleados = await api.getEmpleados();
      const hoy = new Date().toISOString().split('T')[0];
      const semanaInicio = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
      const registros = await api.getAsistencia(`fecha_inicio=${semanaInicio}&fecha_fin=${hoy}`);

      let html = `
        <div class="toolbar">
          <h3>Registros de esta semana</h3>
          <button class="btn btn-primary" onclick="showModalAsistencia()">+ Registrar Asistencia</button>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Empleado</th>
              <th>Fecha</th>
              <th>Entrada</th>
              <th>Salida</th>
              <th>Horas</th>
              <th>Nocturnas</th>
              <th>Origen</th>
            </tr>
          </thead>
          <tbody>
      `;

      for (const r of registros) {
        html += `
          <tr>
            <td>${escapeHtml(r.empleado_nombre)}</td>
            <td>${escapeHtml(r.fecha)}</td>
            <td>${escapeHtml(r.hora_entrada)}</td>
            <td>${escapeHtml(r.hora_salida) || '-'}</td>
            <td>${r.horas_trabajadas}h</td>
            <td>${r.horas_nocturnas}h</td>
            <td><span class="badge ${r.origen_registro === 'manual' ? 'badge-warning' : 'badge-success'}">${escapeHtml(r.origen_registro)}</span></td>
          </tr>
        `;
      }

      html += '</tbody></table>';
      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `<p>Error: ${err.message}</p>`;
    }
  }

  window.showModalAsistencia = async function() {
    const empleados = await api.getEmpleados();
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal">
        <h3>Registrar Asistencia</h3>
        <form id="form-asistencia">
          <div class="form-group">
            <label>Empleado</label>
            <select id="asis-empleado" required>
              ${empleados.map(e => `<option value="${e.id}">${e.nombre} (${e.cedula})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Fecha</label>
            <input type="date" id="asis-fecha" value="${new Date().toISOString().split('T')[0]}" required>
          </div>
          <div class="form-group">
            <label>Hora de entrada</label>
            <input type="time" id="asis-entrada" required>
          </div>
          <div class="form-group">
            <label>Hora de salida</label>
            <input type="time" id="asis-salida">
          </div>
          <div style="text-align:right; margin-top:20px">
            <button type="button" class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Registrar</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#form-asistencia').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.createAsistencia({
          empleado_id: parseInt(document.getElementById('asis-empleado').value),
          fecha: document.getElementById('asis-fecha').value,
          hora_entrada: document.getElementById('asis-entrada').value,
          hora_salida: document.getElementById('asis-salida').value || null,
        });
        modal.remove();
        loadAsistencia();
      } catch (err) {
        alert(err.message);
      }
    });
  };

  // ===== PERÍODOS =====
  async function loadPeriodos() {
    const container = document.getElementById('periodos-list');
    try {
      const periodos = await api.getPeriodos();
      let html = `
        <div class="toolbar">
          <h3>Períodos de Pago</h3>
          <button class="btn btn-primary" onclick="showModalPeriodo()">+ Nuevo Período</button>
        </div>
        <table class="data-table">
          <thead>
            <tr><th>Tipo</th><th>Inicio</th><th>Fin</th><th>Estado</th><th>Acciones</th></tr>
          </thead>
          <tbody>
      `;

      for (const p of periodos) {
        const badgeClass = p.estado === 'abierto' ? 'badge-success' : p.estado === 'cerrado' ? 'badge-warning' : 'badge-danger';
        html += `
          <tr>
            <td>${p.tipo}</td>
            <td>${p.fecha_inicio}</td>
            <td>${p.fecha_fin}</td>
            <td><span class="badge ${badgeClass}">${p.estado}</span></td>
            <td>
              ${p.estado === 'abierto' ? `<button class="btn btn-warning" onclick="cerrarPeriodo(${p.id})">Cerrar</button>` : ''}
              ${p.estado === 'cerrado' ? `<button class="btn btn-success" onclick="calcularNominaPeriodo(${p.id})">Calcular Nómina</button>` : ''}
            </td>
          </tr>
        `;
      }

      html += '</tbody></table>';
      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `<p>Error: ${err.message}</p>`;
    }
  }

  window.showModalPeriodo = function() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal">
        <h3>Nuevo Período de Pago</h3>
        <form id="form-periodo">
          <div class="form-group">
            <label>Tipo</label>
            <select id="per-tipo" required>
              <option value="semanal">Semanal</option>
              <option value="quincenal" selected>Quincenal</option>
              <option value="mensual">Mensual</option>
              <option value="por_horas">Por horas</option>
            </select>
          </div>
          <div class="form-group">
            <label>Fecha inicio</label>
            <input type="date" id="per-inicio" required>
          </div>
          <div class="form-group">
            <label>Fecha fin</label>
            <input type="date" id="per-fin" required>
          </div>
          <div style="text-align:right; margin-top:20px">
            <button type="button" class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Crear</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#form-periodo').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.createPeriodo({
          tipo: document.getElementById('per-tipo').value,
          fecha_inicio: document.getElementById('per-inicio').value,
          fecha_fin: document.getElementById('per-fin').value,
        });
        modal.remove();
        loadPeriodos();
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.cerrarPeriodo = async function(id) {
    if (!confirm('¿Cerrar este período? Se generará el siguiente período automáticamente.')) return;
    try {
      await api.cerrarPeriodo(id);
      loadPeriodos();
    } catch (err) {
      alert(err.message);
    }
  };

  window.calcularNominaPeriodo = async function(periodoId) {
    if (!confirm('¿Calcular nómina para todos los empleados activos?')) return;
    try {
      const resultados = await api.request('POST', `/nomina/periodo/${periodoId}/calcular-todo`);
      alert(`Nómina calculada para ${resultados.length} empleados.`);
      loadPeriodos();
    } catch (err) {
      alert(err.message);
    }
  };

  // ===== NOVEDADES =====
  async function loadNovedades() {
    const container = document.getElementById('novedades-list');
    try {
      const novedades = await api.getNovedades();
      const tipos = await api.getTiposNovedad();
      const empleados = await api.getEmpleados();

      let html = `
        <div class="toolbar">
          <h3>Novedades</h3>
          <button class="btn btn-primary" onclick="showModalNovedad()">+ Nueva Novedad</button>
        </div>
        <table class="data-table">
          <thead>
            <tr><th>Empleado</th><th>Tipo</th><th>Fecha Inicio</th><th>Fecha Fin</th><th>Días</th><th>Estado</th><th>Acciones</th></tr>
          </thead>
          <tbody>
      `;

      for (const n of novedades) {
        const badgeClass = n.estado === 'aprobada' ? 'badge-success' : n.estado === 'rechazada' ? 'badge-danger' : 'badge-warning';
        html += `
          <tr>
            <td>${escapeHtml(n.empleado_nombre)}</td>
            <td>${escapeHtml(n.tipo_novedad_nombre)}</td>
            <td>${escapeHtml(n.fecha_inicio)}</td>
            <td>${escapeHtml(n.fecha_fin) || '-'}</td>
            <td>${n.dias}</td>
            <td><span class="badge ${badgeClass}">${escapeHtml(n.estado)}</span></td>
            <td>
              ${n.estado === 'pendiente' ? `
                <button class="btn btn-success" onclick="aprobarNovedad(${n.id})">Aprobar</button>
                <button class="btn btn-danger" onclick="rechazarNovedad(${n.id})">Rechazar</button>
              ` : ''}
            </td>
          </tr>
        `;
      }

      html += '</tbody></table>';
      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `<p>Error: ${err.message}</p>`;
    }
  }

  window.showModalNovedad = async function() {
    const empleados = await api.getEmpleados();
    const tipos = await api.getTiposNovedad();
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal">
        <h3>Nueva Novedad</h3>
        <form id="form-novedad">
          <div class="form-group">
            <label>Empleado</label>
            <select id="nov-empleado" required>
              ${empleados.map(e => `<option value="${e.id}">${e.nombre}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Tipo de novedad</label>
            <select id="nov-tipo" required>
              ${tipos.map(t => `<option value="${t.id}">${t.nombre}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Fecha inicio</label>
            <input type="date" id="nov-inicio" required>
          </div>
          <div class="form-group">
            <label>Fecha fin</label>
            <input type="date" id="nov-fin">
          </div>
          <div class="form-group">
            <label>Descripción</label>
            <input type="text" id="nov-descripcion">
          </div>
          <div style="text-align:right; margin-top:20px">
            <button type="button" class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Crear</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#form-novedad').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.createNovedad({
          empleado_id: parseInt(document.getElementById('nov-empleado').value),
          tipo_novedad_id: parseInt(document.getElementById('nov-tipo').value),
          fecha_inicio: document.getElementById('nov-inicio').value,
          fecha_fin: document.getElementById('nov-fin').value || null,
          descripcion: document.getElementById('nov-descripcion').value,
        });
        modal.remove();
        loadNovedades();
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.aprobarNovedad = async function(id) {
    if (!confirm('¿Aprobar esta novedad?')) return;
    try {
      await api.aprobarNovedad(id);
      loadNovedades();
    } catch (err) {
      alert(err.message);
    }
  };

  window.rechazarNovedad = async function(id) {
    const motivo = prompt('Motivo del rechazo:');
    if (motivo === null) return;
    try {
      await api.rechazarNovedad(id, motivo);
      loadNovedades();
    } catch (err) {
      alert(err.message);
    }
  };

  // ===== NÓMINA =====
  async function loadNomina() {
    const container = document.getElementById('nomina-content');
    try {
      const periodos = await api.getPeriodos('estado=cerrado');
      const empleados = await api.getEmpleados();

      let html = `
        <div class="toolbar">
          <h3>Cálculo de Nómina</h3>
        </div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:20px; margin-bottom:20px">
          <div class="card">
            <h3>Calcular por empleado</h3>
            <form id="form-calc-nomina">
              <div class="form-group">
                <label>Empleado</label>
                <select id="calc-empleado" required>
                  ${empleados.map(e => `<option value="${e.id}">${e.nombre}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>Período</label>
                <select id="calc-periodo" required>
                  ${periodos.map(p => `<option value="${p.id}">${p.tipo} (${p.fecha_inicio} - ${p.fecha_fin})</option>`).join('')}
                </select>
              </div>
              <button type="submit" class="btn btn-primary">Calcular</button>
              <button type="button" class="btn btn-success" onclick="calcularYGuardar()">Calcular y Guardar</button>
            </form>
          </div>
          <div class="card">
            <h3>Resultado</h3>
            <div id="calc-resultado">Selecciona empleado y período</div>
          </div>
        </div>
      `;

      container.innerHTML = html;

      document.getElementById('form-calc-nomina').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const calculo = await api.calcularNomina(
            parseInt(document.getElementById('calc-empleado').value),
            parseInt(document.getElementById('calc-periodo').value)
          );
          mostrarResultado(calculo);
        } catch (err) {
          alert(err.message);
        }
      });
    } catch (err) {
      container.innerHTML = `<p>Error: ${err.message}</p>`;
    }
  }

  function mostrarResultado(calculo) {
    const div = document.getElementById('calc-resultado');
    div.innerHTML = `
      <p><strong>${escapeHtml(calculo.empleado.nombre)}</strong> (${escapeHtml(calculo.empleado.tipo_contrato)})</p>
      <p><strong>Horas trabajadas:</strong> ${calculo.asistencia.total_horas}h</p>
      <hr style="margin:10px 0">
      <p><strong>Devengados:</strong> $${calculo.total_devengado.toLocaleString()}</p>
      ${calculo.devengados.map(d => `<p style="padding-left:10px;font-size:12px">- ${d.concepto}: $${d.valor.toLocaleString()}</p>`).join('')}
      <p><strong>Deducciones:</strong> $${calculo.total_deducciones.toLocaleString()}</p>
      ${calculo.deducciones.map(d => `<p style="padding-left:10px;font-size:12px">- ${d.concepto}: $${d.valor.toLocaleString()}</p>`).join('')}
      <p><strong>Aportes empleador:</strong> $${calculo.total_aportes_empleador.toLocaleString()}</p>
      <hr style="margin:10px 0">
      <p style="font-size:18px;font-weight:bold">Neta: $${calculo.neta.toLocaleString()}</p>
    `;
  }

  window.calcularYGuardar = async function() {
    try {
      const result = await api.calcularYGuardarNomina(
        parseInt(document.getElementById('calc-empleado').value),
        parseInt(document.getElementById('calc-periodo').value)
      );
      mostrarResultado(result.calculo);
      alert(`Nómina guardada (borrador) ID: ${result.id}`);
    } catch (err) {
      alert(err.message);
    }
  };

  // ===== LIQUIDACIONES =====
  async function loadLiquidaciones() {
    const container = document.getElementById('liquidaciones-content');
    const empleados = await api.getEmpleados();
    const hoy = new Date().toISOString().split('T')[0];

    container.innerHTML = `
      <div class="toolbar">
        <h3>Calcular Liquidación</h3>
      </div>
      <div class="card" style="max-width:500px">
        <form id="form-liquidacion">
          <div class="form-group">
            <label>Empleado</label>
            <select id="liq-empleado" required>
              ${empleados.map(e => `<option value="${e.id}">${e.nombre}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Fecha de liquidación</label>
            <input type="date" id="liq-fecha" value="${hoy}" required>
          </div>
          <button type="submit" class="btn btn-primary">Calcular</button>
        </form>
        <div id="liq-resultado" style="margin-top:20px"></div>
      </div>
    `;

    document.getElementById('form-liquidacion').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const calculo = await api.calcularLiquidacion(
          parseInt(document.getElementById('liq-empleado').value),
          document.getElementById('liq-fecha').value
        );
        document.getElementById('liq-resultado').innerHTML = `
          <h4>Resultado Liquidación</h4>
          <p><strong>Empleado:</strong> ${calculo.empleado.nombre}</p>
          <p><strong>Ingreso:</strong> ${calculo.empleado.fecha_ingreso} (${calculo.meses_trabajados} meses)</p>
          <hr style="margin:10px 0">
          <p>Cesantías: $${calculo.cesantias.toLocaleString()}</p>
          <p>Intereses cesantías: $${calculo.intereses_cesantias.toLocaleString()}</p>
          <p>Prima servicios: $${calculo.prima_servicios.toLocaleString()}</p>
          <p>Vacaciones: $${calculo.vacaciones.toLocaleString()}</p>
          <hr style="margin:10px 0">
          <p style="font-size:18px;font-weight:bold">TOTAL: $${calculo.total.toLocaleString()}</p>
        `;
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ===== CONFIGURACIÓN =====
  async function loadConfiguracion() {
    const container = document.getElementById('configuracion-content');
    try {
      const tipos = await api.getTiposParametro();
      const parametros = await api.getParametros();

      let html = `
        <div class="toolbar">
          <h3>Parámetros Legales</h3>
        </div>
      `;

      // Agrupar por categoría
      const categorias = {};
      for (const p of parametros) {
        if (!categorias[p.categoria]) categorias[p.categoria] = [];
        categorias[p.categoria].push(p);
      }

      const nombresCategorias = {
        'valor_base': 'Valores Base',
        'deduccion_empleado': 'Deducciones Empleado',
        'aporte_empleador': 'Aportes Empleador',
        'prestacion': 'Prestaciones Sociales',
        'recargo': 'Recargos',
      };

      for (const [cat, params] of Object.entries(categorias)) {
        html += `
          <h3 style="margin-top:20px">${nombresCategorias[cat] || cat}</h3>
          <table class="data-table">
            <thead>
              <tr><th>Parámetro</th><th>Valor</th><th>Tipo</th><th>Vigente desde</th><th>Acciones</th></tr>
            </thead>
            <tbody>
        `;

        for (const p of params) {
          html += `
            <tr>
              <td>${escapeHtml(p.tipo_nombre)}</td>
              <td><strong>${p.tipo_valor === 'porcentaje' ? p.valor + '%' : p.tipo_valor === 'hora' ? escapeHtml(String(p.valor)) : '$' + p.valor.toLocaleString()}</strong></td>
              <td>${escapeHtml(p.tipo_valor)}</td>
              <td>${p.fecha_inicio_vigencia}</td>
              <td>
                <button class="btn btn-secondary" onclick="editarParametro(${p.tipo_parametro_id}, '${escapeHtml(p.tipo_nombre).replace(/'/g, "\\'")}', ${p.valor}, '${escapeHtml(p.tipo_valor)}')">Editar</button>
              </td>
            </tr>
          `;
        }

        html += '</tbody></table>';
      }

      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `<p>Error: ${err.message}</p>`;
    }
  }

  window.editarParametro = function(tipoParametroId, nombre, valorActual, tipoValor) {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal">
        <h3>Editar: ${nombre}</h3>
        <form id="form-parametro">
          <div class="form-group">
            <label>Nuevo valor ${tipoValor === 'porcentaje' ? '(%)' : tipoValor === 'hora' ? '(HH:MM)' : '(COP)'}</label>
            <input type="text" id="param-valor" value="${valorActual}" required>
          </div>
          <div class="form-group">
            <label>Vigente desde</label>
            <input type="date" id="param-fecha" value="${new Date().toISOString().split('T')[0]}" required>
          </div>
          <div class="form-group">
            <label>Motivo del cambio (opcional)</label>
            <input type="text" id="param-motivo">
          </div>
          <div style="text-align:right; margin-top:20px">
            <button type="button" class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Actualizar</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#form-parametro').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.actualizarParametro({
          tipo_parametro_id: tipoParametroId,
          valor: parseFloat(document.getElementById('param-valor').value),
          fecha_inicio_vigencia: document.getElementById('param-fecha').value,
          motivo: document.getElementById('param-motivo').value || null,
        });
        modal.remove();
        loadConfiguracion();
      } catch (err) {
        alert(err.message);
      }
    });
  };
})();
