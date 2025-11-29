const COLORS = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  gray: '\x1b[90m',
};

const LEVELS = {
  info: { label: 'info', color: 'cyan', icon: 'i' },
  success: { label: 'done', color: 'green', icon: '+' },
  warn: { label: 'warn', color: 'yellow', icon: '!' },
  error: { label: 'error', color: 'red', icon: 'x' },
  hint: { label: 'hint', color: 'magenta', icon: '?' },
};

const colorize = (color, text) => `${COLORS[color] || ''}${text}${COLORS.reset}`;
const padLabel = (value) => value.padEnd(5);

const log = (level, message) => {
  const meta = LEVELS[level];
  if (!meta) {
    console.log(message);
    return;
  }
  const prefix = `${colorize(meta.color, `${meta.icon}`)} ${colorize('dim', padLabel(meta.label))}`;
  const formatted = `${prefix} ${message}`;
  console.log(formatted);
};

const terminalWidth = () => {
  const width = process.stdout.columns || 80;
  return Math.max(24, Math.min(width, 100));
};

const divider = (label = '') => {
  const width = terminalWidth();
  const line = '-'.repeat(width);
  if (!label) {
    console.log(colorize('gray', line));
    return;
  }
  const normalized = ` ${label} `;
  const padLength = Math.max(0, width - normalized.length);
  const left = '-'.repeat(Math.floor(padLength / 2));
  const right = '-'.repeat(padLength - Math.floor(padLength / 2));
  console.log(colorize('gray', `${left}${normalized}${right}`));
};

const section = (title, subtitle) => {
  divider();
  console.log(colorize('magenta', ` ${title}`));
  if (subtitle) {
    console.log(colorize('dim', ` ${subtitle}`));
  }
  divider();
};

const formatPrompt = (label = 'lexicon') => `${colorize('magenta', label)}${colorize('dim', '> ')}`;

module.exports = {
  info(message) {
    log('info', message);
  },
  success(message) {
    log('success', message);
  },
  warn(message) {
    log('warn', message);
  },
  error(message) {
    log('error', message);
  },
  hint(message) {
    log('hint', message);
  },
  raw(message) {
    console.log(message);
  },
  divider,
  section,
  prompt: formatPrompt,
};
