import path from 'path'
import fs from 'fs'
import https from 'https'
import { loadMetadata, saveMetadata } from './metadata.js'
import { DownloadMetadata, SegmentInfo } from './types.js'
import { TEMP_DIR, log } from './utils.js'
import fetch from 'node-fetch';

const DEFAULT_SEGMENTS = 4;

const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

async function getContentLength(url: string): Promise<number> {
    const res = await fetch(url, { method: 'HEAD', agent: httpsAgent });
    const len = res.headers.get('content-length');
    if (!len) throw new Error('Could not get content length from server');
    return Number(len);
}

async function downloadSegment(url: string, segment: SegmentInfo, meta: DownloadMetadata) {
    const { start, end, tempPath, downloaded} = segment;
    const from = start + downloaded;

    if (from >= end) return; // Segment already downloaded

    const res = fetch(url, {
        headers: {
            Range: `bytes=${from}-${end }`
        },
        agent: httpsAgent
    });

    if (!(await res).ok && (await res).status !== 206) 
        throw new Error(`Server does not support partial content requests: ${ (await res).status }`);

    const file = fs.openSync(tempPath, 'a');

    const reader: any = (await res).body;

    for await (const chunk of reader) {
        fs.writeSync(file, chunk, 0, chunk.length, null);
        segment.downloaded += chunk.length;
        // Optionally, save metadata periodically
        saveMetadata(meta);
    }
    fs.closeSync(file);
}

function createNewMetadata(url: string, filename: string, size: number, segments: number): DownloadMetadata {
  const segSize = Math.floor(size / segments);
  const segs: SegmentInfo[] = [];

  for (let i = 0; i < segments; i++) {
    const start = i * segSize;
    const end = i === segments - 1 ? size - 1 : (i + 1) * segSize - 1;
    segs.push({
      start,
      end,
      downloaded: 0,
      tempPath: path.join(TEMP_DIR, `${filename}.${i}.part`)
    });
  }

  return {
    url,
    filename,
    totalSize: size,
    segments: segs,
    completed: false
  };
}

function merge(meta: DownloadMetadata) {
  const finalPath = path.join(process.cwd(), "downloads", meta.filename);
  const output = fs.openSync(finalPath, "w");

  for (const seg of meta.segments) {
    const data = fs.readFileSync(seg.tempPath);
    fs.writeSync(output, data);
  }
  fs.closeSync(output);

  meta.completed = true;
  saveMetadata(meta);
  log("✅ Merged into", finalPath);
}

export async function segmentedDownload(url: string, filename: string, parts = DEFAULT_SEGMENTS) {
  let meta = loadMetadata(filename);

  if (!meta) {
    const size = await getContentLength(url);
    meta = createNewMetadata(url, filename, size, parts);
    saveMetadata(meta);
    log("✅ New download started");
  } else {
    log("✅ Resuming existing download");
  }

  for (const seg of meta.segments) {
    await downloadSegment(url, seg, meta);
    const percent = (meta.segments.reduce((a, s) => a + s.downloaded, 0) / meta.totalSize) * 100;
    log(`Progress: ${percent.toFixed(1)}%`);
  }

  merge(meta);
  log("✅ Download completed");
}
