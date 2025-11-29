const readline = require('readline');
const { createClient, sendRequest } = require('../lib/client');
const { handleFileDirectives, shouldAllowBareDirectives } = require('../lib/directives');
const { buildWorkspaceContext } = require('../lib/context');
const logger = require('../utils/logger');

function formatUsage(payload) {
  if (!payload.usage) {
    return '';
  }
  return ` usage prompt=${payload.usage.prompt_tokens} completion=${payload.usage.completion_tokens}`;
}

async function runChat(positionals = [], flags = {}) {
  const client = createClient(flags);
  const autoContext = buildWorkspaceContext();
  const contextParts = [autoContext];
  if (flags.context) {
    contextParts.push(String(flags.context));
  }
  const initialContext = contextParts.filter(Boolean).join('\n\n') || null;
  let conversation = [];

  const hydrateConversation = () => {
    conversation = [];
    if (client.systemPrompt) {
      conversation.push({ role: 'system', content: client.systemPrompt });
    }
    if (initialContext) {
      conversation.push({ role: 'user', content: initialContext });
    }
  };

  hydrateConversation();

  logger.section('Lexicon chat', `model: ${client.model}`);
  logger.hint('Type /help for commands.');
  logger.hint('Press Ctrl+C twice or type /exit to leave.');
  logger.divider();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: process.stdin.isTTY,
  });
  rl.setPrompt(logger.prompt('lexicon'));

  let processing = false;
  let sigintCount = 0;

  const promptUser = () => {
    if (process.stdin.isTTY) {
      rl.prompt();
    }
  };

  const sendPrompt = async (input, { allowBarePaths = false } = {}) => {
    const userMessage = { role: 'user', content: input };
    conversation.push(userMessage);

    try {
      const { payload, elapsed } = await sendRequest(client, conversation);
      const answer = payload.choices?.[0]?.message?.content?.trim();
      if (flags.json) {
        logger.raw(JSON.stringify(payload, null, 2));
        return;
      }

      if (answer) {
        const { displayText, logs } = handleFileDirectives(answer, { allowBarePaths });
        conversation.push({ role: 'assistant', content: answer });
        logs.forEach(({ level, message }) => {
          const logFn = logger[level] || logger.info;
          logFn(message);
        });
        if (displayText) {
          logger.divider(`${client.model}`);
          logger.raw(displayText);
          logger.divider();
        } else if (logs.length === 0) {
          logger.warn('Received response but could not find message content. Use --json to inspect.');
        }
      } else {
        logger.warn('Received response but could not find message content. Use --json to inspect.');
      }

      if (!flags.quiet) {
        logger.info(`model=${client.model} latency=${elapsed.toFixed(2)}s${formatUsage(payload)}`);
      }
    } catch (error) {
      conversation.pop();
      if (error.name === 'AbortError') {
        logger.error(`Request timed out after ${client.timeoutMs}ms.`);
      } else {
        if (flags.json && error.responseBody) {
          logger.raw(error.responseBody);
        }
        logger.error(error.message);
      }
    }
  };

  const handleCommand = (input) => {
    if (!input.startsWith('/')) {
      return false;
    }

    const [command, ...rest] = input.split(' ');
    const payload = rest.join(' ').trim();

    switch (command) {
      case '/exit':
      case '/quit':
        rl.close();
        return true;
      case '/help':
        logger.info('Commands: /exit, /quit, /clear, /system <prompt>');
        return true;
      case '/clear':
        hydrateConversation();
        logger.info('Cleared conversation history.');
        return true;
      case '/system':
        if (!payload) {
          if (client.systemPrompt) {
            logger.info(`Current system prompt: ${client.systemPrompt}`);
          } else {
            logger.info('No system prompt is currently set.');
          }
        } else {
          client.systemPrompt = payload;
          if (conversation.length && conversation[0].role === 'system') {
            conversation[0].content = payload;
          } else {
            conversation.unshift({ role: 'system', content: payload });
          }
          logger.info('Updated system prompt for this session.');
        }
        return true;
      default:
        logger.warn(`Unknown command: ${command}`);
        return true;
    }
  };

  const processLine = async (line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return;
    }
    if (handleCommand(trimmed)) {
      return;
    }
    await sendPrompt(trimmed, { allowBarePaths: shouldAllowBareDirectives(trimmed) });
  };

  const initialPrompt = positionals.join(' ').trim();

  if (initialPrompt) {
    processing = true;
    await sendPrompt(initialPrompt, { allowBarePaths: shouldAllowBareDirectives(initialPrompt) });
    processing = false;
  }

  promptUser();

  await new Promise((resolve) => {
    rl.on('line', async (line) => {
      if (processing) {
        logger.warn('Still waiting on the previous response.');
        promptUser();
        return;
      }

      processing = true;
      sigintCount = 0;
      try {
        await processLine(line);
      } finally {
        processing = false;
        promptUser();
      }
    });

    rl.on('SIGINT', () => {
      if (processing) {
        logger.warn('Request in-flight. Press Ctrl+C again to force exit.');
        return;
      }
      sigintCount += 1;
      if (sigintCount >= 2) {
        rl.close();
        return;
      }
      logger.info('Press Ctrl+C again or type /exit to quit.');
      promptUser();
    });

    rl.on('close', () => {
      logger.info('Session ended.');
      resolve();
    });
  });
}

module.exports = runChat;
