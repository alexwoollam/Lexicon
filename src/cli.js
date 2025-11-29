const path = require('path');
const pkg = require('../package.json');
const { DEFAULT_CONFIG_PATH } = require('./constants');
const { parseArgs } = require('./utils/args');
const logger = require('./utils/logger');
const runAsk = require('./commands/ask');
const runChat = require('./commands/chat');
const runInit = require('./commands/init');

const COMMANDS = {
  ask: runAsk,
  chat: runChat,
  init: runInit,
};

const aliasMap = {
  h: 'help',
  v: 'version',
  c: 'config',
  k: 'key',
  m: 'model',
  q: 'quiet',
  f: 'file',
  t: 'temperature',
  b: 'baseUrl',
  'base-url': 'baseUrl',
  'api-key': 'apiKey',
  'max-tokens': 'maxTokens',
};

const relativeConfigPath = path.relative(process.cwd(), DEFAULT_CONFIG_PATH);
const configLocationHint =
  relativeConfigPath && !relativeConfigPath.startsWith('..') ? relativeConfigPath : DEFAULT_CONFIG_PATH;

const helpText = `Lexicon ${pkg.version}
Usage:
  lexicon                  Start an interactive chat session
  lexicon chat             Same as above
  lexicon <prompt> [options]
  lexicon ask <prompt> [options]
  lexicon init [--config path] [--force]

Options:
  -h, --help            Show this help text
  -v, --version         Print the CLI version
  -c, --config <path>   Path to config file (default: ${DEFAULT_CONFIG_PATH})
  -m, --model <id>      Override the configured model
  -k, --key <token>     Override the configured API key
  -f, --file <path>     Read the prompt from a file
      --stdin           Read the prompt from STDIN
      --context <text>  Send an additional context message before your prompt
      --header <k:v>    Append/override a header in the request
      --temperature <n> Override temperature (number)
      --maxTokens <n>   Override max_tokens
      --timeout <ms>    Override request timeout in ms
      --json            Print the full JSON response
      --quiet           Skip latency summary

Environment:
  LEXICON_API_KEY       Used when an API key is not provided via config or CLI.

Config:
  Run \`lexicon init\` to scaffold ${configLocationHint} with API details.
  Lexicon auto-injects workspace metadata (package info, README excerpt) from the current directory.

Interactive:
  Inside chat sessions use /help, /exit, /quit, /clear, or /system <prompt>.
  Responses containing \`\`\`file:path\`\`\` or \`\`\`append:path\`\`\` blocks write to disk.
`;

async function main() {
  const argv = process.argv.slice(2);
  const { flags, positionals } = parseArgs(argv, aliasMap);

  if (flags.version || positionals[0] === 'version') {
    logger.raw(pkg.version);
    return;
  }

  if (flags.help || positionals[0] === 'help') {
    logger.raw(helpText);
    return;
  }

  let command = positionals[0];
  if (command && COMMANDS[command]) {
    positionals.shift();
  } else if (!command) {
    command = 'chat';
  } else {
    command = 'ask';
  }

  const runner = COMMANDS[command];

  try {
    await runner(positionals, flags);
  } catch (error) {
    process.exitCode = 1;
  }
}

main();
