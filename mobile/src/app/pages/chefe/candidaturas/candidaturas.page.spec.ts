import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AlertController, ModalController, NavController, ToastController } from '@ionic/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../../../core/auth/session.service';
import type { CandidatoResposta, EleicaoResposta } from '../../../core/types/dominio.types';

import { CandidaturasPage } from './candidaturas.page';

describe('CandidaturasPage', () => {
	let httpMock: HttpTestingController;
	let session: SessionService;
	let page: CandidaturasPage;

	const eleicaoAgendada: EleicaoResposta = {
		id: 1,
		descricao: 'Eleição Agendada',
		data: '2026-12-08',
		turno: 1,
		horario_abertura: '08:00:00',
		horario_encerramento: '17:00:00',
		status: 'AGENDADA',
		aberta_em: null,
		encerrada_em: null,
		links: [],
	};

	const criarCandidato = (id: number, nome: string): CandidatoResposta => ({
		id,
		nome,
		nome_urna: nome,
		cpf: '39825979194',
		data_nascimento: '1980-01-01',
		criado_em: '2026-12-01T08:00:00Z',
	});

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				provideHttpClient(),
				provideHttpClientTesting(),
				{
					provide: ActivatedRoute,
					useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }) } },
				},
				{ provide: AlertController, useValue: { create: vi.fn() } },
				{ provide: ModalController, useValue: { create: vi.fn() } },
				{ provide: ToastController, useValue: { create: vi.fn() } },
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

		const fixture = TestBed.createComponent(CandidaturasPage);
		page = fixture.componentInstance;
	});

	afterEach(() => {
		page.ngOnDestroy();
		session.encerrarSessao(undefined, false);
		httpMock.verify();
	});

	it('pagina o seletor usando apenas a busca aplicada e preserva o candidato selecionado', () => {
		page.ionViewWillEnter();
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes/1').flush(eleicaoAgendada);
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes/1/candidaturas').flush([]);
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/candidatos?pagina=1&tamanho=20').flush({
			itens: [criarCandidato(1, 'Carlos Lima')],
			pagina: 1,
			tamanho: 20,
			total: 25,
		});
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/partidos').flush([]);

		page.abrirNovaCandidatura();
		page.aoSelecionarCandidato(1);

		// Digitar sem clicar em Buscar não pode contaminar a troca para a página 2.
		page.aoDigitarBuscaCandidato('Marina');
		page.mudarPaginaCandidatos(1);

		const reqPag2 = httpMock.expectOne('http://127.0.0.1:8000/api/v1/candidatos?pagina=2&tamanho=20');
		reqPag2.flush({
			itens: [criarCandidato(21, 'Marina Costa')],
			pagina: 2,
			tamanho: 20,
			total: 25,
		});

		// Candidato selecionado na página 1 permanece disponível nas opções do seletor.
		expect(page.candidatosOpcoes().map((c) => c.id)).toEqual([1, 21]);

		// Clicar em Buscar aplica o filtro a partir da página 1.
		page.buscarCandidatosSeletor();
		const reqBusca = httpMock.expectOne(
			'http://127.0.0.1:8000/api/v1/candidatos?nome=Marina&pagina=1&tamanho=20',
		);
		reqBusca.flush({
			itens: [criarCandidato(21, 'Marina Costa')],
			pagina: 1,
			tamanho: 20,
			total: 1,
		});
		expect(page.paginaCandidatos()).toBe(1);
		expect(page.totalCandidatos()).toBe(1);
	});
});
