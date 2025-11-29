const os = require('os');
const path = require('path');

const DEFAULT_CONFIG_DIR = path.join(os.homedir(), '.lexicon');
const DEFAULT_CONFIG_PATH = path.join(DEFAULT_CONFIG_DIR, 'config.json');
const DEFAULT_COMPLETIONS_PATH = '/v1/chat/completions';
const DEFAULT_SYSTEM_PROMPT = 'You are Lexicon, a helpful coding assistant.';

module.exports = {
  DEFAULT_COMPLETIONS_PATH,
  DEFAULT_CONFIG_DIR,
  DEFAULT_CONFIG_PATH,
  DEFAULT_SYSTEM_PROMPT,
};
