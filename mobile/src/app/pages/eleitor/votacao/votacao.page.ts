import type { OnDestroy } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type { ViewDidEnter, ViewWillLeave } from '@ionic/angular';
import {
	IonButton,
	IonContent,
	IonIcon,
	IonItem,
	IonRefresher,
	IonRefresherContent,
	IonSelect,
	IonSelectOption,
	IonSpinner,
	ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
	alertCircleOutline,
	arrowBackOutline,
	checkmarkCircleOutline,
	checkboxOutline,
	refreshOutline,
	shieldCheckmarkOutline,
	timeOutline,
	trophyOutline,
} from 'ionicons/icons';
import { finalize, timeout } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import type { ErroApi } from '../../../core/errors/error-mapper.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import type {
	Cargo,
	CargoNaCedula,
	CedulaResposta,
	ComprovanteVotoResposta,
	EleicaoResposta,
	ParticipacaoResposta,
	PedidoRegistroVoto,
	PreviaVotoResposta,
} from '../../../core/types/dominio.types';
import { ROTULO_CARGO, ROTULO_STATUS_ELEICAO } from '../../../core/types/dominio.types';
import { EleicaoService } from '../../../services/eleicao.service';
import { VotacaoService } from '../../../services/votacao.service';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';
import type { TipoEstadoTela } from '../../../shared/components/estado-tela/estado-tela.component';
import { EstadoTelaComponent } from '../../../shared/components/estado-tela/estado-tela.component';
import { ModalServidorComponent } from '../../../shared/components/modal-servidor/modal-servidor.component';
import { TecladoUrnaComponent } from '../../../shared/components/teclado-urna/teclado-urna.component';

@Component({
	selector: 'app-votacao-page',
	templateUrl: './votacao.page.html',
	styleUrls: ['./votacao.page.scss'],
	imports: [
		CabecalhoSessaoComponent,
		EstadoTelaComponent,
		IonButton,
		IonContent,
		IonIcon,
		IonItem,
		IonRefresher,
		IonRefresherContent,
		IonSelect,
		IonSelectOption,
		IonSpinner,
		TecladoUrnaComponent,
	],
})
export class VotacaoPage implements ViewDidEnter, ViewWillLeave, OnDestroy {
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly session = inject(SessionService);
	private readonly eleicaoService = inject(EleicaoService);
	private readonly votacaoService = inject(VotacaoService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly modalCtrl = inject(ModalController);

	readonly rotuloCargo = ROTULO_CARGO;
	readonly rotuloStatus = ROTULO_STATUS_ELEICAO;

	readonly eleicoes = signal<EleicaoResposta[]>([]);
	readonly eleicaoSelecionadaId = signal<number | null>(null);
	readonly cedula = signal<CedulaResposta | null>(null);
	readonly participacao = signal<ParticipacaoResposta | null>(null);
	readonly cargoAtivo = signal<CargoNaCedula | null>(null);

	// Mantida exclusivamente em RAM; limpa ao sair da tela, encerrar sessão, expirar ou confirmar.
	readonly previaAtual = signal<PreviaVotoResposta | null>(null);
	readonly segundosRestantesPrevia = signal<number>(0);
	readonly comprovante = signal<ComprovanteVotoResposta | null>(null);

	readonly carregandoEleicoes = signal(false);
	readonly carregandoCedula = signal(false);
	readonly processandoVoto = signal(false);
	readonly erroEleicoes = signal<ErroApi | null>(null);
	readonly erroCedula = signal<ErroApi | null>(null);
	readonly erroVoto = signal<ErroApi | null>(null);
	readonly avisoReconciliacao = signal<string | null>(null);
	readonly podeReenviarConfirmacao = signal(false);

	private timerPrevia: ReturnType<typeof setInterval> | null = null;
	private readonly removerListenerSessao: () => void;

	readonly statusNaRespostaErro = computed<string | null>(() => {
		const status = this.erroCedula()?.detalhes['status'];
		return typeof status === 'string' ? status : null;
	});

	readonly estadoTela = computed<TipoEstadoTela>(() => {
		if (this.carregandoEleicoes() && this.eleicoes().length === 0) {
			return 'carregando';
		}
		if (this.erroEleicoes()) {
			return 'erro';
		}
		if (this.eleicoes().length === 0) {
			return 'vazio';
		}
		if (this.carregandoCedula() && !this.cedula()) {
			return 'carregando';
		}
		if (this.erroCedula()) {
			return 'erro';
		}
		if (!this.cedula()) {
			return 'vazio';
		}
		return 'pronto';
	});

	readonly erroAtivo = computed(() => this.erroEleicoes() ?? this.erroCedula());

	readonly contadorFormatado = computed(() => {
		const total = Math.max(0, this.segundosRestantesPrevia());
		const min = Math.floor(total / 60);
		const seg = total % 60;
		return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
	});

	constructor() {
		addIcons({
			alertCircleOutline,
			arrowBackOutline,
			checkmarkCircleOutline,
			checkboxOutline,
			refreshOutline,
			shieldCheckmarkOutline,
			timeOutline,
			trophyOutline,
		});
		this.removerListenerSessao = this.session.aoLimparSessao(() => {
			this.limparEstadoUrnaEmMemoria();
		});
	}

	ionViewDidEnter(): void {
		this.carregarEleicoes();
	}

	ionViewWillLeave(): void {
		this.limparEstadoUrnaEmMemoria();
	}

	ngOnDestroy(): void {
		this.limparEstadoUrnaEmMemoria();
		this.removerListenerSessao();
	}

	carregarEleicoes(eventoRefresher?: CustomEvent): void {
		this.carregandoEleicoes.set(true);
		this.erroEleicoes.set(null);

		const paramEleicao = Number(this.route.snapshot.queryParamMap.get('eleicaoId'));

		this.eleicaoService
			.listar()
			.pipe(
				finalize(() => {
					this.carregandoEleicoes.set(false);
					if (!this.eleicaoSelecionadaId()) {
						(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
					}
				}),
			)
			.subscribe({
				next: (lista) => {
					this.eleicoes.set(lista);
					if (lista.length === 0) {
						this.eleicaoSelecionadaId.set(null);
						this.cedula.set(null);
						this.participacao.set(null);
						return;
					}
					const escolhida = this.escolherEleicao(lista, paramEleicao);
					this.eleicaoSelecionadaId.set(escolhida.id);
					this.carregarCedula(eventoRefresher);
				},
				error: (err: unknown) => {
					this.erroEleicoes.set(this.errorMapper.mapear(err));
					(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
				},
			});
	}

	aoTrocarEleicao(eleicaoId: number): void {
		this.eleicaoSelecionadaId.set(Number(eleicaoId));
		this.limparEstadoUrnaEmMemoria();
		this.comprovante.set(null);
		this.carregarCedula();
	}

	carregarCedula(eventoRefresher?: CustomEvent): void {
		const eleicaoId = this.eleicaoSelecionadaId();
		if (!eleicaoId) {
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
			return;
		}

		this.carregandoCedula.set(true);
		this.erroCedula.set(null);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);

		this.votacaoService
			.obterCedula(eleicaoId)
			.pipe(
				finalize(() => {
					this.carregandoCedula.set(false);
					(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
				}),
			)
			.subscribe({
				next: (dados) => {
					this.cedula.set(dados);
					this.atualizarParticipacao(eleicaoId);
				},
				error: (err: unknown) => {
					this.cedula.set(null);
					this.participacao.set(null);
					this.cargoAtivo.set(null);
					this.limparPrevia();
					this.erroCedula.set(this.errorMapper.mapear(err));
				},
			});
	}

	selecionarCargo(cargo: CargoNaCedula): void {
		this.limparPrevia();
		this.comprovante.set(null);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
		this.cargoAtivo.set(cargo);
	}

	voltarParaListaCargos(): void {
		this.limparPrevia();
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
		this.cargoAtivo.set(null);
	}

	registrarEscolhaNumero(numero: string): void {
		const cargo = this.cargoAtivo();
		if (!cargo) {
			return;
		}
		this.enviarRegistro({
			cargo: cargo.cargo,
			modo: 'NUMERO',
			numero,
		});
	}

	registrarEscolhaBranco(): void {
		const cargo = this.cargoAtivo();
		if (!cargo) {
			return;
		}
		this.enviarRegistro({
			cargo: cargo.cargo,
			modo: 'BRANCO',
		});
	}

	corrigirPrevia(): void {
		this.limparPrevia();
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
	}

	confirmarVoto(): void {
		const eleicaoId = this.eleicaoSelecionadaId();
		const previa = this.previaAtual();
		if (!eleicaoId || !previa) {
			return;
		}

		if (Date.now() >= new Date(previa.expira_em).getTime()) {
			this.limparPrevia();
			this.erroVoto.set({
				status: 409,
				codigo: 'CEDULA_EXPIRADA',
				mensagem: 'A prévia do voto expirou (limite de 5 minutos). Registre novamente.',
				detalhes: {},
				campos: {},
				ehErroRede: false,
			});
			return;
		}

		this.processandoVoto.set(true);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
		this.podeReenviarConfirmacao.set(false);

		const cargoVotado = previa.cargo;
		const token = previa.token_cedula;

		this.votacaoService
			.confirmarVoto(eleicaoId, { token_cedula: token })
			.pipe(
				timeout(15000),
				finalize(() => this.processandoVoto.set(false)),
			)
			.subscribe({
				next: (recibo) => {
					this.limparPrevia();
					this.cargoAtivo.set(null);
					this.comprovante.set(recibo);
					this.carregarCedula();
				},
				error: (err: unknown) => {
					const mapeado = this.errorMapper.mapear(err);
					this.erroVoto.set(mapeado);

					if (mapeado.ehErroRede) {
						this.reconciliarAposFalhaRede(eleicaoId, cargoVotado);
						return;
					}

					if (
						mapeado.codigo === 'CEDULA_EXPIRADA' ||
						mapeado.codigo === 'CEDULA_INVALIDA' ||
						mapeado.codigo === 'VOTO_JA_REGISTRADO'
					) {
						this.limparPrevia();
						this.carregarCedula();
					}
				},
			});
	}

	verResultadoFinal(): void {
		const eleicaoId = this.eleicaoSelecionadaId();
		void this.router.navigate(['/eleitor/tabs/apuracao'], {
			queryParams: { eleicaoId, tipo: 'FINAL' },
		});
	}

	async abrirServidor(): Promise<void> {
		const modal = await this.modalCtrl.create({
			component: ModalServidorComponent,
		});
		await modal.present();
		const { data } = await modal.onWillDismiss<{ alterado?: boolean }>();
		if (data?.alterado) {
			this.carregarEleicoes();
		}
	}

	private enviarRegistro(pedido: PedidoRegistroVoto): void {
		const eleicaoId = this.eleicaoSelecionadaId();
		if (!eleicaoId) {
			return;
		}

		this.processandoVoto.set(true);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
		this.comprovante.set(null);

		this.votacaoService
			.registrarVoto(eleicaoId, pedido)
			.pipe(finalize(() => this.processandoVoto.set(false)))
			.subscribe({
				next: (previa) => {
					this.definirPrevia(previa);
				},
				error: (err: unknown) => {
					this.erroVoto.set(this.errorMapper.mapear(err));
				},
			});
	}

	private reconciliarAposFalhaRede(eleicaoId: number, cargo: Cargo): void {
		this.votacaoService.obterParticipacao(eleicaoId).subscribe({
			next: (part) => {
				this.participacao.set(part);
				const registroCargo = part.cargos.find((c) => c.cargo === cargo);
				if (registroCargo?.ja_votou) {
					this.limparPrevia();
					this.cargoAtivo.set(null);
					this.erroVoto.set(null);
					this.avisoReconciliacao.set(
						`Ao consultar sua participação, o cargo ${ROTULO_CARGO[cargo]} já consta como votado nesta eleição.`,
					);
					this.carregarCedula();
					return;
				}

				const previa = this.previaAtual();
				if (previa && Date.now() < new Date(previa.expira_em).getTime()) {
					this.podeReenviarConfirmacao.set(true);
					this.avisoReconciliacao.set(
						'A confirmação não chegou a ser registrada no servidor. Você pode reenviar a confirmação enquanto a prévia estiver válida.',
					);
				} else {
					this.limparPrevia();
					this.avisoReconciliacao.set(
						'A confirmação não foi concluída e o prazo da prévia expirou. Registre seu voto novamente.',
					);
				}
			},
			error: () => {
				const previa = this.previaAtual();
				if (previa && Date.now() < new Date(previa.expira_em).getTime()) {
					this.podeReenviarConfirmacao.set(true);
				}
				this.avisoReconciliacao.set(
					'Sem comunicação com a API para verificar a participação. Restabeleça a conexão e tente reenviar ou atualizar.',
				);
			},
		});
	}

	private atualizarParticipacao(eleicaoId: number): void {
		this.votacaoService.obterParticipacao(eleicaoId).subscribe({
			next: (dados) => this.participacao.set(dados),
			error: () => {
				// Participação complementar não bloqueia a cédula já carregada.
			},
		});
	}

	private definirPrevia(previa: PreviaVotoResposta): void {
		this.limparPrevia();
		this.previaAtual.set(previa);
		const atualizarContador = () => {
			const restanteMs = new Date(previa.expira_em).getTime() - Date.now();
			const restanteSeg = Math.max(0, Math.ceil(restanteMs / 1000));
			this.segundosRestantesPrevia.set(restanteSeg);
			if (restanteSeg <= 0) {
				this.limparPrevia();
				this.erroVoto.set({
					status: 409,
					codigo: 'CEDULA_EXPIRADA',
					mensagem: 'O tempo de 5 minutos para confirmar a prévia expirou. Registre novamente.',
					detalhes: {},
					campos: {},
					ehErroRede: false,
				});
			}
		};

		atualizarContador();
		this.timerPrevia = setInterval(atualizarContador, 1000);
	}

	private limparPrevia(): void {
		if (this.timerPrevia !== null) {
			clearInterval(this.timerPrevia);
			this.timerPrevia = null;
		}
		this.previaAtual.set(null);
		this.segundosRestantesPrevia.set(0);
		this.podeReenviarConfirmacao.set(false);
	}

	private limparEstadoUrnaEmMemoria(): void {
		this.limparPrevia();
		this.cargoAtivo.set(null);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
	}

	private escolherEleicao(lista: EleicaoResposta[], paramEleicao: number): EleicaoResposta {
		if (!Number.isNaN(paramEleicao) && paramEleicao > 0) {
			const encontrada = lista.find((e) => e.id === paramEleicao);
			if (encontrada) {
				return encontrada;
			}
		}
		const atualId = this.eleicaoSelecionadaId();
		if (atualId) {
			const mantida = lista.find((e) => e.id === atualId);
			if (mantida) {
				return mantida;
			}
		}
		return lista.find((e) => e.status === 'ABERTA') ?? lista[0];
	}
}
