import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { ApiConfigService } from '../core/config/api-config.service';
import type { ApuracaoResposta, Cargo } from '../core/types/dominio.types';

@Injectable({ providedIn: 'root' })
export class ApuracaoService {
	private readonly http = inject(HttpClient);
	private readonly apiConfig = inject(ApiConfigService);

	obterParcial(eleicaoId: number, cargo?: Cargo): Observable<ApuracaoResposta> {
		let params = new HttpParams();
		if (cargo) {
			params = params.set('cargo', cargo);
		}
		return this.http.get<ApuracaoResposta>(
			this.apiConfig.urlV1(`/apuracao/eleicoes/${eleicaoId}/parcial`),
			{ params },
		);
	}

	obterResultadoFinal(eleicaoId: number, cargo?: Cargo): Observable<ApuracaoResposta> {
		let params = new HttpParams();
		if (cargo) {
			params = params.set('cargo', cargo);
		}
		return this.http.get<ApuracaoResposta>(
			this.apiConfig.urlV1(`/apuracao/eleicoes/${eleicaoId}/resultado`),
			{ params },
		);
	}
}
