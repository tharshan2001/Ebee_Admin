import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

export interface ExportColumn {
  header: string
  dataKey: string
  formatter?: (value: unknown) => string
}

export function exportTableToPDF(
  data: unknown[],
  columns: ExportColumn[],
  title: string,
  filename: string
): void {
  const doc = new jsPDF()

  const primaryColor = [5, 150, 105] as const
  const headerColor = [5, 150, 105] as const
  const altRowColor = [240, 253, 244] as const

  doc.setFontSize(14)
  doc.setTextColor(...primaryColor)
  doc.text(title, 14, 22)

  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30)

  const tableData = data.map(row =>
    columns.map(col => col.formatter ? col.formatter(row[col.dataKey]) : row[col.dataKey])
  )

  const headers = columns.map(c => c.header)

  autoTable(doc, {
    head: [headers],
    body: tableData,
    startY: 38,
    theme: 'striped',
    headStyles: {
      fillColor: headerColor,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [31, 41, 55],
    },
    alternateRowStyles: {
      fillColor: altRowColor,
    },
    columnStyles: {},
    margin: { left: 14, right: 14 },
    tableWidth: 'auto',
  })

  doc.save(filename)
}