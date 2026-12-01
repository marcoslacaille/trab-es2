import type { OnDestroy } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
	logOutOutline,
	peopleOutline,
	personCircleOutline,
	refreshOutline,
	serverOutline,
} from 'ionicons/icons';
import { firstValueFrom } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import { ApiConfigService } from '../../../core/config/api-config.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import type {
	CandidatoResposta,
	EleitorResposta,
	UsuarioLogadoResposta,
} from '../../../core/types/dominio.types';
import { ROTULO_PERFIL } from '../../../core/types/dominio.types';
import { AuthService } from '../../../services/auth.service';
import { CandidatoService } from '../../../services/candidato.service';
import { EleitorService } from '../../../services/eleitor.service';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';
import type { TipoEstadoTela } from '../../../shared/components/estado-tela/estado-tela.component';
import { EstadoTelaComponent } from '../../../shared/components/estado-tela/estado-tela.component';
import { ModalServidorComponent } from '../../../shared/components/modal-servidor/modal-servidor.component';
import { formatarCpf, formatarDataBr, formatarDataHoraBr } from '../../../shared/utils/validadores.util';

@Component({
	selector: 'app-conta',
	templateUrl: './conta.page.html',
	styleUrls: ['./conta.page.scss'],
	imports: [CabecalhoSessaoComponent, EstadoTelaComponent, IonButton, IonContent, IonIcon, RouterLink],
})
export class ContaPage implements OnDestroy {
	private readonly authService = inject(AuthService);
	private readonly eleitorService = inject(EleitorService);
	private readonly candidatoService = inject(CandidatoService);
	private readonly session = inject(SessionService);
	private readonly apiConfig = inject(ApiConfigService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly modalCtrl = inject(ModalController);

	readonly estado = signal<TipoEstadoTela>('carregando');
	readonly erroMensagem = signal('');
	readonly erroCodigo = signal('');
	readonly ehErroRede = signal(false);

	readonly usuarioLogado = signal<UsuarioLogadoResposta | null>(null);
	readonly dadosEleitor = signal<EleitorResposta | null>(null);
	readonly dadosCandidato = signal<CandidatoResposta | null>(null);

	private geracaoCarga = 0;
	private readonly removerListenerSessao: () => void;

	readonly apiUrl = this.apiConfig.apiUrl;
	readonly expiraFormatado = computed(() => formatarDataHoraBr(this.session.expiraEm()?.toISOString()));
	readonly rotuloPerfil = computed(() => {
		const p = this.usuarioLogado()?.perfil ?? this.session.perfil();
		return p ? ROTULO_PERFIL[p] : '';
	});

	readonly formatarCpf = formatarCpf;
	readonly formatarDataBr = formatarDataBr;
	readonly formatarDataHoraBr = formatarDataHoraBr;

	constructor() {
		addIcons({ logOutOutline, peopleOutline, personCircleOutline, refreshOutline, serverOutline });
		this.removerListenerSessao = this.session.aoLimparSessao(() => {
			this.geracaoCarga += 1;
			this.usuarioLogado.set(null);
			this.dadosEleitor.set(null);
			this.dadosCandidato.set(null);
			this.erroMensagem.set('');
			this.erroCodigo.set('');
			this.ehErroRede.set(false);
		});
	}

	ngOnDestroy(): void {
		this.geracaoCarga += 1;
		this.removerListenerSessao();
	}

	ionViewWillEnter(): void {
		void this.carregarDados();
	}

	async carregarDados(): Promise<void> {
		if (!this.session.estaAutenticado()) {
			return;
		}
		this.geracaoCarga += 1;
		const geracao = this.geracaoCarga;
		this.estado.set('carregando');
		this.erroMensagem.set('');
		this.erroCodigo.set('');
		this.ehErroRede.set(false);

		try {
			const me = await firstValueFrom(this.authService.consultarUsuarioLogado());
			if (geracao !== this.geracaoCarga || !this.session.estaAutenticado()) {
				return;
			}
			this.usuarioLogado.set(me);
			this.dadosEleitor.set(null);
			this.dadosCandidato.set(null);

			if (me.perfil === 'ELEITOR') {
				const eleitor = await firstValueFrom(this.eleitorService.obterMeusDados());
				if (geracao !== this.geracaoCarga || !this.session.estaAutenticado()) {
					return;
				}
				this.dadosEleitor.set(eleitor);
			} else if (me.perfil === 'CANDIDATO') {
				const candidato = await firstValueFrom(this.candidatoService.obterMeusDados());
				if (geracao !== this.geracaoCarga || !this.session.estaAutenticado()) {
					return;
				}
				this.dadosCandidato.set(candidato);
			}
			this.estado.set('pronto');
		} catch (erro) {
			if (geracao !== this.geracaoCarga || !this.session.estaAutenticado()) {
				return;
			}
			const mapeado = this.errorMapper.mapear(erro);
			this.erroMensagem.set(mapeado.mensagem);
			this.erroCodigo.set(mapeado.codigo);
			this.ehErroRede.set(mapeado.ehErroRede);
			this.estado.set('erro');
		}
	}

	async abrirServidor(): Promise<void> {
		const modal = await this.modalCtrl.create({ component: ModalServidorComponent });
		await modal.present();
		const { role } = await modal.onWillDismiss();
		if (role === 'saved' && this.session.estaAutenticado()) {
			void this.carregarDados();
		}
	}

	sair(): void {
		this.authService.sair();
	}
}
