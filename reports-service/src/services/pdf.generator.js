const PDFDocument = require('pdfkit');

function addHeader(doc, title, email, generatedAt) {
  doc.font('Helvetica-Bold').fontSize(18).fillColor('#153e50').text(title, { width: 500 });
  doc.moveDown(0.35);
  doc.font('Helvetica').fontSize(9).fillColor('#475569')
    .text(`Generado: ${generatedAt.toLocaleString('es-CO')}`)
    .text(`Solicitado por: ${email || 'cuenta autenticada'}`);
  doc.moveDown();
  doc.strokeColor('#cbd5e1').moveTo(48, doc.y).lineTo(547, doc.y).stroke();
  doc.moveDown(0.8);
}

function ensureSpace(doc, height) {
  if (doc.y + height > doc.page.height - 58) doc.addPage();
}

function addSection(doc, title, value) {
  const text = String(value ?? '—');
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a').text(title);
  doc.moveDown(0.2);
  doc.font('Helvetica').fontSize(10).fillColor('#1e293b');
  const height = doc.heightOfString(text, { width: 495, lineGap: 2 });
  ensureSpace(doc, height + 12);
  doc.text(text, { width: 495, lineGap: 2 });
  doc.moveDown(0.7);
}

function addTable(doc, headers, rows, widths) {
  const xStart = 48;
  const totalWidth = widths.reduce((sum, width) => sum + width, 0);
  const drawHeader = () => {
    ensureSpace(doc, 28);
    let x = xStart;
    const y = doc.y;
    headers.forEach((header, index) => {
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#0f172a')
        .text(header, x, y, { width: widths[index], height: 24 });
      x += widths[index];
    });
    doc.moveTo(xStart, y + 23).lineTo(xStart + totalWidth, y + 23).strokeColor('#94a3b8').stroke();
    doc.y = y + 29;
  };
  if (!rows.length) {
    addSection(doc, 'Registros', 'Sin registros');
    return;
  }
  drawHeader();
  for (const row of rows) {
    const cells = row.map((value) => String(value ?? '—'));
    const heights = cells.map((cell, index) => doc.heightOfString(cell, {
      width: widths[index] - 6, font: 'Helvetica', fontSize: 8, lineGap: 1
    }));
    const height = Math.max(20, ...heights) + 8;
    if (doc.y + height > doc.page.height - 58) {
      doc.addPage();
      drawHeader();
    }
    const y = doc.y;
    let x = xStart;
    cells.forEach((cell, index) => {
      doc.font('Helvetica').fontSize(8).fillColor('#1e293b')
        .text(cell, x, y + 3, { width: widths[index] - 6, height: height - 4, lineGap: 1 });
      x += widths[index];
    });
    doc.moveTo(xStart, y + height).lineTo(xStart + totalWidth, y + height)
      .strokeColor('#e2e8f0').stroke();
    doc.y = y + height;
  }
  doc.moveDown(0.5);
}

function createPdf({ title, email, filename, build }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margins: { top: 48, bottom: 58, left: 48, right: 48 }, bufferPages: true });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('error', reject);
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      addHeader(doc, title, email, new Date());
      build(doc);
      const pages = doc.bufferedPageRange();
      for (let index = 0; index < pages.count; index += 1) {
        doc.switchToPage(pages.start + index);
        doc.font('Helvetica').fontSize(8).fillColor('#64748b')
          .text(`Página ${index + 1} de ${pages.count}`, 48, doc.page.height - 38, {
            width: doc.page.width - 96, align: 'center', lineBreak: false
          });
      }
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

module.exports = { createPdf, addSection, addTable };
