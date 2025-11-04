import fs from 'fs';
import path from 'path';

export function ensureDir(p: string) {
    if(!fs.existsSync(p)) {
        fs.mkdirSync(p, { recursive: true });
    }
}

export function readJSON<T>(file: string): T | null {
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf-8')) as T;
}

export function writeJSON(file: string, data: any) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

export function fileExists(file: string) {
    return fs.existsSync(file);
}

export function log(...args: any[]) {
    console.log("[SwfitDL]", ...args);
}

export const SWIFTDL_DIR = path.join(process.cwd(), 'downloads');
export const METADATA_DIR = path.join(SWIFTDL_DIR, 'metadata');
export const TEMP_DIR = path.join(SWIFTDL_DIR, 'temp');

ensureDir(SWIFTDL_DIR);
ensureDir(METADATA_DIR);
ensureDir(TEMP_DIR);