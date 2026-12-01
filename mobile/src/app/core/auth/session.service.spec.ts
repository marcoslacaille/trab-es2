import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NavController } from '@ionic/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiConfigService } from '../config/api-config.service';
import type { LoginResposta } from '../types/dominio.types';

import { SessionService } from './session.service';

describe('SessionService', () => {
	let session: SessionService;
	let apiConfig: ApiConfigService;
	const navigateByUrl = vi.fn().mockResolvedValue(true);
	const navigateRoot = vi.fn().mockResolvedValue(true);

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
		navigateRoot.mockClear();

		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: Router, useValue: { navigateByUrl } },
				{ provide: NavController, useValue: { navigateRoot } },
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
		expect(session.origemToken()).toBe(apiConfig.origemApi());
		expect(session.rotaInicialDoPerfil('CHEFE_SECAO')).toBe('/chefe/tabs/eleicoes');
		expect(session.rotaInicialDoPerfil('ELEITOR')).toBe('/eleitor/tabs/eleicoes');
		expect(session.rotaInicialDoPerfil('CANDIDATO')).toBe('/candidato/tabs/candidaturas');
	});

	it('encerra sessão automaticamente ao atingir expira_em usando navigateRoot', () => {
		const limparUrna = vi.fn();
		session.aoLimparSessao(limparUrna);

		session.iniciarSessao(respostaLogin(5_000));
		expect(session.estaAutenticado()).toBe(true);

		vi.advanceTimersByTime(5_100);

		expect(session.estaAutenticado()).toBe(false);
		expect(session.obterToken()).toBeNull();
		expect(limparUrna).toHaveBeenCalledTimes(1);
		expect(navigateRoot).toHaveBeenCalledWith('/login', { animated: false });
	});

	it('reavalia expiração pelo relógio atual mesmo antes do timer disparar', () => {
		const base = new Date('2026-12-01T12:00:00Z');
		vi.setSystemTime(base);
		session.iniciarSessao(respostaLogin(60_000));
		expect(session.estaAutenticado()).toBe(true);

		// Avança o relógio sem disparar o setTimeout (simulando suspensão do dispositivo).
		vi.setSystemTime(new Date(base.getTime() + 61_000));
		expect(session.estaAutenticado()).toBe(false);
		expect(session.obterToken()).toBeNull();
	});

	it('limpa sessão ativa e redireciona ao login quando o usuário troca o servidor', async () => {
		session.iniciarSessao(respostaLogin(60_000));
		expect(session.estaAutenticado()).toBe(true);

		await apiConfig.salvarUrl('http://10.0.0.99:8000');

		expect(session.estaAutenticado()).toBe(false);
		expect(session.obterToken()).toBeNull();
		expect(session.origemToken()).toBeNull();
		expect(session.consumirAvisoSessao()).toContain('Servidor alterado');
		expect(navigateRoot).toHaveBeenCalledWith('/login', { animated: false });
	});

	it('não redireciona nem gera aviso ao trocar servidor sem sessão ativa', async () => {
		await apiConfig.salvarUrl('http://10.0.0.100:8000');

		expect(session.consumirAvisoSessao()).toBeNull();
		expect(navigateRoot).not.toHaveBeenCalled();
	});
});
