// 관전 모드 등록 확인: 새로고침 후 '내 답변' 표시를 찾는다. 실제 Chrome(headless) + 로컬 가짜 페이지. 실계정·네이버 접속 없음.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from 'playwright';
const built = await build({ entryPoints: ['electron/pwkin.ts'], bundle: true, write: false, platform: 'node', format: 'esm', plugins: [{ name: 'stubs', setup(b) {
  b.onResolve({ filter: /^(electron|playwright|\.\/db|\.\/claude)$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ loader: 'js', contents: a.path === 'electron'
    ? 'export const app={getPath:()=>".",on(){}}; export class BrowserWindow{}; export const session={}; export const clipboard={}; export const safeStorage={};'
    : a.path === 'playwright' ? 'export const chromium={}; export const request={};' : 'export const getDb=()=>({});' }));
} }] });
const { pwHasMyAnswer } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));

async function run(registered, url = 'https://kin.naver.com/qna/detail.naver?docId=1') {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const ctx = await browser.newContext();
    let loads = 0;
    // 첫 로드는 아직 등록 전 화면, 새로고침 후 화면에 '내 답변'이 있는지는 registered 로 정한다
    await ctx.route('**/*', (r) => { loads++; r.fulfill({ contentType: 'text/html; charset=utf-8', body: loads > 1 && registered ? '<div class="my_answer">내 답변</div>' : '<div>질문</div>' }); });
    const p = await ctx.newPage();
    await p.goto(url);
    return { has: await pwHasMyAnswer(ctx), loads };
  } finally { await browser.close(); }
}
const yes = await run(true);
assert.equal(yes.has, true); assert.equal(yes.loads, 2, '새로고침해서 확인');
assert.equal((await run(false)).has, false);
const other = await run(true, 'https://www.example.com/');
assert.equal(other.has, false); assert.equal(other.loads, 1, '지식인 탭이 아니면 새로고침하지 않음');
console.log('PASS: detects my answer after reload; no answer → false; non-kin tab untouched');
