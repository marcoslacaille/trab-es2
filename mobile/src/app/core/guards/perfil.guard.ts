import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { SessionService } from '../auth/session.service';
import type { Perfil } from '../types/dominio.types';

export function perfilGuard(permitidos: readonly Perfil[]): CanActivateFn {
	return () => {
		const session = inject(SessionService);
		const router = inject(Router);
		if (!session.estaAutenticado()) {
			if (session.temTokenEmMemoria()) {
				session.encerrarSessao('Sua sessão expirou. Faça login novamente.', false);
			}
			return router.createUrlTree(['/login']);
		}
		const perfilAtual = session.perfil();
		if (perfilAtual && permitidos.includes(perfilAtual)) {
			return true;
		}
		return router.createUrlTree([session.rotaInicialDoPerfil(perfilAtual)]);
	};
}
