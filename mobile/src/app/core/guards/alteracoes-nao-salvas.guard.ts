import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';

import { SessionService } from '../auth/session.service';

export interface TelaComAlteracoesPendentes {
	temAlteracoesNaoSalvas(): boolean;
}

export const alteracoesNaoSalvasGuard: CanDeactivateFn<TelaComAlteracoesPendentes> = (componente) => {
	const session = inject(SessionService);
	// Sessão já encerrada ou expirada não pode ser retida numa tela protegida pelo diálogo de confirmação.
	if (!session.estaAutenticado()) {
		return true;
	}
	if (!componente?.temAlteracoesNaoSalvas || !componente.temAlteracoesNaoSalvas()) {
		return true;
	}
	return window.confirm('Existem alterações não salvas. Deseja sair desta tela mesmo assim?');
};
