import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Apps Script 파일(.gs)을 Node에서 돌린다. 모듈 문법이 없으므로 한 컨텍스트에 차례로 올린다.
export function loadGs(files, extraGlobals = {}) {
  const context = vm.createContext({ ...extraGlobals });
  for (const f of [].concat(files)) {
    vm.runInContext(readFileSync(path.join(root, f), 'utf8'), context, { filename: f });
  }
  return context;
}
