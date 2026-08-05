import fs from 'fs';
const code = fs.readFileSync('src/app.jsx', 'utf8');
console.log('File length:', code.length);
console.log('Has export:', code.includes('export default'));
console.log('Bracket balance:', (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length);
console.log('Paren balance:', (code.match(/\(/g) || []).length - (code.match(/\)/g) || []).length);
