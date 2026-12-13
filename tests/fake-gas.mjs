// Apps Script 전역 객체의 최소 가짜. Code.gs가 실제로 쓰는 메서드만 흉내 낸다.
// 실제 시트처럼 appendRow 값을 "사람이 입력한 것처럼" 해석한다:
//   일반 서식 칸에서 'HH:MM' → 시간(Date), 숫자만 → Number, '=' 또는 '+'로 시작 → 수식(#ERROR!),
//   맨 앞 작은따옴표는 "글자로 두라"는 뜻이라 지워서 저장. 일반 텍스트 서식('@') 칸은 글자 그대로.
import { randomUUID } from 'node:crypto';

function interpret(value, textFormat) {
  if (typeof value !== 'string') return value;
  if (textFormat) return value;
  if (value.startsWith("'")) return value.slice(1);
  const t = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (t) return new Date(1899, 11, 30, Number(t[1]), Number(t[2]));
  if (/^\d+$/.test(value)) return Number(value);
  if (/^[=+]/.test(value)) return '#ERROR!';
  return value;
}

export function makeFakeGas() {
  const lockLog = [];
  const sheets = new Map();
  const props = new Map();

  function makeSheet(name) {
    const sheet = {
      name,
      rows: [],
      frozen: 0,
      textColumns: new Set(),
      getName: () => name,
      getMaxRows: () => 1000,
      getDataRange: () => ({
        getValues: () => {
          if (name === '회신') lockLog.push('read');
          return sheet.rows.map((r) => r.slice());
        },
      }),
      getLastRow: () => sheet.rows.length,
      appendRow: (values) => {
        if (name === '회신') lockLog.push('append');
        sheet.rows.push(Array.from(values, (v, j) => interpret(v, sheet.textColumns.has(j + 1))));
      },
      clear: () => { sheet.rows = []; },
      setFrozenRows: (n) => { sheet.frozen = n; },
      getRange: (row, col, numRows = 1, numCols = 1) => ({
        setValues: (vals) => {
          for (let i = 0; i < numRows; i++) {
            sheet.rows[row - 1 + i] = sheet.rows[row - 1 + i] || [];
            for (let j = 0; j < numCols; j++) sheet.rows[row - 1 + i][col - 1 + j] = vals[i][j];
          }
        },
        setNumberFormat: (fmt) => {
          if (fmt === '@') for (let j = 0; j < numCols; j++) sheet.textColumns.add(col + j);
        },
        insertCheckboxes: () => {},
      }),
    };
    return sheet;
  }

  const ss = {
    getSheetByName: (n) => sheets.get(n) || null,
    insertSheet: (n) => { const s = makeSheet(n); sheets.set(n, s); return s; },
  };

  const globals = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      flush: () => lockLog.push('flush'),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => lockLog.push('lock'),
        releaseLock: () => lockLog.push('unlock'),
      }),
    },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput: (text) => ({
        text,
        mime: null,
        setMimeType(m) { this.mime = m; return this; },
        getContent() { return this.text; },
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (props.has(k) ? props.get(k) : null),
        setProperty: (k, v) => { props.set(k, v); },
      }),
    },
    Session: { getScriptTimeZone: () => 'Asia/Seoul' },
    Utilities: {
      getUuid: () => randomUUID(),
      // 'HH:mm'만 흉내 낸다(가짜 시트의 시간 값은 로컬 시각으로 만든다).
      formatDate: (d, tz, fmt) => {
        if (fmt !== 'HH:mm') throw new Error('fake formatDate supports HH:mm only');
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      },
    },
    Logger: { log: () => {} },
  };

  return { globals, sheets, props, lockLog };
}
