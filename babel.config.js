module.exports = function babelConfig(api) {
  api.cache(true)

  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Drizzle's generated migrations bundle imports .sql files. Without this
      // Babel tries to parse the SQL as JavaScript and the app fails to start
      // with "Missing semicolon". Pairs with the sourceExts entry in
      // metro.config.js.
      ['inline-import', { extensions: ['.sql'] }],
    ],
  }
}
