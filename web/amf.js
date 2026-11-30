/*
 * 最小可用的 AMF0 / AMF3 + .sol 编解码器（浏览器 / Node 通用）
 *
 * 用法：
 *   const parsed = AmfSol.parseSol(uint8array);
 *   parsed.entries  // Map<string, value>
 *   const bytes = AmfSol.buildSol(parsed);
 *
 * 设计目标：读写 SFH2 存档中的常见类型（Object / Array / Number / Integer /
 * String / Boolean / Null / Date / ByteArray），并在遇到不支持的类型时
 * 明确报错，绝不静默丢数据。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AmfSol = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var AMF0 = 0;
  var AMF3 = 3;

  // AMF3 对象上挂 trait 元信息（不可枚举，不影响 JSON / Object.keys）
  var TRAIT = Symbol('amf3.trait');
  // AMF0 的 ECMA 数组 / Typed Object 标记
  var ECMA = Symbol('amf0.ecma');
  var TYPED = Symbol('amf0.typed');

  var utf8Decoder = new TextDecoder('utf-8');
  var utf8Encoder = new TextEncoder();

  function decodeUtf8(bytes) {
    return utf8Decoder.decode(bytes);
  }

  function encodeUtf8(str) {
    return utf8Encoder.encode(str);
  }

  function AmfError(message) {
    this.name = 'AmfError';
    this.message = message;
    if (Error.captureStackTrace) Error.captureStackTrace(this, AmfError);
  }
  AmfError.prototype = Object.create(Error.prototype);
  AmfError.prototype.constructor = AmfError;

  // AMF3 int（0x04）与 double（0x05）在 JS 里都是 number，
  // 用包装类保留原始类型，保证重新编码时类型不变。
  function AmfInt(value) {
    this.value = value;
  }
  AmfInt.prototype.toJSON = function () {
    return this.value;
  };

  function AmfByteArray(bytes) {
    this.bytes = bytes;
  }
  AmfByteArray.prototype.toJSON = function () {
    return '<ByteArray ' + this.bytes.length + ' bytes>';
  };

  // AMF0 里的 0x11 切换标记：内部是 AMF3 编码的值，包装起来以便原样写回
  function Amf3Value(value) {
    this.value = value;
  }
  Amf3Value.prototype.toJSON = function () {
    return this.value;
  };

  function Reader(bytes) {
    this.d = bytes;
    this.pos = 0;
  }
  Reader.prototype.eof = function () {
    return this.pos >= this.d.length;
  };
  Reader.prototype.need = function (n) {
    if (this.pos + n > this.d.length) {
      throw new AmfError('存档数据提前结束（偏移 ' + this.pos + '）');
    }
  };
  Reader.prototype.u8 = function () {
    this.need(1);
    return this.d[this.pos++];
  };
  Reader.prototype.u16 = function () {
    this.need(2);
    var v = (this.d[this.pos] << 8) | this.d[this.pos + 1];
    this.pos += 2;
    return v;
  };
  Reader.prototype.u32 = function () {
    this.need(4);
    var v = ((this.d[this.pos] << 24) |
      (this.d[this.pos + 1] << 16) |
      (this.d[this.pos + 2] << 8) |
      this.d[this.pos + 3]) >>> 0;
    this.pos += 4;
    return v;
  };
  Reader.prototype.f64 = function () {
    this.need(8);
    var v = new DataView(this.d.buffer, this.d.byteOffset + this.pos, 8)
      .getFloat64(0, false);
    this.pos += 8;
    return v;
  };
  Reader.prototype.bytes = function (n) {
    this.need(n);
    var v = this.d.slice(this.pos, this.pos + n);
    this.pos += n;
    return v;
  };
  Reader.prototype.u29 = function () {
    var v = 0;
    for (var i = 0; i < 3; i++) {
      var b = this.u8();
      v = v * 128 + (b & 0x7f);
      if ((b & 0x80) === 0) return v;
    }
    return v * 256 + this.u8();
  };

  function Writer() {
    this.buf = new Uint8Array(1024);
    this.len = 0;
  }
  Writer.prototype._ensure = function (n) {
    if (this.len + n <= this.buf.length) return;
    var cap = this.buf.length * 2;
    while (cap < this.len + n) cap *= 2;
    var next = new Uint8Array(cap);
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
  };
  Writer.prototype.u8 = function (v) {
    this._ensure(1);
    this.buf[this.len++] = v & 0xff;
  };
  Writer.prototype.raw = function (bytes) {
    this._ensure(bytes.length);
    this.buf.set(bytes, this.len);
    this.len += bytes.length;
  };
  Writer.prototype.u16 = function (v) {
    this.u8((v >>> 8) & 0xff);
    this.u8(v & 0xff);
  };
  Writer.prototype.u32 = function (v) {
    this.u8((v >>> 24) & 0xff);
    this.u8((v >>> 16) & 0xff);
    this.u8((v >>> 8) & 0xff);
    this.u8(v & 0xff);
  };
  Writer.prototype.f64 = function (v) {
    var b = new Uint8Array(8);
    new DataView(b.buffer).setFloat64(0, v, false);
    this.raw(b);
  };
  Writer.prototype.finish = function () {
    return this.buf.slice(0, this.len);
  };
  Object.defineProperty(Writer.prototype, 'size', {
    get: function () { return this.len; },
  });

  // ---------------------------------------------------------------- AMF3

  function readAmf3RawString(r, ctx) {
    var u = r.u29();
    if ((u & 1) === 0) {
      var idx = u >> 1;
      if (idx >= ctx.strings.length) {
        throw new AmfError('AMF3 字符串引用越界: ' + idx);
      }
      return ctx.strings[idx];
    }
    var len = u >> 1;
    if (len === 0) return '';
    var s = decodeUtf8(r.bytes(len));
    ctx.strings.push(s);
    return s;
  }

  function amf3ObjectRef(ctx, u) {
    var idx = u >> 1;
    if (idx >= ctx.objects.length) {
      throw new AmfError('AMF3 对象引用越界: ' + idx);
    }
    return ctx.objects[idx];
  }

  function readAmf3Date(r, ctx) {
    var u = r.u29();
    if ((u & 1) === 0) return amf3ObjectRef(ctx, u);
    var d = new Date(r.f64());
    ctx.objects.push(d);
    return d;
  }

  function readAmf3ByteArray(r, ctx) {
    var u = r.u29();
    if ((u & 1) === 0) return amf3ObjectRef(ctx, u);
    var len = u >> 1;
    var ba = new AmfByteArray(r.bytes(len));
    ctx.objects.push(ba);
    return ba;
  }

  function readAmf3Array(r, ctx, depth) {
    var u = r.u29();
    if ((u & 1) === 0) return amf3ObjectRef(ctx, u);
    var denseCount = u >> 1;
    var arr = [];
    ctx.objects.push(arr);
    // 关联部分：0x01 表示没有关联键
    var key = readAmf3RawString(r, ctx);
    if (key !== '') {
      throw new AmfError('暂不支持 AMF3 关联数组（遇到键 ' + JSON.stringify(key) + '）');
    }
    for (var i = 0; i < denseCount; i++) {
      arr.push(readAmf3Value(r, ctx, depth + 1));
    }
    return arr;
  }

  function readAmf3Object(r, ctx, depth) {
    var u = r.u29();
    if ((u & 1) === 0) return amf3ObjectRef(ctx, u);

    var trait;
    if ((u & 2) === 0) {
      var idx = u >> 2;
      trait = ctx.traits[idx];
      if (!trait) throw new AmfError('AMF3 trait 引用越界: ' + idx);
    } else {
      var externalizable = (u & 4) !== 0;
      var dynamic = (u & 8) !== 0;
      var sealedCount = u >> 4;
      var className = readAmf3RawString(r, ctx);
      var sealed = [];
      for (var i = 0; i < sealedCount; i++) {
        sealed.push(readAmf3RawString(r, ctx));
      }
      trait = {
        className: className,
        sealed: sealed,
        dynamic: dynamic,
        externalizable: externalizable,
      };
      ctx.traits.push(trait);
    }

    if (trait.externalizable) {
      throw new AmfError('暂不支持 externalizable 对象: ' +
        (trait.className || '(匿名)'));
    }

    var obj = Object.create(null);
    ctx.objects.push(obj);
    trait.sealed.forEach(function (name) {
      obj[name] = readAmf3Value(r, ctx, depth + 1);
    });
    if (trait.dynamic) {
      for (;;) {
        var k = readAmf3RawString(r, ctx);
        if (k === '') break;
        obj[k] = readAmf3Value(r, ctx, depth + 1);
      }
    }
    var keys = trait.sealed.slice();
    Object.keys(obj).forEach(function (k) {
      if (keys.indexOf(k) === -1) keys.push(k);
    });
    Object.defineProperty(obj, TRAIT, {
      value: {
        className: trait.className,
        sealed: trait.sealed.slice(),
        dynamic: trait.dynamic,
        keys: keys,
      },
      enumerable: false,
    });
    return obj;
  }

  function readAmf3Value(r, ctx, depth) {
    depth = depth || 0;
    if (depth > 512) throw new AmfError('AMF3 嵌套过深');
    var marker = r.u8();
    switch (marker) {
      case 0x00: return undefined;
      case 0x01: return null;
      case 0x02: return false;
      case 0x03: return true;
      case 0x04: {
        var u = r.u29();
        return new AmfInt(u >= 0x10000000 ? u - 0x20000000 : u);
      }
      case 0x05: return r.f64();
      case 0x06: return readAmf3RawString(r, ctx);
      case 0x08: return readAmf3Date(r, ctx);
      case 0x09: return readAmf3Array(r, ctx, depth);
      case 0x0a: return readAmf3Object(r, ctx, depth);
      case 0x0c: return readAmf3ByteArray(r, ctx);
      case 0x07:
      case 0x0b:
        throw new AmfError('暂不支持 AMF3 XML（标记 0x' + marker.toString(16) + '）');
      case 0x0d:
      case 0x0e:
      case 0x0f:
      case 0x10:
        throw new AmfError('暂不支持 AMF3 Vector（标记 0x' + marker.toString(16) + '）');
      case 0x11:
        throw new AmfError('暂不支持 AMF3 Dictionary（0x11）');
      default:
        throw new AmfError('未知 AMF3 标记 0x' + marker.toString(16) +
          '（偏移 ' + (r.pos - 1) + '）');
    }
  }

  function writeAmf3U29(w, value) {
    if (value < 0x80) {
      w.u8(value);
    } else if (value < 0x4000) {
      w.u8((value >> 7) | 0x80);
      w.u8(value & 0x7f);
    } else if (value < 0x200000) {
      w.u8((value >> 14) | 0x80);
      w.u8(((value >> 7) & 0x7f) | 0x80);
      w.u8(value & 0x7f);
    } else {
      w.u8((value >> 22) | 0x80);
      w.u8(((value >> 15) & 0x7f) | 0x80);
      w.u8(((value >> 8) & 0x7f) | 0x80);
      w.u8(value & 0xff);
    }
  }

  function writeAmf3RawString(w, s) {
    var bytes = encodeUtf8(String(s));
    if (bytes.length === 0) {
      writeAmf3U29(w, 1);
      return;
    }
    writeAmf3U29(w, (bytes.length << 1) | 1);
    w.raw(bytes);
  }

  function writeAmf3RefOrInline(w, obj, ctx, writeInline) {
    var idx = ctx.objects.get(obj);
    if (idx !== undefined) {
      writeAmf3U29(w, idx << 1);
      return;
    }
    ctx.objects.set(obj, ctx.objects.size);
    writeInline();
  }

  function writeAmf3ObjectBody(w, obj, ctx, depth) {
    var meta = obj[TRAIT];
    var sealed = meta ? meta.sealed : [];
    var dynamic = meta ? meta.dynamic : true;
    if (meta && meta.externalizable) {
      throw new AmfError('无法重新编码 externalizable 对象');
    }
    var className = meta ? meta.className : '';
    var sealedSet = new Set(sealed);

    var header = 1 | 2 | (dynamic ? 8 : 0) | (sealed.length << 4);
    writeAmf3U29(w, header);
    writeAmf3RawString(w, className);
    sealed.forEach(function (name) {
      writeAmf3RawString(w, name);
    });
    sealed.forEach(function (name) {
      writeAmf3Value(w, obj[name], ctx, depth + 1);
    });
    if (dynamic) {
      var keys = meta ? meta.keys.slice() : Object.keys(obj);
      Object.keys(obj).forEach(function (k) {
        if (keys.indexOf(k) === -1 && !sealedSet.has(k)) keys.push(k);
      });
      keys.forEach(function (key) {
        if (sealedSet.has(key)) return;
        writeAmf3RawString(w, key);
        writeAmf3Value(w, obj[key], ctx, depth + 1);
      });
      writeAmf3U29(w, 1); // 空字符串结束动态部分
    }
  }

  function writeAmf3Value(w, v, ctx, depth) {
    depth = depth || 0;
    if (depth > 512) throw new AmfError('AMF3 嵌套过深');
    if (v === undefined) { w.u8(0x00); return; }
    if (v === null) { w.u8(0x01); return; }
    if (typeof v === 'boolean') { w.u8(v ? 0x03 : 0x02); return; }
    if (v instanceof AmfInt) {
      var n = v.value;
      if (!Number.isInteger(n) || n < -268435456 || n > 268435455) {
        throw new AmfError('AMF3 int 超出 29 位范围: ' + n);
      }
      w.u8(0x04);
      writeAmf3U29(w, n < 0 ? n + 0x20000000 : n);
      return;
    }
    if (typeof v === 'number') { w.u8(0x05); w.f64(v); return; }
    if (typeof v === 'string') { w.u8(0x06); writeAmf3RawString(w, v); return; }
    if (v instanceof Date) {
      w.u8(0x08);
      writeAmf3RefOrInline(w, v, ctx, function () {
        writeAmf3U29(w, 1);
        w.f64(v.getTime());
      });
      return;
    }
    if (v instanceof AmfByteArray) {
      w.u8(0x0c);
      writeAmf3RefOrInline(w, v, ctx, function () {
        writeAmf3U29(w, (v.bytes.length << 1) | 1);
        w.raw(v.bytes);
      });
      return;
    }
    if (Array.isArray(v)) {
      w.u8(0x09);
      writeAmf3RefOrInline(w, v, ctx, function () {
        writeAmf3U29(w, (v.length << 1) | 1);
        writeAmf3U29(w, 1); // 无关联键
        for (var i = 0; i < v.length; i++) {
          writeAmf3Value(w, v[i], ctx, depth + 1);
        }
      });
      return;
    }
    if (typeof v === 'object') {
      w.u8(0x0a);
      writeAmf3RefOrInline(w, v, ctx, function () {
        writeAmf3ObjectBody(w, v, ctx, depth);
      });
      return;
    }
    throw new AmfError('无法编码的值类型: ' + typeof v);
  }

  // ---------------------------------------------------------------- AMF0

  function readAmf0RawString(r) {
    return decodeUtf8(r.bytes(r.u16()));
  }

  function readAmf0Props(r, ctx, depth, obj) {
    ctx.objects.push(obj);
    for (;;) {
      var len = r.u16();
      if (len === 0) {
        var end = r.u8();
        if (end !== 0x09) {
          throw new AmfError('AMF0 对象结束标记错误: 0x' + end.toString(16));
        }
        return obj;
      }
      var key = decodeUtf8(r.bytes(len));
      obj[key] = readAmf0Value(r, ctx, depth + 1);
    }
  }

  function readAmf0Value(r, ctx, depth) {
    depth = depth || 0;
    if (depth > 512) throw new AmfError('AMF0 嵌套过深');
    var marker = r.u8();
    switch (marker) {
      case 0x00: return r.f64();
      case 0x01: return r.u8() !== 0;
      case 0x02: return decodeUtf8(r.bytes(r.u16()));
      case 0x03: return readAmf0Props(r, ctx, depth, Object.create(null));
      case 0x05: return null;
      case 0x06: return undefined;
      case 0x07: {
        var idx = r.u16();
        if (idx >= ctx.objects.length) {
          throw new AmfError('AMF0 引用越界: ' + idx);
        }
        return ctx.objects[idx];
      }
      case 0x08: {
        r.u32();
        var ecma = readAmf0Props(r, ctx, depth, Object.create(null));
        Object.defineProperty(ecma, ECMA, { value: true });
        return ecma;
      }
      case 0x0a: {
        var count = r.u32();
        var arr = [];
        ctx.objects.push(arr);
        for (var i = 0; i < count; i++) {
          arr.push(readAmf0Value(r, ctx, depth + 1));
        }
        return arr;
      }
      case 0x0b: {
        var ms = r.f64();
        r.u16(); // 时区，忽略
        var d = new Date(ms);
        ctx.objects.push(d);
        return d;
      }
      case 0x0c: return decodeUtf8(r.bytes(r.u32()));
      case 0x10: {
        var cls = readAmf0RawString(r);
        var typed = readAmf0Props(r, ctx, depth, Object.create(null));
        Object.defineProperty(typed, TYPED, { value: cls });
        return typed;
      }
      case 0x09:
        throw new AmfError('意外的 AMF0 对象结束标记');
      case 0x0f:
        throw new AmfError('暂不支持 AMF0 XMLDocument（0x0f）');
      case 0x11: {
        // 切换到 AMF3；同一流中的多个切换共享一套 AMF3 引用表
        if (!ctx.amf3) ctx.amf3 = { strings: [], objects: [], traits: [] };
        return new Amf3Value(readAmf3Value(r, ctx.amf3, depth + 1));
      }
      case 0x0d:
      case 0x0e:
        throw new AmfError('暂不支持 AMF0 类型 0x' + marker.toString(16));
      default:
        throw new AmfError('未知 AMF0 标记 0x' + marker.toString(16) +
          '（偏移 ' + (r.pos - 1) + '）');
    }
  }

  function writeAmf0RawString(w, s) {
    var bytes = encodeUtf8(String(s));
    if (bytes.length > 0xffff) {
      throw new AmfError('AMF0 键名过长: ' + bytes.length + ' 字节');
    }
    w.u16(bytes.length);
    w.raw(bytes);
  }

  function writeAmf0StringValue(w, s) {
    var bytes = encodeUtf8(String(s));
    if (bytes.length <= 0xffff) {
      w.u8(0x02);
      w.u16(bytes.length);
    } else {
      w.u8(0x0c);
      w.u32(bytes.length);
    }
    w.raw(bytes);
  }

  function writeAmf0Ref(w, obj, ctx) {
    var idx = ctx.objects.get(obj);
    if (idx === undefined) return false;
    w.u8(0x07);
    w.u16(idx);
    return true;
  }

  function writeAmf0Props(w, obj, ctx, depth) {
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      writeAmf0RawString(w, key);
      writeAmf0Value(w, obj[key], ctx, depth + 1);
    }
    w.u16(0);
    w.u8(0x09);
  }

  function writeAmf0Value(w, v, ctx, depth) {
    depth = depth || 0;
    if (depth > 512) throw new AmfError('AMF0 嵌套过深');
    if (v === undefined) { w.u8(0x06); return; }
    if (v === null) { w.u8(0x05); return; }
    if (typeof v === 'boolean') { w.u8(0x01); w.u8(v ? 1 : 0); return; }
    if (v instanceof AmfInt) { w.u8(0x00); w.f64(v.value); return; }
    if (typeof v === 'number') { w.u8(0x00); w.f64(v); return; }
    if (typeof v === 'string') { writeAmf0StringValue(w, v); return; }
    if (v instanceof Amf3Value) {
      w.u8(0x11);
      if (!ctx.amf3) ctx.amf3 = { objects: new Map() };
      writeAmf3Value(w, v.value, ctx.amf3, 0);
      return;
    }
    if (v instanceof AmfByteArray) {
      // AMF0 没有 ByteArray，用 0x11 切到 AMF3 编码
      w.u8(0x11);
      if (!ctx.amf3) ctx.amf3 = { objects: new Map() };
      writeAmf3Value(w, v, ctx.amf3, 0);
      return;
    }
    if (v instanceof Date) {
      if (writeAmf0Ref(w, v, ctx)) return;
      ctx.objects.set(v, ctx.objects.size);
      w.u8(0x0b);
      w.f64(v.getTime());
      w.u16(0);
      return;
    }
    if (Array.isArray(v)) {
      if (writeAmf0Ref(w, v, ctx)) return;
      ctx.objects.set(v, ctx.objects.size);
      w.u8(0x0a);
      w.u32(v.length);
      for (var i = 0; i < v.length; i++) {
        writeAmf0Value(w, v[i], ctx, depth + 1);
      }
      return;
    }
    if (v && typeof v === 'object') {
      if (writeAmf0Ref(w, v, ctx)) return;
      ctx.objects.set(v, ctx.objects.size);
      var type = v[ECMA] ? 0x08 : v[TYPED] !== undefined ? 0x10 : 0x03;
      w.u8(type);
      if (type === 0x08) w.u32(Object.keys(v).length);
      if (type === 0x10) writeAmf0RawString(w, v[TYPED]);
      writeAmf0Props(w, v, ctx, depth);
      return;
    }
    throw new AmfError('无法编码的值类型: ' + typeof v);
  }

  // ---------------------------------------------------------------- SOL

  function parseSol(input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    var r = new Reader(bytes);

    var version = r.bytes(2);
    var lengthField = r.u32();
    var signature = r.bytes(10);
    var nameLen = r.u16();
    var name = decodeUtf8(r.bytes(nameLen));
    r.bytes(3); // 3 字节填充
    var encoding = r.u8();
    if (encoding !== AMF0 && encoding !== AMF3) {
      throw new AmfError('未知 SOL 编码字节: ' + encoding);
    }
    var headerEnd = r.pos;
    var header = bytes.slice(0, headerEnd);

    var entries = new Map();
    var ctx = encoding === AMF3
      ? { strings: [], objects: [], traits: [] }
      : { objects: [] };

    while (!r.eof()) {
      var key = encoding === AMF3
        ? readAmf3RawString(r, ctx)
        : readAmf0RawString(r);
      var value = encoding === AMF3
        ? readAmf3Value(r, ctx)
        : readAmf0Value(r, ctx);
      var pad = r.u8();
      if (pad !== 0) {
        throw new AmfError('SOL 记录填充字节不是 0（偏移 ' + (r.pos - 1) + '）');
      }
      entries.set(key, value);
    }

    return {
      kind: 'sol',
      bytes: bytes,
      version: version,
      signature: signature,
      lengthField: lengthField,
      lengthOk: lengthField === bytes.length - 6,
      name: name,
      encoding: encoding,
      header: header,
      headerEnd: headerEnd,
      entries: entries,
    };
  }

  // .sfh2：没有 SOL 头，整个文件就是一个 AMF3 对象
  function parseAmf3File(input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    var r = new Reader(bytes);
    var ctx = { strings: [], objects: [], traits: [] };
    var root = readAmf3Value(r, ctx);
    if (!r.eof()) {
      throw new AmfError('AMF3 数据后还有多余字节（' + (bytes.length - r.pos) + '）');
    }
    if (!root || typeof root !== 'object' || Array.isArray(root)) {
      throw new AmfError('.sfh2 的根节点不是对象');
    }
    var entries = new Map();
    Object.keys(root).forEach(function (k) {
      entries.set(k, root[k]);
    });
    return {
      kind: 'amf3',
      bytes: bytes,
      encoding: AMF3,
      name: '',
      entries: entries,
      root: root,
    };
  }

  function parseAuto(input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (bytes.length >= 10 && bytes[0] === 0x00 && bytes[1] === 0xbf &&
        bytes[6] === 0x54 && bytes[7] === 0x43 && bytes[8] === 0x53 && bytes[9] === 0x4f) {
      return parseSol(bytes);
    }
    return parseAmf3File(bytes);
  }

  function buildSol(parsed) {
    var w = new Writer();
    if (parsed.encoding === AMF3) {
      var ctx3 = { objects: new Map() };
      parsed.entries.forEach(function (value, key) {
        writeAmf3RawString(w, key);
        writeAmf3Value(w, value, ctx3);
        w.u8(0);
      });
    } else {
      var ctx0 = { objects: new Map() };
      parsed.entries.forEach(function (value, key) {
        writeAmf0RawString(w, key);
        writeAmf0Value(w, value, ctx0);
        w.u8(0);
      });
    }

    var body = w.finish();
    var total = parsed.header.length + body.length;
    var out = new Uint8Array(total);
    out.set(parsed.header, 0);
    out.set(body, parsed.header.length);
    // 长度字段 = 文件总长 - 6（与 pyamf 的 SOL 实现一致）
    new DataView(out.buffer).setUint32(2, total - 6, false);
    return out;
  }

  function buildFile(parsed) {
    if (parsed.kind === 'amf3') {
      // 把 entries 的当前值同步回根对象（未来做编辑时也能生效）
      parsed.entries.forEach(function (v, k) {
        parsed.root[k] = v;
      });
      var w = new Writer();
      writeAmf3Value(w, parsed.root, { objects: new Map() });
      return w.finish();
    }
    return buildSol(parsed);
  }

  return {
    AMF0: AMF0,
    AMF3: AMF3,
    AmfError: AmfError,
    AmfInt: AmfInt,
    AmfByteArray: AmfByteArray,
    Amf3Value: Amf3Value,
    TRAIT: TRAIT,
    ECMA: ECMA,
    TYPED: TYPED,
    parseSol: parseSol,
    parseAmf3File: parseAmf3File,
    parseAuto: parseAuto,
    buildSol: buildSol,
    buildFile: buildFile,
  };
});
