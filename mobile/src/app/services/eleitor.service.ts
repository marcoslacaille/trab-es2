import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { ApiConfigService } from '../core/config/api-config.service';
import type {
	AlteracaoEleitor,
	EleitorResposta,
	NovoEleitor,
	PaginaEleitores,
} from '../core/types/dominio.types';

@Injectable({ providedIn: 'root' })
export class EleitorService {
	private readonly http = inject(HttpClient);
	private readonly apiConfig = inject(ApiConfigService);

	listar(filtros?: { nome?: string; pagina?: number; tamanho?: number }): Observable<PaginaEleitores> {
		let params = new HttpParams();
		if (filtros?.nome?.trim()) {
			params = params.set('nome', filtros.nome.trim());
		}
		if (filtros?.pagina) {
			params = params.set('pagina', String(filtros.pagina));
		}
		if (filtros?.tamanho) {
			params = params.set('tamanho', String(filtros.tamanho));
		}
		return this.http.get<PaginaEleitores>(this.apiConfig.urlV1('/eleitores'), { params });
	}

	obterPorId(eleitorId: number): Observable<EleitorResposta> {
		return this.http.get<EleitorResposta>(this.apiConfig.urlV1(`/eleitores/${eleitorId}`));
	}

	obterMeusDados(): Observable<EleitorResposta> {
		return this.http.get<EleitorResposta>(this.apiConfig.urlV1('/eleitores/eu'));
	}

	cadastrar(dados: NovoEleitor): Observable<EleitorResposta> {
		return this.http.post<EleitorResposta>(this.apiConfig.urlV1('/eleitores'), dados);
	}

	alterar(eleitorId: number, alteracao: AlteracaoEleitor): Observable<EleitorResposta> {
		return this.http.patch<EleitorResposta>(this.apiConfig.urlV1(`/eleitores/${eleitorId}`), alteracao);
	}

	excluir(eleitorId: number): Observable<void> {
		return this.http.delete<void>(this.apiConfig.urlV1(`/eleitores/${eleitorId}`));
	}
}
