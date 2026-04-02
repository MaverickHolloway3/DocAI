const path = require('path');

// Load env before Expo reads config (helps web + native pick up keys reliably).
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config({ path: path.join(__dirname, '.env.local') });
// Windows: Notepad often saves as ".env.txt" — load as fallback if .env is missing.
require('dotenv').config({ path: path.join(__dirname, '.env.txt') });

const base = require('./app.json').expo;

module.exports = {
  ...base,
  extra: {
    ...(base.extra || {}),
    openAiApiKey: (process.env.EXPO_PUBLIC_OPENAI_API_KEY || '').trim(),
    openAiModel: (process.env.EXPO_PUBLIC_OPENAI_MODEL || '').trim(),
  },
};
