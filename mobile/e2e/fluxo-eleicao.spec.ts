import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const API_URL = process.env['E2E_API_URL'] ?? 'http://127.0.0.1:8000';

async function preencherIonInput(page: Page, testId: string, valor: string): Promise<void> {
	const input = page.locator(`[data-testid="${testId}"] input >> visible=true`).first();
	await input.waitFor({ state: 'visible' });
	await input.fill(valor);
}

async function fazerLogin(page: Page, cpf: string, senha: string): Promise<void> {
	await preencherIonInput(page, 'input-cpf', cpf);
	await preencherIonInput(page, 'input-senha', senha);
	await page.locator('[data-testid="btn-entrar"] >> visible=true').first().click();
}

async function sairDaSessao(page: Page): Promise<void> {
	await page.locator('[data-testid="btn-sair"] >> visible=true').last().click();
	await expect(page).toHaveURL(/\/login/);
}

test.describe('Fluxo completo da Eleição Eletrônica contra a API real', () => {
	test('valida integrantes, servidor, erros obrigatórios e ciclo completo da eleição', async ({ page }) => {
		// 1. Tela de integrantes acessível a partir do login
		await page.goto('/login');
		await page.getByTestId('btn-integrantes').click();
		await expect(page.getByText('Pedro Farias')).toBeVisible();
		await expect(page.getByText('Marcos Lacaille')).toBeVisible();

		await page.goto('/login');

		// 2. Falha de comunicação com URL indisponível + recuperação com API real (/health)
		await page.getByTestId('btn-abrir-servidor').click();
		await preencherIonInput(page, 'input-url-servidor', 'http://127.0.0.1:59999');
		await page.getByTestId('btn-testar-servidor').click();
		await expect(page.getByTestId('resultado-teste-servidor')).toContainText(
			/Não foi possível conectar/i,
		);

		await preencherIonInput(page, 'input-url-servidor', API_URL);
		await page.getByTestId('btn-testar-servidor').click();
		await expect(page.getByTestId('resultado-teste-servidor')).toContainText(/Servidor online/i);
		await page.getByTestId('btn-salvar-servidor').click();

		// 3. Erro de autenticação (401 CREDENCIAIS_INVALIDAS)
		await fazerLogin(page, '291.417.776-38', 'SenhaErrada@999');
		await expect(page.getByTestId('erro-login')).toBeVisible();

		// 4. Login do Chefe da Seção + consulta "dado não encontrado" + abertura da eleição do seed
		await fazerLogin(page, '291.417.776-38', 'Chefe@2026');
		await expect(page).toHaveURL(/\/chefe\/tabs\/eleicoes/);

		// 4a. Cadastros: busca inexistente (vazio) e busca por #999999 (404 real da API)
		await page.getByTestId('tab-chefe-cadastros').click();
		await expect(page).toHaveURL(/\/chefe\/tabs\/cadastros/);
		await preencherIonInput(page, 'input-busca-cadastros', 'PessoaInexistenteXYZ');
		await page.getByTestId('btn-buscar-cadastros').click();
		await expect(page.getByText('Nenhum dado encontrado')).toBeVisible();

		await preencherIonInput(page, 'input-busca-cadastros', '#999999');
		await page.getByTestId('btn-buscar-cadastros').click();
		await expect(page.getByText('ELEITOR_NAO_ENCONTRADO')).toBeVisible();
		await page.getByTestId('btn-limpar-busca').click();

		// 4b. Eleitor tenta votar enquanto a eleição ainda está AGENDADA (409 ELEICAO_NAO_ABERTA)
		await sairDaSessao(page);

		await fazerLogin(page, '011.524.493-03', 'Eleitor@123');
		await expect(page).toHaveURL(/\/eleitor\/tabs\/eleicoes/);
		await page.getByTestId('btn-votar-eleicao-1').click();
		await expect(page.getByText('ELEICAO_NAO_ABERTA')).toBeVisible();

		// 5. Chefe abre a eleição #1
		await sairDaSessao(page);
		await fazerLogin(page, '291.417.776-38', 'Chefe@2026');
		await expect(page).toHaveURL(/\/chefe\/tabs\/eleicoes/);
		await page.getByTestId('btn-abrir-eleicao-1').click();
		await page.getByRole('alertdialog').getByRole('button', { name: 'Abrir eleição' }).click();
		await expect(page.getByTestId('btn-encerrar-eleicao-1')).toBeVisible();

		// 6. Eleitora Ana vota para Presidente (10) e tenta votar novamente (409 VOTO_JA_REGISTRADO)
		await sairDaSessao(page);
		await fazerLogin(page, '011.524.493-03', 'Eleitor@123');
		await page.getByTestId('btn-votar-eleicao-1').click();
		await page.getByTestId('btn-votar-cargo-PRESIDENTE').click();
		await page.getByTestId('tecla-1').click();
		await page.getByTestId('tecla-0').click();
		await page.getByTestId('btn-urna-registrar').click();
		await expect(page.getByTestId('previa-voto')).toContainText('Carlos Lima');
		await page.getByTestId('btn-confirmar-voto-final').click();
		await expect(page.getByTestId('comprovante-voto')).toBeVisible();

		// Tentativa de votar novamente no mesmo cargo
		await page.getByTestId('btn-votar-cargo-PRESIDENTE').click();
		await page.getByTestId('tecla-1').click();
		await page.getByTestId('tecla-0').click();
		await page.getByTestId('btn-urna-registrar').click();
		await expect(page.getByTestId('erro-registro-voto')).toContainText('VOTO_JA_REGISTRADO');

		// 7. Candidato Carlos Lima acompanha apenas o próprio cargo na parcial (RN-72)
		await sairDaSessao(page);
		await fazerLogin(page, '398.259.791-94', 'Candidato@123');
		await expect(page).toHaveURL(/\/candidato\/tabs\/candidaturas/);
		await page.getByTestId('btn-parcial-candidato-1').click();
		await expect(page.getByTestId('cartao-comparecimento')).toBeVisible();
		const listaResultados = page.getByTestId('lista-resultados-cargos');
		await expect(listaResultados.locator('[data-testid^="resultado-cargo-"]')).toHaveCount(1);
		await expect(page.getByTestId('resultado-cargo-PRESIDENTE')).toBeVisible();
		await expect(listaResultados).not.toContainText('Governador');
		await expect(listaResultados).not.toContainText('Senador');
		await expect(listaResultados).not.toContainText('Deputado Federal');
		await expect(listaResultados).not.toContainText('Deputado Estadual');

		// 8. Chefe encerra a eleição e consulta resultado final
		await sairDaSessao(page);
		await fazerLogin(page, '291.417.776-38', 'Chefe@2026');
		await page.getByTestId('btn-encerrar-eleicao-1').click();
		await page.getByRole('alertdialog').getByRole('button', { name: 'Encerrar' }).click();
		await expect(page.getByTestId('btn-resultado-eleicao-1')).toBeVisible();
		await page.getByTestId('btn-resultado-eleicao-1').click();
		await expect(page.getByTestId('cartao-comparecimento')).toContainText('Resultado final');
	});
});
