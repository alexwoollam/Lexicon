const fs = require('fs');
const path = require('path');
const { createClient, sendRequest } = require('../lib/client');
const { handleFileDirectives, shouldAllowBareDirectives } = require('../lib/directives');
const { buildWorkspaceContext } = require('../lib/context');
const logger = require('../utils/logger');

const readPromptFile = (filePath) => {
  const absolute = path.resolve(filePath);
  return fs.readFileSync(absolute, 'utf8');
};

const readFromStdin = () => new Promise((resolve) => {
  let data = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    data += chunk;
  });
  process.stdin.on('end', () => resolve(data));
});

const buildMessages = ({ systemPrompt, prompt, context }) => {
  const messages = [];
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  if (context) {
    messages.push({ role: 'user', content: context });
  }
  messages.push({ role: 'user', content: prompt });
  return messages;
};

async function runAsk(positionals = [], flags = {}) {
  const client = createClient(flags);
  let prompt = positionals.join(' ').trim();
  if (flags.file) {
    prompt = readPromptFile(flags.file).trim();
  }
  if (flags.stdin) {
    prompt = (await readFromStdin()).trim();
  }
  if (!prompt) {
    throw new Error('No prompt provided. Pass text, --file, or --stdin.');
  }

  const autoContext = buildWorkspaceContext();
  const contextParts = [autoContext];
  if (flags.context) {
    contextParts.push(String(flags.context));
  }
  const context = contextParts.filter(Boolean).join('\n\n') || null;
  const messages = buildMessages({ systemPrompt: client.systemPrompt, prompt, context });

  try {
    const { payload, elapsed } = await sendRequest(client, messages);

    if (flags.json) {
      logger.raw(JSON.stringify(payload, null, 2));
      return;
    }

    const answer = payload.choices?.[0]?.message?.content?.trim();
    if (answer) {
      const allowBarePaths = shouldAllowBareDirectives(prompt);
      const { displayText, logs } = handleFileDirectives(answer, { allowBarePaths });
      logs.forEach(({ level, message }) => {
        const logFn = logger[level] || logger.info;
        logFn(message);
      });
      if (displayText) {
        logger.divider(`${client.model}`);
        logger.raw(displayText);
        logger.divider();
      }
    } else {
      logger.warn('Received response but could not find message content. Use --json to inspect.');
    }

    if (!flags.quiet) {
      const duration = elapsed.toFixed(2);
      const usage = payload.usage
        ? ` usage prompt=${payload.usage.prompt_tokens} completion=${payload.usage.completion_tokens}`
        : '';
      logger.info(`model=${client.model} latency=${duration}s${usage}`);
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      logger.error(`Request timed out after ${client.timeoutMs}ms.`);
    } else {
      if (flags.json && error.responseBody) {
        logger.raw(error.responseBody);
      }
      logger.error(error.message);
    }
    throw error;
  }
}

module.exports = runAsk;
