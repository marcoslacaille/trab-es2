import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { inject, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
	PreloadAllModules,
	RouteReuseStrategy,
	provideRouter,
	withComponentInputBinding,
	withPreloading,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { ApiConfigService } from './app/core/config/api-config.service';
import { authInterceptor } from './app/core/interceptors/auth.interceptor';
import { errorInterceptor } from './app/core/interceptors/error.interceptor';
import { timeoutInterceptor } from './app/core/interceptors/timeout.interceptor';

bootstrapApplication(AppComponent, {
	providers: [
		{ provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
		provideIonicAngular({ mode: 'md' }),
		provideHttpClient(withInterceptors([authInterceptor, timeoutInterceptor, errorInterceptor])),
		provideAppInitializer(() => inject(ApiConfigService).carregarDoDispositivo()),
		provideRouter(routes, withPreloading(PreloadAllModules), withComponentInputBinding()),
	],
});
