import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiConfigService } from '../config/api-config.service';
import type { LoginResposta } from '../types/dominio.types';

import { SessionService } from './session.service';

describe('SessionService', () => {
	let session: SessionService;
	let apiConfig: ApiConfigService;
	const navigateByUrl = vi.fn().mockResolvedValue(true);

	const respostaLogin = (expiraEmMs: number): LoginResposta => ({
		access_token: 'jwt-token-teste',
		token_type: 'bearer',
		expira_em: new Date(Date.now() + expiraEmMs).toISOString(),
		usuario: {
			id: 1,
			nome: 'Ana Beatriz Souza',
			perfil: 'ELEITOR',
		},
	});

	beforeEach(() => {
		vi.useFakeTimers();
		navigateByUrl.mockClear();

		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: Router, useValue: { navigateByUrl } },
			],
		});

		apiConfig = TestBed.inject(ApiConfigService);
		session = TestBed.inject(SessionService);
	});

	afterEach(() => {
		session.encerrarSessao(undefined, false);
		vi.useRealTimers();
	});

	it('inicia sessão em memória e devolve rota inicial conforme o perfil', () => {
		session.iniciarSessao(respostaLogin(60_000));

		expect(session.estaAutenticado()).toBe(true);
		expect(session.obterToken()).toBe('jwt-token-teste');
		expect(session.rotaInicialDoPerfil('CHEFE_SECAO')).toBe('/chefe/tabs/eleicoes');
		expect(session.rotaInicialDoPerfil('ELEITOR')).toBe('/eleitor/tabs/eleicoes');
		expect(session.rotaInicialDoPerfil('CANDIDATO')).toBe('/candidato/tabs/candidaturas');
	});

	it('encerra sessão automaticamente ao atingir expira_em e avisa listeners de limpeza', () => {
		const limparUrna = vi.fn();
		session.aoLimparSessao(limparUrna);

		session.iniciarSessao(respostaLogin(5_000));
		expect(session.estaAutenticado()).toBe(true);

		vi.advanceTimersByTime(5_100);

		expect(session.estaAutenticado()).toBe(false);
		expect(session.obterToken()).toBeNull();
		expect(limparUrna).toHaveBeenCalledTimes(1);
		expect(navigateByUrl).toHaveBeenCalledWith('/login', { replaceUrl: true });
	});

	it('limpa sessão ativa quando o usuário troca o servidor da API', async () => {
		session.iniciarSessao(respostaLogin(60_000));
		expect(session.estaAutenticado()).toBe(true);

		await apiConfig.salvarUrl('http://10.0.0.99:8000');

		expect(session.estaAutenticado()).toBe(false);
		expect(session.obterToken()).toBeNull();
		expect(session.consumirAvisoSessao()).toContain('Servidor alterado');
	});
});
