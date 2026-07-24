const db = require('../../database/db');
const PDFDocument = require('pdfkit');

function getNominaPorPeriodo(req, res) {
  try {
    const { periodo_id } = req.params;
    const nomina = db.prepare(`
      SELECT n.*, e.nombre as empleado_nombre, e.cedula, e.rol
      FROM nomina n
      JOIN empleados e ON n.empleado_id = e.id
      WHERE n.periodo_id = ?
      ORDER BY e.nombre
    `).all(periodo_id);

    const resumen = {
      total_empleados: nomina.length,
      total_devengado: nomina.reduce((s, n) => s + n.total_devengado, 0),
      total_deducciones: nomina.reduce((s, n) => s + n.total_deducciones, 0),
      total_neta: nomina.reduce((s, n) => s + n.neta, 0),
      total_aportes_empleador: nomina.reduce((s, n) => s + n.total_aportes_empleador, 0),
    };

    res.json({ nomina, resumen });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getCostoTotalPeriodo(req, res) {
  try {
    const { periodo_id } = req.params;
    const result = db.prepare(`
      SELECT
        COALESCE(SUM(total_devengado), 0) as total_devengado,
        COALESCE(SUM(total_deducciones), 0) as total_deducciones,
        COALESCE(SUM(total_aportes_empleador), 0) as total_aportes_empleador,
        COALESCE(SUM(neta), 0) as total_neta,
        COUNT(*) as empleados
      FROM nomina WHERE periodo_id = ? AND estado IN ('aprobada', 'pagada')
    `).get(periodo_id);

    res.json({
      ...result,
      costo_total: result.total_neta + result.total_aportes_empleador,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getEstadisticasPorTipo(req, res) {
  try {
    const stats = db.prepare(`
      SELECT
        tc.nombre as tipo_contrato,
        COUNT(DISTINCT e.id) as empleados,
        COALESCE(SUM(n.total_devengado), 0) as total_devengado,
        COALESCE(SUM(n.total_deducciones), 0) as total_deducciones,
        COALESCE(SUM(n.neta), 0) as total_neta
      FROM empleados e
      JOIN tipos_contrato tc ON e.tipo_contrato_id = tc.id
      LEFT JOIN nomina n ON e.id = n.empleado_id
      WHERE e.activo = 1
      GROUP BY tc.nombre
    `).all();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function exportarPDF(req, res) {
  try {
    const { periodo_id } = req.params;
    const periodo = db.prepare('SELECT * FROM periodos_pago WHERE id = ?').get(periodo_id);
    if (!periodo) return res.status(404).json({ error: 'Período no encontrado' });

    const nomina = db.prepare(`
      SELECT n.*, e.nombre as empleado_nombre, e.cedula, e.rol
      FROM nomina n
      JOIN empleados e ON n.empleado_id = e.id
      WHERE n.periodo_id = ? AND n.estado IN ('aprobada', 'pagada')
      ORDER BY e.nombre
    `).all(periodo_id);

    const doc = new PDFDocument({ margin: 40, size: 'letter', layout: 'landscape' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=nomina_periodo_${periodo_id}.pdf`);
    doc.pipe(res);

    // Header
    doc.fontSize(18).text('La Vecindad - Sistema de Nómina', { align: 'center' });
    doc.fontSize(12).text(`Nómina: ${periodo.tipo} (${periodo.fecha_inicio} al ${periodo.fecha_fin})`, { align: 'center' });
    doc.moveDown();

    // Tabla
    const headers = ['Empleado', 'Cédula', 'Rol', 'Devengado', 'Deducciones', 'Aportes Emp.', 'Neta'];
    const widths = [150, 80, 100, 80, 80, 80, 80];
    let y = doc.y;
    let x = 40;

    doc.fontSize(8).font('Helvetica-Bold');
    headers.forEach((h, i) => {
      doc.text(h, x, y, { width: widths[i], align: 'center' });
      x += widths[i] + 10;
    });

    doc.font('Helvetica').fontSize(7);
    y += 20;

    for (const n of nomina) {
      x = 40;
      const vals = [
        n.empleado_nombre,
        n.cedula,
        n.rol,
        `$${n.total_devengado.toLocaleString()}`,
        `$${n.total_deducciones.toLocaleString()}`,
        `$${n.total_aportes_empleador.toLocaleString()}`,
        `$${n.neta.toLocaleString()}`,
      ];
      vals.forEach((v, i) => {
        doc.text(v, x, y, { width: widths[i], align: i >= 3 ? 'right' : 'left' });
        x += widths[i] + 10;
      });
      y += 15;

      if (y > 700) {
        doc.addPage();
        y = 40;
      }
    }

    // Resumen
    y += 20;
    if (y > 650) {
      doc.addPage();
      y = 40;
    }
    doc.fontSize(10).font('Helvetica-Bold');
    const totalDev = nomina.reduce((s, n) => s + n.total_devengado, 0);
    const totalDed = nomina.reduce((s, n) => s + n.total_deducciones, 0);
    const totalApo = nomina.reduce((s, n) => s + n.total_aportes_empleador, 0);
    const totalNet = nomina.reduce((s, n) => s + n.neta, 0);

    doc.text(`Total Devengado: $${totalDev.toLocaleString()}`, 40, y);
    doc.text(`Total Deducciones: $${totalDed.toLocaleString()}`, 250, y);
    doc.text(`Total Aportes: $${totalApo.toLocaleString()}`, 460, y);
    doc.text(`Total Neta: $${totalNet.toLocaleString()}`, 600, y);

    doc.end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function exportarLiquidacionPDF(req, res) {
  try {
    const { id } = req.params;
    const liquidacion = db.prepare(`
      SELECT l.*, e.nombre as empleado_nombre, e.cedula, e.fecha_ingreso, e.rol
      FROM liquidaciones l
      JOIN empleados e ON l.empleado_id = e.id
      WHERE l.id = ?
    `).get(id);

    if (!liquidacion) return res.status(404).json({ error: 'Liquidación no encontrada' });

    const detalle = db.prepare('SELECT * FROM detalle_liquidacion WHERE liquidacion_id = ?').all(id);

    const doc = new PDFDocument({ margin: 50, size: 'letter' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=liquidacion_${id}.pdf`);
    doc.pipe(res);

    doc.fontSize(18).text('La Vecindad - Liquidación de Prestaciones', { align: 'center' });
    doc.moveDown();

    doc.fontSize(11).font('Helvetica-Bold');
    doc.text(`Empleado: ${liquidacion.empleado_nombre}`);
    doc.text(`Cédula: ${liquidacion.cedula}`);
    doc.text(`Rol: ${liquidacion.rol}`);
    doc.text(`Fecha de ingreso: ${liquidacion.fecha_ingreso}`);
    doc.text(`Fecha de liquidación: ${liquidacion.fecha_liquidacion}`);
    doc.moveDown();

    doc.font('Helvetica');
    doc.text('Concepto                              Valor');
    doc.text('─'.repeat(50));
    for (const d of detalle) {
      doc.text(`${d.concepto.padEnd(35)} $${d.valor.toLocaleString()}`);
    }
    doc.text('─'.repeat(50));
    doc.font('Helvetica-Bold');
    doc.text(`TOTAL                                $${liquidacion.total.toLocaleString()}`);

    doc.end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  getNominaPorPeriodo,
  getCostoTotalPeriodo,
  getEstadisticasPorTipo,
  exportarPDF,
  exportarLiquidacionPDF,
};
