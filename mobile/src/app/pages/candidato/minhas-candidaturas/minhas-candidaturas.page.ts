import type { OnDestroy } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ViewWillEnter } from '@ionic/angular';
import {
	IonButton,
	IonContent,
	IonIcon,
	IonRefresher,
	IonRefresherContent,
	ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { barChartOutline, trophyOutline } from 'ionicons/icons';
import type { Subscription } from 'rxjs';
import { finalize, forkJoin } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import type { ErroApi } from '../../../core/errors/error-mapper.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import type { CandidaturaResposta, EleicaoResposta } from '../../../core/types/dominio.types';
import { ROTULO_CARGO, ROTULO_STATUS_ELEICAO } from '../../../core/types/dominio.types';
import { CandidaturaService } from '../../../services/candidatura.service';
import { EleicaoService } from '../../../services/eleicao.service';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';
import type { TipoEstadoTela } from '../../../shared/components/estado-tela/estado-tela.component';
import { EstadoTelaComponent } from '../../../shared/components/estado-tela/estado-tela.component';
import { ModalServidorComponent } from '../../../shared/components/modal-servidor/modal-servidor.component';

interface CandidaturaEnriquecida {
	candidatura: CandidaturaResposta;
	eleicao: EleicaoResposta | null;
}

@Component({
	selector: 'app-minhas-candidaturas-page',
	templateUrl: './minhas-candidaturas.page.html',
	styleUrls: ['./minhas-candidaturas.page.scss'],
	imports: [
		CabecalhoSessaoComponent,
		EstadoTelaComponent,
		IonButton,
		IonContent,
		IonIcon,
		IonRefresher,
		IonRefresherContent,
		RouterLink,
	],
})
export class MinhasCandidaturasPage implements ViewWillEnter, OnDestroy {
	private readonly candidaturaService = inject(CandidaturaService);
	private readonly eleicaoService = inject(EleicaoService);
	private readonly session = inject(SessionService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly modalCtrl = inject(ModalController);

	readonly rotuloCargo = ROTULO_CARGO;
	readonly rotuloStatus = ROTULO_STATUS_ELEICAO;

	readonly itens = signal<CandidaturaEnriquecida[]>([]);
	readonly carregando = signal(false);
	readonly erro = signal<ErroApi | null>(null);

	private subCarga: Subscription | null = null;
	private geracaoCarga = 0;
	private readonly removerListenerSessao: () => void;

	readonly estadoTela = computed<TipoEstadoTela>(() => {
		if (this.carregando() && this.itens().length === 0) {
			return 'carregando';
		}
		if (this.erro()) {
			return 'erro';
		}
		if (this.itens().length === 0) {
			return 'vazio';
		}
		return 'pronto';
	});

	constructor() {
		addIcons({ barChartOutline, trophyOutline });
		this.removerListenerSessao = this.session.aoLimparSessao(() => {
			this.subCarga?.unsubscribe();
			this.subCarga = null;
			this.geracaoCarga += 1;
			this.itens.set([]);
			this.erro.set(null);
			this.carregando.set(false);
		});
	}

	ngOnDestroy(): void {
		this.subCarga?.unsubscribe();
		this.removerListenerSessao();
	}

	ionViewWillEnter(): void {
		this.carregar();
	}

	carregar(eventoRefresher?: CustomEvent): void {
		if (!this.session.estaAutenticado()) {
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
			return;
		}
		this.subCarga?.unsubscribe();
		this.geracaoCarga += 1;
		const geracao = this.geracaoCarga;

		this.carregando.set(true);
		this.erro.set(null);

		this.subCarga = forkJoin({
			candidaturas: this.candidaturaService.listarMinhas(),
			eleicoes: this.eleicaoService.listar(),
		})
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoCarga) {
						this.carregando.set(false);
					}
					(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
				}),
			)
			.subscribe({
				next: ({ candidaturas, eleicoes }) => {
					if (geracao !== this.geracaoCarga || !this.session.estaAutenticado()) {
						return;
					}
					const mapaEleicoes = new Map(eleicoes.map((e) => [e.id, e]));
					this.itens.set(
						candidaturas.map((candidatura) => ({
							candidatura,
							eleicao: mapaEleicoes.get(candidatura.eleicao_id) ?? null,
						})),
					);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoCarga || !this.session.estaAutenticado()) {
						return;
					}
					this.erro.set(this.errorMapper.mapear(err));
				},
			});
	}

	async abrirServidor(): Promise<void> {
		const modal = await this.modalCtrl.create({
			component: ModalServidorComponent,
		});
		await modal.present();
		const { role } = await modal.onWillDismiss();
		if (role === 'saved' && this.session.estaAutenticado()) {
			this.carregar();
		}
	}
}
