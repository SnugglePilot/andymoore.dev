#!/usr/bin/env node
// Screenshot a web page (or a local HTML file) with headless Chrome.
// No dependencies: needs Node 22+ and an installed Chrome. Exit code 0 on success.
//
//   node tools/shot.mjs <url|file> <out.jpg|out.png> [options]
//
//   --size 1280x800   viewport in CSS pixels (default 1280x800, the 16:10 card shape)
//   --width 800       width of the saved image; height follows (default: no scaling)
//   --wait 2500       ms to wait after the page loads, for intro animations
//   --keys d,Enter    keys to press after the wait, in order
//   --css "..."       CSS to inject after the wait (hide or move things)
//   --eval "..."      JavaScript to run in the page after the wait; its result is printed
//   --settle 2500     ms to wait after --css / --eval / --keys before capturing
//   --clip "#about"   capture only this element
//   --full            capture the whole page height
//   --dark            emulate prefers-color-scheme: dark (default: light)
//   --reduced-motion  emulate prefers-reduced-motion: reduce
//   --quality 85      JPEG quality
//
// Set CHROME=/path/to/chrome to use a specific browser.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: 'string', default: '1280x800' },
    width: { type: 'string' },
    wait: { type: 'string', default: '2500' },
    keys: { type: 'string', default: '' },
    css: { type: 'string', default: '' },
    eval: { type: 'string', default: '' },
    settle: { type: 'string', default: '2500' },
    clip: { type: 'string' },
    full: { type: 'boolean', default: false },
    dark: { type: 'boolean', default: false },
    'reduced-motion': { type: 'boolean', default: false },
    quality: { type: 'string', default: '85' },
  },
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    join(homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error('Chrome not found. Set CHROME=/path/to/chrome.');
  return found;
}

// A page target's DevTools connection: send(method, params) and once(event).
function connect(url) {
  return new Promise((ready, fail) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    const waiting = new Map();
    let nextId = 0;
    const send = (method, params = {}) =>
      new Promise((res, rej) => {
        pending.set(++nextId, { res, rej, method });
        ws.send(JSON.stringify({ id: nextId, method, params }));
      });
    const once = (event) =>
      new Promise((res) => waiting.set(event, [...(waiting.get(event) ?? []), res]));
    ws.onopen = () => ready({ send, once });
    ws.onerror = () => fail(new Error('Could not connect to Chrome.'));
    ws.onmessage = ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.id) {
        const call = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) call.rej(new Error(`${call.method}: ${msg.error.message}`));
        else call.res(msg.result);
      } else if (waiting.has(msg.method)) {
        const resolvers = waiting.get(msg.method);
        waiting.delete(msg.method);
        resolvers.forEach((res) => res(msg.params));
      }
    };
  });
}

const NAMED_KEYS = { Enter: 13, Escape: 27, Tab: 9, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };

async function main() {
  const [target, out] = positionals;
  if (!target || !out) throw new Error('usage: node tools/shot.mjs <url|file> <out.jpg|out.png> [options] (see the top of this file)');

  let url = target;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(target)) {
    const [file, hash] = target.split('#');
    if (!existsSync(file)) throw new Error(`No such file: ${file}`);
    url = pathToFileURL(resolve(file)).href + (hash ? `#${hash}` : '');
  }

  const [width, height] = opt.size.split('x').map(Number);
  if (!width || !height) throw new Error(`Bad --size "${opt.size}", expected e.g. 1280x800`);
  const format = extname(out).toLowerCase() === '.png' ? 'png' : 'jpeg';

  const profile = await mkdtemp(join(tmpdir(), 'shot-'));
  const chrome = spawn(
    findChrome(),
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
      '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', `--window-size=${width},${height}`, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  try {
    const port = await new Promise((res, rej) => {
      let log = '';
      chrome.stderr.on('data', (chunk) => {
        log += chunk;
        const m = log.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
        if (m) res(m[1]);
      });
      chrome.on('exit', () => rej(new Error(`Chrome exited before it was ready.\n${log}`)));
      setTimeout(() => rej(new Error('Timed out waiting for Chrome to start.')), 20000);
    });
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
    const cdp = await connect(page.webSocketDebuggerUrl);

    const evaluate = async (expression) => {
      const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };

    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const features = []; // always pin the color scheme, so captures don't follow this machine's appearance setting
    features.push({ name: 'prefers-color-scheme', value: opt.dark ? 'dark' : 'light' });
    if (opt['reduced-motion']) features.push({ name: 'prefers-reduced-motion', value: 'reduce' });
    await cdp.send('Emulation.setEmulatedMedia', { features });

    const loaded = cdp.once('Page.loadEventFired');
    const nav = await cdp.send('Page.navigate', { url });
    if (nav.errorText) throw new Error(`Could not load ${url}: ${nav.errorText}`);
    await Promise.race([loaded, sleep(30000)]);
    await sleep(Number(opt.wait));

    if (opt.css) {
      await evaluate(`document.head.appendChild(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(opt.css)} })); 0`);
    }
    if (opt.eval) console.log(JSON.stringify(await evaluate(opt.eval), null, 2));
    const keys = opt.keys.split(',').map((k) => k.trim()).filter(Boolean);
    for (const key of keys) {
      const char = key.length === 1;
      if (!char && !(key in NAMED_KEYS)) throw new Error(`Unknown key "${key}". Use a single character or one of: ${Object.keys(NAMED_KEYS).join(', ')}`);
      const event = char
        ? { key, code: /[a-z]/i.test(key) ? `Key${key.toUpperCase()}` : '', windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }
        : { key: key === 'Space' ? ' ' : key, code: key, windowsVirtualKeyCode: NAMED_KEYS[key] };
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...event, ...(char ? { text: key } : {}) });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
    }
    if (opt.css || opt.eval || keys.length) await sleep(Number(opt.settle));

    let clip = { x: 0, y: 0, width, height };
    if (opt.full || opt.clip) {
      // Lazy images below the fold would otherwise be captured blank.
      await evaluate(`(async () => {
        const imgs = [...document.images];
        imgs.forEach((img) => { img.loading = 'eager'; });
        await Promise.race([
          Promise.all(imgs.map((img) => img.complete ? 0 : new Promise((r) => { img.onload = img.onerror = r; }))),
          new Promise((r) => setTimeout(r, 10000)),
        ]);
        return 0;
      })()`);
    }
    if (opt.full) {
      const { cssContentSize } = await cdp.send('Page.getLayoutMetrics');
      clip = { x: 0, y: 0, width, height: Math.ceil(cssContentSize.height) };
    }
    if (opt.clip) {
      const box = await evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(opt.clip)});
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
      })()`);
      if (!box) throw new Error(`--clip: nothing matches "${opt.clip}"`);
      clip = box;
    }

    const scale = opt.width ? Number(opt.width) / clip.width : 1;
    const shot = await cdp.send('Page.captureScreenshot', {
      format,
      ...(format === 'jpeg' ? { quality: Number(opt.quality) } : {}),
      clip: { ...clip, scale },
      // Only when needed: capturing beyond the viewport re-renders the page, which can replay entrance animations.
      captureBeyondViewport: Boolean(opt.full || opt.clip),
    });
    await writeFile(out, Buffer.from(shot.data, 'base64'));
    console.log(`${out}  ${Math.round(clip.width * scale)}x${Math.round(clip.height * scale)}  from ${url}`);
  } finally {
    chrome.kill();
    await sleep(300);
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(`shot: ${err.message}`);
    process.exit(1);
  },
);
