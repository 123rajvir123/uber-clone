import fs from 'node:fs';

fs.rmSync('public', { recursive: true, force: true });
fs.cpSync('client/dist', 'public', { recursive: true });
