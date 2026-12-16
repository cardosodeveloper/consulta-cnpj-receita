/* Consulta CNPJ · zip.js
   Leitura e gravação de arquivos ZIP (base do .xlsx), sem bibliotecas externas. */
'use strict';

/* ---------- ZIP (leitura e gravação, sem bibliotecas externas) ---------- */
var ZIP = {
  async open(buf){
    var u8 = new Uint8Array(buf), dv = new DataView(buf), e = -1;
    for (var i = u8.length-22; i >= Math.max(0, u8.length-65557); i--) if (dv.getUint32(i,true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('o arquivo não é um .xlsx válido (talvez seja .xls antigo: salve como .xlsx ou .csv)');
    var n = dv.getUint16(e+10,true), off = dv.getUint32(e+16,true), files = {};
    if (off === 0xFFFFFFFF) throw new Error('arquivo grande demais (ZIP64). Salve como .csv');
    for (var k=0;k<n;k++){
      if (dv.getUint32(off,true) !== 0x02014b50) break;
      var nl = dv.getUint16(off+28,true), xl = dv.getUint16(off+30,true), cl = dv.getUint16(off+32,true);
      var name = new TextDecoder().decode(u8.subarray(off+46, off+46+nl));
      files[name] = { method: dv.getUint16(off+10,true), csize: dv.getUint32(off+20,true), lho: dv.getUint32(off+42,true) };
      off += 46+nl+xl+cl;
    }
    return {
      has: function(nm){ return !!files[nm]; },
      text: async function(nm){
        var f = files[nm]; if (!f) return null;
        var start = f.lho + 30 + dv.getUint16(f.lho+26,true) + dv.getUint16(f.lho+28,true);
        var data = u8.subarray(start, start+f.csize), out;
        if (f.method === 0) out = data;
        else if (f.method === 8) {
          if (typeof DecompressionStream === 'undefined') throw new Error('navegador sem suporte a descompactação. Use Chrome/Edge atualizado ou salve como .csv');
          out = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
        } else throw new Error('compressão não suportada');
        return new TextDecoder().decode(out);
      }
    };
  },
  crcT: null,
  crc(u8){
    if (!ZIP.crcT){ ZIP.crcT = new Uint32Array(256); for (var n=0;n<256;n++){ var c=n; for (var k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; ZIP.crcT[n]=c>>>0; } }
    var c = 0xFFFFFFFF; for (var i=0;i<u8.length;i++) c = ZIP.crcT[(c^u8[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0;
  },
  build(entries){   // [{name, text}] -> Blob (sem compressão)
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    var d = new Date(), dosT = (d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1), dosD = ((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
    entries.forEach(function(e){
      var nm = enc.encode(e.name), data = enc.encode(e.text), crc = ZIP.crc(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(8,0,true);
      h.setUint16(10,dosT,true); h.setUint16(12,dosD,true); h.setUint32(14,crc,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true);
      h.setUint16(26,nm.length,true); h.setUint16(28,0,true);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(10,0,true);
      c.setUint16(12,dosT,true); c.setUint16(14,dosD,true); c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true);
      c.setUint16(28,nm.length,true); c.setUint32(42,off,true);
      parts.push(h, nm, data); central.push(c, nm);
      off += 30 + nm.length + data.length;
    });
    var cdSize = central.reduce(function(s,p){ return s + p.byteLength; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true); end.setUint16(8,entries.length,true); end.setUint16(10,entries.length,true);
    end.setUint32(12,cdSize,true); end.setUint32(16,off,true);
    return new Blob(parts.concat(central, [end]), { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
};
