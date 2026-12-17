import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        // Toujours NODE_ENV=test, même si le .env local (chargé dans le shell) dit « development ».
        env: { NODE_ENV: 'test' },
        testTimeout: 30000,
        hookTimeout: 30000,
        teardownTimeout: 10000,
    },
});
