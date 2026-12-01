import type { Routes } from '@angular/router';

import { alteracoesNaoSalvasGuard } from './core/guards/alteracoes-nao-salvas.guard';
import { authGuard } from './core/guards/auth.guard';
import { perfilGuard } from './core/guards/perfil.guard';

export const routes: Routes = [
	{
		path: '',
		redirectTo: 'login',
		pathMatch: 'full',
	},
	{
		path: 'login',
		loadComponent: () => import('./pages/comum/login/login.page').then((m) => m.LoginPage),
	},
	{
		path: 'sobre',
		loadComponent: () => import('./pages/comum/sobre/sobre.page').then((m) => m.SobrePage),
	},
	{
		path: 'chefe',
		canActivate: [authGuard, perfilGuard(['CHEFE_SECAO'])],
		children: [
			{
				path: 'tabs',
				loadComponent: () =>
					import('./pages/chefe/tabs/chefe-tabs.page').then((m) => m.ChefeTabsPage),
				children: [
					{
						path: 'eleicoes',
						loadComponent: () =>
							import('./pages/comum/eleicoes/eleicoes.page').then((m) => m.EleicoesPage),
					},
					{
						path: 'cadastros',
						canDeactivate: [alteracoesNaoSalvasGuard],
						loadComponent: () =>
							import('./pages/chefe/cadastros/cadastros.page').then((m) => m.CadastrosPage),
					},
					{
						path: 'apuracao',
						loadComponent: () =>
							import('./pages/comum/apuracao/apuracao.page').then((m) => m.ApuracaoPage),
					},
					{
						path: 'conta',
						loadComponent: () =>
							import('./pages/comum/conta/conta.page').then((m) => m.ContaPage),
					},
					{
						path: '',
						redirectTo: 'eleicoes',
						pathMatch: 'full',
					},
				],
			},
			{
				path: 'eleicoes/nova',
				canDeactivate: [alteracoesNaoSalvasGuard],
				loadComponent: () =>
					import('./pages/chefe/eleicao-form/eleicao-form.page').then((m) => m.EleicaoFormPage),
			},
			{
				path: 'eleicoes/:id/editar',
				canDeactivate: [alteracoesNaoSalvasGuard],
				loadComponent: () =>
					import('./pages/chefe/eleicao-form/eleicao-form.page').then((m) => m.EleicaoFormPage),
			},
			{
				path: 'eleicoes/:id/candidaturas',
				canDeactivate: [alteracoesNaoSalvasGuard],
				loadComponent: () =>
					import('./pages/chefe/candidaturas/candidaturas.page').then((m) => m.CandidaturasPage),
			},
			{
				path: '',
				redirectTo: 'tabs/eleicoes',
				pathMatch: 'full',
			},
		],
	},
	{
		path: 'eleitor',
		canActivate: [authGuard, perfilGuard(['ELEITOR'])],
		children: [
			{
				path: 'tabs',
				loadComponent: () =>
					import('./pages/eleitor/tabs/eleitor-tabs.page').then((m) => m.EleitorTabsPage),
				children: [
					{
						path: 'eleicoes',
						loadComponent: () =>
							import('./pages/comum/eleicoes/eleicoes.page').then((m) => m.EleicoesPage),
					},
					{
						path: 'votacao',
						loadComponent: () =>
							import('./pages/eleitor/votacao/votacao.page').then((m) => m.VotacaoPage),
					},
					{
						path: 'apuracao',
						loadComponent: () =>
							import('./pages/comum/apuracao/apuracao.page').then((m) => m.ApuracaoPage),
					},
					{
						path: 'conta',
						loadComponent: () =>
							import('./pages/comum/conta/conta.page').then((m) => m.ContaPage),
					},
					{
						path: '',
						redirectTo: 'eleicoes',
						pathMatch: 'full',
					},
				],
			},
			{
				path: '',
				redirectTo: 'tabs/eleicoes',
				pathMatch: 'full',
			},
		],
	},
	{
		path: 'candidato',
		canActivate: [authGuard, perfilGuard(['CANDIDATO'])],
		children: [
			{
				path: 'tabs',
				loadComponent: () =>
					import('./pages/candidato/tabs/candidato-tabs.page').then((m) => m.CandidatoTabsPage),
				children: [
					{
						path: 'candidaturas',
						loadComponent: () =>
							import('./pages/candidato/minhas-candidaturas/minhas-candidaturas.page').then(
								(m) => m.MinhasCandidaturasPage,
							),
					},
					{
						path: 'eleicoes',
						loadComponent: () =>
							import('./pages/comum/eleicoes/eleicoes.page').then((m) => m.EleicoesPage),
					},
					{
						path: 'apuracao',
						loadComponent: () =>
							import('./pages/comum/apuracao/apuracao.page').then((m) => m.ApuracaoPage),
					},
					{
						path: 'conta',
						loadComponent: () =>
							import('./pages/comum/conta/conta.page').then((m) => m.ContaPage),
					},
					{
						path: '',
						redirectTo: 'candidaturas',
						pathMatch: 'full',
					},
				],
			},
			{
				path: '',
				redirectTo: 'tabs/candidaturas',
				pathMatch: 'full',
			},
		],
	},
	{
		path: '**',
		redirectTo: 'login',
	},
];
