export default {
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL || 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: false,
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 10000,
    env: {
      BASE_URL: process.env.CYPRESS_BASE_URL || 'http://localhost:5173',
      API_URL: process.env.CYPRESS_API_URL || 'http://localhost:8080/api/v1',
    },
  },
};
