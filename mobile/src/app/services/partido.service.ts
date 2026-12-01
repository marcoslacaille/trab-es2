import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { ApiConfigService } from '../core/config/api-config.service';
import type { NovoPartido, PartidoResposta } from '../core/types/dominio.types';

@Injectable({ providedIn: 'root' })
export class PartidoService {
	private readonly http = inject(HttpClient);
	private readonly apiConfig = inject(ApiConfigService);

	listar(): Observable<PartidoResposta[]> {
		return this.http.get<PartidoResposta[]>(this.apiConfig.urlV1('/partidos'));
	}

	cadastrar(dados: NovoPartido): Observable<PartidoResposta> {
		return this.http.post<PartidoResposta>(this.apiConfig.urlV1('/partidos'), dados);
	}
}
