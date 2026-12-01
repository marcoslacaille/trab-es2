import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import type { ViewWillEnter } from '@ionic/angular';
import {
	AlertController,
	IonButton,
	IonContent,
	IonIcon,
	IonInput,
	IonItem,
	IonSelect,
	IonSelectOption,
	IonSpinner,
	ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, createOutline, trashOutline } from 'ionicons/icons';
import { finalize, forkJoin } from 'rxjs';

import type { ErroApi } from '../../../core/errors/error-mapper.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import type { TelaComAlteracoesPendentes } from '../../../core/guards/alteracoes-nao-salvas.guard';
import type {
	AlteracaoCandidatura,
	CandidatoResposta,
	CandidaturaResposta,
	Cargo,
	EleicaoResposta,
	NovaCandidatura,
	PartidoResposta,
} from '../../../core/types/dominio.types';
import {
	CARGOS_SEGUNDO_TURNO,
	DIGITOS_POR_CARGO,
	ORDEM_CARGOS,
	ROTULO_CARGO,
	ROTULO_STATUS_ELEICAO,
} from '../../../core/types/dominio.types';
import { CandidatoService } from '../../../services/candidato.service';
import { CandidaturaService } from '../../../services/candidatura.service';
import { EleicaoService } from '../../../services/eleicao.service';
import { PartidoService } from '../../../services/partido.service';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';
import type { TipoEstadoTela } from '../../../shared/components/estado-tela/estado-tela.component';
import { EstadoTelaComponent } from '../../../shared/components/estado-tela/estado-tela.component';
import { apenasDigitos, focarPrimeiroCampoInvalido } from '../../../shared/utils/validadores.util';

@Component({
	selector: 'app-candidaturas-page',
	templateUrl: './candidaturas.page.html',
	styleUrls: ['./candidaturas.page.scss'],
	imports: [
		CabecalhoSessaoComponent,
		EstadoTelaComponent,
		IonButton,
		IonContent,
		IonIcon,
		IonInput,
		IonItem,
		IonSelect,
		IonSelectOption,
		IonSpinner,
		ReactiveFormsModule,
	],
})
export class CandidaturasPage implements ViewWillEnter, TelaComAlteracoesPendentes {
	private readonly fb = inject(FormBuilder);
	private readonly route = inject(ActivatedRoute);
	private readonly eleicaoService = inject(EleicaoService);
	private readonly candidaturaService = inject(CandidaturaService);
	private readonly candidatoService = inject(CandidatoService);
	private readonly partidoService = inject(PartidoService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly alertCtrl = inject(AlertController);
	private readonly toastCtrl = inject(ToastController);
	private readonly elRef = inject(ElementRef<HTMLElement>);

	readonly rotuloCargo = ROTULO_CARGO;
	readonly rotuloStatus = ROTULO_STATUS_ELEICAO;
	readonly digitosPorCargo = DIGITOS_POR_CARGO;

	readonly eleicaoId = signal<number>(0);
	readonly eleicao = signal<EleicaoResposta | null>(null);
	readonly candidaturas = signal<CandidaturaResposta[]>([]);
	readonly candidatos = signal<CandidatoResposta[]>([]);
	readonly partidos = signal<PartidoResposta[]>([]);
	readonly filtroCargo = signal<Cargo | null>(null);
	readonly carregando = signal(false);
	readonly salvando = signal(false);
	readonly erro = signal<ErroApi | null>(null);
	readonly erroForm = signal<ErroApi | null>(null);
	readonly exibirFormulario = signal(false);
	readonly editando = signal<CandidaturaResposta | null>(null);

	readonly podeGerenciar = computed(() => this.eleicao()?.status === 'AGENDADA');
	readonly cargosPermitidos = computed<readonly Cargo[]>(() =>
		this.eleicao()?.turno === 2 ? CARGOS_SEGUNDO_TURNO : ORDEM_CARGOS,
	);
	readonly digitosSelecionados = computed(() => {
		const cargo = this.cargoFormulario();
		return DIGITOS_POR_CARGO[cargo];
	});
	readonly cargoFormulario = signal<Cargo>('PRESIDENTE');

	readonly estadoTela = computed<TipoEstadoTela>(() => {
		if (this.carregando() && !this.eleicao()) {
			return 'carregando';
		}
		if (this.erro()) {
			return 'erro';
		}
		return 'pronto';
	});

	readonly form = this.fb.nonNullable.group({
		candidato_id: [0, [Validators.required, Validators.min(1)]],
		partido_id: [0, [Validators.required, Validators.min(1)]],
		cargo: ['PRESIDENTE' as Cargo, [Validators.required]],
		numero: ['', [Validators.required]],
	});

	constructor() {
		addIcons({ addOutline, createOutline, trashOutline });
	}

	@HostListener('window:beforeunload', ['$event'])
	avisarAntesDeDescarregar(evento: BeforeUnloadEvent): void {
		if (this.temAlteracoesNaoSalvas()) {
			evento.preventDefault();
		}
	}

	temAlteracoesNaoSalvas(): boolean {
		return this.exibirFormulario() && this.form.dirty && !this.salvando();
	}

	ionViewWillEnter(): void {
		const id = Number(this.route.snapshot.paramMap.get('id'));
		this.eleicaoId.set(id);
		this.exibirFormulario.set(false);
		this.editando.set(null);
		this.form.markAsPristine();
		this.carregarDados();
	}

	carregarDados(): void {
		const id = this.eleicaoId();
		if (!id) {
			return;
		}
		this.carregando.set(true);
		this.erro.set(null);

		forkJoin({
			eleicao: this.eleicaoService.obterPorId(id),
			candidaturas: this.candidaturaService.listarPorEleicao(id, this.filtroCargo() ?? undefined),
			candidatos: this.candidatoService.listar({ pagina: 1, tamanho: 100 }),
			partidos: this.partidoService.listar(),
		})
			.pipe(finalize(() => this.carregando.set(false)))
			.subscribe({
				next: (res) => {
					this.eleicao.set(res.eleicao);
					this.candidaturas.set(res.candidaturas);
					this.candidatos.set(res.candidatos.itens);
					this.partidos.set(res.partidos);
				},
				error: (err: unknown) => {
					this.erro.set(this.errorMapper.mapear(err));
				},
			});
	}

	selecionarFiltroCargo(cargo: Cargo | null): void {
		this.filtroCargo.set(cargo);
		const id = this.eleicaoId();
		if (!id) {
			return;
		}
		this.carregando.set(true);
		this.candidaturaService
			.listarPorEleicao(id, cargo ?? undefined)
			.pipe(finalize(() => this.carregando.set(false)))
			.subscribe({
				next: (lista) => this.candidaturas.set(lista),
				error: (err: unknown) => this.erro.set(this.errorMapper.mapear(err)),
			});
	}

	abrirNovaCandidatura(): void {
		this.editando.set(null);
		this.erroForm.set(null);
		const primeiroCargo = this.cargosPermitidos()[0] ?? 'PRESIDENTE';
		this.cargoFormulario.set(primeiroCargo);
		this.form.reset({
			candidato_id: this.candidatos()[0]?.id ?? 0,
			partido_id: this.partidos()[0]?.id ?? 0,
			cargo: primeiroCargo,
			numero: '',
		});
		this.exibirFormulario.set(true);
	}

	abrirEdicao(item: CandidaturaResposta): void {
		this.editando.set(item);
		this.erroForm.set(null);
		this.cargoFormulario.set(item.cargo);
		this.form.reset({
			candidato_id: item.candidato.id,
			partido_id: item.partido.id,
			cargo: item.cargo,
			numero: item.numero,
		});
		this.exibirFormulario.set(true);
	}

	aoAlterarCargoForm(cargo: Cargo): void {
		this.cargoFormulario.set(cargo);
	}

	fecharFormulario(): void {
		this.exibirFormulario.set(false);
		this.editando.set(null);
		this.erroForm.set(null);
		this.form.markAsPristine();
	}

	salvar(): void {
		if (this.form.invalid) {
			this.form.markAllAsTouched();
			focarPrimeiroCampoInvalido(this.elRef.nativeElement);
			return;
		}

		const id = this.eleicaoId();
		const valores = this.form.getRawValue();
		const numeroLimpo = apenasDigitos(valores.numero);
		this.salvando.set(true);
		this.erroForm.set(null);

		const atual = this.editando();
		if (!atual) {
			const payload: NovaCandidatura = {
				candidato_id: Number(valores.candidato_id),
				partido_id: Number(valores.partido_id),
				cargo: valores.cargo,
				numero: numeroLimpo,
			};
			this.candidaturaService
				.criar(id, payload)
				.pipe(finalize(() => this.salvando.set(false)))
				.subscribe({
					next: () => {
						this.fecharFormulario();
						void this.mostrarToast('Candidatura registrada com sucesso.');
						this.carregarDados();
					},
					error: (err: unknown) => {
						this.erroForm.set(this.errorMapper.mapear(err));
					},
				});
			return;
		}

		const alteracao: AlteracaoCandidatura = {};
		if (valores.cargo !== atual.cargo) {
			alteracao.cargo = valores.cargo;
		}
		if (Number(valores.partido_id) !== atual.partido.id) {
			alteracao.partido_id = Number(valores.partido_id);
		}
		if (numeroLimpo !== atual.numero) {
			alteracao.numero = numeroLimpo;
		}

		if (Object.keys(alteracao).length === 0) {
			this.salvando.set(false);
			this.fecharFormulario();
			return;
		}

		this.candidaturaService
			.alterar(id, atual.id, alteracao)
			.pipe(finalize(() => this.salvando.set(false)))
			.subscribe({
				next: () => {
					this.fecharFormulario();
					void this.mostrarToast('Candidatura atualizada.');
					this.carregarDados();
				},
				error: (err: unknown) => {
					this.erroForm.set(this.errorMapper.mapear(err));
				},
			});
	}

	async confirmarRemocao(item: CandidaturaResposta): Promise<void> {
		const alerta = await this.alertCtrl.create({
			header: 'Remover candidatura',
			message: `Deseja remover “${item.candidato.nome_urna}” (${item.numero}) do cargo de ${ROTULO_CARGO[item.cargo]}?`,
			buttons: [
				{ text: 'Cancelar', role: 'cancel' },
				{
					text: 'Remover',
					role: 'destructive',
					handler: () => {
						this.executarRemocao(item);
					},
				},
			],
		});
		await alerta.present();
	}

	private executarRemocao(item: CandidaturaResposta): void {
		this.candidaturaService.remover(this.eleicaoId(), item.id).subscribe({
			next: () => {
				void this.mostrarToast('Candidatura removida.');
				this.carregarDados();
			},
			error: (err: unknown) => {
				this.erroForm.set(this.errorMapper.mapear(err));
			},
		});
	}

	private async mostrarToast(mensagem: string): Promise<void> {
		const toast = await this.toastCtrl.create({
			message: mensagem,
			color: 'success',
			duration: 2400,
			position: 'bottom',
		});
		await toast.present();
	}
}
