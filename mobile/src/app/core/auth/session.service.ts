import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NavController } from '@ionic/angular';

import { ApiConfigService } from '../config/api-config.service';
import type { LoginResposta, Perfil, UsuarioResposta } from '../types/dominio.types';

@Injectable({ providedIn: 'root' })
export class SessionService {
	private readonly router = inject(Router);
	private readonly navCtrl = inject(NavController, { optional: true });
	private readonly apiConfig = inject(ApiConfigService);

	private readonly tokenSignal = signal<string | null>(null);
	private readonly usuarioSignal = signal<UsuarioResposta | null>(null);
	private readonly expiraEmSignal = signal<Date | null>(null);
	private readonly origemTokenSignal = signal<string | null>(null);
	private readonly avisoSessaoSignal = signal<string | null>(null);

	private timerExpiracao: ReturnType<typeof setTimeout> | null = null;
	private sequenciaSessao = 0;
	private sessaoAtiva = 0;
	private readonly listenersLimpeza = new Set<() => void>();

	readonly usuario = this.usuarioSignal.asReadonly();
	readonly expiraEm = this.expiraEmSignal.asReadonly();
	readonly avisoSessao = this.avisoSessaoSignal.asReadonly();
	readonly origemToken = this.origemTokenSignal.asReadonly();
	readonly perfil = computed<Perfil | null>(() => this.usuarioSignal()?.perfil ?? null);

	constructor() {
		this.apiConfig.aoTrocarServidor(() => {
			const tinhaSessao = this.tokenSignal() !== null || this.usuarioSignal() !== null;
			this.encerrarSessao(
				tinhaSessao ? 'Servidor alterado. Faça login novamente na nova API.' : undefined,
				tinhaSessao,
			);
		});
	}

	estaAutenticado(): boolean {
		const token = this.tokenSignal();
		const expira = this.expiraEmSignal();
		if (!token || !this.usuarioSignal()) {
			return false;
		}
		if (expira && Date.now() >= expira.getTime()) {
			return false;
		}
		return true;
	}

	temTokenEmMemoria(): boolean {
		return this.tokenSignal() !== null;
	}

	sessaoAtualId(): number {
		return this.sessaoAtiva;
	}

	obterToken(): string | null {
		if (!this.estaAutenticado()) {
			return null;
		}
		return this.tokenSignal();
	}

	aoLimparSessao(callback: () => void): () => void {
		this.listenersLimpeza.add(callback);
		return () => this.listenersLimpeza.delete(callback);
	}

	iniciarSessao(resposta: LoginResposta, origemEmitida?: string | null): void {
		this.cancelarTimer();
		this.sequenciaSessao += 1;
		this.sessaoAtiva = this.sequenciaSessao;
		const expira = new Date(resposta.expira_em);
		this.tokenSignal.set(resposta.access_token);
		this.usuarioSignal.set(resposta.usuario);
		this.expiraEmSignal.set(Number.isNaN(expira.getTime()) ? null : expira);
		this.origemTokenSignal.set(origemEmitida ?? this.apiConfig.origemApi());
		this.avisoSessaoSignal.set(null);
		this.agendarExpiracao(expira);
	}

	atualizarUsuario(usuario: UsuarioResposta): void {
		if (this.tokenSignal()) {
			this.usuarioSignal.set(usuario);
		}
	}

	consumirAvisoSessao(): string | null {
		const msg = this.avisoSessaoSignal();
		this.avisoSessaoSignal.set(null);
		return msg;
	}

	encerrarSessao(motivo?: string, redirecionar = true): void {
		this.cancelarTimer();
		this.sessaoAtiva = 0;
		this.tokenSignal.set(null);
		this.usuarioSignal.set(null);
		this.expiraEmSignal.set(null);
		this.origemTokenSignal.set(null);
		if (motivo) {
			this.avisoSessaoSignal.set(motivo);
		}
		for (const listener of this.listenersLimpeza) {
			listener();
		}
		if (redirecionar) {
			if (this.navCtrl) {
				void this.navCtrl.navigateRoot('/login', { animated: false });
			} else {
				void this.router.navigateByUrl('/login', { replaceUrl: true });
			}
		}
	}

	rotaInicialDoPerfil(perfil: Perfil | null = this.perfil()): string {
		switch (perfil) {
			case 'CHEFE_SECAO':
				return '/chefe/tabs/eleicoes';
			case 'ELEITOR':
				return '/eleitor/tabs/eleicoes';
			case 'CANDIDATO':
				return '/candidato/tabs/candidaturas';
			default:
				return '/login';
		}
	}

	private agendarExpiracao(expira: Date): void {
		if (Number.isNaN(expira.getTime())) {
			return;
		}
		const restanteMs = expira.getTime() - Date.now();
		if (restanteMs <= 0) {
			this.encerrarSessao('Sua sessão expirou. Faça login novamente.');
			return;
		}
		this.timerExpiracao = setTimeout(() => {
			this.encerrarSessao('Sua sessão de 60 minutos expirou. Faça login novamente.');
		}, restanteMs);
	}

	private cancelarTimer(): void {
		if (this.timerExpiracao !== null) {
			clearTimeout(this.timerExpiracao);
			this.timerExpiracao = null;
		}
	}
}
