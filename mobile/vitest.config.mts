import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		// Evita cache obsoleto do Vitest quando um arquivo importado pela spec muda.
		fsModuleCache: false,
	},
});
