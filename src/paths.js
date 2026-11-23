import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const jqueryPath = path.join(projectRoot, 'vendor', 'jquery-1.8.3.min.js');
export const bootstrapPath = path.join(projectRoot, 'node_modules', 'bootstrap', 'dist', 'css', 'bootstrap.min.css');
export const schoolRoot = path.join(projectRoot, 'public', 'school');
export const notesRoot = path.join(projectRoot, 'public', 'notes');
export const keepKeyPath = path.join(projectRoot, 'var', 'keep.key');
