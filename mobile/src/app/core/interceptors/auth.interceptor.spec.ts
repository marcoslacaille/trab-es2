import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NavController } from '@ionic/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../auth/session.service';
import { ApiConfigService, SEM_AUTH } from '../config/api-config.service';

import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
	let http: HttpClient;
	let httpMock: HttpTestingController;
	let session: SessionService;
	let apiConfig: ApiConfigService;

	beforeEach(async () => {
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([authInterceptor])),
				provideHttpClientTesting(),
				{ provide: Router, useValue: { navigateByUrl: vi.fn().mockResolvedValue(true) } },
				{ provide: NavController, useValue: { navigateRoot: vi.fn().mockResolvedValue(true) } },
			],
		});

		http = TestBed.inject(HttpClient);
		httpMock = TestBed.inject(HttpTestingController);
		apiConfig = TestBed.inject(ApiConfigService);
		session = TestBed.inject(SessionService);

		await apiConfig.salvarUrl('http://127.0.0.1:8000');
		session.iniciarSessao(
			{
				access_token: 'token-secreto',
				token_type: 'bearer',
				expira_em: new Date(Date.now() + 60_000).toISOString(),
				usuario: { id: 1, nome: 'Chefe', perfil: 'CHEFE_SECAO' },
			},
			'http://127.0.0.1:8000',
		);
	});

	afterEach(() => {
		session.encerrarSessao(undefined, false);
		httpMock.verify();
	});

	it('anexa Authorization Bearer para requisições da origem configurada que emitiu a sessão', () => {
		http.get('http://127.0.0.1:8000/api/v1/eleicoes').subscribe();

		const req = httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes');
		expect(req.request.headers.get('Authorization')).toBe('Bearer token-secreto');
		req.flush([]);
	});

	it('não envia Authorization quando o contexto SEM_AUTH está ativo', () => {
		const context = new HttpContext().set(SEM_AUTH, true);
		http.get('http://127.0.0.1:8000/health', { context }).subscribe();

		const req = httpMock.expectOne('http://127.0.0.1:8000/health');
		expect(req.request.headers.has('Authorization')).toBe(false);
		req.flush({ status: 'ok' });
	});

	it('não vaza token para URLs de outra origem', () => {
		http.get('https://outro-host.exemplo.com/health').subscribe();

		const req = httpMock.expectOne('https://outro-host.exemplo.com/health');
		expect(req.request.headers.has('Authorization')).toBe(false);
		req.flush({ status: 'ok' });
	});

	it('não envia Bearer quando a origem emissora da sessão diverge da origem configurada', () => {
		session.iniciarSessao(
			{
				access_token: 'token-outra-api',
				token_type: 'bearer',
				expira_em: new Date(Date.now() + 60_000).toISOString(),
				usuario: { id: 1, nome: 'Chefe', perfil: 'CHEFE_SECAO' },
			},
			'http://10.0.0.50:8000',
		);

		http.get('http://127.0.0.1:8000/api/v1/eleicoes').subscribe();

		const req = httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes');
		expect(req.request.headers.has('Authorization')).toBe(false);
		req.flush([]);
	});
});
