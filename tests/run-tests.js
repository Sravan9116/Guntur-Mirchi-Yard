process.env.SKIP_DOTENV = 'true';
process.env.NODE_ENV = 'test';
process.env.DB_MODE = 'mock';
process.env.JWT_SECRET = 'test-only-local-mock-jwt-secret';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../src/app');
const userRepository = require('../src/repositories/UserRepository');
const { isPlaceholder, getSupabaseConfig, getSupabaseReadiness } = require('../src/config/supabase');
const scaleService = require('../src/services/ScaleService');
const { runUiWorkflowTests } = require('./ui-workflows.test');

function requestJson(baseUrl, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, baseUrl);
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      url,
      {
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : {},
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          let parsed = data;
          try {
            parsed = JSON.parse(data);
          } catch (_) {
            // Leave raw text for HTML/CSS responses
          }
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function testAssetAndLinkIntegrity() {
  const rootDir = path.join(__dirname, '..');
  const publicDir = path.join(rootDir, 'public');

  // Verify root index.html references resolve relative to project root
  const rootIndexContent = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert(!rootIndexContent.includes('\uFFFD'), 'root index.html must not contain replacement character U+FFFD');
  const rootAttrRegex = /(?:href|src)="([^"]+)"/g;
  let rootMatch;
  while ((rootMatch = rootAttrRegex.exec(rootIndexContent)) !== null) {
    const ref = rootMatch[1].trim();
    if (!ref || ref === '#' || ref.startsWith('http://') || ref.startsWith('https://')) continue;
    const resolved = path.resolve(rootDir, decodeURIComponent(ref));
    assert(fs.existsSync(resolved), `Broken local reference "${ref}" in root index.html (resolved: ${resolved})`);
  }

  const htmlFiles = fs
    .readdirSync(publicDir)
    .filter((f) => f.endsWith('.html') && f !== 'Contact.html');

  for (const file of htmlFiles) {
    const fullPath = path.join(publicDir, file);
    const content = fs.readFileSync(fullPath, 'utf8');
    assert(!content.includes('\uFFFD'), `${file} must not contain replacement character U+FFFD`);

    if (file === 'Main Page.html') {
      assert(!content.includes("require('express')"), 'Main Page.html must not embed Node server code');
    }

    const attrRegex = /(?:href|src)="([^"]+)"/g;
    let match;
    while ((match = attrRegex.exec(content)) !== null) {
      const ref = match[1].trim();
      if (
        !ref ||
        ref === '#' ||
        ref.startsWith('http://') ||
        ref.startsWith('https://') ||
        ref.startsWith('mailto:') ||
        ref.startsWith('tel:')
      ) {
        continue;
      }
      const resolved = path.resolve(publicDir, decodeURIComponent(ref));
      assert(
        fs.existsSync(resolved),
        `Broken local reference "${ref}" in public/${file} (resolved: ${resolved})`
      );
    }
  }

  const stylesDir = path.join(publicDir, 'styles');
  for (const cssFile of fs.readdirSync(stylesDir).filter((f) => f.endsWith('.css'))) {
    const content = fs.readFileSync(path.join(stylesDir, cssFile), 'utf8');
    const urlRegex = /url\(['"]?([^'")]+)['"]?\)/g;
    let match;
    while ((match = urlRegex.exec(content)) !== null) {
      const ref = match[1].trim();
      if (ref.startsWith('http://') || ref.startsWith('https://') || ref.startsWith('data:')) {
        continue;
      }
      const resolved = path.resolve(stylesDir, ref);
      assert(fs.existsSync(resolved), `Broken CSS asset url("${ref}") in public/styles/${cssFile}`);
    }
  }
}

function testSupabasePlaceholderConfig() {
  assert.strictEqual(isPlaceholder(''), true);
  assert.strictEqual(isPlaceholder('https://YOUR_PROJECT_REF.supabase.co'), true);
  assert.strictEqual(isPlaceholder('YOUR_SUPABASE_ANON_KEY'), true);
  assert.strictEqual(isPlaceholder('https://realref123.supabase.co'), false);

  const readiness = getSupabaseReadiness();
  assert.strictEqual(readiness.mode, 'mock');
  assert.strictEqual(readiness.configured.databaseUrl, false);

  // Verify mode switches to supabase ONLY when NODE_ENV != test, DB_MODE != mock, and valid URI given
  const savedEnv = { ...process.env };
  try {
    process.env.NODE_ENV = 'development';
    process.env.DB_MODE = 'supabase';
    process.env.SUPABASE_DB_URL = 'postgresql://postgres:dummy_local_test_pass@db.abcdef123456.supabase.co:5432/postgres';
    const cfg = getSupabaseConfig();
    assert.strictEqual(cfg.effectiveMode, 'supabase');
    assert.strictEqual(cfg.sslEnabled, true);
  } finally {
    process.env.NODE_ENV = savedEnv.NODE_ENV;
    process.env.DB_MODE = savedEnv.DB_MODE;
    delete process.env.SUPABASE_DB_URL;
  }

  // Negative safeguards: mock mode must NEVER silently act as a real Supabase/production integration
  try {
    process.env.NODE_ENV = 'development';
    process.env.DB_MODE = 'supabase';
    process.env.SUPABASE_DB_URL = 'postgresql://postgres:YOUR_DB_PASSWORD@aws-0-YOUR_REGION.pooler.supabase.com:5432/postgres';
    assert.throws(() => getSupabaseConfig(), /Refusing to fall back silently/);

    process.env.NODE_ENV = 'production';
    delete process.env.DB_MODE;
    delete process.env.SUPABASE_DB_URL;
    assert.throws(() => getSupabaseConfig(), /Refusing to fall back silently/);

    process.env.NODE_ENV = 'development';
    process.env.DB_MODE = 'unknown_mode';
    assert.throws(() => getSupabaseConfig(), /Invalid DB_MODE/);
  } finally {
    process.env.NODE_ENV = savedEnv.NODE_ENV;
    process.env.DB_MODE = savedEnv.DB_MODE;
    delete process.env.SUPABASE_DB_URL;
  }
}

async function testHttpAndMockDbFlows() {
  userRepository.resetMockUsers();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Static pages & compatibility routes (both / and /public mounts)
    const pagesToCheck = [
      '/',
      '/index.html',
      '/public/styles/style.css',
      '/public/scripts/login.js',
      '/public/Main%20Page.html',
      '/Main%20Page.html',
      '/Farmer.html',
      '/link%20fam%20to%20buy.html',
      '/Weight%20farmer.html',
      '/read%20weight.html',
      '/Register%20Form.html',
      '/Forgot%20password.html',
      '/Profile.html',
      '/Dashboard.html',
      '/History.html',
      '/crop%20predication.html',
      '/Contact.html',
      '/Contact.css',
      '/public/Contact.css',
      '/styles/style.css',
      '/assets/mirchi.png',
      '/public/assets/mirchi.png',
      '/default-profile.png',
    ];
    for (const p of pagesToCheck) {
      const res = await requestJson(baseUrl, 'GET', p);
      assert.strictEqual(res.status, 200, `Expected 200 for ${p}, got ${res.status}`);
    }
    const legacyIndexRedirect = await requestJson(baseUrl, 'GET', '/public/index.html');
    assert.strictEqual(legacyIndexRedirect.status, 302);
    assert.strictEqual(legacyIndexRedirect.headers.location, '/index.html');

    // 2. Health & Supabase readiness
    const health = await requestJson(baseUrl, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.body.dbMode, 'mock');

    const supaStatus = await requestJson(baseUrl, 'GET', '/api/supabase/status');
    assert.strictEqual(supaStatus.status, 200);
    assert.strictEqual(supaStatus.body.mode, 'mock');

    // 3. Register -> Duplicate -> Login -> Get -> Farmer Check -> Reset Password
    const regRes = await requestJson(baseUrl, 'POST', '/api/users/register', {
      username: 'ramesh_farmer',
      password: 'Password123!',
      email: 'ramesh@example.com',
      phone: '9876543210',
      phone_code: '+91',
      user_type: 'Farmer',
    });
    assert.strictEqual(regRes.status, 201);
    assert.strictEqual(regRes.body.success, true);
    assert.strictEqual(regRes.body.data.password, undefined);
    const createdUser = regRes.body.data;
    assert(createdUser.userid >= 100000 && createdUser.userid <= 999999);

    const dupRes = await requestJson(baseUrl, 'POST', '/api/users/register', {
      username: 'ramesh_farmer',
      password: 'Password123!',
      email: 'ramesh@example.com',
      phone: '9876543210',
    });
    assert.strictEqual(dupRes.status, 409);

    const loginRes = await requestJson(baseUrl, 'POST', '/api/users/login', {
      username: 'ramesh_farmer',
      password: 'Password123!',
    });
    assert.strictEqual(loginRes.status, 200);
    assert.strictEqual(loginRes.body.success, true);
    assert(typeof loginRes.body.token === 'string' && loginRes.body.token.length > 10);

    const badLoginRes = await requestJson(baseUrl, 'POST', '/api/users/login', {
      username: 'ramesh_farmer',
      password: 'WrongPassword',
    });
    assert.strictEqual(badLoginRes.status, 401);

    const getUserRes = await requestJson(baseUrl, 'GET', `/api/users/${createdUser.id}`);
    assert.strictEqual(getUserRes.status, 200);
    assert.strictEqual(getUserRes.body.data.username, 'ramesh_farmer');

    const otpRes = await requestJson(baseUrl, 'POST', '/api/users/send-otp', {
      phone: '9876543210',
    });
    assert.strictEqual(otpRes.status, 200);
    assert.strictEqual(otpRes.body.mock, true);

    const farmerCheck = await requestJson(baseUrl, 'POST', '/api/users/check-user', {
      userid: createdUser.userid,
      phone: '9876543210',
    });
    assert.strictEqual(farmerCheck.status, 200);
    assert.strictEqual(farmerCheck.body.success, true);

    const fpCheck = await requestJson(baseUrl, 'POST', '/api/users/check-user', {
      username: 'ramesh_farmer',
      phone: '9876543210',
    });
    assert.strictEqual(fpCheck.status, 200);
    assert.strictEqual(fpCheck.body.success, true);

    const resetRes = await requestJson(baseUrl, 'POST', '/api/users/reset-password', {
      username: 'ramesh_farmer',
      newPassword: 'NewPassword456!',
    });
    assert.strictEqual(resetRes.status, 200);

    const reloginOld = await requestJson(baseUrl, 'POST', '/api/users/login', {
      username: 'ramesh_farmer',
      password: 'Password123!',
    });
    assert.strictEqual(reloginOld.status, 401);

    const reloginNew = await requestJson(baseUrl, 'POST', '/api/users/login', {
      username: 'ramesh_farmer',
      password: 'NewPassword456!',
    });
    assert.strictEqual(reloginNew.status, 200);

    // 4. Weighing Scale & Pricing Flows (Mock Hardware)
    const calcRes = await requestJson(baseUrl, 'POST', '/api/scale/calculate', {
      weightKg: 10,
      mirchiType: 'Teja',
    });
    assert.strictEqual(calcRes.status, 200);
    assert.strictEqual(calcRes.body.data.ratePerKg, 200);
    assert.strictEqual(calcRes.body.data.totalPrice, 2000);

    const mockScaleRes = await requestJson(
      baseUrl,
      'GET',
      '/api/scale/mock?weight=12.5&mirchiType=Guntur%20Sannam'
    );
    assert.strictEqual(mockScaleRes.status, 200);
    assert.strictEqual(mockScaleRes.body.data.isMock, true);
    assert.strictEqual(mockScaleRes.body.data.ratePerKg, 250);
    assert.strictEqual(mockScaleRes.body.data.totalPrice, 3125);

    const priceSnapshot = await requestJson(baseUrl, 'GET', '/api/price');
    assert.strictEqual(priceSnapshot.status, 200);
    assert.strictEqual(priceSnapshot.body.price, 3125);

    const hwInfo = await requestJson(baseUrl, 'GET', '/api/scale/hardware-info');
    assert.strictEqual(hwInfo.status, 200);
    assert.strictEqual(hwInfo.body.protocolAssumed, false);

    // 5. Verify mock headers and explicit mock flags on auth & OTP responses
    assert.strictEqual(loginRes.headers['x-db-mode'], 'mock');
    assert.strictEqual(loginRes.headers['x-mock-auth'], 'true');
    assert.strictEqual(loginRes.body.isMock, true);
    assert.strictEqual(otpRes.headers['x-mock-otp'], 'true');
    assert.strictEqual(otpRes.body.isMock, true);
    assert.strictEqual(mockScaleRes.headers['x-mock-scale'], 'true');
    assert.strictEqual(mockScaleRes.body.isMock, true);

    // 6. Execute full client-side HTML/JS UI workflows against mock server
    await runUiWorkflowTests(baseUrl, userRepository);
    console.log('PASS: End-to-end DOM/UI workflows (Auth, Roles, Govt Prices, Farmer-Buyer-Scale, History, Settings, Crop)');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function runAll() {
  testAssetAndLinkIntegrity();
  console.log('PASS: Asset, CSS url(), and HTML link integrity');

  testSupabasePlaceholderConfig();
  console.log('PASS: Supabase placeholder & mock mode safeguards');

  assert.strictEqual(scaleService.getRateForVariety('Teja'), 200);
  assert.strictEqual(scaleService.getRateForVariety('guntur sannam'), 250);
  assert.strictEqual(scaleService.getRateForVariety('BYADGI'), 180);
  console.log('PASS: Case-insensitive Mirchi variety rate matching');

  await testHttpAndMockDbFlows();
  console.log('PASS: Full HTTP, Auth, Farmer/Buyer Check, and Mock Scale flows');
}

runAll().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
