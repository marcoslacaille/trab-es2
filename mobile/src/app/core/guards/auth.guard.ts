import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { SessionService } from '../auth/session.service';

export const authGuard: CanActivateFn = () => {
	const session = inject(SessionService);
	const router = inject(Router);
	if (session.estaAutenticado()) {
		return true;
	}
	if (session.temTokenEmMemoria()) {
		session.encerrarSessao('Sua sessão expirou. Faça login novamente.', false);
	}
	return router.createUrlTree(['/login']);
};
