// Runs the real Code.gs with in-memory stand-ins for Sheets, Drive, Cache, locks and Google sign-in.
// No account, network or production data is used.
const fs = require('node:fs'),
  vm = require('node:vm'),
  crypto = require('node:crypto'),
  zlib = require('node:zlib');

const sampleCatalog = { themes: [{ c: 'A01' }], probs: [{ th: ['A01'] }] };
const sampleStrips = Array.from({ length: 12 }, (_, i) => Buffer.from('mock-' + i).toString('base64'));

module.exports = function createServer({
  catalog = sampleCatalog,
  strips = sampleStrips,
  variants,
  users = {}, // token -> { sub, email }
  clock, // fixed start time in ms for repeatable runs
  source = 'Code.gs',
} = {}) {
  const props = {},
    sheets = {},
    notes = [Array(20).fill('')],
    files = new Map(),
    folder = new Map(),
    cache = new Map(),
    folders = new Map(),
    hooks = {}, // hooks.lock runs while a request waits for the lock
    count = { locks: 0, lookups: 0, driveInLock: 0 };
  let holding = false,
    serial = 0;
  const id = () =>
    clock
      ? crypto
          .createHash('md5')
          .update('id' + ++serial)
          .digest('hex')
      : crypto.randomUUID().replaceAll('-', '');
  const uuid = () => id().replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  const sign = (text, key) => crypto.createHmac('sha256', key).update(text).digest();
  const drive = (work) => {
    if (holding) count.driveInLock++;
    return work();
  };

  const textCells = new WeakMap(); // row -> columns formatted as text
  function sheet(rows) {
    const range = (i, j, h = 1, w = 1) => ({
      getValues: () => rows.slice(i - 1, i - 1 + h).map((r) => r.slice(j - 1, j - 1 + w)),
      getValue: () => rows[i - 1]?.[j - 1],
      setNumberFormat(format) {
        if (format === '@')
          for (let y = i - 1; y < i - 1 + h; y++) {
            rows[y] ??= [];
            if (!textCells.has(rows[y])) textCells.set(rows[y], new Set());
            for (let x = j - 1; x < j - 1 + w; x++) textCells.get(rows[y]).add(x);
          }
        return this;
      },
      clearContent() {
        this.setValues(Array.from({ length: h }, () => Array(w).fill('')));
      },
      setValue(v) {
        this.setValues([[v]]);
      },
      setValues(values) {
        values.forEach((r, k) => {
          const row = (rows[i - 1 + k] ??= []);
          r.forEach((v, l) => {
            const date = /^(\d{1,2})-(\d{1,2})$/.exec(v);
            row[j - 1 + l] =
              date && !textCells.get(row)?.has(j - 1 + l) ? new Date(2026, date[1] - 1, date[2]) : v;
          });
        });
      },
      createTextFinder: (text) => {
        const hits = () => {
          count.lookups++;
          return rows
            .map((row, k) =>
              row[j - 1] === text && k >= i - 1 && k < i - 1 + h ? { getRow: () => k + 1 } : null,
            )
            .filter(Boolean);
        };
        return {
          matchEntireCell() {
            return this;
          },
          matchCase() {
            return this;
          },
          useRegularExpression() {
            return this;
          },
          findAll: hits,
          findNext: () => hits()[0] || null,
        };
      },
    });
    return {
      getMaxRows: () => 3000,
      getLastRow: () => rows.length,
      insertRowsAfter() {},
      appendRow: (r) => rows.push(r),
      deleteRow: (i) => rows.splice(i - 1, 1),
      getDataRange: () => ({ getValues: () => rows }),
      getRange: range,
    };
  }
  function makeFile(bytes, type = 'text/plain', key = id()) {
    let data = Buffer.from(bytes);
    const file = {
      getBlob: () =>
        drive(() => ({
          getBytes: () => data,
          getContentType: () => type,
          getDataAsString: () => data.toString(),
        })),
      getId: () => key,
      getUrl: () => 'urn:test:' + key,
      setContent: (s) => drive(() => (data = Buffer.from(s))),
      setTrashed: () => files.delete(key),
    };
    files.set(key, file);
    return file;
  }
  const studyFolder = {
    getFilesByName: (name) =>
      drive(() => {
        let item = folder.get(name);
        return {
          hasNext: () => !!item,
          next: () => {
            const file = item;
            item = null;
            return file;
          },
        };
      }),
    createFile: (name, text) => drive(() => folder.set(name, makeFile(text))),
  };
  function makeFolder(name) {
    const children = [],
      list = (items) => () =>
        drive(() => {
          const left = items();
          return { hasNext: () => left.length > 0, next: () => left.shift() };
        });
    const self = {
      name,
      children,
      getId: () => name,
      getName: () => self.name,
      setName: (v) => (self.name = v),
      getFolders: list(() => [...children]),
      getFoldersByName: (v) => list(() => children.filter((c) => c.name === v))(),
      createFolder: (v) =>
        drive(() => {
          children.push(makeFolder(v));
          return children.at(-1);
        }),
      createFile: (b) => drive(() => makeFile(b.bytes, b.type)),
    };
    return self;
  }
  folders.set('root', makeFolder('root'));
  const propertyService = {
    getProperty: (k) => props[k] ?? null,
    setProperty: (k, v) => (props[k] = v),
    setProperties: (o) => Object.assign(props, o),
    getProperties: () => ({ ...props }),
    deleteProperty: (k) => delete props[k],
  };
  const cacheService = {
    get: (k) => cache.get(k),
    put: (k, v) => cache.set(k, v),
    getAll: (keys) => Object.fromEntries(keys.filter((k) => cache.has(k)).map((k) => [k, cache.get(k)])),
    putAll: (o) => Object.entries(o).forEach(([k, v]) => cache.set(k, v)),
    remove: (k) => cache.delete(k),
  };
  const getScriptLock = () => {
    let mine = false;
    const take = () => {
      const meanwhile = hooks.lock;
      hooks.lock = null;
      meanwhile?.();
      count.locks++;
      return (mine = holding = true);
    };
    return {
      waitLock: take,
      tryLock: () => (mine = holding = true),
      hasLock: () => mine,
      releaseLock: () => (mine = holding = false),
    };
  };
  const services = {
    console,
    Session: { getScriptTimeZone: () => 'Asia/Seoul' },
    SpreadsheetApp: { flush() {} },
    MimeType: { PLAIN_TEXT: 'text/plain' },
    PropertiesService: { getScriptProperties: () => propertyService },
    CacheService: { getScriptCache: () => cacheService },
    LockService: { getScriptLock, getUserLock: getScriptLock },
    DriveApp: { getFileById: (k) => files.get(k), getFolderById: (k) => folders.get(k) || studyFolder },
    Utilities: {
      getUuid: uuid,
      Charset: { UTF_8: 'utf8' },
      DigestAlgorithm: {},
      computeDigest: (_, s) => crypto.createHash('sha256').update(s).digest(),
      computeHmacSha256Signature: (s, k) => Array.from(sign(s, k)),
      base64Encode: (b) => Buffer.from(b).toString('base64'),
      base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64url'),
      base64Decode: (s) => Buffer.from(s, 'base64'),
      base64DecodeWebSafe: (s) => Array.from(Buffer.from(s, 'base64url')),
      newBlob: (bytes, type) => ({ bytes, type }),
      formatDate: (d) => new Date(+d + 9 * 36e5).toISOString().slice(0, 10),
    },
  };
  if (clock) {
    let now = clock;
    services.Date = class extends Date {
      constructor(...a) {
        a.length ? super(...a) : super(++now);
      }
      static now() {
        return ++now;
      }
    };
  }
  let ctx;
  // Loads a server version on top of the stored data, as a new deployment does.
  const load = (file) => {
    ctx = { ...services };
    vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx);
    vm.runInContext("TEACHER_EMAILS.push('teacher@example.com')", ctx); // the production code names other admins
    // Replace only the functions that reach Google services.
    Object.assign(ctx, {
      props: () => propertyService,
      sheet: () => sheet(notes),
      tab: (name, head, readOnly) =>
        readOnly && !sheets[name] ? null : sheet((sheets[name] ??= [[...head]])),
      out: (x) => x,
      verify: (token) => (users[token] ? { trusted: true, name: users[token].email, ...users[token] } : null),
    });
  };
  load(source);

  const zip = zlib.gzipSync(JSON.stringify(catalog)).toString('base64');
  Object.assign(props, {
    STUDY_V5: 'test',
    ROOT: 'root',
    m15_ready: '6418',
    m15_catalog: 'cat',
    m16_archive: JSON.stringify({
      file: 'gz',
      source: 'cat',
      n: Math.ceil(zip.length / 88000),
      size: zip.length,
    }),
  });
  makeFile(JSON.stringify(catalog), 'text/plain', 'cat');
  makeFile(zip, 'text/plain', 'gz');
  if (variants) {
    props.m15_variants = 'variants';
    makeFile(JSON.stringify(variants), 'text/plain', 'variants');
  }
  for (let k = 0; k * 12 < strips.length; k++) {
    props['m15_pack' + k] = k ? 'pack' + k : 'pack';
    makeFile(JSON.stringify(strips.slice(k * 12, k * 12 + 12)), 'text/plain', props['m15_pack' + k]);
  }
  const run = (sub, act, more = {}) =>
    ctx.handle6({ sub, email: sub + '@example.com', trusted: true }, { act, ...more });
  const post = (body) => ctx.doPost({ postData: { contents: body } });
  return {
    load,
    get ctx() {
      return ctx;
    },
    props,
    sheets,
    notes,
    files,
    folders,
    hooks,
    count,
    id,
    sign,
    run,
    post,
    zip,
    strips,
  };
};
