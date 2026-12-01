import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TEMPO_LIMITE_MS, timeoutInterceptor } from './timeout.interceptor';

describe('timeoutInterceptor', () => {
	let http: HttpClient;
	let httpMock: HttpTestingController;

	beforeEach(() => {
		vi.useFakeTimers();
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([timeoutInterceptor])),
				provideHttpClientTesting(),
			],
		});
		http = TestBed.inject(HttpClient);
		httpMock = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpMock.verify();
		vi.useRealTimers();
	});

	it('encerra requisição pendente com TimeoutError após o tempo limite padrão', () => {
		let erroRecebido: unknown = null;
		http.get('http://127.0.0.1:8000/api/v1/eleicoes').subscribe({
			error: (err) => {
				erroRecebido = err;
			},
		});

		const req = httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes');
		vi.advanceTimersByTime(20_001);

		expect(req.cancelled).toBe(true);
		expect(erroRecebido).toBeInstanceOf(Error);
		expect((erroRecebido as Error).name).toBe('TimeoutError');
	});

	it('respeita tempo limite customizado pelo contexto TEMPO_LIMITE_MS', () => {
		let erroRecebido: unknown = null;
		const context = new HttpContext().set(TEMPO_LIMITE_MS, 3000);
		http.get('http://127.0.0.1:8000/health', { context }).subscribe({
			error: (err) => {
				erroRecebido = err;
			},
		});

		const req = httpMock.expectOne('http://127.0.0.1:8000/health');
		vi.advanceTimersByTime(3001);

		expect(req.cancelled).toBe(true);
		expect((erroRecebido as Error).name).toBe('TimeoutError');
	});
});
