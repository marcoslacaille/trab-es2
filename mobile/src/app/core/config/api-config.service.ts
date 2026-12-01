import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { HealthResposta } from '../types/dominio.types';

export const SEM_AUTH = new HttpContextToken<boolean>(() => false);

export interface ArmazenamentoUrlApi {
	get(options: { key: string }): Promise<{ value: string | null }>;
	set(options: { key: string; value: string }): Promise<void>;
}

export const ARMAZENAMENTO_URL_API = new InjectionToken<ArmazenamentoUrlApi>('ARMAZENAMENTO_URL_API', {
	providedIn: 'root',
	factory: () => ({
		get: (options) => Preferences.get(options),
		set: (options) => Preferences.set(options),
	}),
});

const CHAVE_API_URL = 'eleicao_api_base_url';

export interface ResultadoTesteServidor {
	ok: boolean;
	urlTestada: string;
	latenciaMs: number;
	mensagem: string;
}

export function normalizarUrlApi(bruta: string): string | null {
	const limpa = bruta.trim().replace(/\/+$/, '');
	if (!limpa) {
		return null;
	}
	try {
		const parsed = new URL(limpa);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
			return null;
		}
		return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '').replace(/\/api\/v1$/i, '');
	} catch {
		return null;
	}
}

export function extrairOrigemUrl(url: string): string | null {
	try {
		return new URL(url).origin;
	} catch {
		return null;
	}
}

@Injectable({ providedIn: 'root' })
export class ApiConfigService {
	private readonly http = inject(HttpClient);
	private readonly armazenamento = inject(ARMAZENAMENTO_URL_API);
	private readonly urlSignal = signal<string>(environment.defaultApiUrl);
	private readonly listenersTroca = new Set<(novaUrl: string) => void>();
	private geracaoServidor = 0;

	readonly apiUrl = this.urlSignal.asReadonly();
	readonly origemApi = computed(() => extrairOrigemUrl(this.urlSignal()));

	geracaoAtual(): number {
		return this.geracaoServidor;
	}

	async carregarDoDispositivo(): Promise<void> {
		try {
			const { value } = await this.armazenamento.get({ key: CHAVE_API_URL });
			if (value) {
				const normalizada = normalizarUrlApi(value);
				if (normalizada) {
					this.urlSignal.set(normalizada);
				}
			}
		} catch {
			this.urlSignal.set(environment.defaultApiUrl);
		}
	}

	urlV1(caminho: string): string {
		const sufixo = caminho.startsWith('/') ? caminho : `/${caminho}`;
		return `${this.urlSignal()}/api/v1${sufixo}`;
	}

	aoTrocarServidor(callback: (novaUrl: string) => void): () => void {
		this.listenersTroca.add(callback);
		return () => this.listenersTroca.delete(callback);
	}

	async salvarUrl(bruta: string): Promise<string> {
		const normalizada = normalizarUrlApi(bruta);
		if (!normalizada) {
			throw new Error('Informe um endereço válido começando com http:// ou https://.');
		}
		if (normalizada === this.urlSignal()) {
			return normalizada;
		}
		// Persiste antes de publicar a nova URL para não expor o token anterior durante o await ou em caso de falha.
		await this.armazenamento.set({ key: CHAVE_API_URL, value: normalizada });
		this.geracaoServidor += 1;
		for (const listener of this.listenersTroca) {
			listener(normalizada);
		}
		this.urlSignal.set(normalizada);
		return normalizada;
	}

	async testarConexao(bruta?: string): Promise<ResultadoTesteServidor> {
		const alvo = bruta !== undefined ? normalizarUrlApi(bruta) : this.urlSignal();
		if (!alvo) {
			return {
				ok: false,
				urlTestada: bruta ?? '',
				latenciaMs: 0,
				mensagem: 'Endereço inválido. Use o formato http://IP:8000 ou https://servidor.',
			};
		}

		const inicio = performance.now();
		const contexto = new HttpContext().set(SEM_AUTH, true);
		try {
			const resposta = await firstValueFrom(
				this.http.get<HealthResposta>(`${alvo}/health`, { context: contexto }).pipe(timeout(6000)),
			);
			const latenciaMs = Math.round(performance.now() - inicio);
			if (resposta?.status === 'ok') {
				return {
					ok: true,
					urlTestada: alvo,
					latenciaMs,
					mensagem: `Servidor online e banco respondendo (${latenciaMs} ms).`,
				};
			}
			return {
				ok: false,
				urlTestada: alvo,
				latenciaMs,
				mensagem: 'O servidor respondeu, mas em formato inesperado.',
			};
		} catch {
			const latenciaMs = Math.round(performance.now() - inicio);
			return {
				ok: false,
				urlTestada: alvo,
				latenciaMs,
				mensagem:
					'Não foi possível conectar à API. Verifique o endereço, a porta 8000 e se o back-end está em execução.',
			};
		}
	}
}
