import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { SessionService } from '../auth/session.service';
import { ApiConfigService, SEM_AUTH, extrairOrigemUrl } from '../config/api-config.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
	if (req.context.get(SEM_AUTH)) {
		return next(req);
	}

	const session = inject(SessionService);
	const apiConfig = inject(ApiConfigService);
	const token = session.obterToken();
	if (!token) {
		return next(req);
	}

	// Só envia o Bearer para a origem exata configurada no ApiConfigService.
	const origemConfigurada = apiConfig.origemApi();
	const origemRequisicao = extrairOrigemUrl(req.url);
	if (!origemConfigurada || origemRequisicao !== origemConfigurada) {
		return next(req);
	}

	return next(
		req.clone({
			setHeaders: {
				Authorization: `Bearer ${token}`,
			},
		}),
	);
};
