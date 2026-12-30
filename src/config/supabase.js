const path = require('path');

const PLACEHOLDER_PATTERNS = [
  /^$/,
  /^<.*>$/,
  /your[_-]?/i,
  /placeholder/i,
  /example/i,
  /changeme/i,
  /\[YOUR-/i,
];

function isPlaceholder(value) {
  if (value === undefined || value === null) return true;
  const trimmed = String(value).trim();
  if (!trimmed) return true;
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function getRawDatabaseUrl() {
  return (
    process.env.SUPABASE_DB_URL ||
    process.env.DATABASE_URL ||
    process.env.DB_URL ||
    ''
  ).trim();
}

function getSupabaseConfig() {
  const dbUrl = getRawDatabaseUrl();
  const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
  const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
  const requestedMode = (process.env.DB_MODE || '').trim().toLowerCase();
  const nodeEnv = (process.env.NODE_ENV || '').trim().toLowerCase();

  if (requestedMode && !['auto', 'mock', 'supabase'].includes(requestedMode)) {
    throw new Error(
      `Invalid DB_MODE="${requestedMode}". Expected "mock", "supabase", or "auto".`
    );
  }

  const hasValidDbUrl = !isPlaceholder(dbUrl) && /^postgres(ql)?:\/\//i.test(dbUrl);
  const sslEnabled = (process.env.DB_SSL || 'true').trim().toLowerCase() !== 'false';

  if (requestedMode === 'supabase' && !hasValidDbUrl) {
    throw new Error(
      'DB_MODE=supabase was explicitly requested, but SUPABASE_DB_URL / DATABASE_URL is missing or still a placeholder. Refusing to fall back silently to mock mode.'
    );
  }

  if (nodeEnv === 'production' && requestedMode !== 'mock' && !hasValidDbUrl) {
    throw new Error(
      'NODE_ENV=production requires a valid SUPABASE_DB_URL / DATABASE_URL. Refusing to fall back silently to mock mode.'
    );
  }

  let effectiveMode = 'mock';
  if (requestedMode !== 'mock' && nodeEnv !== 'test' && hasValidDbUrl) {
    effectiveMode = 'supabase';
  }

  return {
    effectiveMode,
    requestedMode: requestedMode || 'auto',
    hasValidDbUrl,
    hasSupabaseUrl: !isPlaceholder(supabaseUrl),
    hasSupabaseAnonKey: !isPlaceholder(supabaseAnonKey),
    sslEnabled,
    dbUrl: hasValidDbUrl ? dbUrl : null,
    schema: (process.env.DB_SCHEMA || 'public').trim(),
  };
}

function getSupabaseReadiness() {
  const cfg = getSupabaseConfig();
  return {
    mode: cfg.effectiveMode,
    isMock: cfg.effectiveMode === 'mock',
    productionReady: cfg.effectiveMode === 'supabase' && cfg.hasValidDbUrl,
    mockWarning:
      cfg.effectiveMode === 'mock'
        ? 'Mock in-memory storage is active (not persistent and not connected to Supabase).'
        : null,
    configured: {
      databaseUrl: cfg.hasValidDbUrl,
      supabaseUrl: cfg.hasSupabaseUrl,
      supabaseAnonKey: cfg.hasSupabaseAnonKey,
    },
    sslEnabled: cfg.sslEnabled,
    schema: cfg.schema,
    requiredEnvVars: [
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
      'SUPABASE_DB_URL',
      'DB_SSL',
      'DB_MODE',
      'JWT_SECRET',
    ],
    setupGuide: path.join('docs', 'SUPABASE_SETUP.md'),
  };
}

module.exports = {
  isPlaceholder,
  getSupabaseConfig,
  getSupabaseReadiness,
};
