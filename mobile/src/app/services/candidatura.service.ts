import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { ApiConfigService } from '../core/config/api-config.service';
import type {
	AlteracaoCandidatura,
	CandidaturaResposta,
	Cargo,
	NovaCandidatura,
} from '../core/types/dominio.types';

@Injectable({ providedIn: 'root' })
export class CandidaturaService {
	private readonly http = inject(HttpClient);
	private readonly apiConfig = inject(ApiConfigService);

	listarPorEleicao(eleicaoId: number, cargo?: Cargo): Observable<CandidaturaResposta[]> {
		let params = new HttpParams();
		if (cargo) {
			params = params.set('cargo', cargo);
		}
		return this.http.get<CandidaturaResposta[]>(
			this.apiConfig.urlV1(`/eleicoes/${eleicaoId}/candidaturas`),
			{ params },
		);
	}

	criar(eleicaoId: number, dados: NovaCandidatura): Observable<CandidaturaResposta> {
		return this.http.post<CandidaturaResposta>(
			this.apiConfig.urlV1(`/eleicoes/${eleicaoId}/candidaturas`),
			dados,
		);
	}

	alterar(
		eleicaoId: number,
		candidaturaId: number,
		alteracao: AlteracaoCandidatura,
	): Observable<CandidaturaResposta> {
		return this.http.patch<CandidaturaResposta>(
			this.apiConfig.urlV1(`/eleicoes/${eleicaoId}/candidaturas/${candidaturaId}`),
			alteracao,
		);
	}

	remover(eleicaoId: number, candidaturaId: number): Observable<void> {
		return this.http.delete<void>(
			this.apiConfig.urlV1(`/eleicoes/${eleicaoId}/candidaturas/${candidaturaId}`),
		);
	}

	listarMinhas(): Observable<CandidaturaResposta[]> {
		return this.http.get<CandidaturaResposta[]>(this.apiConfig.urlV1('/candidaturas/minhas'));
	}
}
