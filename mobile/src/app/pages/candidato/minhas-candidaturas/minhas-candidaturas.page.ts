import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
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
import { finalize, forkJoin } from 'rxjs';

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
	],
})
export class MinhasCandidaturasPage implements ViewWillEnter {
	private readonly candidaturaService = inject(CandidaturaService);
	private readonly eleicaoService = inject(EleicaoService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly router = inject(Router);
	private readonly modalCtrl = inject(ModalController);

	readonly rotuloCargo = ROTULO_CARGO;
	readonly rotuloStatus = ROTULO_STATUS_ELEICAO;

	readonly itens = signal<CandidaturaEnriquecida[]>([]);
	readonly carregando = signal(false);
	readonly erro = signal<ErroApi | null>(null);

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
	}

	ionViewWillEnter(): void {
		this.carregar();
	}

	carregar(eventoRefresher?: CustomEvent): void {
		this.carregando.set(true);
		this.erro.set(null);

		forkJoin({
			candidaturas: this.candidaturaService.listarMinhas(),
			eleicoes: this.eleicaoService.listar(),
		})
			.pipe(
				finalize(() => {
					this.carregando.set(false);
					(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
				}),
			)
			.subscribe({
				next: ({ candidaturas, eleicoes }) => {
					const mapaEleicoes = new Map(eleicoes.map((e) => [e.id, e]));
					this.itens.set(
						candidaturas.map((candidatura) => ({
							candidatura,
							eleicao: mapaEleicoes.get(candidatura.eleicao_id) ?? null,
						})),
					);
				},
				error: (err: unknown) => {
					this.erro.set(this.errorMapper.mapear(err));
				},
			});
	}

	abrirApuracao(eleicaoId: number, tipo: 'PARCIAL' | 'FINAL'): void {
		void this.router.navigate(['/candidato/tabs/apuracao'], {
			queryParams: { eleicaoId, tipo },
		});
	}

	async abrirServidor(): Promise<void> {
		const modal = await this.modalCtrl.create({
			component: ModalServidorComponent,
		});
		await modal.present();
		const { data } = await modal.onWillDismiss<{ alterado?: boolean }>();
		if (data?.alterado) {
			this.carregar();
		}
	}
}
