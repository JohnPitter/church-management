const CracoAlias = require('craco-alias');

module.exports = {
  plugins: [
    {
      plugin: CracoAlias,
      options: {
        source: 'tsconfig',
        baseUrl: './src',
        tsConfigPath: './tsconfig.json'
      }
    }
  ],
  webpack: {
    configure(config) {
      const scope = config.resolve.plugins.find(plugin => plugin.constructor.name === 'ModuleScopePlugin');
      scope?.allowedFiles.add(require.resolve('./functions/src/bibleBooks.json'));
      return config;
    }
  },
  jest: {
    configure: {
      globalSetup: '<rootDir>/jest.global-setup.js'
    }
  }
};
