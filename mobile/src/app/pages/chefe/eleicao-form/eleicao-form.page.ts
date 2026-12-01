import type { OnDestroy } from '@angular/core';
import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { ViewWillEnter, ViewWillLeave } from '@ionic/angular';
import {
	IonButton,
	IonContent,
	IonInput,
	IonItem,
	IonSelect,
	IonSelectOption,
	IonSpinner,
	ToastController,
} from '@ionic/angular';
import type { Subscription } from 'rxjs';
import { finalize } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import type { ErroApi } from '../../../core/errors/error-mapper.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import type { TelaComAlteracoesPendentes } from '../../../core/guards/alteracoes-nao-salvas.guard';
import type { AlteracaoEleicao, EleicaoResposta, NovaEleicao } from '../../../core/types/dominio.types';
import { EleicaoService } from '../../../services/eleicao.service';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';
import type { TipoEstadoTela } from '../../../shared/components/estado-tela/estado-tela.component';
import { EstadoTelaComponent } from '../../../shared/components/estado-tela/estado-tela.component';
import {
	dataHojeIso,
	focarPrimeiroCampoInvalido,
	formatarHoraCurta,
} from '../../../shared/utils/validadores.util';

@Component({
	selector: 'app-eleicao-form-page',
	templateUrl: './eleicao-form.page.html',
	styleUrls: ['./eleicao-form.page.scss'],
	imports: [
		CabecalhoSessaoComponent,
		EstadoTelaComponent,
		IonButton,
		IonContent,
		IonInput,
		IonItem,
		IonSelect,
		IonSelectOption,
		IonSpinner,
		ReactiveFormsModule,
	],
})
export class EleicaoFormPage implements ViewWillEnter, ViewWillLeave, OnDestroy, TelaComAlteracoesPendentes {
	private readonly fb = inject(FormBuilder);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly session = inject(SessionService);
	private readonly eleicaoService = inject(EleicaoService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly toastCtrl = inject(ToastController);
	private readonly elRef = inject(ElementRef<HTMLElement>);

	private subCarga: Subscription | null = null;
	private subSalvar: Subscription | null = null;
	private geracaoOperacao = 0;
	private readonly removerListenerSessao: () => void;

	readonly eleicaoId = signal<number | null>(null);
	readonly original = signal<EleicaoResposta | null>(null);
	readonly carregando = signal(false);
	readonly salvando = signal(false);
	readonly erroCarga = signal<ErroApi | null>(null);
	readonly erroEnvio = signal<ErroApi | null>(null);

	readonly modoEdicao = computed(() => this.eleicaoId() !== null);
	readonly tituloPagina = computed(() => (this.modoEdicao() ? 'Editar eleição' : 'Nova eleição'));
	readonly estadoTela = computed<TipoEstadoTela>(() => {
		if (this.carregando()) {
			return 'carregando';
		}
		if (this.erroCarga()) {
			return 'erro';
		}
		return 'pronto';
	});

	readonly form = this.fb.nonNullable.group({
		descricao: ['', [Validators.required, Validators.maxLength(120)]],
		data: [dataHojeIso(), [Validators.required]],
		turno: [1, [Validators.required]],
		horario_abertura: ['08:00', [Validators.required]],
		horario_encerramento: ['17:00', [Validators.required]],
	});

	constructor() {
		this.removerListenerSessao = this.session.aoLimparSessao(() => {
			this.cancelarOperacoes();
			this.original.set(null);
			this.erroCarga.set(null);
			this.erroEnvio.set(null);
			this.form.markAsPristine();
		});
	}

	ionViewWillLeave(): void {
		this.cancelarOperacoes();
	}

	ngOnDestroy(): void {
		this.cancelarOperacoes();
		this.removerListenerSessao();
	}

	@HostListener('window:beforeunload', ['$event'])
	avisarAntesDeDescarregar(evento: BeforeUnloadEvent): void {
		if (this.session.estaAutenticado() && this.temAlteracoesNaoSalvas()) {
			evento.preventDefault();
		}
	}

	temAlteracoesNaoSalvas(): boolean {
		return this.form.dirty && !this.salvando();
	}

	ionViewWillEnter(): void {
		this.cancelarOperacoes();
		const idParam = this.route.snapshot.paramMap.get('id');
		const id = idParam ? Number(idParam) : null;
		this.erroEnvio.set(null);
		this.erroCarga.set(null);

		if (id && !Number.isNaN(id)) {
			this.eleicaoId.set(id);
			this.carregarEleicao(id);
		} else {
			this.eleicaoId.set(null);
			this.original.set(null);
			this.form.reset({
				descricao: '',
				data: dataHojeIso(),
				turno: 1,
				horario_abertura: '08:00',
				horario_encerramento: '17:00',
			});
		}
	}

	carregarEleicao(id: number): void {
		if (!this.session.estaAutenticado()) {
			return;
		}
		this.subCarga?.unsubscribe();
		this.geracaoOperacao += 1;
		const geracao = this.geracaoOperacao;

		this.carregando.set(true);
		this.erroCarga.set(null);

		this.subCarga = this.eleicaoService
			.obterPorId(id)
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoOperacao) {
						this.carregando.set(false);
					}
				}),
			)
			.subscribe({
				next: (eleicao) => {
					if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
						return;
					}
					this.original.set(eleicao);
					this.form.reset({
						descricao: eleicao.descricao,
						data: eleicao.data,
						turno: eleicao.turno,
						horario_abertura: formatarHoraCurta(eleicao.horario_abertura),
						horario_encerramento: formatarHoraCurta(eleicao.horario_encerramento),
					});
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
						return;
					}
					this.erroCarga.set(this.errorMapper.mapear(err));
				},
			});
	}

	erroCampo(campo: string): string | null {
		return this.erroEnvio()?.campos[campo] ?? null;
	}

	salvar(): void {
		if (!this.session.estaAutenticado()) {
			return;
		}
		if (this.form.invalid) {
			this.form.markAllAsTouched();
			focarPrimeiroCampoInvalido(this.elRef.nativeElement);
			return;
		}

		const valores = this.form.getRawValue();
		this.subSalvar?.unsubscribe();
		this.geracaoOperacao += 1;
		const geracao = this.geracaoOperacao;
		this.salvando.set(true);
		this.erroEnvio.set(null);

		const id = this.eleicaoId();
		if (id === null) {
			const payload: NovaEleicao = {
				descricao: valores.descricao.trim(),
				data: valores.data,
				turno: Number(valores.turno),
				horario_abertura: valores.horario_abertura,
				horario_encerramento: valores.horario_encerramento,
			};
			this.subSalvar = this.eleicaoService
				.criar(payload)
				.pipe(
					finalize(() => {
						if (geracao === this.geracaoOperacao) {
							this.salvando.set(false);
						}
					}),
				)
				.subscribe({
					next: () => {
						if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
							return;
						}
						this.form.markAsPristine();
						void this.finalizarComSucesso('Eleição agendada com sucesso.', geracao);
					},
					error: (err: unknown) => {
						if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
							return;
						}
						this.erroEnvio.set(this.errorMapper.mapear(err));
					},
				});
			return;
		}

		const anterior = this.original();
		const alteracao: AlteracaoEleicao = {};
		const descLimpa = valores.descricao.trim();
		if (!anterior || descLimpa !== anterior.descricao) {
			alteracao.descricao = descLimpa;
		}
		if (!anterior || valores.data !== anterior.data) {
			alteracao.data = valores.data;
		}
		if (!anterior || Number(valores.turno) !== anterior.turno) {
			alteracao.turno = Number(valores.turno);
		}
		if (!anterior || valores.horario_abertura !== formatarHoraCurta(anterior.horario_abertura)) {
			alteracao.horario_abertura = valores.horario_abertura;
		}
		if (!anterior || valores.horario_encerramento !== formatarHoraCurta(anterior.horario_encerramento)) {
			alteracao.horario_encerramento = valores.horario_encerramento;
		}

		if (Object.keys(alteracao).length === 0) {
			this.salvando.set(false);
			this.form.markAsPristine();
			void this.finalizarComSucesso('Nenhuma alteração detectada.', geracao);
			return;
		}

		this.subSalvar = this.eleicaoService
			.alterar(id, alteracao)
			.pipe(
				finalize(() => {
					if (geracao === this.geracaoOperacao) {
						this.salvando.set(false);
					}
				}),
			)
			.subscribe({
				next: () => {
					if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
						return;
					}
					this.form.markAsPristine();
					void this.finalizarComSucesso('Eleição atualizada com sucesso.', geracao);
				},
				error: (err: unknown) => {
					if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
						return;
					}
					this.erroEnvio.set(this.errorMapper.mapear(err));
				},
			});
	}

	cancelar(): void {
		void this.router.navigateByUrl('/chefe/tabs/eleicoes');
	}

	private cancelarOperacoes(): void {
		this.geracaoOperacao += 1;
		this.subCarga?.unsubscribe();
		this.subCarga = null;
		this.subSalvar?.unsubscribe();
		this.subSalvar = null;
		this.carregando.set(false);
		this.salvando.set(false);
	}

	private async finalizarComSucesso(mensagem: string, geracao: number): Promise<void> {
		if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
			return;
		}
		const toast = await this.toastCtrl.create({
			message: mensagem,
			color: 'success',
			duration: 2400,
			position: 'bottom',
		});
		if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
			return;
		}
		await toast.present();
		if (geracao !== this.geracaoOperacao || !this.session.estaAutenticado()) {
			return;
		}
		void this.router.navigateByUrl('/chefe/tabs/eleicoes', { replaceUrl: true });
	}
}
