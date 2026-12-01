import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { ApiConfigService } from '../core/config/api-config.service';
import type {
	AlteracaoCandidato,
	CandidatoResposta,
	NovoCandidato,
	PaginaCandidatos,
} from '../core/types/dominio.types';

@Injectable({ providedIn: 'root' })
export class CandidatoService {
	private readonly http = inject(HttpClient);
	private readonly apiConfig = inject(ApiConfigService);

	listar(filtros?: { nome?: string; pagina?: number; tamanho?: number }): Observable<PaginaCandidatos> {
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
		return this.http.get<PaginaCandidatos>(this.apiConfig.urlV1('/candidatos'), { params });
	}

	obterPorId(candidatoId: number): Observable<CandidatoResposta> {
		return this.http.get<CandidatoResposta>(this.apiConfig.urlV1(`/candidatos/${candidatoId}`));
	}

	obterMeusDados(): Observable<CandidatoResposta> {
		return this.http.get<CandidatoResposta>(this.apiConfig.urlV1('/candidatos/eu'));
	}

	cadastrar(dados: NovoCandidato): Observable<CandidatoResposta> {
		return this.http.post<CandidatoResposta>(this.apiConfig.urlV1('/candidatos'), dados);
	}

	alterar(candidatoId: number, alteracao: AlteracaoCandidato): Observable<CandidatoResposta> {
		return this.http.patch<CandidatoResposta>(
			this.apiConfig.urlV1(`/candidatos/${candidatoId}`),
			alteracao,
		);
	}

	excluir(candidatoId: number): Observable<void> {
		return this.http.delete<void>(this.apiConfig.urlV1(`/candidatos/${candidatoId}`));
	}
}
