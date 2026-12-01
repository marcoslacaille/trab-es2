import type { OnDestroy } from '@angular/core';
import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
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
import {
	addOutline,
	chevronBackOutline,
	chevronForwardOutline,
	createOutline,
	searchOutline,
	trashOutline,
} from 'ionicons/icons';
import type { Subscription } from 'rxjs';
import { finalize, forkJoin } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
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
import {
	apenasDigitos,
	focarPrimeiroCampoInvalido,
	numeroValidoParaCargo,
} from '../../../shared/utils/validadores.util';

@Component({
	selector: 'app-candidaturas-page',
	templateUrl: './candidaturas.page.html',
	styleUrls: ['./candidaturas.page.scss'],
	imports: [
		CabecalhoSessaoComponent,
		EstadoTelaComponent,
		FormsModule,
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
export class CandidaturasPage implements ViewWillEnter, OnDestroy, TelaComAlteracoesPendentes {
	private readonly fb = inject(FormBuilder);
	private readonly route = inject(ActivatedRoute);
	private readonly session = inject(SessionService);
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
	readonly tamanhoPaginaCandidatos = 20;

	readonly eleicaoId = signal<number>(0);
	readonly eleicao = signal<EleicaoResposta | null>(null);
	readonly candidaturas = signal<CandidaturaResposta[]>([]);
	readonly candidatos = signal<CandidatoResposta[]>([]);
	readonly candidatoSelecionadoResumo = signal<CandidatoResposta | null>(null);
	readonly buscaCandidato = signal('');
	readonly paginaCandidatos = signal(1);
	readonly totalCandidatos = signal(0);
	readonly carregandoCandidatos = signal(false);
	readonly partidos = signal<PartidoResposta[]>([]);
	readonly filtroCargo = signal<Cargo | null>(null);
	readonly carregando = signal(false);
	readonly salvando = signal(false);
	readonly removendoId = signal<number | null>(null);
	readonly erro = signal<ErroApi | null>(null);
	readonly erroAcao = signal<ErroApi | null>(null);
	readonly erroForm = signal<ErroApi | null>(null);
	readonly exibirFormulario = signal(false);
	readonly editando = signal<CandidaturaResposta | null>(null);

	private subDados: Subscription | null = null;
	private subFiltro: Subscription | null = null;
	private subCandidatos: Subscription | null = null;
	private geracaoDados = 0;
	private geracaoCandidatos = 0;
	private buscaCandidatoAplicada = '';
	private readonly removerListenerSessao: () => void;

	readonly podeGerenciar = computed(() => this.eleicao()?.status === 'AGENDADA');
	readonly cargosPermitidos = computed<readonly Cargo[]>(() =>
		this.eleicao()?.turno === 2 ? CARGOS_SEGUNDO_TURNO : ORDEM_CARGOS,
	);
	readonly digitosSelecionados = computed(() => {
		const cargo = this.cargoFormulario();
		return DIGITOS_POR_CARGO[cargo];
	});
	readonly cargoFormulario = signal<Cargo>('PRESIDENTE');
	readonly totalPaginasCandidatos = computed(() =>
		Math.max(1, Math.ceil(this.totalCandidatos() / this.tamanhoPaginaCandidatos)),
	);
	readonly candidatosOpcoes = computed<CandidatoResposta[]>(() => {
		const lista = this.candidatos();
		const escolhido = this.candidatoSelecionadoResumo();
		if (escolhido && !lista.some((c) => c.id === escolhido.id)) {
			return [escolhido, ...lista];
		}
		return lista;
	});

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
		addIcons({
			addOutline,
			chevronBackOutline,
			chevronForwardOutline,
			createOutline,
			searchOutline,
			trashOutline,
		});
		this.removerListenerSessao = this.session.aoLimparSessao(() => {
			this.cancelarRequisicoes();
			this.eleicao.set(null);
			this.candidaturas.set([]);
			this.candidatos.set([]);
			this.candidatoSelecionadoResumo.set(null);
			this.partidos.set([]);
			this.exibirFormulario.set(false);
			this.editando.set(null);
			this.erro.set(null);
			this.erroAcao.set(null);
			this.erroForm.set(null);
			this.removendoId.set(null);
			this.form.markAsPristine();
		});
	}

	ngOnDestroy(): void {
		this.cancelarRequisicoes();
		this.removerListenerSessao();
	}

	@HostListener('window:beforeunload', ['$event'])
	avisarAntesDeDescarregar(evento: BeforeUnloadEvent): void {
		if (this.session.estaAutenticado() && this.temAlteracoesNaoSalvas()) {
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
		this.erroAcao.set(null);
		this.buscaCandidato.set('');
		this.buscaCandidatoAplicada = '';
		this.paginaCandidatos.set(1);
		this.candidatoSelecionadoResumo.set(null);
		this.form.markAsPristine();
		this.carregarDados();
	}

	carregarDados(): void {
		const id = this.eleicaoId();
		if (!id || !this.session.estaAutenticado()) {
			return;
		}
		this.subDados?.unsubscribe();
		this.subFiltro?.unsubscribe();
		this.geracaoDados += 1;
		const geracao = this.geracaoDados;

		this.carregando.set(true);
		this.erro.set(null);

		this.subDados = forkJoin({
			eleicao: this.eleicaoService.obterPorId(id),
			candidaturas: this.candidaturaService.listarPorEleicao(id, this.filtroCargo() ?? undefined),
			candidatos: this.candidatoService.listar({
				nome: this.buscaCandidatoAplicada || undefined,
				pagina: this.paginaCandidatos(),
				tamanho: this.tamanhoPaginaCandidatos,
			}),
			partidos: this.partidoService.listar(),
		})
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoDados) {
						this.carregando.set(false);
					}
				}),
			)
			.subscribe({
				next: (res) => {
					if (geracao !== this.geracaoDados || !this.session.estaAutenticado()) {
						return;
					}
					this.eleicao.set(res.eleicao);
					this.candidaturas.set(res.candidaturas);
					this.candidatos.set(res.candidatos.itens);
					this.totalCandidatos.set(res.candidatos.total);
					this.partidos.set(res.partidos);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoDados || !this.session.estaAutenticado()) {
						return;
					}
					this.erro.set(this.errorMapper.mapear(err));
				},
			});
	}

	selecionarFiltroCargo(cargo: Cargo | null): void {
		this.filtroCargo.set(cargo);
		const id = this.eleicaoId();
		if (!id || !this.session.estaAutenticado()) {
			return;
		}
		this.subFiltro?.unsubscribe();
		this.geracaoDados += 1;
		const geracao = this.geracaoDados;

		this.carregando.set(true);
		this.erroAcao.set(null);
		this.subFiltro = this.candidaturaService
			.listarPorEleicao(id, cargo ?? undefined)
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoDados) {
						this.carregando.set(false);
					}
				}),
			)
			.subscribe({
				next: (lista) => {
					if (geracao !== this.geracaoDados || !this.session.estaAutenticado()) {
						return;
					}
					this.candidaturas.set(lista);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoDados || !this.session.estaAutenticado()) {
						return;
					}
					this.erro.set(this.errorMapper.mapear(err));
				},
			});
	}

	aoDigitarBuscaCandidato(valor: string | null | undefined): void {
		this.buscaCandidato.set(valor ?? '');
	}

	buscarCandidatosSeletor(): void {
		this.buscaCandidatoAplicada = this.buscaCandidato().trim();
		this.paginaCandidatos.set(1);
		this.carregarPaginaCandidatos();
	}

	mudarPaginaCandidatos(delta: number): void {
		const proxima = this.paginaCandidatos() + delta;
		if (proxima < 1 || proxima > this.totalPaginasCandidatos()) {
			return;
		}
		this.paginaCandidatos.set(proxima);
		this.carregarPaginaCandidatos();
	}

	aoSelecionarCandidato(candidatoId: number): void {
		const id = Number(candidatoId);
		const encontrado = this.candidatosOpcoes().find((c) => c.id === id) ?? null;
		if (encontrado) {
			this.candidatoSelecionadoResumo.set(encontrado);
		}
	}

	abrirNovaCandidatura(): void {
		this.editando.set(null);
		this.erroForm.set(null);
		this.erroAcao.set(null);
		const primeiroCargo = this.cargosPermitidos()[0] ?? 'PRESIDENTE';
		const primeiroCandidato = this.candidatos()[0] ?? null;
		this.candidatoSelecionadoResumo.set(primeiroCandidato);
		this.cargoFormulario.set(primeiroCargo);
		this.form.reset({
			candidato_id: primeiroCandidato?.id ?? 0,
			partido_id: this.partidos()[0]?.id ?? 0,
			cargo: primeiroCargo,
			numero: '',
		});
		this.exibirFormulario.set(true);
	}

	abrirEdicao(item: CandidaturaResposta): void {
		this.editando.set(item);
		this.erroForm.set(null);
		this.erroAcao.set(null);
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
		this.candidatoSelecionadoResumo.set(null);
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
		if (!numeroValidoParaCargo(numeroLimpo, valores.cargo)) {
			this.erroForm.set({
				status: 422,
				codigo: 'NUMERO_INVALIDO_PARA_CARGO',
				mensagem: `O número para ${ROTULO_CARGO[valores.cargo]} deve ter exatamente ${DIGITOS_POR_CARGO[valores.cargo]} dígitos e não pode começar com 0.`,
				detalhes: {},
				campos: {},
				ehErroRede: false,
			});
			return;
		}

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
		if (this.removendoId() !== null) {
			return;
		}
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

	private carregarPaginaCandidatos(): void {
		if (!this.session.estaAutenticado()) {
			return;
		}
		this.subCandidatos?.unsubscribe();
		this.geracaoCandidatos += 1;
		const geracao = this.geracaoCandidatos;
		this.carregandoCandidatos.set(true);

		this.subCandidatos = this.candidatoService
			.listar({
				nome: this.buscaCandidatoAplicada || undefined,
				pagina: this.paginaCandidatos(),
				tamanho: this.tamanhoPaginaCandidatos,
			})
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoCandidatos) {
						this.carregandoCandidatos.set(false);
					}
				}),
			)
			.subscribe({
				next: (pagina) => {
					if (geracao !== this.geracaoCandidatos || !this.session.estaAutenticado()) {
						return;
					}
					if (pagina.itens.length === 0 && pagina.total > 0 && this.paginaCandidatos() > 1) {
						const ultimaValida = Math.max(
							1,
							Math.ceil(pagina.total / this.tamanhoPaginaCandidatos),
						);
						this.paginaCandidatos.set(ultimaValida);
						this.carregarPaginaCandidatos();
						return;
					}
					this.candidatos.set(pagina.itens);
					this.totalCandidatos.set(pagina.total);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoCandidatos || !this.session.estaAutenticado()) {
						return;
					}
					this.erroForm.set(this.errorMapper.mapear(err));
				},
			});
	}

	private executarRemocao(item: CandidaturaResposta): void {
		this.erroAcao.set(null);
		this.removendoId.set(item.id);
		this.candidaturaService
			.remover(this.eleicaoId(), item.id)
			.pipe(finalize(() => this.removendoId.set(null)))
			.subscribe({
				next: () => {
					void this.mostrarToast('Candidatura removida.');
					this.carregarDados();
				},
				error: (err: unknown) => {
					this.erroAcao.set(this.errorMapper.mapear(err));
				},
			});
	}

	private cancelarRequisicoes(): void {
		this.geracaoDados += 1;
		this.geracaoCandidatos += 1;
		this.subDados?.unsubscribe();
		this.subDados = null;
		this.subFiltro?.unsubscribe();
		this.subFiltro = null;
		this.subCandidatos?.unsubscribe();
		this.subCandidatos = null;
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
