import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { ApiConfigService } from '../core/config/api-config.service';
import type {
	AlteracaoEleicao,
	EleicaoResposta,
	NovaEleicao,
	StatusEleicao,
} from '../core/types/dominio.types';

@Injectable({ providedIn: 'root' })
export class EleicaoService {
	private readonly http = inject(HttpClient);
	private readonly apiConfig = inject(ApiConfigService);

	listar(status?: StatusEleicao): Observable<EleicaoResposta[]> {
		let params = new HttpParams();
		if (status) {
			params = params.set('status', status);
		}
		return this.http.get<EleicaoResposta[]>(this.apiConfig.urlV1('/eleicoes'), { params });
	}

	obterPorId(eleicaoId: number): Observable<EleicaoResposta> {
		return this.http.get<EleicaoResposta>(this.apiConfig.urlV1(`/eleicoes/${eleicaoId}`));
	}

	criar(dados: NovaEleicao): Observable<EleicaoResposta> {
		return this.http.post<EleicaoResposta>(this.apiConfig.urlV1('/eleicoes'), dados);
	}

	alterar(eleicaoId: number, alteracao: AlteracaoEleicao): Observable<EleicaoResposta> {
		return this.http.patch<EleicaoResposta>(this.apiConfig.urlV1(`/eleicoes/${eleicaoId}`), alteracao);
	}

	abrir(eleicaoId: number): Observable<EleicaoResposta> {
		return this.http.post<EleicaoResposta>(this.apiConfig.urlV1(`/eleicoes/${eleicaoId}/abertura`), {});
	}

	encerrar(eleicaoId: number): Observable<EleicaoResposta> {
		return this.http.post<EleicaoResposta>(
			this.apiConfig.urlV1(`/eleicoes/${eleicaoId}/encerramento`),
			{},
		);
	}
}
