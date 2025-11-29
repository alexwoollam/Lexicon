const {
  createConfigTemplate,
  resolveConfigPath,
  writeConfig,
} = require('../config');
const logger = require('../utils/logger');

async function runInit(flags = {}) {
  const configPath = resolveConfigPath(flags.config);
  const template = createConfigTemplate();

  try {
    if (flags.print) {
      logger.raw(JSON.stringify(template, null, 2));
      return;
    }

    const overwrite = Boolean(flags.force);
    writeConfig(configPath, template, { force: overwrite });
    logger.success(`Created config at ${configPath}`);
    logger.info('Update apiBaseUrl/apiKey/defaultModel before running lexicon ask.');
  } catch (error) {
    if (error.code === 'EEXIST' || /already exists/.test(error.message)) {
      logger.warn(error.message);
      logger.info('Pass --force to overwrite or --print to show template.');
      return;
    }
    logger.error(error.message);
    throw error;
  }
}

module.exports = runInit;
