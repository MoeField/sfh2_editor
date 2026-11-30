/* 原型页面逻辑：读取 .sol → 展示结构 → 验证可原样/重新编码写回 */
(function () {
  'use strict';

  var AmfSol = window.AmfSol;
  if (!AmfSol) {
    document.addEventListener('DOMContentLoaded', function () {
      document.getElementById('status').textContent = 'amf.js 加载失败';
      document.getElementById('status').className = 'status err';
    });
    return;
  }

  var AmfInt = AmfSol.AmfInt;
  var AmfByteArray = AmfSol.AmfByteArray;
  var Amf3Value = AmfSol.Amf3Value;

  var state = {
    fileName: '',
    bytes: null,
    parsed: null,
  };

  var els = {};

  document.addEventListener('DOMContentLoaded', function () {
    els.file = document.getElementById('file');
    els.drop = document.getElementById('drop');
    els.meta = document.getElementById('meta');
    els.status = document.getElementById('status');
    els.preview = document.getElementById('preview');
    els.rawBtn = document.getElementById('rawBtn');
    els.encodeBtn = document.getElementById('encodeBtn');
    els.clearBtn = document.getElementById('clearBtn');

    els.file.addEventListener('change', function () {
      if (els.file.files && els.file.files[0]) loadFile(els.file.files[0]);
    });
    els.rawBtn.addEventListener('click', exportRaw);
    els.encodeBtn.addEventListener('click', exportReencoded);
    els.clearBtn.addEventListener('click', clearAll);

    ['dragenter', 'dragover'].forEach(function (evt) {
      els.drop.addEventListener(evt, function (e) {
        e.preventDefault();
        els.drop.classList.add('over');
      });
    });
    ['dragleave', 'drop'].forEach(function (evt) {
      els.drop.addEventListener(evt, function (e) {
        e.preventDefault();
        els.drop.classList.remove('over');
      });
    });
    els.drop.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });
  });

  function setStatus(text, kind) {
    els.status.textContent = text;
    els.status.className = 'status' + (kind ? ' ' + kind : '');
  }

  function clearAll() {
    state = { fileName: '', bytes: null, parsed: null };
    els.file.value = '';
    els.meta.innerHTML = '<div class="muted">尚未选择存档</div>';
    els.preview.textContent = '选择或拖入一个 .sol 存档后，这里会显示解析出的结构。';
    els.rawBtn.disabled = true;
    els.encodeBtn.disabled = true;
    setStatus('', '');
  }

  function loadFile(file) {
    state.fileName = file.name;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var bytes = new Uint8Array(reader.result);
        state.bytes = bytes;
        state.parsed = AmfSol.parseAuto(bytes);
        render();
      } catch (err) {
        state.bytes = new Uint8Array(reader.result);
        state.parsed = null;
        els.meta.innerHTML = '<div class="muted">' + escapeHtml(file.name) + '</div>';
        els.preview.textContent = '解析失败：\n' + (err && err.message ? err.message : String(err));
        els.rawBtn.disabled = false;
        els.encodeBtn.disabled = true;
        setStatus('解析失败：' + (err && err.message ? err.message : String(err)), 'err');
      }
    };
    reader.onerror = function () {
      setStatus('读取文件失败', 'err');
    };
    reader.readAsArrayBuffer(file);
  }

  function render() {
    var p = state.parsed;
    var keys = Array.from(p.entries.keys());
    var rows = [
      ['文件', state.fileName],
      ['格式', p.kind === 'amf3' ? '裸 AMF3（.sfh2）' : 'Flash SharedObject（.sol）'],
      ['SOL 名', p.kind === 'amf3' ? '(无 SOL 头)' : (p.name || '(空)')],
      ['编码', p.encoding === AmfSol.AMF3 ? 'AMF3' : 'AMF0'],
      ['大小', p.bytes.length + ' 字节'],
      ['顶层键', keys.length + ' 个' + (keys.length ? '：' + keys.join(', ') : '')],
    ];
    els.meta.innerHTML = rows.map(function (r) {
      return '<div class="row"><span class="k">' + escapeHtml(r[0]) +
        '</span><span class="v">' + escapeHtml(String(r[1])) + '</span></div>';
    }).join('');

    var text = preview(p.kind === 'amf3' ? p.root : toPlainMap(p.entries));
    var limit = 1200000;
    if (text.length > limit) {
      text = text.slice(0, limit) + '\n…（预览过长，已截断）';
    }
    els.preview.textContent = text;

    els.rawBtn.disabled = false;
    els.encodeBtn.disabled = false;

    var warn = '';
    if (p.kind === 'sol' && !p.lengthOk) {
      warn = '（注意：头部长度字段与文件实际大小不一致）';
    }
    setStatus('解析成功：' + (p.kind === 'amf3' ? '.sfh2' : '.sol') + ' / ' +
      (p.encoding === AmfSol.AMF3 ? 'AMF3' : 'AMF0') +
      '，' + keys.length + ' 个顶层键' + warn, 'ok');
  }

  function exportRaw() {
    if (!state.bytes) return;
    download(state.bytes, state.fileName || 'save.sol');
    setStatus('已导出原始字节（未重新编码，绝对安全）', 'ok');
  }

  function exportReencoded() {
    var p = state.parsed;
    if (!p) return;
    try {
      var out = AmfSol.buildFile(p);
      var again = AmfSol.parseAuto(out);
      var same = deepEqual(
        Array.from(p.entries.entries()),
        Array.from(again.entries.entries())
      );
      if (!same) {
        setStatus('验证失败：重新编码后的数据结构与原存档不一致，已阻止下载。', 'err');
        return;
      }
      var byteSame = bytesEqual(out, p.bytes);
      var ext = /\.(sol|sfh2)$/i.exec(state.fileName);
      var name = state.fileName.replace(/\.(sol|sfh2)$/i, '') + '_reencoded' +
        (ext ? ext[0] : '.sol');
      download(out, name);
      setStatus(
        '重新编码成功并已通过回读校验：结构一致，' + p.bytes.length + ' → ' +
        out.length + ' 字节' + (byteSame ? '（字节也完全一致）' : '（字节不同，但结构一致）'),
        'ok'
      );
    } catch (err) {
      setStatus('重新编码失败：' + (err && err.message ? err.message : String(err)), 'err');
    }
  }

  // ---------------------------------------------------------------- 辅助

  function toPlainMap(map) {
    var obj = Object.create(null);
    map.forEach(function (v, k) {
      obj[k] = v;
    });
    return obj;
  }

  function download(bytes, filename) {
    var blob = new Blob([bytes], { type: 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'save.sol';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function bytesEqual(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function deepEqual(a, b, seen) {
    if (a === b) return true;
    if (a instanceof AmfInt || b instanceof AmfInt) {
      return a instanceof AmfInt && b instanceof AmfInt && a.value === b.value;
    }
    if (a instanceof Amf3Value || b instanceof Amf3Value) {
      return a instanceof Amf3Value && b instanceof Amf3Value && deepEqual(a.value, b.value, seen);
    }
    if (a instanceof AmfByteArray || b instanceof AmfByteArray) {
      if (!(a instanceof AmfByteArray && b instanceof AmfByteArray)) return false;
      return bytesEqual(a.bytes, b.bytes);
    }
    if (a instanceof Date || b instanceof Date) {
      return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
    }
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b)) return false;
      if (a.length !== b.length) return false;
      return a.every(function (v, i) { return deepEqual(v, b[i], seen); });
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      if (!seen) seen = new WeakMap();
      var seenB = seen.get(a);
      if (seenB && seenB.has(b)) return true;
      if (!seenB) {
        seenB = new WeakSet();
        seen.set(a, seenB);
      }
      seenB.add(b);
      var ak = Object.keys(a);
      var bk = Object.keys(b);
      if (ak.length !== bk.length) return false;
      return ak.every(function (k) {
        return Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k], seen);
      });
    }
    return Object.is(a, b);
  }

  function preview(value) {
    var out = [];
    write(value, 0, new WeakSet(), out);
    return out.join('');
  }

  function write(v, indent, seen, out) {
    var pad = '  '.repeat(indent);
    var pad2 = '  '.repeat(indent + 1);
    if (v === null) { out.push('null'); return; }
    if (v === undefined) { out.push('undefined'); return; }
    if (v instanceof AmfInt) { out.push(String(v.value)); return; }
    if (v instanceof Amf3Value) {
      out.push('AMF3 ');
      write(v.value, indent, seen, out);
      return;
    }
    if (v instanceof AmfByteArray) {
      out.push(JSON.stringify('<ByteArray ' + v.bytes.length + ' bytes>'));
      return;
    }
    if (v instanceof Date) { out.push(JSON.stringify(v.toISOString())); return; }
    if (typeof v === 'string') { out.push(JSON.stringify(v)); return; }
    if (typeof v === 'number') {
      out.push(Number.isFinite(v) ? String(v) : JSON.stringify(String(v)));
      return;
    }
    if (typeof v === 'boolean') { out.push(String(v)); return; }
    if (typeof v !== 'object') { out.push(JSON.stringify(String(v))); return; }

    if (seen.has(v)) { out.push('"[循环引用]"'); return; }
    seen.add(v);

    if (Array.isArray(v)) {
      if (v.length === 0) { out.push('[]'); seen.delete(v); return; }
      out.push('[\n');
      v.forEach(function (item, i) {
        out.push(pad2);
        write(item, indent + 1, seen, out);
        out.push(i < v.length - 1 ? ',\n' : '\n');
      });
      out.push(pad + ']');
      seen.delete(v);
      return;
    }

    var keys = Object.keys(v);
    if (keys.length === 0) { out.push('{}'); seen.delete(v); return; }
    out.push('{\n');
    keys.forEach(function (k, i) {
      out.push(pad2 + JSON.stringify(k) + ': ');
      write(v[k], indent + 1, seen, out);
      out.push(i < keys.length - 1 ? ',\n' : '\n');
    });
    out.push(pad + '}');
    seen.delete(v);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
})();
