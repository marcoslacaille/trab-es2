import type { HttpInterceptorFn } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { SessionService } from '../auth/session.service';
import { SEM_AUTH } from '../config/api-config.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
	const session = inject(SessionService);
	const sessaoNaSaida = session.sessaoAtualId();

	return next(req).pipe(
		catchError((erro: unknown) => {
			const ignorarSessao = req.context.get(SEM_AUTH) || req.url.endsWith('/auth/login');
			if (
				!ignorarSessao &&
				sessaoNaSaida > 0 &&
				session.sessaoAtualId() === sessaoNaSaida &&
				erro instanceof HttpErrorResponse &&
				erro.status === 401
			) {
				session.encerrarSessao('Sua sessão expirou ou foi invalidada. Entre novamente.');
			}
			return throwError(() => erro);
		}),
	);
};
