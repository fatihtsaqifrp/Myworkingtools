import { readFileSync, writeFileSync } from 'node:fs';

const messagePath = process.argv[2];
if (!messagePath) throw new Error('Path pesan commit tidak diberikan.');
const versionSource = readFileSync(new URL('../src/app-version.ts', import.meta.url), 'utf8');
const version = versionSource.match(/export const APP_VERSION = '(\d+\.\d+\.\d+\.\d+)';/)?.[1];
if (!version) throw new Error('Versi aplikasi tidak dapat dibaca.');

const message = readFileSync(messagePath, 'utf8');
const lines = message.split(/\r?\n/);
const firstMessageLine = lines.findIndex((line) => line.trim() && !line.trimStart().startsWith('#'));
if (firstMessageLine === -1) throw new Error('Pesan commit kosong.');
if (!lines[firstMessageLine].startsWith(`[v${version}] `)) lines[firstMessageLine] = `[v${version}] ${lines[firstMessageLine]}`;
writeFileSync(messagePath, lines.join('\n'));
