import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiConfigService, SEM_AUTH, extrairOrigemUrl, normalizarUrlApi } from './api-config.service';

const { preferencesSetMock, preferencesGetMock } = vi.hoisted(() => ({
	preferencesSetMock: vi.fn<(...args: unknown[]) => Promise<void>>().mockResolvedValue(undefined),
	preferencesGetMock: vi.fn().mockResolvedValue({ value: null }),
}));

vi.mock('@capacitor/preferences', () => ({
	Preferences: {
		set: (...args: unknown[]) => preferencesSetMock(...args),
		get: (...args: unknown[]) => preferencesGetMock(...args),
	},
}));

describe('ApiConfigService', () => {
	let service: ApiConfigService;
	let httpMock: HttpTestingController;

	beforeEach(() => {
		preferencesSetMock.mockReset().mockResolvedValue(undefined);
		preferencesGetMock.mockReset().mockResolvedValue({ value: null });
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()],
		});
		service = TestBed.inject(ApiConfigService);
		httpMock = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpMock.verify();
	});

	it('normaliza URL removendo barras finais e sufixo /api/v1', () => {
		expect(normalizarUrlApi('http://192.168.0.10:8000/')).toBe('http://192.168.0.10:8000');
		expect(normalizarUrlApi('http://192.168.0.10:8000/api/v1/')).toBe('http://192.168.0.10:8000');
		expect(normalizarUrlApi('https://eleicao.exemplo.com/api/v1')).toBe('https://eleicao.exemplo.com');
		expect(extrairOrigemUrl('http://192.168.0.10:8000/api/v1')).toBe('http://192.168.0.10:8000');
	});

	it('rejeita URL inválida sem protocolo http/https', () => {
		expect(normalizarUrlApi('ftp://servidor:8000')).toBeNull();
		expect(normalizarUrlApi('endereco-invalido')).toBeNull();
	});

	it('testa conexão chamando GET /health com SEM_AUTH', async () => {
		const promessa = service.testarConexao('http://10.0.0.5:8000/');

		const req = httpMock.expectOne('http://10.0.0.5:8000/health');
		expect(req.request.method).toBe('GET');
		expect(req.request.context.get(SEM_AUTH)).toBe(true);
		req.flush({ status: 'ok' });

		const resultado = await promessa;
		expect(resultado.ok).toBe(true);
		expect(resultado.urlTestada).toBe('http://10.0.0.5:8000');
	});

	it('notifica listeners apenas quando o endereço efetivamente muda e só publica após persistir', async () => {
		let resolverSet!: () => void;
		preferencesSetMock.mockImplementation(
			() =>
				new Promise<void>((resolve) => {
					resolverSet = resolve;
				}),
		);

		const ordemEventos: string[] = [];
		service.aoTrocarServidor(() => {
			ordemEventos.push(`listener:${service.apiUrl()}`);
		});

		const urlInicial = service.apiUrl();
		const promessa = service.salvarUrl('http://127.0.0.1:9000');

		// Enquanto Preferences.set aguarda, a URL pública ainda é a anterior.
		expect(service.apiUrl()).toBe(urlInicial);
		expect(ordemEventos).toEqual([]);

		resolverSet();
		await promessa;

		expect(ordemEventos).toEqual([`listener:${urlInicial}`]);
		expect(service.apiUrl()).toBe('http://127.0.0.1:9000');
		expect(service.origemApi()).toBe('http://127.0.0.1:9000');
	});

	it('mantém URL antiga intacta quando Preferences.set falha', async () => {
		preferencesSetMock.mockRejectedValue(new Error('Falha de armazenamento'));
		const callback = vi.fn();
		service.aoTrocarServidor(callback);
		const urlInicial = service.apiUrl();

		await expect(service.salvarUrl('http://10.0.0.88:8000')).rejects.toThrow('Falha de armazenamento');
		expect(service.apiUrl()).toBe(urlInicial);
		expect(callback).not.toHaveBeenCalled();
	});
});
