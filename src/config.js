const fs = require('fs');
const path = require('path');
const {
  DEFAULT_COMPLETIONS_PATH,
  DEFAULT_CONFIG_DIR,
  DEFAULT_CONFIG_PATH,
  DEFAULT_SYSTEM_PROMPT,
} = require('./constants');

const resolveConfigPath = (customPath) => {
  if (customPath) {
    return path.resolve(customPath);
  }
  return DEFAULT_CONFIG_PATH;
};

const readConfig = (configPath) => {
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
};

const ensureDir = (targetPath) => {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
};

const writeConfig = (configPath, config, { force = false } = {}) => {
  ensureDir(configPath);
  if (!force && fs.existsSync(configPath)) {
    throw new Error(`Config already exists at ${configPath}. Use --force to overwrite.`);
  }
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
};

const createConfigTemplate = () => ({
  apiBaseUrl: 'https://api.openai.com',
  completionEndpoint: DEFAULT_COMPLETIONS_PATH,
  apiKey: 'YOUR_API_KEY_HERE',
  defaultModel: 'gpt-4o-mini',
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  headers: {
    'Content-Type': 'application/json',
  },
  requestOptions: {
    temperature: 0.2,
    max_tokens: 4000,
    timeout_ms: 60000,
  },
});

const mergeConfig = (fileConfig = {}, overrides = {}) => {
  const merged = { ...fileConfig };
  Object.keys(overrides).forEach((key) => {
    if (overrides[key] !== undefined && overrides[key] !== null) {
      merged[key] = overrides[key];
    }
  });
  return merged;
};

module.exports = {
  createConfigTemplate,
  DEFAULT_CONFIG_DIR,
  DEFAULT_CONFIG_PATH,
  mergeConfig,
  readConfig,
  resolveConfigPath,
  writeConfig,
};
