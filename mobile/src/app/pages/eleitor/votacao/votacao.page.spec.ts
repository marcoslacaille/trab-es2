import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ModalController, NavController } from '@ionic/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../../../core/auth/session.service';
import type {
	CedulaResposta,
	EleicaoResposta,
	ParticipacaoResposta,
	PreviaVotoResposta,
} from '../../../core/types/dominio.types';

import { VotacaoPage } from './votacao.page';

describe('VotacaoPage', () => {
	let httpMock: HttpTestingController;
	let session: SessionService;
	let page: VotacaoPage;

	const eleicaoAberta: EleicaoResposta = {
		id: 1,
		descricao: 'Eleição Geral 2026',
		data: '2026-12-01',
		turno: 1,
		horario_abertura: '08:00:00',
		horario_encerramento: '17:00:00',
		status: 'ABERTA',
		aberta_em: '2026-12-01T08:00:00Z',
		encerrada_em: null,
		links: [],
	};

	const cedulaMock: CedulaResposta = {
		eleicao_id: 1,
		cargos: [
			{
				cargo: 'PRESIDENTE',
				digitos: 2,
				ja_votou: false,
				candidatos: [{ numero: '10', nome_urna: 'Carlos Lima', partido_sigla: 'PINO' }],
			},
		],
	};

	const participacaoMock = (jaVotou: boolean): ParticipacaoResposta => ({
		eleicao_id: 1,
		cargos: [{ cargo: 'PRESIDENTE', ja_votou: jaVotou }],
	});

	const previaMock = (expiraEmMs: number): PreviaVotoResposta => ({
		cargo: 'PRESIDENTE',
		tipo_voto: 'NOMINAL',
		candidato: { numero: '10', nome_urna: 'Carlos Lima', partido_sigla: 'PINO' },
		token_cedula: 'token-secreto-ram',
		expira_em: new Date(Date.now() + expiraEmMs).toISOString(),
		mensagem: 'Confira sua escolha.',
		links: [],
	});

	const carregarCenaInicial = () => {
		page.ionViewDidEnter();
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes').flush([eleicaoAberta]);
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/cedula').flush(cedulaMock);
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/participacao')
			.flush(participacaoMock(false));
	};

	beforeEach(() => {
		vi.useFakeTimers();
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				provideHttpClient(),
				provideHttpClientTesting(),
				{
					provide: ActivatedRoute,
					useValue: { snapshot: { queryParamMap: convertToParamMap({}) } },
				},
				{ provide: ModalController, useValue: { create: vi.fn() } },
				{ provide: NavController, useValue: { navigateRoot: vi.fn().mockResolvedValue(true) } },
			],
		});

		httpMock = TestBed.inject(HttpTestingController);
		session = TestBed.inject(SessionService);
		session.iniciarSessao(
			{
				access_token: 'jwt-eleitor',
				token_type: 'bearer',
				expira_em: new Date(Date.now() + 3_600_000).toISOString(),
				usuario: { id: 2, nome: 'Ana', perfil: 'ELEITOR' },
			},
			'http://127.0.0.1:8000',
		);

		const fixture = TestBed.createComponent(VotacaoPage);
		page = fixture.componentInstance;
	});

	afterEach(() => {
		page.ngOnDestroy();
		session.encerrarSessao(undefined, false);
		httpMock.verify();
		vi.useRealTimers();
	});

	it('cancela e descarta resposta tardia do registro ao sair da aba ou encerrar sessão', () => {
		carregarCenaInicial();
		page.selecionarCargo(cedulaMock.cargos[0]);
		page.registrarEscolhaNumero('10');

		const reqRegistro = httpMock.expectOne(
			'http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/votos/registro',
		);
		page.ionViewWillLeave();

		expect(reqRegistro.cancelled).toBe(true);
		expect(page.previaAtual()).toBeNull();
		expect(page.cargoAtivo()).toBeNull();
	});

	it('limpa comprovante, cédula, participação e prévia ao encerrar sessão', () => {
		carregarCenaInicial();
		page.selecionarCargo(cedulaMock.cargos[0]);
		page.registrarEscolhaNumero('10');
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/votos/registro')
			.flush(previaMock(300_000));

		expect(page.previaAtual()?.token_cedula).toBe('token-secreto-ram');
		expect(page.cedula()).not.toBeNull();

		session.encerrarSessao('Logout', false);

		expect(page.previaAtual()).toBeNull();
		expect(page.cedula()).toBeNull();
		expect(page.participacao()).toBeNull();
		expect(page.comprovante()).toBeNull();
		expect(page.eleicaoSelecionadaId()).toBeNull();
	});

	it('mantém botão bloqueado durante reconciliação de rede e preserva aviso após recarregar cédula', () => {
		carregarCenaInicial();
		page.selecionarCargo(cedulaMock.cargos[0]);
		page.registrarEscolhaNumero('10');
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/votos/registro')
			.flush(previaMock(300_000));

		page.confirmarVoto();
		expect(page.processandoVoto()).toBe(true);

		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/votos/confirmacao')
			.error(new ProgressEvent('error'));

		// Enquanto a consulta de participação roda, o botão continua travado.
		expect(page.processandoVoto()).toBe(true);

		const reqPart = httpMock.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/participacao');
		reqPart.flush(participacaoMock(true));

		expect(page.processandoVoto()).toBe(false);
		expect(page.previaAtual()).toBeNull();
		expect(page.avisoReconciliacao()).toContain('já consta como votado');

		// Recarregar a cédula não apaga o aviso de reconciliação.
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/cedula').flush(cedulaMock);
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/participacao')
			.flush(participacaoMock(true));

		expect(page.avisoReconciliacao()).toContain('já consta como votado');
	});

	it('preserva erro VOTO_JA_REGISTRADO na confirmação mesmo após recarregar a cédula', () => {
		carregarCenaInicial();
		page.selecionarCargo(cedulaMock.cargos[0]);
		page.registrarEscolhaNumero('10');
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/votos/registro')
			.flush(previaMock(300_000));

		page.confirmarVoto();
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/votos/confirmacao').flush(
			{
				erro: {
					codigo: 'VOTO_JA_REGISTRADO',
					mensagem: 'Você já votou neste cargo.',
					detalhes: {},
				},
			},
			{ status: 409, statusText: 'Conflict' },
		);

		httpMock.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/cedula').flush(cedulaMock);
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/participacao')
			.flush(participacaoMock(true));

		expect(page.erroVoto()?.codigo).toBe('VOTO_JA_REGISTRADO');
	});

	it('permite enviar confirmação mesmo se o relógio local estiver adiantado em relação a expira_em', () => {
		carregarCenaInicial();
		page.selecionarCargo(cedulaMock.cargos[0]);
		page.registrarEscolhaNumero('10');
		// Simula aparelho 10 segundos adiantado em relação ao servidor.
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/votos/registro')
			.flush(previaMock(-10_000));

		expect(page.prazoEstimadoEncerrado()).toBe(true);
		expect(page.previaAtual()).not.toBeNull();

		page.confirmarVoto();
		const reqConfirm = httpMock.expectOne(
			'http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/votos/confirmacao',
		);
		reqConfirm.flush({
			eleicao_id: 1,
			cargo: 'PRESIDENTE',
			mensagem: 'Voto confirmado.',
		});
		httpMock.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/cedula').flush(cedulaMock);
		httpMock
			.expectOne('http://127.0.0.1:8000/api/v1/votacao/eleicoes/1/participacao')
			.flush(participacaoMock(true));

		expect(page.comprovante()?.mensagem).toBe('Voto confirmado.');
	});

	it('limpa o comprovante ao sair da aba e não exibe recibo de outra eleição', () => {
		carregarCenaInicial();
		page.comprovante.set({
			eleicao_id: 1,
			cargo: 'PRESIDENTE',
			mensagem: 'Voto confirmado.',
			links: [],
		});
		expect(page.comprovanteDaEleicaoAtual()?.eleicao_id).toBe(1);

		page.ionViewWillLeave();
		expect(page.comprovante()).toBeNull();
		expect(page.comprovanteDaEleicaoAtual()).toBeNull();

		// Mesmo que exista um comprovante de outra eleição, o computed bloqueia a exibição.
		page.eleicaoSelecionadaId.set(2);
		page.comprovante.set({
			eleicao_id: 1,
			cargo: 'PRESIDENTE',
			mensagem: 'Voto confirmado.',
			links: [],
		});
		expect(page.comprovanteDaEleicaoAtual()).toBeNull();
	});
});
