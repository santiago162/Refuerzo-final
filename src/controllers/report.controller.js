const facade = require('../services/report.facade');

function sendPdf(action, filename) {
  return async (req, res, next) => {
    try {
      const pdf = await action({
        id: req.params.id,
        token: req.get('authorization').slice('Bearer '.length),
        email: req.user.email
      });
      res.setHeader('Content-Type', 'application/pdf');
      const downloadName = filename === 'reporte-pqrs.pdf'
        ? filename
        : filename.replace('.pdf', `-${req.params.id}.pdf`);
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
      res.setHeader('Content-Length', pdf.length);
      return res.status(200).send(pdf);
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = {
  invoice: sendPdf(facade.generateInvoice, 'factura.pdf'),
  consumptions: sendPdf(facade.generateConsumptionHistory, 'historial-consumos.pdf'),
  pqrs: sendPdf(facade.generatePqrsReport, 'reporte-pqrs.pdf')
};
