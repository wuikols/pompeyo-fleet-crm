const fs = require('fs');
const path = require('path');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(function(file) {
        file = dir + '/' + file;
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(file));
        } else {
            if (file.endsWith('.tsx') || file.endsWith('.ts')) {
                const content = fs.readFileSync(file, 'utf8');
                if (content.includes('permisoCirculacion') || content.includes('Permiso Circulación')) {
                    results.push(file);
                }
            }
        }
    });
    return results;
}

console.log(walk('.').join('\n'));
