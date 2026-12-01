import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NavController } from '@ionic/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../auth/session.service';
import { SEM_AUTH } from '../config/api-config.service';

import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
	let http: HttpClient;
	let httpMock: HttpTestingController;
	let session: SessionService;
	const navigateRoot = vi.fn().mockResolvedValue(true);

	const logar = (token = 'jwt-1') => {
		session.iniciarSessao(
			{
				access_token: token,
				token_type: 'bearer',
				expira_em: new Date(Date.now() + 60_000).toISOString(),
				usuario: { id: 1, nome: 'Ana', perfil: 'ELEITOR' },
			},
			'http://127.0.0.1:8000',
		);
	};

	beforeEach(() => {
		navigateRoot.mockClear();
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([errorInterceptor])),
				provideHttpClientTesting(),
				{ provide: Router, useValue: { navigateByUrl: vi.fn().mockResolvedValue(true) } },
				{ provide: NavController, useValue: { navigateRoot } },
			],
		});

		http = TestBed.inject(HttpClient);
		httpMock = TestBed.inject(HttpTestingController);
		session = TestBed.inject(SessionService);
	});

	afterEach(() => {
		session.encerrarSessao(undefined, false);
		httpMock.verify();
	});

	it('encerra a sessão ativa ao receber 401 em rota protegida', () => {
		logar();
		const onErro = vi.fn();
		http.get('http://127.0.0.1:8000/api/v1/eleicoes').subscribe({ error: onErro });

		const req = httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes');
		req.flush(
			{ erro: { codigo: 'TOKEN_INVALIDO', mensagem: 'Inválido' } },
			{ status: 401, statusText: 'Unauthorized' },
		);

		expect(onErro).toHaveBeenCalledTimes(1);
		expect(session.estaAutenticado()).toBe(false);
		expect(navigateRoot).toHaveBeenCalledWith('/login', { animated: false });
	});

	it('ignora 401 em /auth/login e em requisições com SEM_AUTH', () => {
		logar();

		http.post('http://127.0.0.1:8000/api/v1/auth/login', {}).subscribe({ error: () => undefined });
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/auth/login')
			.flush({}, { status: 401, statusText: 'Unauthorized' });

		const context = new HttpContext().set(SEM_AUTH, true);
		http.get('http://127.0.0.1:8000/health', { context }).subscribe({ error: () => undefined });
		httpMock
			.expectOne('http://127.0.0.1:8000/health')
			.flush({}, { status: 401, statusText: 'Unauthorized' });

		expect(session.estaAutenticado()).toBe(true);
		expect(navigateRoot).not.toHaveBeenCalled();
	});

	it('ignora 401 tardio de uma sessão anterior sem derrubar a nova sessão', () => {
		logar('jwt-antigo');
		http.get('http://127.0.0.1:8000/api/v1/eleicoes').subscribe({ error: () => undefined });
		const reqAntiga = httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes');

		// Usuário troca de sessão antes da resposta 401 antiga chegar.
		session.encerrarSessao(undefined, false);
		logar('jwt-novo');

		reqAntiga.flush({}, { status: 401, statusText: 'Unauthorized' });

		expect(session.estaAutenticado()).toBe(true);
		expect(session.obterToken()).toBe('jwt-novo');
		expect(navigateRoot).not.toHaveBeenCalled();
	});
});
