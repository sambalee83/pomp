// Selaintesti (kehitystyökalu, ei osa peliä): avaa sivun headless-Edgessä, painaa näppäimiä, ottaa kuvia ja ajaa lausekkeita.
// Käynnistä ensin: python -m http.server <PORTTI> --bind 127.0.0.1   ja
//   msedge --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --remote-debugging-port=<CDP> --user-data-dir=<oma kansio> about:blank
// Käyttö: CDP_PORT=<CDP> node tyokalut/selaintesti.mjs <url> <kuvien-etuliite> '[{"wait":8000,"shot":"nimi"},{"down":"Space"},{"up":"Space"},{"eval":"pomp.mode"}]'
// Askel: wait (ms ENSIN), until (odota kunnes lauseke on tosi), down/up (näppäin), mouse [x,y], click [x,y] (hiiren painallus), eval (lauseke), shot (kuva). Huom: headless piirtää ilman näytönohjainta, joten fps on pieni.
import fs from 'fs';
const [,, url, out, progJson] = process.argv;
const prog = JSON.parse(progJson);
const list = await (await fetch('http://127.0.0.1:' + (process.env.CDP_PORT || 9333) + '/json')).json();
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = {};
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; }
  if (m.method === 'Runtime.consoleAPICalled') console.log('CONSOLE', m.params.type, m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Runtime.exceptionThrown') console.log('EXCEPTION', JSON.stringify(m.params.exceptionDetails).slice(0, 600));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true }); // aina tuoreet tiedostot
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
const codes = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, KeyR: 82, KeyP: 80, KeyH: 72, Space: 32 };
for (const step of prog) {
  if (step.wait) await sleep(step.wait);
  if (step.until) { // odota, kunnes lauseke on tosi (nopeampi kuin kiinteä odotus), enintään step.max ms
    const loppu = Date.now() + (step.max || 20000); let ok = false;
    while (!ok && Date.now() < loppu) { const r = await send('Runtime.evaluate', { expression: step.until, returnByValue: true, awaitPromise: true }); ok = !!r.result?.result?.value; if (!ok) await sleep(100); }
    if (!ok) console.log('AIKARAJA', step.until);
  }
  if (step.down) await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: step.down, key: step.down, windowsVirtualKeyCode: codes[step.down] });
  if (step.up) await send('Input.dispatchKeyEvent', { type: 'keyUp', code: step.up, key: step.up, windowsVirtualKeyCode: codes[step.up] });
  if (step.mouse) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: step.mouse[0], y: step.mouse[1] });
  if (step.click) for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: step.click[0], y: step.click[1], button: 'left', clickCount: 1 });
  if (step.eval) { const r = await send('Runtime.evaluate', { expression: step.eval, returnByValue: true, awaitPromise: true }); console.log('EVAL', JSON.stringify(r.result.result.value ?? r.result)); }
  if (step.shot) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(out + step.shot + '.png', Buffer.from(r.result.data, 'base64')); console.log('SHOT', step.shot); }
}
ws.close(); process.exit(0);
