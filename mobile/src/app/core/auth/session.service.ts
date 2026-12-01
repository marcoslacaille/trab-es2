import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { ApiConfigService } from '../config/api-config.service';
import type { LoginResposta, Perfil, UsuarioResposta } from '../types/dominio.types';

@Injectable({ providedIn: 'root' })
export class SessionService {
	private readonly router = inject(Router);
	private readonly apiConfig = inject(ApiConfigService);

	private readonly tokenSignal = signal<string | null>(null);
	private readonly usuarioSignal = signal<UsuarioResposta | null>(null);
	private readonly expiraEmSignal = signal<Date | null>(null);
	private readonly avisoSessaoSignal = signal<string | null>(null);

	private timerExpiracao: ReturnType<typeof setTimeout> | null = null;
	private readonly listenersLimpeza = new Set<() => void>();

	readonly usuario = this.usuarioSignal.asReadonly();
	readonly expiraEm = this.expiraEmSignal.asReadonly();
	readonly avisoSessao = this.avisoSessaoSignal.asReadonly();
	readonly perfil = computed<Perfil | null>(() => this.usuarioSignal()?.perfil ?? null);
	readonly estaAutenticado = computed<boolean>(() => {
		const token = this.tokenSignal();
		const expira = this.expiraEmSignal();
		if (!token || !this.usuarioSignal()) {
			return false;
		}
		if (expira && Date.now() >= expira.getTime()) {
			return false;
		}
		return true;
	});

	constructor() {
		this.apiConfig.aoTrocarServidor(() => {
			this.encerrarSessao('Servidor alterado. Faça login novamente na nova API.', false);
		});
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

	iniciarSessao(resposta: LoginResposta): void {
		this.cancelarTimer();
		const expira = new Date(resposta.expira_em);
		this.tokenSignal.set(resposta.access_token);
		this.usuarioSignal.set(resposta.usuario);
		this.expiraEmSignal.set(Number.isNaN(expira.getTime()) ? null : expira);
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
		this.tokenSignal.set(null);
		this.usuarioSignal.set(null);
		this.expiraEmSignal.set(null);
		if (motivo) {
			this.avisoSessaoSignal.set(motivo);
		}
		for (const listener of this.listenersLimpeza) {
			listener();
		}
		if (redirecionar) {
			void this.router.navigateByUrl('/login', { replaceUrl: true });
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
