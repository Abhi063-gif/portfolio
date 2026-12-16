import { removeBackground } from '@imgly/background-removal-node';
import fs from 'fs';
const blob = await removeBackground(new Blob([fs.readFileSync('../portfolio/assets/me.webp')],{type:'image/webp'}),{output:{format:'image/png'}});
fs.writeFileSync('../portfolio/assets/me-cut.png', Buffer.from(await blob.arrayBuffer()));
console.log('done');
