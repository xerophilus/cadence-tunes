/**
 * Jest config scoped to the pure, dependency-free logic (alignment + tempo).
 *
 * These modules import no React Native / native code, so they run under plain
 * ts-jest in Node with no Expo preset — which keeps the "heart of Phase 0"
 * (timestamp alignment) fast to verify in CI and on the web. UI/native wiring is
 * validated by building the dev client, not by Jest.
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src/alignment', '<rootDir>/src/tempo'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.test.json' }],
  },
};
