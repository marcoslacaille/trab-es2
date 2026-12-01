import type { CanDeactivateFn } from '@angular/router';

export interface TelaComAlteracoesPendentes {
	temAlteracoesNaoSalvas(): boolean;
}

export const alteracoesNaoSalvasGuard: CanDeactivateFn<TelaComAlteracoesPendentes> = (componente) => {
	if (!componente?.temAlteracoesNaoSalvas || !componente.temAlteracoesNaoSalvas()) {
		return true;
	}
	return window.confirm('Existem alterações não salvas. Deseja sair desta tela mesmo assim?');
};
