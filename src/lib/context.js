const fs = require('fs');
const path = require('path');

const WORKSPACE_ROOT = process.cwd();
const README_CANDIDATES = ['README.md', 'readme.md', 'README', 'README.txt'];
const PACKAGE_FILES = ['package.json', 'composer.json'];

const readJson = (filePath) => {
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return null;
  }
};

const summarizePackageJson = (root) => {
  const filePath = path.join(root, 'package.json');
  if (!fs.existsSync(filePath)) return null;
  const pkg = readJson(filePath);
  if (!pkg) return null;
  const deps = Object.keys(pkg.dependencies || {}).length;
  const devDeps = Object.keys(pkg.devDependencies || {}).length;
  return `Node package: ${pkg.name || 'untitled'}${pkg.version ? ' v' + pkg.version : ''}${
    pkg.description ? ` — ${pkg.description}` : ''
  }. deps=${deps} devDeps=${devDeps}`;
};

const summarizeComposerJson = (root) => {
  const filePath = path.join(root, 'composer.json');
  if (!fs.existsSync(filePath)) return null;
  const pkg = readJson(filePath);
  if (!pkg) return null;
  const requireCount = Object.keys(pkg.require || {}).length;
  return `Composer package: ${pkg.name || 'unnamed'}${pkg.description ? ` — ${pkg.description}` : ''}. requires=${requireCount}`;
};

const summarizeReadme = (root) => {
  for (const candidate of README_CANDIDATES) {
    const filePath = path.join(root, candidate);
    if (!fs.existsSync(filePath)) {
      continue;
    }
    try {
      const contents = fs.readFileSync(filePath, 'utf8').trim();
      if (!contents) continue;
      const snippet = contents.slice(0, 800);
      return `README excerpt:\n${snippet}`;
    } catch (error) {
      continue;
    }
  }
  return null;
};

const summarizeTopLevel = (root) => {
  try {
    const entries = fs.readdirSync(root, { withFileTypes: true });
    const dirs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
    const dirSample = dirs.slice(0, 5).join(', ');
    const fileSample = files.slice(0, 5).join(', ');
    const summaryParts = [];
    summaryParts.push(`directories=${dirs.length}${dirSample ? ` (sample: ${dirSample})` : ''}`);
    summaryParts.push(`files=${files.length}${fileSample ? ` (sample: ${fileSample})` : ''}`);
    return `Top-level entries: ${summaryParts.join(' | ')}`;
  } catch (error) {
    return null;
  }
};

const buildWorkspaceContext = (root = WORKSPACE_ROOT) => {
  const sections = [];
  const workspaceLabel = `${path.basename(root) || 'workspace'} (${root})`;
  sections.push(`Workspace: ${workspaceLabel}`);

  const packageSummary = summarizePackageJson(root);
  if (packageSummary) {
    sections.push(packageSummary);
  }

  const composerSummary = summarizeComposerJson(root);
  if (composerSummary) {
    sections.push(composerSummary);
  }

  const topLevel = summarizeTopLevel(root);
  if (topLevel) {
    sections.push(topLevel);
  }

  const readme = summarizeReadme(root);
  if (readme) {
    sections.push(readme);
  }

  const autoContext = sections.join('\n\n').trim();
  return autoContext;
};

module.exports = {
  buildWorkspaceContext,
};
