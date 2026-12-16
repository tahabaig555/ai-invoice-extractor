const XLSX = require('../frontend/node_modules/xlsx');
const path = require('node:path');
const rows = [
  {'Currency':'USD','Invoice Number':'DEMO-001','Customer Name':'Sample Customer','Phone Number':'0123456789','Product Name':'Notebook','Qty':2,'Net Amount':20,'Tax Amount':1,'Total Amount':21,'Invoice Date':'2024-11-12'},
  {'Currency':'USD','Invoice Number':'DEMO-002','Customer Name':'Sample Customer','Phone Number':'0123456789','Product Name':'Pen','Qty':5,'Net Amount':10,'Tax Amount':0.5,'Total Amount':10.5,'Invoice Date':'2024-11-13'},
];
const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), 'Invoices');
const destination = path.join(__dirname, 'sample-invoices.xlsx');
XLSX.writeFile(workbook, destination);
console.log(`Created ${destination}`);
