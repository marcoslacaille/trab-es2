import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { ApiConfigService } from '../core/config/api-config.service';
import type {
	CedulaResposta,
	ComprovanteVotoResposta,
	ParticipacaoResposta,
	PedidoConfirmacaoVoto,
	PedidoRegistroVoto,
	PreviaVotoResposta,
} from '../core/types/dominio.types';

@Injectable({ providedIn: 'root' })
export class VotacaoService {
	private readonly http = inject(HttpClient);
	private readonly apiConfig = inject(ApiConfigService);

	obterCedula(eleicaoId: number): Observable<CedulaResposta> {
		return this.http.get<CedulaResposta>(this.apiConfig.urlV1(`/votacao/eleicoes/${eleicaoId}/cedula`));
	}

	registrarVoto(eleicaoId: number, pedido: PedidoRegistroVoto): Observable<PreviaVotoResposta> {
		return this.http.post<PreviaVotoResposta>(
			this.apiConfig.urlV1(`/votacao/eleicoes/${eleicaoId}/votos/registro`),
			pedido,
		);
	}

	confirmarVoto(eleicaoId: number, pedido: PedidoConfirmacaoVoto): Observable<ComprovanteVotoResposta> {
		return this.http.post<ComprovanteVotoResposta>(
			this.apiConfig.urlV1(`/votacao/eleicoes/${eleicaoId}/votos/confirmacao`),
			pedido,
		);
	}

	obterParticipacao(eleicaoId: number): Observable<ParticipacaoResposta> {
		return this.http.get<ParticipacaoResposta>(
			this.apiConfig.urlV1(`/votacao/eleicoes/${eleicaoId}/participacao`),
		);
	}
}
