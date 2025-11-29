const { performance } = require('perf_hooks');
const { DEFAULT_SYSTEM_PROMPT } = require('../constants');
const { readConfig, resolveConfigPath } = require('../config');

const toArray = (value) => {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
};

const coerceNumber = (value, label) => {
  if (value === undefined || value === null) return undefined;
  const num = Number(value);
  if (Number.isNaN(num)) {
    throw new Error(`Expected a numeric value for ${label || 'option'}, received: ${value}`);
  }
  return num;
};

const pickNumber = (primary, fallback, label) => {
  if (primary !== undefined) {
    return coerceNumber(primary, label);
  }
  if (fallback !== undefined) {
    return coerceNumber(fallback, label);
  }
  return undefined;
};

const buildHeaders = (configHeaders = {}, overrideHeaderFlags = [], apiKey) => {
  const headers = { 'Content-Type': 'application/json', ...configHeaders };
  if (apiKey && !headers.Authorization) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  overrideHeaderFlags.forEach((entry) => {
    if (typeof entry !== 'string') {
      return;
    }
    const [name, ...rest] = entry.split(':');
    if (!name || rest.length === 0) {
      throw new Error(`Invalid header entry. Use --header "Name: Value". Received: ${entry}`);
    }
    headers[name.trim()] = rest.join(':').trim();
  });

  return headers;
};

const parseResponsePayload = (text) => {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch (error) {
    const parseError = new Error(`Failed to parse JSON response: ${error.message}`);
    parseError.responseBody = text;
    throw parseError;
  }
};

const createClient = (flags = {}) => {
  const configPath = resolveConfigPath(flags.config);
  const storedConfig = readConfig(configPath) || {};
  const requestOptions = { ...(storedConfig.requestOptions || {}) };

  const apiBaseUrl = flags.baseUrl || storedConfig.apiBaseUrl || 'https://api.openai.com';
  const endpoint = flags.endpoint || storedConfig.completionEndpoint || '/v1/chat/completions';
  const apiKey =
    flags.key ||
    flags.apiKey ||
    flags['api-key'] ||
    process.env.LEXICON_API_KEY ||
    storedConfig.apiKey;
  const model = flags.model || storedConfig.defaultModel;
  const systemPrompt = flags.system || storedConfig.systemPrompt || DEFAULT_SYSTEM_PROMPT;
  const temperature = pickNumber(flags.temperature, requestOptions.temperature, 'temperature');
  const maxTokens = pickNumber(flags.maxTokens, requestOptions.max_tokens, 'maxTokens');
  const timeoutMs = pickNumber(flags.timeout, requestOptions.timeout_ms ?? 60000, 'timeout');
  const headers = buildHeaders(storedConfig.headers, toArray(flags.header), apiKey);

  if (!apiKey) {
    throw new Error('Missing API key. Update your config, export LEXICON_API_KEY, or pass --key.');
  }
  if (!model) {
    throw new Error('Missing model. Update defaultModel in the config or pass --model.');
  }

  const url = new URL(endpoint, apiBaseUrl);

  return {
    model,
    systemPrompt,
    headers,
    url,
    timeoutMs: timeoutMs || 60000,
    requestOptions,
    temperature,
    maxTokens,
  };
};

const sendRequest = async (client, messages) => {
  const requestBody = {
    ...client.requestOptions,
    model: client.model,
    messages,
    stream: false,
  };

  if (client.temperature !== undefined) {
    requestBody.temperature = client.temperature;
  }
  if (client.maxTokens !== undefined) {
    requestBody.max_tokens = client.maxTokens;
  }

  const controller = new AbortController();
  const timeoutMs = client.timeoutMs || 60000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();

  try {
    const response = await fetch(client.url, {
      method: 'POST',
      headers: client.headers,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
    const elapsed = (performance.now() - started) / 1000;
    const text = await response.text();
    const payload = parseResponsePayload(text);

    if (!response.ok) {
      const errorMessage = payload.error?.message || response.statusText;
      const error = new Error(`API request failed (${response.status}): ${errorMessage}`);
      error.responseBody = JSON.stringify(payload, null, 2);
      throw error;
    }

    return { payload, elapsed };
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }
    const code = error.cause?.code ? ` (${error.cause.code})` : '';
    const reason = error.cause?.message || error.message;
    const wrapped = new Error(`Request to ${client.url.href} failed${code}: ${reason}`);
    wrapped.cause = error.cause || error;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }
};

module.exports = {
  createClient,
  sendRequest,
};
