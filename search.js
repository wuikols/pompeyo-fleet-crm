const fs = require('fs');
const path = require('path');

function searchFiles(dir, pattern) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      searchFiles(fullPath, pattern);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
      const content = fs.readFileSync(fullPath, 'utf8');
      if (content.match(pattern)) {
        console.log('Match in:', fullPath);
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].match(pattern)) {
            console.log(`  ${i+1}: ${lines[i].trim()}`);
            console.log(`  ${i+2}: ${lines[i+1]?.trim()}`);
          }
        }
      }
    }
  }
}

searchFiles(path.join(__dirname, 'src'), /projectedUnits/i);
