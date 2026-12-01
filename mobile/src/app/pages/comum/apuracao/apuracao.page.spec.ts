import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ModalController, NavController } from '@ionic/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../../../core/auth/session.service';
import type { ApuracaoResposta, EleicaoResposta } from '../../../core/types/dominio.types';

import { ApuracaoPage } from './apuracao.page';

describe('ApuracaoPage', () => {
	let httpMock: HttpTestingController;
	let session: SessionService;
	let page: ApuracaoPage;
	let queryParamsAtuais: Record<string, string> = {};

	const eleicoesMock: EleicaoResposta[] = [
		{
			id: 1,
			descricao: 'Eleição Aberta',
			data: '2026-12-01',
			turno: 1,
			horario_abertura: '08:00:00',
			horario_encerramento: '17:00:00',
			status: 'ABERTA',
			aberta_em: '2026-12-01T08:00:00Z',
			encerrada_em: null,
			links: [],
		},
		{
			id: 2,
			descricao: 'Eleição 2º Turno',
			data: '2026-12-02',
			turno: 2,
			horario_abertura: '08:00:00',
			horario_encerramento: '17:00:00',
			status: 'ENCERRADA',
			aberta_em: '2026-12-01T08:00:00Z',
			encerrada_em: '2026-12-01T17:00:00Z',
			links: [],
		},
	];

	const criarApuracao = (
		eleicaoId: number,
		tipo: 'PARCIAL' | 'FINAL',
		votantes: number,
	): ApuracaoResposta => ({
		eleicao_id: eleicaoId,
		status_eleicao: tipo === 'PARCIAL' ? 'ABERTA' : 'ENCERRADA',
		tipo,
		gerado_em: '2026-12-01T12:00:00Z',
		comparecimento: {
			eleitores_aptos: 10,
			votantes,
			abstencao: 10 - votantes,
		},
		cargos: [
			{
				cargo: 'PRESIDENTE',
				situacao: 'DEFINIDO',
				criterio: 'MAIORIA_VOTOS',
				total_votos: votantes,
				votos_validos: votantes,
				brancos: 0,
				nulos: 0,
				mais_votado: null,
				candidatos: [],
			},
		],
	});

	beforeEach(() => {
		vi.useFakeTimers();
		queryParamsAtuais = {};
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				provideHttpClient(),
				provideHttpClientTesting(),
				{
					provide: ActivatedRoute,
					useValue: {
						get snapshot() {
							return { queryParamMap: convertToParamMap(queryParamsAtuais) };
						},
					},
				},
				{ provide: ModalController, useValue: { create: vi.fn() } },
				{ provide: NavController, useValue: { navigateRoot: vi.fn().mockResolvedValue(true) } },
			],
		});

		httpMock = TestBed.inject(HttpTestingController);
		session = TestBed.inject(SessionService);
		session.iniciarSessao(
			{
				access_token: 'jwt-chefe',
				token_type: 'bearer',
				expira_em: new Date(Date.now() + 3_600_000).toISOString(),
				usuario: { id: 1, nome: 'Chefe', perfil: 'CHEFE_SECAO' },
			},
			'http://127.0.0.1:8000',
		);

		const fixture = TestBed.createComponent(ApuracaoPage);
		page = fixture.componentInstance;
	});

	afterEach(() => {
		page.ngOnDestroy();
		session.encerrarSessao(undefined, false);
		httpMock.verify();
		vi.useRealTimers();
	});

	it('não dispara consultas simultâneas de polling quando uma consulta silenciosa demora mais de 10 s', () => {
		page.ionViewDidEnter();
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes').flush(eleicoesMock);
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/apuracao/eleicoes/1/parcial')
			.flush(criarApuracao(1, 'PARCIAL', 1));

		// Primeiro tick de 10 s dispara consulta silenciosa.
		vi.advanceTimersByTime(10_000);
		const reqTick1 = httpMock.expectOne('http://127.0.0.1:8000/api/v1/apuracao/eleicoes/1/parcial');

		// Mais 10 s com a consulta ainda em aberto: não pode abrir segunda requisição simultânea.
		vi.advanceTimersByTime(10_000);
		httpMock.expectNone('http://127.0.0.1:8000/api/v1/apuracao/eleicoes/1/parcial');

		reqTick1.flush(criarApuracao(1, 'PARCIAL', 2));
		expect(page.apuracao()?.comparecimento.votantes).toBe(2);
	});

	it('cancela requisição anterior ao trocar de eleição para evitar sobrescrita fora de ordem', () => {
		page.ionViewDidEnter();
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes').flush(eleicoesMock);
		const reqEleicao1 = httpMock.expectOne('http://127.0.0.1:8000/api/v1/apuracao/eleicoes/1/parcial');

		page.aoTrocarEleicao(2);
		expect(reqEleicao1.cancelled).toBe(true);

		const reqEleicao2 = httpMock.expectOne('http://127.0.0.1:8000/api/v1/apuracao/eleicoes/2/resultado');
		reqEleicao2.flush(criarApuracao(2, 'FINAL', 5));

		expect(page.apuracao()?.eleicao_id).toBe(2);
		expect(page.apuracao()?.tipo).toBe('FINAL');
	});

	it('limpa o filtro de cargo anterior quando a página é aberta sem parâmetro cargo na URL', () => {
		queryParamsAtuais = { eleicaoId: '1', tipo: 'PARCIAL', cargo: 'SENADOR' };
		page.ionViewDidEnter();
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes').flush(eleicoesMock);
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/apuracao/eleicoes/1/parcial?cargo=SENADOR')
			.flush(criarApuracao(1, 'PARCIAL', 1));
		expect(page.cargoFiltro()).toBe('SENADOR');

		// Reentra por link sem ?cargo=.
		queryParamsAtuais = { eleicaoId: '2', tipo: 'FINAL' };
		page.ionViewDidEnter();
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes').flush(eleicoesMock);
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/apuracao/eleicoes/2/resultado')
			.flush(criarApuracao(2, 'FINAL', 4));

		expect(page.cargoFiltro()).toBeNull();
	});

	it('não sobrescreve escolha manual de cargo feita enquanto a lista de eleições ainda carrega', () => {
		queryParamsAtuais = { eleicaoId: '1', tipo: 'PARCIAL' };
		page.ionViewDidEnter();
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes').flush(eleicoesMock);
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/apuracao/eleicoes/1/parcial')
			.flush(criarApuracao(1, 'PARCIAL', 1));

		// Reentra na aba e, antes da nova listagem voltar, escolhe o cargo PRESIDENTE manualmente.
		page.ionViewDidEnter();
		const reqListar = httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes');

		page.selecionarCargo('PRESIDENTE');
		const reqCargo = httpMock.expectOne(
			'http://127.0.0.1:8000/api/v1/apuracao/eleicoes/1/parcial?cargo=PRESIDENTE',
		);

		// A resposta atrasada de listar() não deve desfazer o filtro escolhido nem cancelar reqCargo.
		reqListar.flush(eleicoesMock);
		expect(page.cargoFiltro()).toBe('PRESIDENTE');
		expect(reqCargo.cancelled).toBe(false);

		reqCargo.flush(criarApuracao(1, 'PARCIAL', 3));
		expect(page.apuracao()?.comparecimento.votantes).toBe(3);
	});
});
