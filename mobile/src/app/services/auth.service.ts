import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { map, tap } from 'rxjs';

import { SessionService } from '../core/auth/session.service';
import { ApiConfigService, SEM_AUTH, extrairOrigemUrl } from '../core/config/api-config.service';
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
		const urlLogin = this.apiConfig.urlV1('/auth/login');
		const origemLogin = extrairOrigemUrl(urlLogin);
		const geracaoLogin = this.apiConfig.geracaoAtual();

		return this.http
			.post<LoginResposta>(urlLogin, corpo.toString(), {
				headers,
				context,
			})
			.pipe(
				map((resposta) => {
					if (
						this.apiConfig.geracaoAtual() !== geracaoLogin ||
						this.apiConfig.origemApi() !== origemLogin
					) {
						throw new Error('O servidor da API foi alterado durante o login. Tente novamente.');
					}
					this.session.iniciarSessao(resposta, origemLogin);
					return resposta;
				}),
			);
	}

	consultarUsuarioLogado(): Observable<UsuarioLogadoResposta> {
		const sessaoId = this.session.sessaoAtualId();
		return this.http.get<UsuarioLogadoResposta>(this.apiConfig.urlV1('/auth/me')).pipe(
			tap((me) => {
				if (sessaoId > 0 && this.session.sessaoAtualId() === sessaoId) {
					this.session.atualizarUsuario({
						id: me.id,
						nome: me.nome,
						perfil: me.perfil,
					});
				}
			}),
		);
	}

	sair(): void {
		this.session.encerrarSessao();
	}
}
