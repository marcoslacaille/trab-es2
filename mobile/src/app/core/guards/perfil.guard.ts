import { inject } from '@angular/core';
import type { CanActivateFn, CanMatchFn } from '@angular/router';
import { Router } from '@angular/router';

import { SessionService } from '../auth/session.service';
import type { Perfil } from '../types/dominio.types';

function verificarPerfil(permitidos: readonly Perfil[]): boolean | ReturnType<Router['createUrlTree']> {
	const session = inject(SessionService);
	const router = inject(Router);
	if (!session.estaAutenticado()) {
		return router.createUrlTree(['/login']);
	}
	const perfilAtual = session.perfil();
	if (perfilAtual && permitidos.includes(perfilAtual)) {
		return true;
	}
	return router.createUrlTree([session.rotaInicialDoPerfil(perfilAtual)]);
}

export function perfilGuard(permitidos: readonly Perfil[]): CanActivateFn {
	return () => verificarPerfil(permitidos);
}

export function perfilMatchGuard(permitidos: readonly Perfil[]): CanMatchFn {
	return () => verificarPerfil(permitidos);
}
