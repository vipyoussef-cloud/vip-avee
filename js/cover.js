/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - cover art
   Reads embedded artwork straight out of the audio file: ID3v2 APIC for MP3,
   the covr atom for MP4/M4A, and the picture block for FLAC. No library. */

const CoverArt = (() => {
  const HEAD = 4 * 1024 * 1024;

  function u32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
  function u24(b, o) { return (b[o] << 16) | (b[o + 1] << 8) | b[o + 2]; }
  function syncsafe(b, o) {
    return ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
  }
  function latin1(b, from, to) {
    let s = '';
    for (let i = from; i < to; i++) s += String.fromCharCode(b[i]);
    return s;
  }

  function id3v2(b) {
    if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return null;
    const ver = b[3];
    const flags = b[5];
    let p = 10;
    if (flags & 0x40) { // extended header
      const ehSize = ver >= 4 ? syncsafe(b, p) : u32(b, p);
      p += ehSize;
    }
    const tagEnd = Math.min(b.length, 10 + syncsafe(b, 6));
    while (p + 10 < tagEnd) {
      let id, size, header;
      if (ver === 2) {
        id = latin1(b, p, p + 3); size = u24(b, p + 3); header = 6;
      } else {
        id = latin1(b, p, p + 4);
        size = ver >= 4 ? syncsafe(b, p + 4) : u32(b, p + 4);
        header = 10;
      }
      if (!/^[A-Z0-9]{3,4}$/.test(id) || size <= 0) break;
      const body = p + header;
      if (id === 'APIC' || id === 'PIC') {
        let q = body;
        const enc = b[q++];
        let mime = 'image/jpeg';
        if (id === 'APIC') {
          const mStart = q;
          while (q < tagEnd && b[q] !== 0) q++;
          mime = latin1(b, mStart, q) || 'image/jpeg';
          q++;
        } else {
          mime = 'image/' + latin1(b, q, q + 3).toLowerCase().replace('jpg', 'jpeg');
          q += 3;
        }
        q++; // picture type
        if (enc === 1 || enc === 2) {
          while (q + 1 < tagEnd && !(b[q] === 0 && b[q + 1] === 0)) q += 2;
          q += 2;
        } else {
          while (q < tagEnd && b[q] !== 0) q++;
          q++;
        }
        const data = b.subarray(q, Math.min(body + size, tagEnd));
        if (data.length > 100) return { data, mime };
      }
      p = body + size;
    }
    return null;
  }

  function mp4(b) {
    // find the covr container, then the data atom inside it
    for (let i = 0; i + 8 < b.length; i++) {
      if (b[i] === 0x63 && b[i + 1] === 0x6f && b[i + 2] === 0x76 && b[i + 3] === 0x72) {
        const limit = Math.min(b.length - 8, i + 64);
        for (let j = i + 4; j < limit; j++) {
          if (b[j] === 0x64 && b[j + 1] === 0x61 && b[j + 2] === 0x74 && b[j + 3] === 0x61) {
            const atomStart = j - 4;
            const size = u32(b, atomStart);
            const start = j + 12;
            const end = Math.min(b.length, atomStart + size);
            if (size > 16 && end > start) {
              const data = b.subarray(start, end);
              let mime = 'image/jpeg';
              if (data[0] === 0x89 && data[1] === 0x50) mime = 'image/png';
              return { data, mime };
            }
          }
        }
      }
    }
    return null;
  }

  function flac(b) {
    if (b[0] !== 0x66 || b[1] !== 0x4c || b[2] !== 0x61 || b[3] !== 0x43) return null;
    let p = 4;
    while (p + 4 < b.length) {
      const head = b[p];
      const type = head & 0x7f;
      const last = head & 0x80;
      const len = u24(b, p + 1);
      const body = p + 4;
      if (type === 6) {
        let q = body;
        q += 4; // picture type
        const mimeLen = u32(b, q); q += 4;
        const mime = latin1(b, q, q + mimeLen); q += mimeLen;
        const descLen = u32(b, q); q += 4 + descLen;
        q += 16; // width, height, depth, colors
        const dataLen = u32(b, q); q += 4;
        const data = b.subarray(q, Math.min(b.length, q + dataLen));
        if (data.length > 100) return { data, mime: mime || 'image/jpeg' };
      }
      if (last) break;
      p = body + len;
    }
    return null;
  }

  function toImage(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      img.src = url;
    });
  }

  async function fromBlob(file) {
    const head = new Uint8Array(await file.slice(0, HEAD).arrayBuffer());
    let found = id3v2(head) || mp4(head) || flac(head);
    if (!found && file.size > HEAD) {
      const tail = new Uint8Array(await file.slice(Math.max(0, file.size - HEAD)).arrayBuffer());
      found = mp4(tail);
    }
    if (!found) return null;
    const blob = new Blob([found.data], { type: found.mime });
    return toImage(blob);
  }

  async function fromImageFile(file) {
    return toImage(file);
  }

  function fit(img, size) {
    // shrink big artwork so it stays cheap to draw and to remember
    const s = Math.min(1, size / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * s));
    c.height = Math.max(1, Math.round(img.height * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  return { fromBlob, fromImageFile, fit };
})();
