const fs = require('fs');
const path = require('path');

const WORKSPACE_ROOT = process.cwd();
const CODE_BLOCK_REGEX = /```([^\n]*)\n([\s\S]*?)```/g;
const BARE_DIRECTIVE_REGEX =
  /\b(write|create|add|append|update|modify|refactor|implement|generate|fix|build|make|produce|scaffold|craft|insert|replace|edit)\b/i;

const isPathLike = (value) => {
  if (!value) return false;
  if (/\s/.test(value)) {
    return false;
  }
  return /[./\\]/.test(value);
};

const parseDirectiveInfo = (info = '', options = {}) => {
  const trimmed = info.trim();
  if (!trimmed) {
    return null;
  }

  const delimiterMatch = trimmed.match(/^(file|append)\s*[:=]\s*(.+)$/i);
  if (delimiterMatch) {
    return {
      type: delimiterMatch[1].toLowerCase() === 'append' ? 'append' : 'file',
      target: delimiterMatch[2].trim(),
    };
  }

  const spaceMatch = trimmed.match(/^(file|append)\s+(.+)$/i);
  if (spaceMatch) {
    return {
      type: spaceMatch[1].toLowerCase() === 'append' ? 'append' : 'file',
      target: spaceMatch[2].trim(),
    };
  }

  if (options.allowBarePaths && isPathLike(trimmed)) {
    return {
      type: 'file',
      target: trimmed,
    };
  }

  return null;
};

const resolveTargetPath = (target) => {
  const trimmed = target.trim();
  if (!trimmed) {
    throw new Error('Missing file path in directive.');
  }
  const resolved = path.resolve(WORKSPACE_ROOT, trimmed);
  if (!resolved.startsWith(WORKSPACE_ROOT)) {
    throw new Error(`Refusing to write outside workspace: ${trimmed}`);
  }
  return resolved;
};

const ensureDir = (filePath) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
};

const applyDirective = ({ type, target, content }) => {
  const filePath = resolveTargetPath(target);
  ensureDir(filePath);
  if (type === 'append') {
    fs.appendFileSync(filePath, content);
    return `Appended ${content.length} bytes to ${path.relative(WORKSPACE_ROOT, filePath)}`;
  }
  fs.writeFileSync(filePath, content);
  return `Wrote ${content.length} bytes to ${path.relative(WORKSPACE_ROOT, filePath)}`;
};

const extractDirectives = (text, options = {}) => {
  const directives = [];
  let match;
  while ((match = CODE_BLOCK_REGEX.exec(text)) !== null) {
    const info = match[1] || '';
    const body = match[2] || '';
    const directive = parseDirectiveInfo(info, options);
    if (!directive) {
      continue;
    }
    directives.push({
      type: directive.type,
      target: directive.target,
      content: body.replace(/\r\n/g, '\n'),
      raw: match[0],
    });
  }
  return directives;
};

const stripDirectives = (text, directives) => {
  let output = text;
  directives.forEach((directive) => {
    output = output.replace(directive.raw, '').trim();
  });
  return output.trim();
};

const handleFileDirectives = (text, options = {}) => {
  const directives = extractDirectives(text, options);
  if (directives.length === 0) {
    return { displayText: text, logs: [] };
  }

  const logs = [];
  directives.forEach((directive) => {
    try {
      const result = applyDirective(directive);
      logs.push({ level: 'success', message: result });
    } catch (error) {
      logs.push({ level: 'error', message: error.message });
    }
  });

  return {
    displayText: stripDirectives(text, directives) || null,
    logs,
  };
};

const shouldAllowBareDirectives = (input = '') => BARE_DIRECTIVE_REGEX.test(input);

module.exports = {
  handleFileDirectives,
  shouldAllowBareDirectives,
};
