import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
	appId: 'br.unirio.es2.eleicaoeletronica',
	appName: 'Eleição Eletrônica',
	webDir: 'www',
	server: {
		androidScheme: 'http',
		cleartext: true,
	},
	plugins: {
		SystemBars: {
			insetsHandling: 'native',
			style: 'LIGHT',
		},
	},
};

export default config;
