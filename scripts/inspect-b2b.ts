import * as XLSX from "xlsx";
import * as path from "path";

const filePath = "c:\\Users\\mayko\\Desktop\\Calculadora Ventas\\Lista de Descuentos B2B Junio 2026.xlsx";
const wb = XLSX.readFile(filePath);

wb.SheetNames.forEach(sheetName => {
  console.log("Sheet:", sheetName);
  const data = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[sheetName], { header: 1 });
  for(let i=0; i<data.length; i++){
    const row = data[i];
    if(row && (row[0] || row[2]) && i+2 < data.length) {
        const carName = String(row[0] || row[2]).trim();
        if(carName.length > 5 && carName !== 'Versión ' && !carName.includes('ACCIONES') && !carName.includes('TABLA')) {
            const rowStellantis = data[i+1] || [];
            const rowRed = data[i+2] || [];
            if(String(rowStellantis[4] || '').includes('Stellantis') && String(rowRed[4] || '').includes('RED')) {
                console.log(`  Found version: "${carName}"`);
            }
        }
    }
  }
});
