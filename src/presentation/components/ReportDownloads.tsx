import React, { useState } from 'react';

type Row = [string, string | number];
interface Props { title: string; rows: Row[]; file: string }

async function pdf({ title, rows, file }: Props) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  let y = 20;
  function line(text: string, size: number) {
    doc.setFontSize(size);
    for (const part of doc.splitTextToSize(text, 180)) {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(part, 15, y);
      y += size / 2;
    }
    y += 2;
  }
  line('Instituto Transformar', 16);
  line(title, 13);
  for (const [label, value] of rows) line(label + '  |  ' + value, 10);
  doc.save(file + '.pdf');
}

async function excel({ title, rows, file }: Props) {
  const { Workbook } = await import('exceljs');
  const book = new Workbook();
  const sheet = book.addWorksheet('Instituto Transformar');
  sheet.columns = [{ width: 52 }, { width: 65 }];
  sheet.addRow(['Instituto Transformar', title]).font = { bold: true };
  sheet.addRows(rows);
  sheet.eachRow(row => { row.alignment = { wrapText: true, vertical: 'top' }; });
  const url = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file + '.xlsx';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function ReportDownloads(props: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function save(format: typeof pdf) {
    setBusy(true); setError(false);
    try { await format(props); } catch { setError(true); } finally { setBusy(false); }
  }
  return <div className="flex flex-wrap gap-4">
    <button type="button" disabled={busy} className="underline" onClick={() => save(pdf)}>Exportar PDF</button>
    <button type="button" disabled={busy} className="underline" onClick={() => save(excel)}>Exportar Excel</button>
    {error && <p role="alert">Falha ao gerar o arquivo.</p>}
  </div>;
}
