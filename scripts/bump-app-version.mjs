import { readFileSync, writeFileSync } from 'node:fs';

const versionFile = new URL('../src/app-version.ts', import.meta.url);
const source = readFileSync(versionFile, 'utf8');
const match = source.match(/export const APP_VERSION = '(\d+)\.(\d+)\.(\d+)\.(\d+)';/);
if (!match) throw new Error('Format versi di src/app-version.ts tidak valid.');

const version = match.slice(1).map(Number);
const level = process.env.APP_VERSION_BUMP || 'update';
const levelIndex = { major: 0, category: 1, module: 2, update: 3 }[level];
if (levelIndex === undefined) throw new Error('APP_VERSION_BUMP harus major, category, module, atau update.');

version[levelIndex] += 1;
for (let index = levelIndex + 1; index < version.length; index += 1) version[index] = 0;

const nextVersion = version.join('.');
writeFileSync(versionFile, `export const APP_VERSION = '${nextVersion}';\n`);
console.log(`Versi aplikasi: ${match.slice(1).join('.')} → ${nextVersion}`);
