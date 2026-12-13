// Apps Script 전역 객체의 최소 가짜. Code.gs가 실제로 쓰는 메서드만 흉내 낸다.
import { randomUUID } from 'node:crypto';

export function makeFakeGas() {
  const lockLog = [];
  const sheets = new Map();
  const props = new Map();

  function makeSheet(name) {
    const sheet = {
      name,
      rows: [],
      frozen: 0,
      getName: () => name,
      getDataRange: () => ({
        getValues: () => {
          if (name === '회신') lockLog.push('read');
          return sheet.rows.map((r) => r.slice());
        },
      }),
      getLastRow: () => sheet.rows.length,
      appendRow: (values) => {
        if (name === '회신') lockLog.push('append');
        sheet.rows.push(Array.from(values)); // vm 쪽 배열을 Node 배열로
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
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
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
    Utilities: { getUuid: () => randomUUID() },
    Logger: { log: () => {} },
  };

  return { globals, sheets, props, lockLog };
}
