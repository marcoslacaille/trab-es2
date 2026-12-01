import type { OnDestroy } from '@angular/core';
import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { ViewWillEnter } from '@ionic/angular';
import {
	AlertController,
	IonButton,
	IonContent,
	IonIcon,
	IonInput,
	IonItem,
	IonLabel,
	IonRefresher,
	IonRefresherContent,
	IonSegment,
	IonSegmentButton,
	IonSpinner,
	ModalController,
	ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
	addOutline,
	chevronBackOutline,
	chevronForwardOutline,
	closeOutline,
	createOutline,
	eyeOutline,
	searchOutline,
	trashOutline,
} from 'ionicons/icons';
import type { Subscription } from 'rxjs';
import { finalize } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import type { ErroApi } from '../../../core/errors/error-mapper.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import type { TelaComAlteracoesPendentes } from '../../../core/guards/alteracoes-nao-salvas.guard';
import type {
	AlteracaoCandidato,
	AlteracaoEleitor,
	CandidatoResposta,
	EleitorResposta,
	NovoCandidato,
	NovoEleitor,
	NovoPartido,
	PartidoResposta,
} from '../../../core/types/dominio.types';
import { CandidatoService } from '../../../services/candidato.service';
import { EleitorService } from '../../../services/eleitor.service';
import { PartidoService } from '../../../services/partido.service';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';
import type { TipoEstadoTela } from '../../../shared/components/estado-tela/estado-tela.component';
import { EstadoTelaComponent } from '../../../shared/components/estado-tela/estado-tela.component';
import { ModalServidorComponent } from '../../../shared/components/modal-servidor/modal-servidor.component';
import {
	apenasDigitos,
	cpfValido,
	focarPrimeiroCampoInvalido,
	formatarCpf,
	formatarDataBr,
	formatarDataHoraBr,
	tituloEleitorValido,
} from '../../../shared/utils/validadores.util';

type AbaCadastro = 'eleitores' | 'candidatos' | 'partidos';

@Component({
	selector: 'app-cadastros-page',
	templateUrl: './cadastros.page.html',
	styleUrls: ['./cadastros.page.scss'],
	imports: [
		CabecalhoSessaoComponent,
		EstadoTelaComponent,
		FormsModule,
		IonButton,
		IonContent,
		IonIcon,
		IonInput,
		IonItem,
		IonLabel,
		IonRefresher,
		IonRefresherContent,
		IonSegment,
		IonSegmentButton,
		IonSpinner,
		ReactiveFormsModule,
	],
})
export class CadastrosPage implements ViewWillEnter, OnDestroy, TelaComAlteracoesPendentes {
	private readonly fb = inject(FormBuilder);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly session = inject(SessionService);
	private readonly eleitorService = inject(EleitorService);
	private readonly candidatoService = inject(CandidatoService);
	private readonly partidoService = inject(PartidoService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly alertCtrl = inject(AlertController);
	private readonly toastCtrl = inject(ToastController);
	private readonly modalCtrl = inject(ModalController);
	private readonly elRef = inject(ElementRef<HTMLElement>);

	readonly aba = signal<AbaCadastro>('eleitores');
	readonly buscaTexto = signal('');
	readonly paginaAtual = signal(1);
	readonly tamanhoPagina = 10;
	readonly totalRegistros = signal(0);

	readonly eleitores = signal<EleitorResposta[]>([]);
	readonly candidatos = signal<CandidatoResposta[]>([]);
	readonly partidos = signal<PartidoResposta[]>([]);

	readonly detalheEleitor = signal<EleitorResposta | null>(null);
	readonly detalheCandidato = signal<CandidatoResposta | null>(null);

	readonly carregando = signal(false);
	readonly salvando = signal(false);
	readonly erroLista = signal<ErroApi | null>(null);
	readonly erroAcao = signal<ErroApi | null>(null);
	readonly erroForm = signal<ErroApi | null>(null);

	readonly exibirForm = signal(false);
	readonly editandoEleitor = signal<EleitorResposta | null>(null);
	readonly editandoCandidato = signal<CandidatoResposta | null>(null);

	private subLista: Subscription | null = null;
	private subDetalhe: Subscription | null = null;
	private geracaoLista = 0;
	private readonly removerListenerSessao: () => void;

	readonly totalPaginas = computed(() =>
		Math.max(1, Math.ceil(this.totalRegistros() / this.tamanhoPagina)),
	);

	readonly listaVazia = computed(() => {
		switch (this.aba()) {
			case 'eleitores':
				return this.eleitores().length === 0;
			case 'candidatos':
				return this.candidatos().length === 0;
			case 'partidos':
				return this.partidos().length === 0;
		}
	});

	readonly estadoTela = computed<TipoEstadoTela>(() => {
		if (this.carregando() && this.listaVazia()) {
			return 'carregando';
		}
		if (this.erroLista()) {
			return 'erro';
		}
		if (this.listaVazia()) {
			return 'vazio';
		}
		return 'pronto';
	});

	readonly formEleitor = this.fb.nonNullable.group({
		nome: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
		cpf: [''],
		titulo_eleitor: [''],
		data_nascimento: ['', [Validators.required]],
		senha: [''],
	});

	readonly formCandidato = this.fb.nonNullable.group({
		nome: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
		nome_urna: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(30)]],
		cpf: [''],
		data_nascimento: ['', [Validators.required]],
		senha: [''],
	});

	readonly formPartido = this.fb.nonNullable.group({
		sigla: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(10)]],
		nome: ['', [Validators.required]],
		numero: ['', [Validators.required]],
	});

	constructor() {
		addIcons({
			addOutline,
			chevronBackOutline,
			chevronForwardOutline,
			closeOutline,
			createOutline,
			eyeOutline,
			searchOutline,
			trashOutline,
		});
		this.removerListenerSessao = this.session.aoLimparSessao(() => {
			this.cancelarRequisicoes();
			this.fecharFormulariosEDetalhes();
			this.eleitores.set([]);
			this.candidatos.set([]);
			this.partidos.set([]);
			this.totalRegistros.set(0);
			this.erroLista.set(null);
			this.carregando.set(false);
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
		if (!this.exibirForm() || this.salvando()) {
			return false;
		}
		if (this.aba() === 'eleitores') {
			return this.formEleitor.dirty;
		}
		if (this.aba() === 'candidatos') {
			return this.formCandidato.dirty;
		}
		return this.formPartido.dirty;
	}

	ionViewWillEnter(): void {
		const abaParam = this.route.snapshot.queryParamMap.get('aba');
		if (abaParam === 'eleitores' || abaParam === 'candidatos' || abaParam === 'partidos') {
			this.aba.set(abaParam);
		}
		const buscaParam = this.route.snapshot.queryParamMap.get('busca');
		if (buscaParam !== null) {
			this.buscaTexto.set(buscaParam);
		}
		const paginaParam = Number(this.route.snapshot.queryParamMap.get('pagina'));
		if (Number.isInteger(paginaParam) && paginaParam >= 1) {
			this.paginaAtual.set(paginaParam);
		}
		this.carregarConsultaAtual();
	}

	alterarAba(valor: string | number | undefined): void {
		const nova = (valor as AbaCadastro) || 'eleitores';
		if (nova === this.aba()) {
			return;
		}
		if (
			this.temAlteracoesNaoSalvas() &&
			!window.confirm('Existem alterações não salvas no formulário. Deseja trocar de aba?')
		) {
			return;
		}
		this.cancelarRequisicoes();
		this.aba.set(nova);
		this.buscaTexto.set('');
		this.paginaAtual.set(1);
		this.totalRegistros.set(0);
		this.fecharFormulariosEDetalhes();
		this.sincronizarUrl();
		this.carregarAbaAtual();
	}

	aoDigitarBusca(valor: string | null | undefined): void {
		this.buscaTexto.set(valor ?? '');
	}

	executarBusca(): void {
		this.paginaAtual.set(1);
		this.erroAcao.set(null);
		this.detalheEleitor.set(null);
		this.detalheCandidato.set(null);
		this.sincronizarUrl();
		this.carregarConsultaAtual();
	}

	limparBusca(): void {
		this.buscaTexto.set('');
		this.paginaAtual.set(1);
		this.detalheEleitor.set(null);
		this.detalheCandidato.set(null);
		this.sincronizarUrl();
		this.carregarAbaAtual();
	}

	mudarPagina(delta: number): void {
		const proxima = this.paginaAtual() + delta;
		if (proxima < 1 || proxima > this.totalPaginas()) {
			return;
		}
		this.paginaAtual.set(proxima);
		this.sincronizarUrl();
		this.carregarAbaAtual();
	}

	carregarAbaAtual(eventoRefresher?: CustomEvent): void {
		if (!this.session.estaAutenticado()) {
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
			return;
		}
		this.subLista?.unsubscribe();
		this.geracaoLista += 1;
		const geracao = this.geracaoLista;
		const abaAtual = this.aba();

		this.carregando.set(true);
		this.erroLista.set(null);

		const finalizar = () => {
			if (geracao === this.geracaoLista) {
				this.carregando.set(false);
			}
			(eventoRefresher?.target as HTMLIonRefresherElement | undefined)?.complete();
		};

		if (abaAtual === 'eleitores') {
			this.subLista = this.eleitorService
				.listar({
					nome: this.buscaTexto().trim() || undefined,
					pagina: this.paginaAtual(),
					tamanho: this.tamanhoPagina,
				})
				.pipe(finalize(finalizar))
				.subscribe({
					next: (pagina) => {
						if (
							geracao !== this.geracaoLista ||
							this.aba() !== 'eleitores' ||
							!this.session.estaAutenticado()
						) {
							return;
						}
						if (pagina.itens.length === 0 && pagina.total > 0 && this.paginaAtual() > 1) {
							this.ajustarParaUltimaPaginaValida(pagina.total);
							return;
						}
						this.eleitores.set(pagina.itens);
						this.totalRegistros.set(pagina.total);
					},
					error: (err: unknown) => {
						if (geracao !== this.geracaoLista || !this.session.estaAutenticado()) {
							return;
						}
						this.eleitores.set([]);
						this.erroLista.set(this.errorMapper.mapear(err));
					},
				});
			return;
		}

		if (abaAtual === 'candidatos') {
			this.subLista = this.candidatoService
				.listar({
					nome: this.buscaTexto().trim() || undefined,
					pagina: this.paginaAtual(),
					tamanho: this.tamanhoPagina,
				})
				.pipe(finalize(finalizar))
				.subscribe({
					next: (pagina) => {
						if (
							geracao !== this.geracaoLista ||
							this.aba() !== 'candidatos' ||
							!this.session.estaAutenticado()
						) {
							return;
						}
						if (pagina.itens.length === 0 && pagina.total > 0 && this.paginaAtual() > 1) {
							this.ajustarParaUltimaPaginaValida(pagina.total);
							return;
						}
						this.candidatos.set(pagina.itens);
						this.totalRegistros.set(pagina.total);
					},
					error: (err: unknown) => {
						if (geracao !== this.geracaoLista || !this.session.estaAutenticado()) {
							return;
						}
						this.candidatos.set([]);
						this.erroLista.set(this.errorMapper.mapear(err));
					},
				});
			return;
		}

		this.subLista = this.partidoService
			.listar()
			.pipe(finalize(finalizar))
			.subscribe({
				next: (lista) => {
					if (
						geracao !== this.geracaoLista ||
						this.aba() !== 'partidos' ||
						!this.session.estaAutenticado()
					) {
						return;
					}
					this.partidos.set(lista);
					this.totalRegistros.set(lista.length);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoLista || !this.session.estaAutenticado()) {
						return;
					}
					this.partidos.set([]);
					this.erroLista.set(this.errorMapper.mapear(err));
				},
			});
	}

	abrirNovoCadastro(): void {
		this.fecharFormulariosEDetalhes();
		this.erroForm.set(null);
		this.exibirForm.set(true);

		if (this.aba() === 'eleitores') {
			this.formEleitor.reset({
				nome: '',
				cpf: '',
				titulo_eleitor: '',
				data_nascimento: '',
				senha: '',
			});
		} else if (this.aba() === 'candidatos') {
			this.formCandidato.reset({
				nome: '',
				nome_urna: '',
				cpf: '',
				data_nascimento: '',
				senha: '',
			});
		} else {
			this.formPartido.reset({
				sigla: '',
				nome: '',
				numero: '',
			});
		}
	}

	verDetalheEleitor(id: number): void {
		this.erroAcao.set(null);
		this.subDetalhe?.unsubscribe();
		this.subDetalhe = this.eleitorService.obterPorId(id).subscribe({
			next: (dados) => {
				if (this.aba() === 'eleitores' && this.session.estaAutenticado()) {
					this.detalheEleitor.set(dados);
				}
			},
			error: (err: unknown) => this.erroAcao.set(this.errorMapper.mapear(err)),
		});
	}

	verDetalheCandidato(id: number): void {
		this.erroAcao.set(null);
		this.subDetalhe?.unsubscribe();
		this.subDetalhe = this.candidatoService.obterPorId(id).subscribe({
			next: (dados) => {
				if (this.aba() === 'candidatos' && this.session.estaAutenticado()) {
					this.detalheCandidato.set(dados);
				}
			},
			error: (err: unknown) => this.erroAcao.set(this.errorMapper.mapear(err)),
		});
	}

	editarEleitor(item: EleitorResposta): void {
		this.fecharFormulariosEDetalhes();
		this.editandoEleitor.set(item);
		this.formEleitor.reset({
			nome: item.nome,
			cpf: formatarCpf(item.cpf),
			titulo_eleitor: item.titulo_eleitor,
			data_nascimento: item.data_nascimento,
			senha: '',
		});
		this.exibirForm.set(true);
	}

	editarCandidato(item: CandidatoResposta): void {
		this.fecharFormulariosEDetalhes();
		this.editandoCandidato.set(item);
		this.formCandidato.reset({
			nome: item.nome,
			nome_urna: item.nome_urna,
			cpf: formatarCpf(item.cpf),
			data_nascimento: item.data_nascimento,
			senha: '',
		});
		this.exibirForm.set(true);
	}

	fecharFormulariosEDetalhes(): void {
		this.exibirForm.set(false);
		this.editandoEleitor.set(null);
		this.editandoCandidato.set(null);
		this.detalheEleitor.set(null);
		this.detalheCandidato.set(null);
		this.erroForm.set(null);
		this.erroAcao.set(null);
		this.formEleitor.markAsPristine();
		this.formCandidato.markAsPristine();
		this.formPartido.markAsPristine();
	}

	erroCampo(campo: string): string | null {
		return this.erroForm()?.campos[campo] ?? null;
	}

	salvarEleitor(): void {
		if (this.formEleitor.invalid) {
			this.formEleitor.markAllAsTouched();
			focarPrimeiroCampoInvalido(this.elRef.nativeElement);
			return;
		}
		const v = this.formEleitor.getRawValue();
		this.salvando.set(true);
		this.erroForm.set(null);

		const atual = this.editandoEleitor();
		if (!atual) {
			const camposInvalidos: Record<string, string> = {};
			if (!cpfValido(v.cpf)) {
				camposInvalidos['cpf'] = 'Informe um CPF válido com 11 dígitos.';
			}
			if (!tituloEleitorValido(v.titulo_eleitor)) {
				camposInvalidos['titulo_eleitor'] = 'O título de eleitor deve ter exatamente 12 dígitos.';
			}
			if (Object.keys(camposInvalidos).length > 0) {
				this.salvando.set(false);
				this.erroForm.set({
					status: 422,
					codigo: 'DADOS_INVALIDOS',
					mensagem: 'Corrija os campos destacados antes de cadastrar o eleitor.',
					detalhes: {},
					campos: camposInvalidos,
					ehErroRede: false,
				});
				return;
			}
			const payload: NovoEleitor = {
				nome: v.nome.trim(),
				cpf: apenasDigitos(v.cpf),
				titulo_eleitor: apenasDigitos(v.titulo_eleitor),
				data_nascimento: v.data_nascimento,
				senha: v.senha,
			};
			this.eleitorService
				.cadastrar(payload)
				.pipe(finalize(() => this.salvando.set(false)))
				.subscribe({
					next: () => {
						this.fecharFormulariosEDetalhes();
						void this.mostrarToast('Eleitor cadastrado com sucesso.');
						this.carregarAbaAtual();
					},
					error: (err: unknown) => this.erroForm.set(this.errorMapper.mapear(err)),
				});
			return;
		}

		// PATCH /eleitores/{id} proíbe CPF e título (extra="forbid"): enviar só campos editáveis alterados.
		const alteracao: AlteracaoEleitor = {};
		const nomeLimpo = v.nome.trim();
		if (nomeLimpo !== atual.nome) {
			alteracao.nome = nomeLimpo;
		}
		if (v.data_nascimento !== atual.data_nascimento) {
			alteracao.data_nascimento = v.data_nascimento;
		}
		if (v.senha.trim().length > 0) {
			alteracao.senha = v.senha;
		}

		if (Object.keys(alteracao).length === 0) {
			this.salvando.set(false);
			this.fecharFormulariosEDetalhes();
			return;
		}

		this.eleitorService
			.alterar(atual.id, alteracao)
			.pipe(finalize(() => this.salvando.set(false)))
			.subscribe({
				next: () => {
					this.fecharFormulariosEDetalhes();
					void this.mostrarToast('Eleitor atualizado com sucesso.');
					this.carregarAbaAtual();
				},
				error: (err: unknown) => this.erroForm.set(this.errorMapper.mapear(err)),
			});
	}

	salvarCandidato(): void {
		if (this.formCandidato.invalid) {
			this.formCandidato.markAllAsTouched();
			focarPrimeiroCampoInvalido(this.elRef.nativeElement);
			return;
		}
		const v = this.formCandidato.getRawValue();
		this.salvando.set(true);
		this.erroForm.set(null);

		const atual = this.editandoCandidato();
		if (!atual) {
			if (!cpfValido(v.cpf)) {
				this.salvando.set(false);
				this.erroForm.set({
					status: 422,
					codigo: 'DADOS_INVALIDOS',
					mensagem: 'Corrija os campos destacados antes de cadastrar o candidato.',
					detalhes: {},
					campos: { cpf: 'Informe um CPF válido com 11 dígitos.' },
					ehErroRede: false,
				});
				return;
			}
			const payload: NovoCandidato = {
				nome: v.nome.trim(),
				nome_urna: v.nome_urna.trim(),
				cpf: apenasDigitos(v.cpf),
				data_nascimento: v.data_nascimento,
				senha: v.senha,
			};
			this.candidatoService
				.cadastrar(payload)
				.pipe(finalize(() => this.salvando.set(false)))
				.subscribe({
					next: () => {
						this.fecharFormulariosEDetalhes();
						void this.mostrarToast('Candidato cadastrado com sucesso.');
						this.carregarAbaAtual();
					},
					error: (err: unknown) => this.erroForm.set(this.errorMapper.mapear(err)),
				});
			return;
		}

		// PATCH /candidatos/{id} proíbe CPF (extra="forbid"): enviar só campos editáveis alterados.
		const alteracao: AlteracaoCandidato = {};
		const nomeLimpo = v.nome.trim();
		const urnaLimpo = v.nome_urna.trim();
		if (nomeLimpo !== atual.nome) {
			alteracao.nome = nomeLimpo;
		}
		if (urnaLimpo !== atual.nome_urna) {
			alteracao.nome_urna = urnaLimpo;
		}
		if (v.data_nascimento !== atual.data_nascimento) {
			alteracao.data_nascimento = v.data_nascimento;
		}
		if (v.senha.trim().length > 0) {
			alteracao.senha = v.senha;
		}

		if (Object.keys(alteracao).length === 0) {
			this.salvando.set(false);
			this.fecharFormulariosEDetalhes();
			return;
		}

		this.candidatoService
			.alterar(atual.id, alteracao)
			.pipe(finalize(() => this.salvando.set(false)))
			.subscribe({
				next: () => {
					this.fecharFormulariosEDetalhes();
					void this.mostrarToast('Candidato atualizado com sucesso.');
					this.carregarAbaAtual();
				},
				error: (err: unknown) => this.erroForm.set(this.errorMapper.mapear(err)),
			});
	}

	salvarPartido(): void {
		if (this.formPartido.invalid) {
			this.formPartido.markAllAsTouched();
			focarPrimeiroCampoInvalido(this.elRef.nativeElement);
			return;
		}
		const v = this.formPartido.getRawValue();
		const payload: NovoPartido = {
			sigla: v.sigla.trim().toUpperCase(),
			nome: v.nome.trim(),
			numero: Number(apenasDigitos(v.numero)),
		};

		this.salvando.set(true);
		this.erroForm.set(null);

		this.partidoService
			.cadastrar(payload)
			.pipe(finalize(() => this.salvando.set(false)))
			.subscribe({
				next: () => {
					this.fecharFormulariosEDetalhes();
					void this.mostrarToast('Partido cadastrado com sucesso.');
					this.carregarAbaAtual();
				},
				error: (err: unknown) => this.erroForm.set(this.errorMapper.mapear(err)),
			});
	}

	async confirmarExclusaoEleitor(item: EleitorResposta): Promise<void> {
		const alerta = await this.alertCtrl.create({
			header: 'Excluir eleitor',
			message: `Deseja excluir “${item.nome}”? A API bloqueia a exclusão se o eleitor já tiver participado de alguma eleição.`,
			buttons: [
				{ text: 'Cancelar', role: 'cancel' },
				{
					text: 'Excluir',
					role: 'destructive',
					handler: () => {
						this.executarExclusaoEleitor(item.id);
					},
				},
			],
		});
		await alerta.present();
	}

	async confirmarExclusaoCandidato(item: CandidatoResposta): Promise<void> {
		const alerta = await this.alertCtrl.create({
			header: 'Excluir candidato',
			message: `Deseja excluir “${item.nome_urna}”? A API bloqueia a exclusão se houver candidaturas vinculadas.`,
			buttons: [
				{ text: 'Cancelar', role: 'cancel' },
				{
					text: 'Excluir',
					role: 'destructive',
					handler: () => {
						this.executarExclusaoCandidato(item.id);
					},
				},
			],
		});
		await alerta.present();
	}

	cpfMascarado(cpf: string): string {
		return formatarCpf(cpf);
	}

	dataBr(iso: string): string {
		return formatarDataBr(iso);
	}

	dataHoraBr(iso: string): string {
		return formatarDataHoraBr(iso);
	}

	async abrirServidor(): Promise<void> {
		const modal = await this.modalCtrl.create({
			component: ModalServidorComponent,
		});
		await modal.present();
		const { role } = await modal.onWillDismiss();
		if (role === 'saved' && this.session.estaAutenticado()) {
			this.carregarConsultaAtual();
		}
	}

	private carregarConsultaAtual(): void {
		// Busca por "#ID" consulta diretamente a rota GET /{recurso}/{id}, útil para localizar ou testar 404.
		const termo = this.buscaTexto().trim();
		if (termo.startsWith('#') && this.aba() !== 'partidos') {
			const idNumerico = Number(termo.slice(1));
			if (Number.isInteger(idNumerico) && idNumerico > 0) {
				this.buscarPorId(idNumerico);
				return;
			}
		}
		this.carregarAbaAtual();
	}

	private ajustarParaUltimaPaginaValida(total: number): void {
		const ultimaValida = Math.max(1, Math.ceil(total / this.tamanhoPagina));
		this.paginaAtual.set(ultimaValida);
		this.sincronizarUrl();
		this.carregarAbaAtual();
	}

	private cancelarRequisicoes(): void {
		this.geracaoLista += 1;
		this.subLista?.unsubscribe();
		this.subLista = null;
		this.subDetalhe?.unsubscribe();
		this.subDetalhe = null;
	}

	private sincronizarUrl(): void {
		const busca = this.buscaTexto().trim();
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams: {
				aba: this.aba(),
				busca: busca || null,
				pagina: this.paginaAtual() > 1 ? this.paginaAtual() : null,
			},
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

	private buscarPorId(id: number): void {
		if (!this.session.estaAutenticado()) {
			return;
		}
		this.subLista?.unsubscribe();
		this.geracaoLista += 1;
		const geracao = this.geracaoLista;

		this.carregando.set(true);
		this.erroLista.set(null);

		if (this.aba() === 'eleitores') {
			this.subLista = this.eleitorService
				.obterPorId(id)
				.pipe(
					finalize(() => {
						if (geracao === this.geracaoLista) {
							this.carregando.set(false);
						}
					}),
				)
				.subscribe({
					next: (item) => {
						if (
							geracao !== this.geracaoLista ||
							this.aba() !== 'eleitores' ||
							!this.session.estaAutenticado()
						) {
							return;
						}
						this.eleitores.set([item]);
						this.totalRegistros.set(1);
						this.detalheEleitor.set(item);
					},
					error: (err: unknown) => {
						if (geracao !== this.geracaoLista || !this.session.estaAutenticado()) {
							return;
						}
						this.eleitores.set([]);
						this.totalRegistros.set(0);
						this.erroLista.set(this.errorMapper.mapear(err));
					},
				});
			return;
		}

		if (this.aba() === 'candidatos') {
			this.subLista = this.candidatoService
				.obterPorId(id)
				.pipe(
					finalize(() => {
						if (geracao === this.geracaoLista) {
							this.carregando.set(false);
						}
					}),
				)
				.subscribe({
					next: (item) => {
						if (
							geracao !== this.geracaoLista ||
							this.aba() !== 'candidatos' ||
							!this.session.estaAutenticado()
						) {
							return;
						}
						this.candidatos.set([item]);
						this.totalRegistros.set(1);
						this.detalheCandidato.set(item);
					},
					error: (err: unknown) => {
						if (geracao !== this.geracaoLista || !this.session.estaAutenticado()) {
							return;
						}
						this.candidatos.set([]);
						this.totalRegistros.set(0);
						this.erroLista.set(this.errorMapper.mapear(err));
					},
				});
			return;
		}

		this.carregando.set(false);
		this.carregarAbaAtual();
	}

	private executarExclusaoEleitor(id: number): void {
		this.erroAcao.set(null);
		this.eleitorService.excluir(id).subscribe({
			next: () => {
				if (this.detalheEleitor()?.id === id) {
					this.detalheEleitor.set(null);
				}
				void this.mostrarToast('Eleitor excluído.');
				this.carregarAbaAtual();
			},
			error: (err: unknown) => this.erroAcao.set(this.errorMapper.mapear(err)),
		});
	}

	private executarExclusaoCandidato(id: number): void {
		this.erroAcao.set(null);
		this.candidatoService.excluir(id).subscribe({
			next: () => {
				if (this.detalheCandidato()?.id === id) {
					this.detalheCandidato.set(null);
				}
				void this.mostrarToast('Candidato excluído.');
				this.carregarAbaAtual();
			},
			error: (err: unknown) => this.erroAcao.set(this.errorMapper.mapear(err)),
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
