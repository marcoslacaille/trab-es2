import type { OnDestroy } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type { ViewDidEnter, ViewWillLeave } from '@ionic/angular';
import {
	IonButton,
	IonContent,
	IonIcon,
	IonItem,
	IonLabel,
	IonRefresher,
	IonRefresherContent,
	IonSegment,
	IonSegmentButton,
	IonSelect,
	IonSelectOption,
	IonToggle,
	ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { barChartOutline, refreshOutline, trophyOutline } from 'ionicons/icons';
import type { Subscription } from 'rxjs';
import { finalize } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import type { ErroApi } from '../../../core/errors/error-mapper.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import type { ApuracaoResposta, Cargo, EleicaoResposta } from '../../../core/types/dominio.types';
import {
	CARGOS_SEGUNDO_TURNO,
	ORDEM_CARGOS,
	ROTULO_CARGO,
	ROTULO_STATUS_ELEICAO,
} from '../../../core/types/dominio.types';
import { ApuracaoService } from '../../../services/apuracao.service';
import { EleicaoService } from '../../../services/eleicao.service';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';
import { CartaoResultadoCargoComponent } from '../../../shared/components/cartao-resultado-cargo/cartao-resultado-cargo.component';
import type { TipoEstadoTela } from '../../../shared/components/estado-tela/estado-tela.component';
import { EstadoTelaComponent } from '../../../shared/components/estado-tela/estado-tela.component';
import { ModalServidorComponent } from '../../../shared/components/modal-servidor/modal-servidor.component';
import { formatarDataHoraBr, formatarNumeroBr } from '../../../shared/utils/validadores.util';

type TipoConsulta = 'PARCIAL' | 'FINAL';

@Component({
	selector: 'app-apuracao-page',
	templateUrl: './apuracao.page.html',
	styleUrls: ['./apuracao.page.scss'],
	imports: [
		CabecalhoSessaoComponent,
		CartaoResultadoCargoComponent,
		EstadoTelaComponent,
		IonButton,
		IonContent,
		IonIcon,
		IonItem,
		IonLabel,
		IonRefresher,
		IonRefresherContent,
		IonSegment,
		IonSegmentButton,
		IonSelect,
		IonSelectOption,
		IonToggle,
	],
})
export class ApuracaoPage implements ViewDidEnter, ViewWillLeave, OnDestroy {
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly session = inject(SessionService);
	private readonly eleicaoService = inject(EleicaoService);
	private readonly apuracaoService = inject(ApuracaoService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly modalCtrl = inject(ModalController);

	readonly perfil = this.session.perfil;
	readonly rotuloCargo = ROTULO_CARGO;
	readonly rotuloStatus = ROTULO_STATUS_ELEICAO;

	readonly eleicoes = signal<EleicaoResposta[]>([]);
	readonly eleicaoSelecionadaId = signal<number | null>(null);
	readonly tipoConsulta = signal<TipoConsulta>('PARCIAL');
	readonly cargoFiltro = signal<Cargo | null>(null);
	readonly cargosDaEleicao = signal<readonly Cargo[] | null>(null);
	readonly apuracao = signal<ApuracaoResposta | null>(null);
	readonly carregandoEleicoes = signal(false);
	readonly carregandoApuracao = signal(false);
	readonly erroEleicoes = signal<ErroApi | null>(null);
	readonly erroApuracao = signal<ErroApi | null>(null);
	readonly atualizacaoAutomatica = signal(true);

	private timerPolling: ReturnType<typeof setInterval> | null = null;
	private ativoNaTela = false;
	private consultaEmAndamento = false;
	private selecaoManualDuranteCarga = false;
	private geracaoEleicoes = 0;
	private geracaoApuracao = 0;
	private subEleicoes: Subscription | null = null;
	private subApuracao: Subscription | null = null;
	private readonly removerListenerSessao: () => void;

	readonly eleicaoAtual = computed<EleicaoResposta | null>(() => {
		const id = this.eleicaoSelecionadaId();
		return this.eleicoes().find((e) => e.id === id) ?? null;
	});

	readonly cargosDisponiveis = computed<readonly Cargo[]>(() => {
		const detectados = this.cargosDaEleicao();
		if (detectados && detectados.length > 0) {
			return detectados;
		}
		return this.eleicaoAtual()?.turno === 2 ? CARGOS_SEGUNDO_TURNO : ORDEM_CARGOS;
	});

	readonly podeFiltrarCargo = computed(() => {
		// Na parcial, candidato consulta apenas o cargo que disputa (RN-72).
		return !(this.perfil() === 'CANDIDATO' && this.tipoConsulta() === 'PARCIAL');
	});

	readonly mostrarBotaoResultadoNoErro = computed(() => {
		const err = this.erroApuracao();
		return err?.codigo === 'APURACAO_INDISPONIVEL' && typeof err.detalhes['resultado'] === 'string';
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
		if (this.carregandoApuracao() && !this.apuracao()) {
			return 'carregando';
		}
		if (this.erroApuracao()) {
			return 'erro';
		}
		if (!this.apuracao()) {
			return 'vazio';
		}
		return 'pronto';
	});

	readonly erroAtivo = computed(() => this.erroEleicoes() ?? this.erroApuracao());

	constructor() {
		addIcons({ barChartOutline, refreshOutline, trophyOutline });
		this.removerListenerSessao = this.session.aoLimparSessao(() => {
			this.limparAoEncerrarSessao();
		});
	}

	ionViewDidEnter(): void {
		this.ativoNaTela = true;
		this.selecaoManualDuranteCarga = false;
		this.carregarListaEleicoes(undefined, true);
	}

	ionViewWillLeave(): void {
		this.ativoNaTela = false;
		this.cancelarRequisicoes();
		this.pararPolling();
	}

	ngOnDestroy(): void {
		this.ativoNaTela = false;
		this.cancelarRequisicoes();
		this.pararPolling();
		this.removerListenerSessao();
	}

	carregarListaEleicoes(eventoRefresher?: CustomEvent, lerParamsUrl = false): void {
		if (!this.session.estaAutenticado()) {
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
			return;
		}
		this.subEleicoes?.unsubscribe();
		this.geracaoEleicoes += 1;
		const geracao = this.geracaoEleicoes;

		this.carregandoEleicoes.set(true);
		this.erroEleicoes.set(null);

		const paramEleicao = lerParamsUrl ? Number(this.route.snapshot.queryParamMap.get('eleicaoId')) : NaN;
		const paramTipo = lerParamsUrl ? this.route.snapshot.queryParamMap.get('tipo') : null;
		const paramCargo = lerParamsUrl
			? (this.route.snapshot.queryParamMap.get('cargo') as Cargo | null)
			: null;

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
						this.apuracao.set(null);
						this.cargosDaEleicao.set(null);
						this.pararPolling();
						(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
						return;
					}

					const eleicaoAnteriorId = this.eleicaoSelecionadaId();
					if (
						lerParamsUrl &&
						this.selecaoManualDuranteCarga &&
						eleicaoAnteriorId &&
						lista.some((e) => e.id === eleicaoAnteriorId)
					) {
						(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
						return;
					}

					const escolhida = this.escolherEleicaoInicial(lista, paramEleicao);
					this.eleicaoSelecionadaId.set(escolhida.id);
					if (eleicaoAnteriorId !== escolhida.id) {
						this.cargosDaEleicao.set(null);
						this.apuracao.set(null);
					}

					if (lerParamsUrl) {
						if (paramTipo === 'PARCIAL' || paramTipo === 'FINAL') {
							this.tipoConsulta.set(paramTipo);
						} else {
							this.tipoConsulta.set(escolhida.status === 'ENCERRADA' ? 'FINAL' : 'PARCIAL');
						}

						if (paramCargo && ORDEM_CARGOS.includes(paramCargo) && this.podeFiltrarCargo()) {
							this.cargoFiltro.set(paramCargo);
						} else {
							this.cargoFiltro.set(null);
						}
					} else if (!this.podeFiltrarCargo()) {
						this.cargoFiltro.set(null);
					}

					this.consultarApuracao(eventoRefresher);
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
		this.selecaoManualDuranteCarga = true;
		this.eleicaoSelecionadaId.set(id);
		this.cargosDaEleicao.set(null);
		this.cargoFiltro.set(null);
		this.apuracao.set(null);
		const atual = this.eleicaoAtual();
		if (atual) {
			this.tipoConsulta.set(atual.status === 'ENCERRADA' ? 'FINAL' : 'PARCIAL');
		}
		this.sincronizarUrl();
		this.consultarApuracao();
	}

	aoTrocarTipo(valor: string | number | undefined): void {
		this.selecaoManualDuranteCarga = true;
		const novo = valor === 'FINAL' ? 'FINAL' : 'PARCIAL';
		this.tipoConsulta.set(novo);
		if (!this.podeFiltrarCargo()) {
			this.cargoFiltro.set(null);
		}
		this.sincronizarUrl();
		this.consultarApuracao();
	}

	selecionarCargo(cargo: Cargo | null): void {
		if (!this.podeFiltrarCargo()) {
			return;
		}
		this.selecaoManualDuranteCarga = true;
		this.cargoFiltro.set(cargo);
		this.sincronizarUrl();
		this.consultarApuracao();
	}

	alternarPolling(habilitado: boolean): void {
		this.atualizacaoAutomatica.set(habilitado);
		this.reconfigurarPolling();
	}

	irParaResultadoFinal(): void {
		this.selecaoManualDuranteCarga = true;
		this.tipoConsulta.set('FINAL');
		this.sincronizarUrl();
		this.consultarApuracao();
	}

	consultarApuracao(eventoRefresher?: CustomEvent, silencioso = false): void {
		const eleicaoId = this.eleicaoSelecionadaId();
		if (!eleicaoId || !this.session.estaAutenticado()) {
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
			return;
		}

		this.subApuracao?.unsubscribe();
		this.geracaoApuracao += 1;
		const geracao = this.geracaoApuracao;
		const tipoSolicitado = this.tipoConsulta();
		const cargoSolicitado = this.podeFiltrarCargo() ? (this.cargoFiltro() ?? undefined) : undefined;

		this.consultaEmAndamento = true;
		if (!silencioso) {
			this.carregandoApuracao.set(true);
		}
		this.erroApuracao.set(null);

		const req$ =
			tipoSolicitado === 'PARCIAL'
				? this.apuracaoService.obterParcial(eleicaoId, cargoSolicitado)
				: this.apuracaoService.obterResultadoFinal(eleicaoId, cargoSolicitado);

		this.subApuracao = req$
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoApuracao) {
						this.consultaEmAndamento = false;
						this.carregandoApuracao.set(false);
					}
					(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
				}),
			)
			.subscribe({
				next: (dados) => {
					const cargoAtual = this.podeFiltrarCargo()
						? (this.cargoFiltro() ?? undefined)
						: undefined;
					if (
						geracao !== this.geracaoApuracao ||
						!this.session.estaAutenticado() ||
						dados.eleicao_id !== this.eleicaoSelecionadaId() ||
						this.tipoConsulta() !== tipoSolicitado ||
						cargoAtual !== cargoSolicitado
					) {
						return;
					}
					this.apuracao.set(dados);
					if (!cargoSolicitado && this.podeFiltrarCargo() && dados.cargos.length > 0) {
						this.cargosDaEleicao.set(dados.cargos.map((c) => c.cargo));
					}
					this.reconfigurarPolling();
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoApuracao || !this.session.estaAutenticado()) {
						return;
					}
					this.apuracao.set(null);
					this.erroApuracao.set(this.errorMapper.mapear(err));
					this.pararPolling();
				},
			});
	}

	formatarGeradoEm(iso: string): string {
		return formatarDataHoraBr(iso);
	}

	formatarContagem(valor: number): string {
		return formatarNumeroBr(valor);
	}

	async abrirServidor(): Promise<void> {
		const modal = await this.modalCtrl.create({
			component: ModalServidorComponent,
		});
		await modal.present();
		const { role } = await modal.onWillDismiss();
		if (role === 'saved' && this.session.estaAutenticado()) {
			this.carregarListaEleicoes();
		}
	}

	private sincronizarUrl(): void {
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams: {
				eleicaoId: this.eleicaoSelecionadaId(),
				tipo: this.tipoConsulta(),
				cargo: this.podeFiltrarCargo() ? this.cargoFiltro() : null,
			},
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

	private escolherEleicaoInicial(lista: EleicaoResposta[], paramEleicao: number): EleicaoResposta {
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
		return (
			lista.find((e) => e.status === 'ABERTA') ??
			lista.find((e) => e.status === 'ENCERRADA') ??
			lista[0]
		);
	}

	private reconfigurarPolling(): void {
		this.pararPolling();
		if (
			!this.ativoNaTela ||
			!this.session.estaAutenticado() ||
			!this.atualizacaoAutomatica() ||
			this.tipoConsulta() !== 'PARCIAL' ||
			this.apuracao()?.status_eleicao !== 'ABERTA'
		) {
			return;
		}
		this.timerPolling = setInterval(() => {
			if (this.ativoNaTela && this.session.estaAutenticado() && !this.consultaEmAndamento) {
				this.consultarApuracao(undefined, true);
			}
		}, 10000);
	}

	private pararPolling(): void {
		if (this.timerPolling !== null) {
			clearInterval(this.timerPolling);
			this.timerPolling = null;
		}
	}

	private cancelarRequisicoes(): void {
		this.geracaoEleicoes += 1;
		this.geracaoApuracao += 1;
		this.subEleicoes?.unsubscribe();
		this.subEleicoes = null;
		this.subApuracao?.unsubscribe();
		this.subApuracao = null;
		this.consultaEmAndamento = false;
		this.carregandoEleicoes.set(false);
		this.carregandoApuracao.set(false);
	}

	private limparAoEncerrarSessao(): void {
		this.ativoNaTela = false;
		this.cancelarRequisicoes();
		this.pararPolling();
		this.eleicoes.set([]);
		this.eleicaoSelecionadaId.set(null);
		this.cargoFiltro.set(null);
		this.cargosDaEleicao.set(null);
		this.apuracao.set(null);
		this.erroEleicoes.set(null);
		this.erroApuracao.set(null);
	}
}
