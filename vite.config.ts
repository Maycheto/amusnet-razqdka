import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    // Слуша на 0.0.0.0, за да се отваря от Windows извън контейнера.
    host: true,
    port: 5173,
    strictPort: true,
    watch: {
      // Без polling промените от Windows не стигат до контейнера.
      usePolling: true,
      interval: 300,
    },
    hmr: {
      // Браузърът се свързва през порта на Windows, който може да е различен от 5173.
      clientPort: Number(process.env.VITE_PORT ?? 5173),
    },
  },
  preview: {
    host: true,
    port: 4173,
  },
  test: {
    environment: 'node',
    // REPORT=1 пуска само генератора на docs/solutions.md (`npm run report:solutions`).
    include: process.env.REPORT ? ['scripts/**/*.test.ts'] : ['src/**/*.test.ts'],
    // Пълният sweep отнема ~45 сек., затова е само в `npm run test:sweep` (SWEEP=1).
    exclude: process.env.SWEEP ? configDefaults.exclude : [...configDefaults.exclude, 'src/sim/sweep.test.ts'],
  },
});
