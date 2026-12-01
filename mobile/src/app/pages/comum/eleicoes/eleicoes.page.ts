import type { OnDestroy } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
	AlertController,
	IonButton,
	IonContent,
	IonIcon,
	IonLabel,
	IonRefresher,
	IonRefresherContent,
	IonSegment,
	IonSegmentButton,
	ModalController,
	ToastController,
} from '@ionic/angular';
import type { ViewWillEnter } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline } from 'ionicons/icons';
import type { Subscription } from 'rxjs';
import { finalize } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import type { ErroApi } from '../../../core/errors/error-mapper.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import type { EleicaoResposta, StatusEleicao } from '../../../core/types/dominio.types';
import { EleicaoService } from '../../../services/eleicao.service';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';
import type { AcaoCartaoEleicao } from '../../../shared/components/cartao-eleicao/cartao-eleicao.component';
import { CartaoEleicaoComponent } from '../../../shared/components/cartao-eleicao/cartao-eleicao.component';
import type { TipoEstadoTela } from '../../../shared/components/estado-tela/estado-tela.component';
import { EstadoTelaComponent } from '../../../shared/components/estado-tela/estado-tela.component';
import { ModalServidorComponent } from '../../../shared/components/modal-servidor/modal-servidor.component';

type FiltroStatus = 'TODAS' | StatusEleicao;

@Component({
	selector: 'app-eleicoes-page',
	templateUrl: './eleicoes.page.html',
	styleUrls: ['./eleicoes.page.scss'],
	imports: [
		CabecalhoSessaoComponent,
		CartaoEleicaoComponent,
		EstadoTelaComponent,
		IonButton,
		IonContent,
		IonIcon,
		IonLabel,
		IonRefresher,
		IonRefresherContent,
		IonSegment,
		IonSegmentButton,
		RouterLink,
	],
})
export class EleicoesPage implements ViewWillEnter, OnDestroy {
	private readonly eleicaoService = inject(EleicaoService);
	private readonly session = inject(SessionService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly alertCtrl = inject(AlertController);
	private readonly toastCtrl = inject(ToastController);
	private readonly modalCtrl = inject(ModalController);

	readonly perfil = this.session.perfil;
	readonly ehChefe = computed(() => this.perfil() === 'CHEFE_SECAO');
	readonly filtroStatus = signal<FiltroStatus>('TODAS');
	readonly eleicoes = signal<EleicaoResposta[]>([]);
	readonly carregando = signal(false);
	readonly acaoEmAndamentoId = signal<number | null>(null);
	readonly erro = signal<ErroApi | null>(null);
	readonly erroAcao = signal<ErroApi | null>(null);

	private subLista: Subscription | null = null;
	private geracaoLista = 0;
	private readonly removerListenerSessao: () => void;

	readonly estadoTela = computed<TipoEstadoTela>(() => {
		if (this.carregando() && this.eleicoes().length === 0) {
			return 'carregando';
		}
		if (this.erro()) {
			return 'erro';
		}
		if (this.eleicoes().length === 0) {
			return 'vazio';
		}
		return 'pronto';
	});

	constructor() {
		addIcons({ addOutline });
		this.removerListenerSessao = this.session.aoLimparSessao(() => {
			this.subLista?.unsubscribe();
			this.subLista = null;
			this.geracaoLista += 1;
			this.eleicoes.set([]);
			this.erro.set(null);
			this.erroAcao.set(null);
			this.carregando.set(false);
			this.acaoEmAndamentoId.set(null);
		});
	}

	ngOnDestroy(): void {
		this.subLista?.unsubscribe();
		this.removerListenerSessao();
	}

	ionViewWillEnter(): void {
		const statusUrl = this.route.snapshot.queryParamMap.get('status');
		if (statusUrl === 'AGENDADA' || statusUrl === 'ABERTA' || statusUrl === 'ENCERRADA') {
			this.filtroStatus.set(statusUrl);
		}
		this.carregarEleicoes();
	}

	alterarFiltro(valor: string | number | undefined): void {
		const novo = (valor as FiltroStatus) || 'TODAS';
		this.filtroStatus.set(novo);
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams: { status: novo === 'TODAS' ? null : novo },
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
		this.carregarEleicoes();
	}

	carregarEleicoes(eventoRefresher?: CustomEvent): void {
		if (!this.session.estaAutenticado()) {
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
			return;
		}
		this.subLista?.unsubscribe();
		this.geracaoLista += 1;
		const geracao = this.geracaoLista;

		const status = this.filtroStatus() === 'TODAS' ? undefined : (this.filtroStatus() as StatusEleicao);
		this.carregando.set(true);
		this.erro.set(null);

		this.subLista = this.eleicaoService
			.listar(status)
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoLista) {
						this.carregando.set(false);
					}
					(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
				}),
			)
			.subscribe({
				next: (lista) => {
					if (geracao !== this.geracaoLista || !this.session.estaAutenticado()) {
						return;
					}
					this.eleicoes.set(lista);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoLista || !this.session.estaAutenticado()) {
						return;
					}
					this.erro.set(this.errorMapper.mapear(err));
				},
			});
	}

	novaEleicao(): void {
		void this.router.navigateByUrl('/chefe/eleicoes/nova');
	}

	tratarAcao(eleicao: EleicaoResposta, acao: AcaoCartaoEleicao): void {
		this.erroAcao.set(null);

		if (acao === 'abrir') {
			void this.confirmarAbertura(eleicao);
			return;
		}
		if (acao === 'encerrar') {
			void this.confirmarEncerramento(eleicao);
		}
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

	private async confirmarAbertura(eleicao: EleicaoResposta): Promise<void> {
		const alerta = await this.alertCtrl.create({
			header: 'Abrir eleição',
			message: `Confirma a abertura de “${eleicao.descricao}”? Após abrir, os dados e candidaturas não poderão ser editados.`,
			buttons: [
				{ text: 'Cancelar', role: 'cancel' },
				{
					text: 'Abrir eleição',
					handler: () => {
						this.executarAbertura(eleicao);
					},
				},
			],
		});
		await alerta.present();
	}

	private executarAbertura(eleicao: EleicaoResposta): void {
		this.acaoEmAndamentoId.set(eleicao.id);
		this.erroAcao.set(null);

		this.eleicaoService
			.abrir(eleicao.id)
			.pipe(finalize(() => this.acaoEmAndamentoId.set(null)))
			.subscribe({
				next: () => {
					void this.mostrarToast('Eleição aberta para votação.', 'success');
					this.carregarEleicoes();
				},
				error: (err: unknown) => {
					this.erroAcao.set(this.errorMapper.mapear(err));
				},
			});
	}

	private async confirmarEncerramento(eleicao: EleicaoResposta): Promise<void> {
		const alerta = await this.alertCtrl.create({
			header: 'Encerrar eleição',
			message: `Confirma o encerramento de “${eleicao.descricao}”? Esta ação encerra a votação e libera o resultado final.`,
			buttons: [
				{ text: 'Cancelar', role: 'cancel' },
				{
					text: 'Encerrar',
					role: 'destructive',
					handler: () => {
						this.executarEncerramento(eleicao);
					},
				},
			],
		});
		await alerta.present();
	}

	private executarEncerramento(eleicao: EleicaoResposta): void {
		this.acaoEmAndamentoId.set(eleicao.id);
		this.erroAcao.set(null);

		this.eleicaoService
			.encerrar(eleicao.id)
			.pipe(finalize(() => this.acaoEmAndamentoId.set(null)))
			.subscribe({
				next: () => {
					void this.mostrarToast('Eleição encerrada. Resultado final liberado.', 'success');
					this.carregarEleicoes();
				},
				error: (err: unknown) => {
					this.erroAcao.set(this.errorMapper.mapear(err));
				},
			});
	}

	private async mostrarToast(mensagem: string, cor: 'success' | 'danger'): Promise<void> {
		const toast = await this.toastCtrl.create({
			message: mensagem,
			color: cor,
			duration: 2800,
			position: 'bottom',
		});
		await toast.present();
	}
}
