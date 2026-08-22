const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// Drizzle's generated migrations bundle imports the .sql files directly, so
// Metro has to treat them as source. Without this the app fails to start with
// "Unable to resolve module ./0000_*.sql".
config.resolver.sourceExts.push('sql')

module.exports = config
