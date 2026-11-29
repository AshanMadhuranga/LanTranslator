/* global __dirname */
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// Keep the independent server tree out of Metro's Windows file watcher.
const root = __dirname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = [new RegExp(`^${root}[/\\\\](backend|dist)[/\\\\]`)];
config.maxWorkers = 2;
module.exports = config;
