import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NavController } from '@ionic/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../core/auth/session.service';
import { ApiConfigService } from '../core/config/api-config.service';

import { AuthService } from './auth.service';

describe('AuthService', () => {
	let authService: AuthService;
	let apiConfig: ApiConfigService;
	let session: SessionService;
	let httpMock: HttpTestingController;

	beforeEach(async () => {
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: Router, useValue: { navigateByUrl: vi.fn().mockResolvedValue(true) } },
				{ provide: NavController, useValue: { navigateRoot: vi.fn().mockResolvedValue(true) } },
			],
		});

		authService = TestBed.inject(AuthService);
		apiConfig = TestBed.inject(ApiConfigService);
		session = TestBed.inject(SessionService);
		httpMock = TestBed.inject(HttpTestingController);
		await apiConfig.salvarUrl('http://127.0.0.1:8000');
	});

	afterEach(() => {
		session.encerrarSessao(undefined, false);
		httpMock.verify();
	});

	it('descarta resposta de login iniciada antes de uma troca de servidor', async () => {
		let erroRecebido: unknown = null;
		authService.login('29141777638', 'Chefe@2026').subscribe({
			error: (err) => {
				erroRecebido = err;
			},
		});

		const req = httpMock.expectOne('http://127.0.0.1:8000/api/v1/auth/login');
		await apiConfig.salvarUrl('http://10.0.0.50:8000');

		req.flush({
			access_token: 'jwt-servidor-antigo',
			token_type: 'bearer',
			expira_em: new Date(Date.now() + 60_000).toISOString(),
			usuario: { id: 1, nome: 'Chefe', perfil: 'CHEFE_SECAO' },
		});

		expect(session.estaAutenticado()).toBe(false);
		expect(session.obterToken()).toBeNull();
		expect(erroRecebido).toBeInstanceOf(Error);
	});
});
