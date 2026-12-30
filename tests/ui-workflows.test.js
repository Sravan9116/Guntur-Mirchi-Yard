const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const http = require('http');

const rootDir = path.join(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

function createStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(String(k)) ? map.get(String(k)) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(String(k));
    },
    clear() {
      map.clear();
    },
  };
}

class MockElement {
  constructor(tagName, attrs = {}, doc = null) {
    this.tagName = tagName.toUpperCase();
    this.attrs = { ...attrs };
    this.id = attrs.id || '';
    this.name = attrs.name || '';
    this.type = attrs.type || '';
    this.value = attrs.value !== undefined ? attrs.value : '';
    this.placeholder = attrs.placeholder || '';
    this.checked = Boolean(attrs.checked);
    this.disabled = false;
    this.className = attrs.class || '';
    this._classSet = new Set(this.className ? this.className.split(/\s+/) : []);
    this.style = {};
    if (typeof attrs.style === 'string') {
      for (const decl of attrs.style.split(';')) {
        const [prop, val] = decl.split(':').map((s) => s.trim());
        if (prop && val) {
          const camelProp = prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          this.style[camelProp] = val;
        }
      }
    }
    this.dataset = {};
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = v;
      }
    }
    this.children = [];
    this.parent = null;
    this.listeners = {};
    this._innerText = '';
    this._textContent = '';
    this._innerHTML = '';
    this.files = [];
    this._doc = doc;
  }

  get classList() {
    const self = this;
    return {
      add(c) {
        self._classSet.add(c);
        self.className = [...self._classSet].join(' ');
      },
      remove(c) {
        self._classSet.delete(c);
        self.className = [...self._classSet].join(' ');
      },
      toggle(c) {
        if (self._classSet.has(c)) self._classSet.delete(c);
        else self._classSet.add(c);
        self.className = [...self._classSet].join(' ');
      },
      contains(c) {
        return self._classSet.has(c);
      },
    };
  }

  set innerText(v) {
    this._innerText = String(v);
    this._textContent = String(v);
  }
  get innerText() {
    return this._innerText || this._textContent;
  }
  set textContent(v) {
    this._textContent = String(v);
    this._innerText = String(v);
  }
  get textContent() {
    if (this._textContent) return this._textContent;
    return this.children.map((c) => c.textContent).join(' ');
  }

  set innerHTML(v) {
    this._innerHTML = String(v);
    if (this._doc && this.tagName === 'TR') {
      const cells = [...String(v).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)];
      this.children = cells.map((m) => {
        const td = new MockElement('td', {}, this._doc);
        td.textContent = m[1].replace(/<[^>]+>/g, '').trim();
        td.parent = this;
        return td;
      });
    } else if (v === '') {
      this.children = [];
    }
  }
  get innerHTML() {
    return this._innerHTML;
  }

  appendChild(child) {
    child.parent = this;
    this.children.push(child);
    return child;
  }

  insertRow() {
    const tr = new MockElement('tr', {}, this._doc);
    this.appendChild(tr);
    return tr;
  }

  insertCell() {
    const td = new MockElement('td', {}, this._doc);
    this.appendChild(td);
    return td;
  }

  addEventListener(type, fn) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(fn);
  }

  async trigger(type, eventObj = {}) {
    const ev = {
      type,
      target: this,
      preventDefault() {},
      stopPropagation() {},
      ...eventObj,
    };
    const handlers = this.listeners[type] || [];
    for (const h of handlers) {
      await h.call(this, ev);
    }
  }

  focus() {}

  matchesSelector(selector) {
    const parts = selector.trim().match(/(?:[^\s[\]]+|\[[^\]]*\])+/g) || [selector.trim()];
    const tail = parts[parts.length - 1];
    if (parts.length > 1) {
      const ancestorSel = parts.slice(0, -1).join(' ');
      if (!this.matchesSingle(tail)) return false;
      let p = this.parent;
      while (p) {
        if (p.matchesSelector(ancestorSel)) return true;
        p = p.parent;
      }
      return false;
    }
    return this.matchesSingle(tail);
  }

  matchesSingle(sel) {
    if (sel.startsWith('#')) return this.id === sel.slice(1);
    if (sel.startsWith('.')) return this._classSet.has(sel.slice(1));
    const attrMatch = sel.match(/^([a-z0-9*]+)?\[([^\]]+)\]$/i);
    if (attrMatch) {
      const tag = attrMatch[1];
      if (tag && tag !== '*' && this.tagName !== tag.toUpperCase()) return false;
      const eqMatch = attrMatch[2].match(/^([^=]+)=['"]?([^'"]+)['"]?$/);
      if (eqMatch) {
        const [, attr, val] = eqMatch;
        return this.attrs[attr] === val || this[attr] === val;
      }
      return attrMatch[2] in this.attrs;
    }
    const nthMatch = sel.match(/^([a-z0-9]+):nth-child\((\d+)\)$/i);
    if (nthMatch && this.parent) {
      const idx = Number(nthMatch[2]) - 1;
      return this.tagName === nthMatch[1].toUpperCase() && this.parent.children[idx] === this;
    }
    return this.tagName === sel.toUpperCase();
  }

  querySelectorAll(sel) {
    const results = [];
    const walk = (node) => {
      for (const ch of node.children) {
        if (ch.matchesSelector(sel)) results.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return results;
  }

  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
}

function parseAttributes(attrStr) {
  const attrs = {};
  const re = /([a-zA-Z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? true;
  }
  return attrs;
}

function buildDomFromHtml(html) {
  const doc = {
    body: null,
    listeners: {},
    elements: [],
    addEventListener(type, fn) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(fn);
    },
    async trigger(type, ev = {}) {
      for (const fn of this.listeners[type] || []) {
        await fn.call(this, { type, preventDefault() {}, stopPropagation() {}, ...ev });
      }
    },
    createElement(tag) {
      return new MockElement(tag, {}, this);
    },
    getElementById(id) {
      return this.elements.find((e) => e.id === id) || null;
    },
    getElementsByName(name) {
      return this.elements.filter((e) => e.name === name);
    },
    querySelectorAll(sel) {
      return this.body ? this.body.querySelectorAll(sel) : [];
    },
    querySelector(sel) {
      return this.body ? this.body.querySelector(sel) : null;
    },
  };

  doc.body = new MockElement('body', {}, doc);
  const stack = [doc.body];
  const voidTags = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'source']);
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  const tokenRe = /<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  let match;
  while ((match = tokenRe.exec(cleaned)) !== null) {
    const [, closing, tagRaw, attrStr, text] = match;
    if (text) {
      const trimmed = text.trim();
      if (trimmed && stack.length > 0) {
        const cur = stack[stack.length - 1];
        cur._textContent = cur._textContent ? `${cur._textContent} ${trimmed}` : trimmed;
      }
      continue;
    }
    const tag = tagRaw.toLowerCase();
    if (tag === 'html' || tag === 'head' || tag === 'body' || tag === '!doctype') continue;
    if (closing) {
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tagName.toLowerCase() === tag) {
          stack.length = i;
          break;
        }
      }
    } else {
      const attrs = parseAttributes(attrStr || '');
      const el = new MockElement(tag, attrs, doc);
      doc.elements.push(el);
      stack[stack.length - 1].appendChild(el);
      if (!voidTags.has(tag) && !String(attrStr).trim().endsWith('/')) {
        stack.push(el);
      }
    }
  }
  return doc;
}

function extractScriptsFromHtml(html) {
  const scripts = [];
  const re = /<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const openTag = m[0].slice(0, m[0].indexOf('>') + 1);
    if (/type=["']application\/ld\+json["']/i.test(openTag)) continue;
    const srcMatch = openTag.match(/src=["']([^"']+)["']/i);
    if (srcMatch) {
      scripts.push({ type: 'src', src: srcMatch[1] });
    } else if (m[1].trim()) {
      scripts.push({ type: 'inline', code: m[1] });
    }
  }
  return scripts;
}

function createFetch(baseUrl) {
  return async function (urlPath, options = {}) {
    const targetUrl = new URL(urlPath, baseUrl);
    const method = (options.method || 'GET').toUpperCase();
    const bodyStr = options.body || null;
    return new Promise((resolve, reject) => {
      const req = http.request(
        targetUrl,
        {
          method,
          headers: {
            ...(options.headers || {}),
            ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
          },
        },
        (res) => {
          let raw = '';
          res.on('data', (c) => (raw += c));
          res.on('end', () => {
            resolve({
              ok: res.statusCode >= 200 && res.statusCode < 300,
              status: res.statusCode,
              headers: res.headers,
              async json() {
                return JSON.parse(raw);
              },
              async text() {
                return raw;
              },
            });
          });
        }
      );
      req.on('error', reject);
      if (bodyStr) req.write(bodyStr);
      req.end();
    });
  };
}

function loadPageIntoContext(
  htmlFile,
  baseUrl,
  { localStorage, sessionStorage, navigator = {}, confirmResult = true, skipScripts = [], fromRoot = false }
) {
  const baseDir = fromRoot ? rootDir : publicDir;
  const html = fs.readFileSync(path.join(baseDir, htmlFile), 'utf8');
  const document = buildDomFromHtml(html);
  const alerts = [];
  const navigations = [];

  const location = {
    _href: htmlFile,
    set href(val) {
      this._href = val;
      navigations.push(val);
    },
    get href() {
      return this._href;
    },
  };

  class MockFormData {
    constructor(formEl) {
      this._entries = [];
      for (const el of formEl.querySelectorAll('input')) {
        if (!el.name) continue;
        if ((el.type === 'radio' || el.type === 'checkbox') && !el.checked) continue;
        this._entries.push([el.name, el.value]);
      }
      for (const el of formEl.querySelectorAll('select')) {
        if (el.name) this._entries.push([el.name, el.value]);
      }
    }
    forEach(cb) {
      for (const [k, v] of this._entries) cb(v, k);
    }
  }

  const windowObj = {
    location,
    localStorage,
    sessionStorage,
    navigator,
    onload: null,
  };

  const sandbox = {
    window: windowObj,
    document,
    location,
    localStorage,
    sessionStorage,
    navigator,
    FormData: MockFormData,
    fetch: createFetch(baseUrl),
    alert: (msg) => alerts.push(String(msg)),
    confirm: () => confirmResult,
    setTimeout: (fn) => {
      // Do not delay tests; invoke synchronously only when harmless or skip
      return 0;
    },
    setInterval: () => 0,
    console: { log() {}, error() {}, warn() {} },
    encodeURIComponent,
    decodeURIComponent,
    JSON,
    Math,
    Number,
    String,
    Date,
    parseFloat,
    parseInt,
    isNaN,
    Array,
    Object,
  };
  vm.createContext(sandbox);

  for (const s of extractScriptsFromHtml(html)) {
    if (s.type === 'src') {
      if (skipScripts.some((sk) => s.src.includes(sk))) continue;
      const scriptPath = path.resolve(baseDir, s.src);
      const code = fs.readFileSync(scriptPath, 'utf8');
      vm.runInContext(code, sandbox, { filename: s.src });
    } else {
      vm.runInContext(s.code, sandbox, { filename: `${htmlFile}#inline` });
    }
  }

  return { sandbox, document, windowObj, alerts, navigations };
}

async function runUiWorkflowTests(baseUrl, userRepository) {
  userRepository.resetMockUsers();
  const localStorage = createStorage();
  const sessionStorage = createStorage();

  // 1. Registration + Mock OTP + Negative cases
  const regPage = loadPageIntoContext('Register Form.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  regPage.document.getElementById('username').value = 'suresh_farmer';
  regPage.document.getElementById('password').value = 'Mirchi@2026';
  regPage.document.getElementById('email').value = 'suresh@example.com';
  regPage.document.getElementById('phone_code').value = '+91';
  regPage.document.getElementById('phone').value = '12345'; // invalid short phone
  regPage.document.getElementById('farmer').checked = true;

  await regPage.document.getElementById('sendOtp').trigger('click');
  assert(regPage.alerts.pop().includes('valid 10-digit'), 'Short phone must fail OTP request');

  regPage.document.getElementById('phone').value = '9988776655';
  await regPage.document.getElementById('sendOtp').trigger('click');
  const otpAlert = regPage.alerts.pop();
  assert(otpAlert.includes('[MOCK OTP - NO REAL SMS SENT]'), 'OTP alert must clearly label mock mode');
  const otpMatch = otpAlert.match(/:\s*(\d{6})/);
  assert(otpMatch, 'Mock OTP code must be 6 digits');
  const mockOtp = otpMatch[1];

  const otpBoxes = regPage.document.querySelectorAll('.otp-box');
  // Negative: wrong OTP must be rejected
  '000000'.split('').forEach((ch, idx) => (otpBoxes[idx].value = ch));
  await regPage.document.getElementById('registerForm').trigger('submit');
  assert(regPage.alerts.pop().includes('Invalid mock OTP'), 'Mismatched OTP must fail registration');
  assert.strictEqual(regPage.navigations.length, 0);

  // Positive: valid mock OTP registers user in mock store
  mockOtp.split('').forEach((ch, idx) => (otpBoxes[idx].value = ch));
  await regPage.document.getElementById('registerForm').trigger('submit');
  const regOkAlert = regPage.alerts.pop();
  assert(
    regOkAlert && regOkAlert.includes('User registered successfully!'),
    `Registration should succeed, got alert: ${regOkAlert}`
  );
  assert(regOkAlert.includes('MOCK DB MODE'), 'Registration alert must indicate mock DB mode');
  assert.strictEqual(regPage.navigations[0], '../index.html');
  const farmerUserId = localStorage.getItem('userId');
  assert(Number(farmerUserId) >= 100000);

  // 2. Login UI (from root index.html: negative + positive)
  const loginPage = loadPageIntoContext('index.html', baseUrl, {
    localStorage,
    sessionStorage,
    fromRoot: true,
  });
  loginPage.document.getElementById('username').value = 'suresh_farmer';
  loginPage.document.getElementById('password').value = 'WrongPass';
  await loginPage.document.getElementById('LoginForm').trigger('submit');
  assert(loginPage.alerts.pop().startsWith('Error:'), 'Wrong password must alert error');
  assert.strictEqual(localStorage.getItem('authToken'), null);

  loginPage.document.getElementById('password').value = 'Mirchi@2026';
  await loginPage.document.getElementById('LoginForm').trigger('submit');
  const loginAlert = loginPage.alerts.pop();
  assert(loginAlert.includes('Login successful'), 'Valid login should succeed');
  assert(loginAlert.includes('MOCK DB MODE'), 'Login alert must indicate mock DB mode');
  assert(localStorage.getItem('authToken'), 'authToken must be stored');
  assert.strictEqual(loginPage.navigations[0], 'public/Main Page.html');

  // 3. Forgot Password UI (negative + positive)
  const fpPage = loadPageIntoContext('Forgot password.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  fpPage.document.getElementById('username').value = 'suresh_farmer';
  fpPage.document.getElementById('phone').value = '0000000000'; // mismatch phone
  await fpPage.sandbox.sendOTP();
  assert.strictEqual(fpPage.document.getElementById('step2').style.display, 'none');

  fpPage.document.getElementById('phone').value = '9988776655';
  await fpPage.sandbox.sendOTP();
  const fpOtpAlert = fpPage.alerts.pop();
  assert(fpOtpAlert.includes('[MOCK OTP - NO REAL SMS SENT]'));
  const fpOtp = localStorage.getItem('otp');
  fpPage.document.getElementById('otp').value = '9999';
  fpPage.sandbox.verifyOTP();
  assert.strictEqual(fpPage.document.getElementById('message').innerText, 'Invalid OTP. Try again.');

  fpPage.document.getElementById('otp').value = fpOtp;
  fpPage.sandbox.verifyOTP();
  assert.strictEqual(fpPage.document.getElementById('step3').style.display, 'block');

  fpPage.document.getElementById('newPassword').value = 'Updated@2026';
  fpPage.document.getElementById('confirmPassword').value = 'Mismatch@2026';
  await fpPage.sandbox.resetPassword();
  assert.strictEqual(fpPage.document.getElementById('message').innerText, 'Passwords do not match!');

  fpPage.document.getElementById('confirmPassword').value = 'Updated@2026';
  await fpPage.sandbox.resetPassword();
  assert(fpPage.alerts.pop().includes('Password Reset Successfully!'));
  assert.strictEqual(fpPage.navigations[0], '../index.html');

  // 4. Dashboard & Logout UI
  const dashPage = loadPageIntoContext('Dashboard.html', baseUrl, { localStorage, sessionStorage });
  await dashPage.document.getElementById('view-profile-button').trigger('click');
  await dashPage.document.getElementById('view-settings-button').trigger('click');
  assert.deepStrictEqual(dashPage.navigations, ['Profile.html', 'Settings.html']);
  await dashPage.document.getElementById('logout-button').trigger('click');
  assert.strictEqual(localStorage.getItem('authToken'), null);
  assert.strictEqual(localStorage.getItem('userDetails'), null);
  assert.strictEqual(dashPage.navigations[2], '../index.html');

  // 5. Profile UI
  const profPage = loadPageIntoContext('Profile.html', baseUrl, { localStorage, sessionStorage });
  profPage.document.getElementById('name').value = 'Suresh Kumar';
  profPage.document.getElementById('bio').value = 'Guntur chilli grower';
  profPage.document.getElementById('skills').value = 'Farmer, Grading';
  profPage.document.getElementById('email').value = 'suresh@example.com';
  profPage.document.getElementById('phone').value = '9988776655';
  await profPage.document.getElementById('user-form').trigger('submit');
  assert.strictEqual(profPage.document.getElementById('display-name').textContent, 'Suresh Kumar');
  assert.strictEqual(profPage.document.getElementById('profile-section').classList.contains('hidden'), false);

  // 6. Government Role & Price Update Flow
  const govtPage = loadPageIntoContext('GOVT.html', baseUrl, { localStorage, sessionStorage });
  assert.strictEqual(govtPage.sandbox.restrictAlphabets({ which: 53 }), true);
  assert.strictEqual(govtPage.sandbox.restrictAlphabets({ which: 65 }), false);

  const pricePage = loadPageIntoContext('price update.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  pricePage.document.getElementById('price-1').value = '-20';
  pricePage.sandbox.updatePrice(1);
  assert(pricePage.alerts.pop().includes('valid positive price'), 'Negative price must be rejected');

  pricePage.document.getElementById('price-1').value = '240';
  pricePage.sandbox.updatePrice(1);
  assert(pricePage.alerts.pop().includes('240/-'));
  const storedPrices = JSON.parse(localStorage.getItem('prices'));
  assert.strictEqual(storedPrices['item-1'], '240/-');

  // Price Main display page fetches /api/price
  const priceMainPage = loadPageIntoContext('Price Main.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  await priceMainPage.sandbox.fetchPrice();
  assert(priceMainPage.document.getElementById('price').textContent.startsWith('₹'));

  // 7. Buyer & Company Distinct Role Pages (skipping secret-bearing script.js)
  const buyerPage = loadPageIntoContext('Buyer.html', baseUrl, {
    localStorage,
    sessionStorage,
    skipScripts: ['script.js'],
  });
  assert.strictEqual(buyerPage.sandbox.restrictAlphabets({ keyCode: 57 }), true);
  assert.strictEqual(buyerPage.sandbox.restrictAlphabets({ keyCode: 90 }), false);

  const companyPage = loadPageIntoContext('Company.html', baseUrl, {
    localStorage,
    sessionStorage,
    skipScripts: ['script.js'],
  });
  assert.strictEqual(companyPage.sandbox.restrictAlphabets({ keyCode: 48 }), true);
  assert.strictEqual(companyPage.sandbox.restrictAlphabets({ keyCode: 65 }), false);

  // 8. Farmer -> Shop Link -> Weight Machine (Mock Scale) -> Read Weight Flow
  const farmerPage = loadPageIntoContext('Farmer.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  assert.strictEqual(farmerPage.sandbox.restrictAlphabets({ which: 57 }), true);
  assert.strictEqual(farmerPage.sandbox.restrictAlphabets({ which: 65 }), false);

  // Negative: wrong phone
  farmerPage.document.querySelector(".input-box input[placeholder='Enter ID']").value = farmerUserId;
  farmerPage.document.querySelector(".input-box input[placeholder='Phone Number']").value = '1111111111';
  farmerPage.document.querySelector('input[placeholder="Crop Type"]').value = 'Teja';
  await farmerPage.sandbox.validateUser();
  assert.strictEqual(farmerPage.navigations.length, 0);

  // Positive: valid Farmer check-user -> link fam to buy.html
  farmerPage.document.querySelector(".input-box input[placeholder='Phone Number']").value = '9988776655';
  await farmerPage.sandbox.validateUser();
  assert.strictEqual(farmerPage.navigations[0], 'link fam to buy.html');
  assert.strictEqual(localStorage.getItem('currentFarmerID'), String(farmerUserId));
  assert.strictEqual(localStorage.getItem(`mirchiType_${farmerUserId}`), 'Teja');

  // Shop link page (cancelled vs confirmed)
  const linkCancel = loadPageIntoContext('link fam to buy.html', baseUrl, {
    localStorage,
    sessionStorage,
    confirmResult: false,
  });
  linkCancel.sandbox.linkShop(101, new MockElement('button'), 'Sai Traders', 'Ramesh', '9876543210');
  assert.strictEqual(localStorage.getItem('selectedShop'), null);

  const linkOk = loadPageIntoContext('link fam to buy.html', baseUrl, {
    localStorage,
    sessionStorage,
    confirmResult: true,
  });
  assert.strictEqual(linkOk.document.getElementById('shopList').children.length, 27);
  linkOk.sandbox.linkShop(101, new MockElement('button'), 'Sai Traders', 'Ramesh', '9876543210');
  assert.strictEqual(linkOk.navigations[0], 'read weight.html');
  assert.strictEqual(JSON.parse(localStorage.getItem('selectedShop')).shopNo, 101);

  // Weight farmer.html (Web Serial unavailable -> Mock scale mode)
  const scalePage = loadPageIntoContext('Weight farmer.html', baseUrl, {
    localStorage,
    sessionStorage,
    navigator: {}, // No Web Serial hardware
  });
  await scalePage.document.trigger('DOMContentLoaded');
  assert(
    scalePage.document.getElementById('scaleStatus').innerText.includes('Web Serial API not available'),
    'Must report missing Web Serial instead of faking hardware'
  );
  assert.strictEqual(scalePage.document.getElementById('rate').innerText, '200');

  // Negative mock weight
  scalePage.document.getElementById('mockWeightInput').value = '-3';
  await scalePage.document.getElementById('mockWeightButton').trigger('click');
  assert(scalePage.alerts.pop().includes('valid positive mock weight'));

  // Positive mock weight via /api/scale/mock
  scalePage.document.getElementById('mockWeightInput').value = '12.5';
  await scalePage.document.getElementById('mockWeightButton').trigger('click');
  assert.strictEqual(scalePage.document.getElementById('weight').innerText, '12.5');
  assert.strictEqual(scalePage.document.getElementById('totalPrice').innerText, '2500');
  assert(scalePage.document.getElementById('scaleStatus').innerText.includes('not real hardware'));

  // Read weight display page reads synchronized localStorage values
  const readWeightPage = loadPageIntoContext('read weight.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  await readWeightPage.document.trigger('DOMContentLoaded');
  assert.strictEqual(readWeightPage.document.getElementById('mirchiType').innerText, 'Teja');
  assert.strictEqual(readWeightPage.document.getElementById('rate').innerText, '200');
  assert.strictEqual(readWeightPage.document.getElementById('weight').innerText, '12.5');
  assert.strictEqual(readWeightPage.document.getElementById('totalPrice').innerText, '2500');

  // 9. History search/filter & Settings persistence
  const histPage = loadPageIntoContext('History.html', baseUrl, { localStorage, sessionStorage });
  histPage.document.getElementById('searchInput').value = 'electricity';
  await histPage.document.getElementById('searchButton').trigger('click');
  const histRows = histPage.document.querySelectorAll('tbody tr');
  const visibleRows = histRows.filter((r) => r.style.display !== 'none');
  assert.strictEqual(visibleRows.length, 1);

  // Filter by status=Failed and amount=₹1000+ and date=This Week
  histPage.document.getElementById('searchInput').value = '';
  await histPage.document.getElementById('searchInput').trigger('input');
  assert.strictEqual(histRows.filter((r) => r.style.display !== 'none').length, 6);

  const filterWrappers = histPage.document.querySelectorAll('.filter-wrapper');
  const statusOptions = filterWrappers[0].querySelectorAll('.filter-dropdown div');
  await statusOptions[2].trigger('click'); // Failed
  assert.strictEqual(histRows.filter((r) => r.style.display !== 'none').length, 1);

  const amountOptions = filterWrappers[3].querySelectorAll('.filter-dropdown div');
  await amountOptions[2].trigger('click'); // ₹1000+
  assert.strictEqual(histRows.filter((r) => r.style.display !== 'none').length, 3);

  const dateOptions = filterWrappers[2].querySelectorAll('.filter-dropdown div');
  await dateOptions[1].trigger('click'); // This Week (2025 sample rows -> 0 visible in 2026)
  assert.strictEqual(histRows.filter((r) => r.style.display !== 'none').length, 0);

  const settingsPage = loadPageIntoContext('Settings.html', baseUrl, { localStorage, sessionStorage });
  settingsPage.document.getElementById('userName').value = 'Guntur Admin';
  settingsPage.document.getElementById('fontSize').value = '18';
  const radios = settingsPage.document.getElementsByName('theme');
  radios[0].checked = false;
  radios[1].checked = true; // dark
  await settingsPage.document.getElementById('save-settings-btn').trigger('click');
  assert.strictEqual(settingsPage.document.body.className, 'dark-theme');
  assert.strictEqual(JSON.parse(localStorage.getItem('yardSettings')).userAccount.name, 'Guntur Admin');

  // Negative password mismatch in Settings
  settingsPage.document.getElementById('new-password').value = 'abc123';
  settingsPage.document.getElementById('confirm-password').value = 'xyz789';
  await settingsPage.document.getElementById('change-password-btn').trigger('click');
  assert(settingsPage.alerts.pop().includes('do not match'));

  // Reload Settings page verifies localStorage persistence
  const reloadedSettings = loadPageIntoContext('Settings.html', baseUrl, { localStorage, sessionStorage });
  assert.strictEqual(reloadedSettings.document.getElementById('userName').value, 'Guntur Admin');
  assert.strictEqual(reloadedSettings.document.body.className, 'dark-theme');

  // 10. Crop prediction (missing vs Summer/Rainy/Winter sessionStorage branches)
  const cropMissing = loadPageIntoContext('crop predication.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  assert(cropMissing.document.getElementById('cityName').innerText.includes('No weather data'));

  sessionStorage.setItem(
    'weatherData',
    JSON.stringify({
      location: { name: 'Guntur' },
      current: { temperature: 31, weather_descriptions: ['Sunny'] },
    })
  );
  const cropPopulated = loadPageIntoContext('crop predication.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  assert.strictEqual(cropPopulated.document.getElementById('cityName').innerText, 'City: Guntur');
  assert.strictEqual(cropPopulated.document.getElementById('predictionTable').children.length, 1);
  assert(
    cropPopulated.document.getElementById('predictionTable').children[0].children[3].textContent.includes('Teja')
  );

  sessionStorage.setItem(
    'weatherData',
    JSON.stringify({
      location: { name: 'Tenali' },
      current: { temperature: 24, weather_descriptions: ['Light Rain'] },
    })
  );
  const cropRainy = loadPageIntoContext('crop predication.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  assert(
    cropRainy.document.getElementById('predictionTable').children[0].children[3].textContent.includes('Byadgi')
  );

  sessionStorage.setItem(
    'weatherData',
    JSON.stringify({
      location: { name: 'Amaravati' },
      current: { temperature: 15, weather_descriptions: ['Cool'] },
    })
  );
  const cropWinter = loadPageIntoContext('crop predication.html', baseUrl, {
    localStorage,
    sessionStorage,
  });
  assert(
    cropWinter.document.getElementById('predictionTable').children[0].children[3].textContent.includes('Kashmiri')
  );
}

module.exports = { runUiWorkflowTests };
