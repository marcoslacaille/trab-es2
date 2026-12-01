import type { HttpInterceptorFn } from '@angular/common/http';
import { HttpContextToken } from '@angular/common/http';
import { timeout } from 'rxjs';

export const TEMPO_LIMITE_MS = new HttpContextToken<number>(() => 20000);

export const timeoutInterceptor: HttpInterceptorFn = (req, next) => {
	const limiteMs = req.context.get(TEMPO_LIMITE_MS);
	if (limiteMs <= 0) {
		return next(req);
	}
	return next(req).pipe(timeout(limiteMs));
};
