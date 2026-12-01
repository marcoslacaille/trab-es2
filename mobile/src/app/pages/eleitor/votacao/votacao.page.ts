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
import type { Subscription } from 'rxjs';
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

	// Mantida exclusivamente em RAM; limpa ao sair da tela, encerrar sessão ou confirmar.
	readonly previaAtual = signal<PreviaVotoResposta | null>(null);
	readonly segundosRestantesPrevia = signal<number>(0);
	readonly prazoEstimadoEncerrado = signal(false);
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
	private ativoNaTela = false;
	private geracaoEleicoes = 0;
	private geracaoCedula = 0;
	private geracaoVoto = 0;
	private subEleicoes: Subscription | null = null;
	private subCedula: Subscription | null = null;
	private subParticipacao: Subscription | null = null;
	private subVoto: Subscription | null = null;
	private subReconciliacao: Subscription | null = null;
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

	readonly comprovanteDaEleicaoAtual = computed<ComprovanteVotoResposta | null>(() => {
		const recibo = this.comprovante();
		if (!recibo || recibo.eleicao_id !== this.eleicaoSelecionadaId()) {
			return null;
		}
		return recibo;
	});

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
			this.limparTudoAoEncerrarSessao();
		});
	}

	ionViewDidEnter(): void {
		this.ativoNaTela = true;
		const paramEleicao = Number(this.route.snapshot.queryParamMap.get('eleicaoId'));
		const preferidaUrl = !Number.isNaN(paramEleicao) && paramEleicao > 0 ? paramEleicao : null;
		this.carregarEleicoes(undefined, preferidaUrl);
	}

	ionViewWillLeave(): void {
		this.ativoNaTela = false;
		this.cancelarRequisicoesAtivas();
		this.limparEstadoUrnaEmMemoria();
		this.comprovante.set(null);
	}

	ngOnDestroy(): void {
		this.ativoNaTela = false;
		this.cancelarRequisicoesAtivas();
		this.limparEstadoUrnaEmMemoria();
		this.removerListenerSessao();
	}

	carregarEleicoes(eventoRefresher?: CustomEvent, eleicaoPreferidaUrl: number | null = null): void {
		if (!this.session.estaAutenticado()) {
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
			return;
		}
		this.subEleicoes?.unsubscribe();
		this.geracaoEleicoes += 1;
		const geracao = this.geracaoEleicoes;

		this.carregandoEleicoes.set(true);
		this.erroEleicoes.set(null);

		this.subEleicoes = this.eleicaoService
			.listar()
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoEleicoes) {
						this.carregandoEleicoes.set(false);
					}
					if (!this.eleicaoSelecionadaId()) {
						(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
					}
				}),
			)
			.subscribe({
				next: (lista) => {
					if (geracao !== this.geracaoEleicoes || !this.session.estaAutenticado()) {
						(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
						return;
					}
					this.eleicoes.set(lista);
					if (lista.length === 0) {
						this.eleicaoSelecionadaId.set(null);
						this.cedula.set(null);
						this.participacao.set(null);
						(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
						return;
					}
					const escolhida = this.escolherEleicao(lista, eleicaoPreferidaUrl);
					const mudouEleicao = this.eleicaoSelecionadaId() !== escolhida.id;
					this.eleicaoSelecionadaId.set(escolhida.id);
					if (mudouEleicao) {
						this.cedula.set(null);
						this.participacao.set(null);
						this.comprovante.set(null);
						this.limparEstadoUrnaEmMemoria();
					}
					this.carregarCedula(eventoRefresher);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoEleicoes || !this.session.estaAutenticado()) {
						return;
					}
					this.erroEleicoes.set(this.errorMapper.mapear(err));
					(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
				},
			});
	}

	aoTrocarEleicao(eleicaoId: number): void {
		const id = Number(eleicaoId);
		if (Number.isNaN(id) || id <= 0) {
			return;
		}
		this.cancelarRequisicoesVotoECedula();
		this.eleicaoSelecionadaId.set(id);
		this.limparEstadoUrnaEmMemoria();
		this.comprovante.set(null);
		this.cedula.set(null);
		this.participacao.set(null);
		this.sincronizarUrl(id);
		this.carregarCedula();
	}

	carregarCedula(eventoRefresher?: CustomEvent, preservarFeedback = false): void {
		const eleicaoId = this.eleicaoSelecionadaId();
		if (!eleicaoId || !this.session.estaAutenticado()) {
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
			return;
		}

		this.subCedula?.unsubscribe();
		this.subParticipacao?.unsubscribe();
		this.geracaoCedula += 1;
		const geracao = this.geracaoCedula;

		this.carregandoCedula.set(true);
		this.erroCedula.set(null);
		if (!preservarFeedback) {
			this.erroVoto.set(null);
			this.avisoReconciliacao.set(null);
		}

		this.subCedula = this.votacaoService
			.obterCedula(eleicaoId)
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoCedula) {
						this.carregandoCedula.set(false);
					}
					(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
				}),
			)
			.subscribe({
				next: (dados) => {
					if (
						geracao !== this.geracaoCedula ||
						!this.session.estaAutenticado() ||
						dados.eleicao_id !== this.eleicaoSelecionadaId()
					) {
						return;
					}
					this.cedula.set(dados);
					const cargoAtual = this.cargoAtivo();
					if (cargoAtual) {
						const atualizado = dados.cargos.find((c) => c.cargo === cargoAtual.cargo) ?? null;
						this.cargoAtivo.set(atualizado);
					}
					this.atualizarParticipacao(eleicaoId, geracao);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoCedula || !this.session.estaAutenticado()) {
						return;
					}
					this.cedula.set(null);
					this.participacao.set(null);
					this.cargoAtivo.set(null);
					this.limparPrevia();
					this.erroCedula.set(this.errorMapper.mapear(err));
				},
			});
	}

	selecionarCargo(cargo: CargoNaCedula): void {
		this.cancelarOperacoesVoto();
		this.limparPrevia();
		this.comprovante.set(null);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
		this.cargoAtivo.set(cargo);
	}

	voltarParaListaCargos(): void {
		this.cancelarOperacoesVoto();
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
		this.cancelarOperacoesVoto();
		this.limparPrevia();
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
	}

	confirmarVoto(): void {
		const eleicaoId = this.eleicaoSelecionadaId();
		const previa = this.previaAtual();
		if (!eleicaoId || !previa || this.processandoVoto()) {
			return;
		}

		this.cancelarOperacoesVoto();
		const geracao = this.geracaoVoto;

		this.processandoVoto.set(true);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
		this.podeReenviarConfirmacao.set(false);

		const cargoVotado = previa.cargo;
		const token = previa.token_cedula;

		// A validade oficial da cédula (5 min) é decidida pela API (409 CEDULA_EXPIRADA), sem depender do relógio local.
		this.subVoto = this.votacaoService
			.confirmarVoto(eleicaoId, { token_cedula: token })
			.pipe(timeout(15000))
			.subscribe({
				next: (recibo) => {
					if (geracao !== this.geracaoVoto || !this.session.estaAutenticado()) {
						return;
					}
					this.processandoVoto.set(false);
					this.limparPrevia();
					this.cargoAtivo.set(null);
					this.comprovante.set(recibo);
					this.carregarCedula(undefined, true);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoVoto || !this.session.estaAutenticado()) {
						return;
					}
					const mapeado = this.errorMapper.mapear(err);
					this.erroVoto.set(mapeado);

					if (mapeado.ehErroRede) {
						// Mantém processandoVoto ativo até concluir a consulta de reconciliação.
						this.reconciliarAposFalhaRede(eleicaoId, cargoVotado, geracao);
						return;
					}

					this.processandoVoto.set(false);

					if (
						mapeado.codigo === 'CEDULA_EXPIRADA' ||
						mapeado.codigo === 'CEDULA_INVALIDA' ||
						mapeado.codigo === 'VOTO_JA_REGISTRADO'
					) {
						this.limparPrevia();
						this.carregarCedula(undefined, true);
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
		const { role } = await modal.onWillDismiss();
		if (role === 'saved' && this.session.estaAutenticado()) {
			this.carregarEleicoes();
		}
	}

	private enviarRegistro(pedido: PedidoRegistroVoto): void {
		const eleicaoId = this.eleicaoSelecionadaId();
		if (!eleicaoId || !this.session.estaAutenticado()) {
			return;
		}

		this.cancelarOperacoesVoto();
		const geracao = this.geracaoVoto;

		this.processandoVoto.set(true);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
		this.comprovante.set(null);

		this.subVoto = this.votacaoService
			.registrarVoto(eleicaoId, pedido)
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoVoto) {
						this.processandoVoto.set(false);
					}
				}),
			)
			.subscribe({
				next: (previa) => {
					if (
						geracao !== this.geracaoVoto ||
						!this.ativoNaTela ||
						!this.session.estaAutenticado() ||
						this.eleicaoSelecionadaId() !== eleicaoId ||
						this.cargoAtivo()?.cargo !== pedido.cargo
					) {
						return;
					}
					this.definirPrevia(previa);
				},
				error: (err: unknown) => {
					if (
						geracao !== this.geracaoVoto ||
						!this.ativoNaTela ||
						!this.session.estaAutenticado()
					) {
						return;
					}
					this.erroVoto.set(this.errorMapper.mapear(err));
				},
			});
	}

	private reconciliarAposFalhaRede(eleicaoId: number, cargo: Cargo, geracao: number): void {
		this.subReconciliacao?.unsubscribe();
		this.subReconciliacao = this.votacaoService
			.obterParticipacao(eleicaoId)
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoVoto) {
						this.processandoVoto.set(false);
					}
				}),
			)
			.subscribe({
				next: (part) => {
					if (
						geracao !== this.geracaoVoto ||
						!this.ativoNaTela ||
						!this.session.estaAutenticado()
					) {
						return;
					}
					this.participacao.set(part);
					const registroCargo = part.cargos.find((c) => c.cargo === cargo);
					if (registroCargo?.ja_votou) {
						this.limparPrevia();
						this.cargoAtivo.set(null);
						this.erroVoto.set(null);
						this.avisoReconciliacao.set(
							`Ao consultar sua participação, o cargo ${ROTULO_CARGO[cargo]} já consta como votado nesta eleição.`,
						);
						this.carregarCedula(undefined, true);
						return;
					}

					if (this.previaAtual()) {
						this.podeReenviarConfirmacao.set(true);
						this.avisoReconciliacao.set(
							'A confirmação não chegou a ser registrada no servidor. Você pode reenviar a confirmação enquanto a prévia estiver válida na API.',
						);
					}
				},
				error: () => {
					if (
						geracao !== this.geracaoVoto ||
						!this.ativoNaTela ||
						!this.session.estaAutenticado()
					) {
						return;
					}
					if (this.previaAtual()) {
						this.podeReenviarConfirmacao.set(true);
					}
					this.avisoReconciliacao.set(
						'Sem comunicação com a API para verificar a participação. Restabeleça a conexão e tente reenviar ou atualizar.',
					);
				},
			});
	}

	private atualizarParticipacao(eleicaoId: number, geracaoCedula: number): void {
		this.subParticipacao?.unsubscribe();
		this.subParticipacao = this.votacaoService.obterParticipacao(eleicaoId).subscribe({
			next: (dados) => {
				if (
					geracaoCedula !== this.geracaoCedula ||
					!this.session.estaAutenticado() ||
					dados.eleicao_id !== this.eleicaoSelecionadaId()
				) {
					return;
				}
				this.participacao.set(dados);
			},
			error: () => {
				// Participação complementar não bloqueia a cédula já carregada.
			},
		});
	}

	private definirPrevia(previa: PreviaVotoResposta): void {
		this.limparPrevia();
		this.previaAtual.set(previa);
		const expiraMs = new Date(previa.expira_em).getTime();

		const atualizarContador = () => {
			if (Number.isNaN(expiraMs)) {
				this.segundosRestantesPrevia.set(0);
				return;
			}
			const restanteMs = expiraMs - Date.now();
			const restanteSeg = Math.max(0, Math.ceil(restanteMs / 1000));
			this.segundosRestantesPrevia.set(restanteSeg);
			if (restanteSeg <= 0) {
				this.prazoEstimadoEncerrado.set(true);
				if (this.timerPrevia !== null) {
					clearInterval(this.timerPrevia);
					this.timerPrevia = null;
				}
			}
		};

		atualizarContador();
		if (!this.prazoEstimadoEncerrado()) {
			this.timerPrevia = setInterval(atualizarContador, 1000);
		}
	}

	private limparPrevia(): void {
		if (this.timerPrevia !== null) {
			clearInterval(this.timerPrevia);
			this.timerPrevia = null;
		}
		this.previaAtual.set(null);
		this.segundosRestantesPrevia.set(0);
		this.prazoEstimadoEncerrado.set(false);
		this.podeReenviarConfirmacao.set(false);
	}

	private limparEstadoUrnaEmMemoria(): void {
		this.limparPrevia();
		this.cargoAtivo.set(null);
		this.erroVoto.set(null);
		this.avisoReconciliacao.set(null);
		this.processandoVoto.set(false);
	}

	private limparTudoAoEncerrarSessao(): void {
		this.ativoNaTela = false;
		this.cancelarRequisicoesAtivas();
		this.limparEstadoUrnaEmMemoria();
		this.comprovante.set(null);
		this.participacao.set(null);
		this.cedula.set(null);
		this.eleicaoSelecionadaId.set(null);
		this.eleicoes.set([]);
		this.erroEleicoes.set(null);
		this.erroCedula.set(null);
		this.carregandoEleicoes.set(false);
		this.carregandoCedula.set(false);
	}

	private cancelarOperacoesVoto(): void {
		this.geracaoVoto += 1;
		this.subVoto?.unsubscribe();
		this.subVoto = null;
		this.subReconciliacao?.unsubscribe();
		this.subReconciliacao = null;
		this.processandoVoto.set(false);
	}

	private cancelarRequisicoesVotoECedula(): void {
		this.cancelarOperacoesVoto();
		this.geracaoCedula += 1;
		this.subCedula?.unsubscribe();
		this.subCedula = null;
		this.subParticipacao?.unsubscribe();
		this.subParticipacao = null;
		this.carregandoCedula.set(false);
	}

	private cancelarRequisicoesAtivas(): void {
		this.cancelarRequisicoesVotoECedula();
		this.geracaoEleicoes += 1;
		this.subEleicoes?.unsubscribe();
		this.subEleicoes = null;
		this.carregandoEleicoes.set(false);
	}

	private sincronizarUrl(eleicaoId: number): void {
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams: { eleicaoId },
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

	private escolherEleicao(lista: EleicaoResposta[], eleicaoPreferidaUrl: number | null): EleicaoResposta {
		if (eleicaoPreferidaUrl !== null) {
			const encontrada = lista.find((e) => e.id === eleicaoPreferidaUrl);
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
