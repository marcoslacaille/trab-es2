import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs';

import { SessionService } from '../core/auth/session.service';
import { ApiConfigService, SEM_AUTH } from '../core/config/api-config.service';
import type { LoginResposta, UsuarioLogadoResposta } from '../core/types/dominio.types';

@Injectable({ providedIn: 'root' })
export class AuthService {
	private readonly http = inject(HttpClient);
	private readonly apiConfig = inject(ApiConfigService);
	private readonly session = inject(SessionService);

	login(cpf: string, senha: string): Observable<LoginResposta> {
		const corpo = new HttpParams().set('username', cpf.trim()).set('password', senha);
		const headers = new HttpHeaders({
			'Content-Type': 'application/x-www-form-urlencoded',
		});
		const context = new HttpContext().set(SEM_AUTH, true);

		return this.http
			.post<LoginResposta>(this.apiConfig.urlV1('/auth/login'), corpo.toString(), {
				headers,
				context,
			})
			.pipe(tap((resposta) => this.session.iniciarSessao(resposta)));
	}

	consultarUsuarioLogado(): Observable<UsuarioLogadoResposta> {
		return this.http.get<UsuarioLogadoResposta>(this.apiConfig.urlV1('/auth/me')).pipe(
			tap((me) =>
				this.session.atualizarUsuario({
					id: me.id,
					nome: me.nome,
					perfil: me.perfil,
				}),
			),
		);
	}

	sair(): void {
		this.session.encerrarSessao();
	}
}
