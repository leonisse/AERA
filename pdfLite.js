                                                                                        
                                                                                                  
window.PdfLite = (() => {
  const W = 595.28, H = 841.89;
                                                                               
  const HV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const HB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const EXTRA = { "·": 278, "–": 556, "—": 1000, "°": 400, "×": 584, "÷": 584, "•": 350 };
  const CP = { "–": 0x96, "—": 0x97, "•": 0x95 };
  const SWAP = { "₂": "2", "→": "->", "←": "<-", "≥": ">=", "≤": "<=", "−": "-", "…": "...", "’": "'", "‘": "'", "“": '"', "”": '"', "↑": "up", "↓": "down", "✓": "" };
  const norm = (s) => String(s ?? "").replace(/[₂→←≥≤−…’‘“”↑↓✓]/g, (c) => SWAP[c]);
  const esc = (s) =>
    [...s].map((c) => {
      const code = CP[c] ?? c.charCodeAt(0);
      if (c === "\\" || c === "(" || c === ")") return "\\" + c;
      if (code < 32 || code > 255) return code > 255 ? "?" : "\\" + code.toString(8).padStart(3, "0");
      return code > 126 ? "\\" + code.toString(8).padStart(3, "0") : String.fromCharCode(code);
    }).join("");
  const width = (s, size, bold) => [...norm(s)].reduce((w, c) => w + (EXTRA[c] ?? (c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 126 ? (bold ? HB : HV)[c.charCodeAt(0) - 32] : 556)), 0) * size / 1000;
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255).toFixed(3)).join(" "); };
  const f2 = (n) => n.toFixed(2);

  class Doc {
    constructor() { this.pages = []; this.imgs = []; this.page(); }
    page() { this.pg = { ops: [] }; this.pages.push(this.pg); return this.pg; }
    op(s) { this.pg.ops.push(s); }
    width(s, size = 10, bold = false) { return width(s, size, bold); }
    wrap(s, maxW, size = 10, bold = false) {
      const lines = [];
      for (const para of norm(s).split("\n")) {
        let line = "";
        for (const word of para.split(/\s+/).filter(Boolean)) {
          const t = line ? line + " " + word : word;
          if (line && width(t, size, bold) > maxW) { lines.push(line); line = word; } else line = t;
        }
        lines.push(line);
      }
      return lines;
    }
                                                               
    text(s, x, y, { size = 10, bold = false, color = "#213f34", align = "left" } = {}) {
      const w = width(s, size, bold);
      const xx = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
      this.op(`BT /${bold ? "F2" : "F1"} ${size} Tf ${rgb(color)} rg ${f2(xx)} ${f2(H - y)} Td (${esc(norm(s))}) Tj ET`);
      return w;
    }
    para(s, x, y, maxW, o = {}) {
      const lh = (o.size || 10) * (o.lh || 1.4);
      const lines = this.wrap(s, maxW, o.size, o.bold);
      lines.forEach((l, i) => this.text(l, x, y + i * lh, o));
      return lines.length * lh;
    }
    rect(x, y, w, h, fill, stroke) {
      if (fill) this.op(`${rgb(fill)} rg ${f2(x)} ${f2(H - y - h)} ${f2(w)} ${f2(h)} re f`);
      if (stroke) this.op(`${rgb(stroke)} RG 0.6 w ${f2(x)} ${f2(H - y - h)} ${f2(w)} ${f2(h)} re S`);
    }
    line(x1, y1, x2, y2, color = "#dce3d7", lw = 0.8) { this.op(`${rgb(color)} RG ${lw} w ${f2(x1)} ${f2(H - y1)} m ${f2(x2)} ${f2(H - y2)} l S`); }
    addImage(name, img) { this.imgs.push({ name, ...img }); }
    image(name, x, y, w, h) { this.op(`q ${f2(w)} 0 0 ${f2(h)} ${f2(x)} ${f2(H - y - h)} cm /${name} Do Q`); }
                                                                                                            
    build(info = {}, finish) {
      if (finish) this.pages.forEach((p, i) => { this.pg = p; finish(i, this.pages.length); });
      const imgBase = 5, pageBase = imgBase + this.imgs.length * 2, infoNo = pageBase + this.pages.length * 2;
      const o = [];
      const xo = this.imgs.map((im, i) => `/${im.name} ${imgBase + i * 2} 0 R`).join(" ");
      o[1] = "<< /Type /Catalog /Pages 2 0 R >>";
      o[2] = `<< /Type /Pages /Count ${this.pages.length} /Kids [${this.pages.map((_, i) => `${pageBase + i * 2} 0 R`).join(" ")}] >>`;
      o[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
      o[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
      this.imgs.forEach((im, i) => {
        o[imgBase + i * 2] = `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask ${imgBase + i * 2 + 1} 0 R /Length ${im.rgb.length} >>\nstream\n${im.rgb}\nendstream`;
        o[imgBase + i * 2 + 1] = `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Length ${im.alpha.length} >>\nstream\n${im.alpha}\nendstream`;
      });
      this.pages.forEach((p, i) => {
        const content = p.ops.join("\n");
        o[pageBase + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f2(W)} ${f2(H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${xo} >> >> /Contents ${pageBase + i * 2 + 1} 0 R >>`;
        o[pageBase + i * 2 + 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
      });
      const d = new Date(), p2 = (n) => String(n).padStart(2, "0");
      o[infoNo] = `<< /Title (${esc(norm(info.title || ""))}) /Author (${esc(norm(info.author || "AERA"))}) /Producer (AERA) /CreationDate (D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}) >>`;
      let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
      const off = [];
      for (let n = 1; n <= infoNo; n++) { off[n] = out.length; out += `${n} 0 obj\n${o[n]}\nendobj\n`; }
      const xref = out.length;
      out += `xref\n0 ${infoNo + 1}\n0000000000 65535 f \n` + off.slice(1).map((v) => String(v).padStart(10, "0") + " 00000 n \n").join("");
      out += `trailer\n<< /Size ${infoNo + 1} /Root 1 0 R /Info ${infoNo} 0 R >>\nstartxref\n${xref}\n%%EOF`;
      const bytes = new Uint8Array(out.length);
      for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
      return bytes;
    }
  }

                                                                                 
  const loadImage = (src, w) =>
    new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        const h = Math.round((im.naturalHeight * w) / im.naturalWidth), c = document.createElement("canvas");
        c.width = w; c.height = h;
        const ctx = c.getContext("2d");
        ctx.drawImage(im, 0, 0, w, h);
        const px = ctx.getImageData(0, 0, w, h).data, r = new Uint8Array(w * h * 3), a = new Uint8Array(w * h);
        for (let i = 0, j = 0, k = 0; i < px.length; i += 4, k++) { r[j++] = px[i]; r[j++] = px[i + 1]; r[j++] = px[i + 2]; a[k] = px[i + 3]; }
        const str = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
        resolve({ w, h, rgb: str(r), alpha: str(a) });
      };
      im.onerror = () => reject(new Error("Could not load " + src));
      im.src = src;
    });

  return { Doc, loadImage, W, H };
})();
