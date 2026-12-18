// Metro (the app's bundler) with the examiner's pronunciation rules shared with the website:
// frontend/src/js/pronunciation.js and its lexicon backend/ai_service/pronunciation.json live outside this folder.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [
  path.resolve(__dirname, '../../frontend/src/js'),
  path.resolve(__dirname, '../../backend/ai_service'),
];

module.exports = config;
