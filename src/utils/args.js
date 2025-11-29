const mapAlias = (name, aliases = {}) => aliases[name] || name;

const assignFlag = (flags, key, value) => {
  if (flags[key] === undefined) {
    flags[key] = value;
    return;
  }
  if (Array.isArray(flags[key])) {
    flags[key].push(value);
    return;
  }
  flags[key] = [flags[key], value];
};

function parseArgs(argv = [], aliases = {}) {
  const flags = {};
  const positionals = [];
  let i = 0;
  while (i < argv.length) {
    const token = argv[i];
    if (token === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }

    if (token.startsWith('--')) {
      const [rawKey, value] = token.slice(2).split('=');
      const key = mapAlias(rawKey, aliases);
      if (value !== undefined) {
        assignFlag(flags, key, value);
      } else if (argv[i + 1] && !argv[i + 1].startsWith('-')) {
        assignFlag(flags, key, argv[i + 1]);
        i += 1;
      } else {
        assignFlag(flags, key, true);
      }
    } else if (token.startsWith('-') && token.length > 1) {
      const letters = token.slice(1).split('');
      letters.forEach((letter, index) => {
        const key = mapAlias(letter, aliases);
        if (index === letters.length - 1 && argv[i + 1] && !argv[i + 1].startsWith('-')) {
          assignFlag(flags, key, argv[i + 1]);
          i += 1;
        } else {
          assignFlag(flags, key, true);
        }
      });
    } else {
      positionals.push(token);
    }
    i += 1;
  }

  return { flags, positionals };
}

module.exports = { parseArgs };
