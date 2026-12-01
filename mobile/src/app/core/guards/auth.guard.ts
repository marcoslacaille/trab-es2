import { inject } from '@angular/core';
import type { CanActivateFn, CanMatchFn } from '@angular/router';
import { Router } from '@angular/router';

import { SessionService } from '../auth/session.service';

function verificarAutenticacao(): boolean | ReturnType<Router['createUrlTree']> {
	const session = inject(SessionService);
	const router = inject(Router);
	if (session.estaAutenticado()) {
		return true;
	}
	return router.createUrlTree(['/login']);
}

export const authGuard: CanActivateFn = () => verificarAutenticacao();
export const authMatchGuard: CanMatchFn = () => verificarAutenticacao();
