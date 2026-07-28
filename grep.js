const fs = require('fs');
const path = require('path');

function search(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const full = path.join(dir, file);
    if (fs.statSync(full).isDirectory()) {
      if (!['node_modules', '.git', '.next'].includes(file)) {
        search(full);
      }
    } else {
      if (full.endsWith('.tsx') || full.endsWith('.ts')) {
        const content = fs.readFileSync(full, 'utf8');
        if (content.includes('Mover etapa')) {
          console.log(full);
          const lines = content.split('\n');
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes('Mover etapa')) {
              console.log(`${i+1}: ${lines[i]}`);
            }
          }
        }
      }
    }
  }
}

search('C:/Users/mayko/Desktop/Respaldo/Pompeyo Project/Pompeyo/fleet-crm/src');
