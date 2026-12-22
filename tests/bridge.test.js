// Checks the photo links the pages get from ui/bridge.js. Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PHOTO = 'C:\\Users\\me\\photos\\1.jpg';
const LINK = 'http://asset.localhost/' + encodeURIComponent(PHOTO);

// Loads bridge.js with a stand-in for Tauri. Like the real one, it hands the same event
// object to every listener on the page.
function loadBridge(replies = {}) {
  const listeners = [];
  const window = {
    __TAURI__: {
      core: {
        invoke: async (cmd) => replies[cmd],
        convertFileSrc: (p) => 'http://asset.localhost/' + encodeURIComponent(p),
      },
      event: { listen: (name, cb) => listeners.push({ name, cb }) },
    },
  };
  const code = fs.readFileSync(path.join(__dirname, '../ui/bridge.js'), 'utf8');
  vm.runInNewContext(code, { window, document: { body: { dataset: {} } } });
  const emit = (name, payload) => {
    const event = { event: name, payload };
    listeners.filter((l) => l.name === name).forEach((l) => l.cb(event));
  };
  return { api: window.widgets, emit };
}

test('every listener on a page gets a working photo link', () => {
  const { api, emit } = loadBridge();
  const seen = [];
  api.onSettings((s) => seen.push(s.photos[0])); // common.js
  api.onSettings((s) => seen.push(s.photos[0])); // photo.js
  emit('settings-changed', { photos: [PHOTO] });
  assert.deepStrictEqual(seen, [LINK, LINK]);
});

test('settings inside a reply get working photo links too', async () => {
  const { api } = loadBridge({
    get_settings: { photos: [PHOTO] },
    calendar_add: { settings: { photos: [PHOTO] } },
    notion_connect: { settings: { photos: [PHOTO] } },
  });
  assert.strictEqual((await api.getSettings()).photos[0], LINK);
  assert.strictEqual((await api.calendarAdd('x')).settings.photos[0], LINK);
  assert.strictEqual((await api.notionConnect('a', 'b')).settings.photos[0], LINK);
});
