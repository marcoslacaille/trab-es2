import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../auth/session.service';
import type { Perfil } from '../types/dominio.types';

import { alteracoesNaoSalvasGuard } from './alteracoes-nao-salvas.guard';
import { authGuard } from './auth.guard';
import { perfilGuard } from './perfil.guard';

describe('Guards de rota e alterações não salvas', () => {
	let session: SessionService;
	let router: Router;
	const rotaVazia = {} as ActivatedRouteSnapshot;
	const estadoVazio = {} as RouterStateSnapshot;

	const autenticar = (perfil: Perfil, expiraEmMs = 60_000) => {
		session.iniciarSessao({
			access_token: 'jwt-guard',
			token_type: 'bearer',
			expira_em: new Date(Date.now() + expiraEmMs).toISOString(),
			usuario: { id: 1, nome: 'Usuário Teste', perfil },
		});
	};

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
		});
		session = TestBed.inject(SessionService);
		router = TestBed.inject(Router);
	});

	afterEach(() => {
		session.encerrarSessao(undefined, false);
		vi.restoreAllMocks();
	});

	it('authGuard redireciona para /login sem sessão e libera com sessão válida', () => {
		const semSessao = TestBed.runInInjectionContext(() => authGuard(rotaVazia, estadoVazio));
		expect(semSessao instanceof UrlTree).toBe(true);
		expect(router.serializeUrl(semSessao as UrlTree)).toBe('/login');

		autenticar('ELEITOR');
		const comSessao = TestBed.runInInjectionContext(() => authGuard(rotaVazia, estadoVazio));
		expect(comSessao).toBe(true);
	});

	it('perfilGuard permite apenas perfis autorizados e redireciona perfil divergente para sua rota inicial', () => {
		autenticar('ELEITOR');

		const guardaChefe = perfilGuard(['CHEFE_SECAO']);
		const negado = TestBed.runInInjectionContext(() => guardaChefe(rotaVazia, estadoVazio));
		expect(negado instanceof UrlTree).toBe(true);
		expect(router.serializeUrl(negado as UrlTree)).toBe('/eleitor/tabs/eleicoes');

		const guardaEleitor = perfilGuard(['ELEITOR']);
		const permitido = TestBed.runInInjectionContext(() => guardaEleitor(rotaVazia, estadoVazio));
		expect(permitido).toBe(true);
	});

	it('alteracoesNaoSalvasGuard libera sem perguntar quando a sessão já foi encerrada', () => {
		const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
		const telaSuja = { temAlteracoesNaoSalvas: () => true };

		// Sem sessão ativa: não bloqueia saída da tela protegida.
		const semSessao = TestBed.runInInjectionContext(() =>
			alteracoesNaoSalvasGuard(telaSuja, rotaVazia, estadoVazio, estadoVazio),
		);
		expect(semSessao).toBe(true);
		expect(confirmSpy).not.toHaveBeenCalled();

		// Com sessão ativa: consulta confirmação do usuário.
		autenticar('CHEFE_SECAO');
		const comSessao = TestBed.runInInjectionContext(() =>
			alteracoesNaoSalvasGuard(telaSuja, rotaVazia, estadoVazio, estadoVazio),
		);
		expect(comSessao).toBe(false);
		expect(confirmSpy).toHaveBeenCalledTimes(1);
	});
});
