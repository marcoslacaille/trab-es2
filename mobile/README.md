# Front-End Mobile — Simulação de Eleição Eletrônica

Aplicativo mobile em **Ionic 9 + Angular 22 (standalone) + Capacitor 8** integrado à API REST em FastAPI deste repositório (`app/`), sem dados mockados.

Integrantes do grupo:
1. **Pedro Farias**
2. **Marcos Lacaille**

## 1. Pré-requisitos

- **Node.js 22+** e **npm 10+**
- **API FastAPI** rodando (ver [README principal](../README.md))
- Para gerar o **APK Android**:
  - **JDK 21** (`JAVA_HOME`)
  - **Android SDK** (`ANDROID_HOME`) com `platform-tools`, `platforms;android-36` e `build-tools;36.0.0`

## 2. Como rodar no navegador (desenvolvimento)

1. Suba o banco e a API na raiz do repositório:

```powershell
docker compose up -d --wait
.venv\Scripts\python.exe -m alembic upgrade head
.venv\Scripts\python.exe -m app.scripts.seed_demo
.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --no-access-log
```

2. Instale as dependências e inicie o app mobile:

```powershell
cd mobile
npm install
npm start
```

O aplicativo abre em <http://localhost:4200> (ou `npx ng serve --port 8100` em <http://localhost:8100>) apontando por padrão para `http://127.0.0.1:8000`. O endereço da API pode ser alterado a qualquer momento pelo botão **Servidor** na tela de login ou no cabeçalho das páginas, com teste real em `GET /health`.

## 3. Como gerar e instalar o APK Android

### Geração do APK de depuração (`debug`)

Pelo script auxiliar no Windows (PowerShell):

```powershell
cd mobile
.\scripts\build-apk.ps1
```

Ou passo a passo (em qualquer sistema):

```bash
cd mobile
npm run build
npx cap sync android
cd android
./gradlew assembleDebug --no-daemon
```

O arquivo gerado fica em:
`mobile/android/app/build/outputs/apk/debug/app-debug.apk`

> Para gerar um APK de release assinado, configure uma keystore (`keytool`) e o bloco `signingConfigs.release` em `mobile/android/app/build.gradle`, rodando `./gradlew assembleRelease`.

### Instalação e conexão no celular Android

Instale o APK via USB (`adb`) ou transferindo o arquivo para o aparelho:

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

Opções de conexão do celular com a API (em ordem de confiabilidade):

1. **Cabo USB com `adb reverse` (recomendado):**
   ```powershell
   adb reverse tcp:8000 tcp:8000
   ```
   No app, mantenha o servidor em `http://127.0.0.1:8000`.
2. **Rede local / Hotspot do celular:**
   - Suba a API com `--host 0.0.0.0 --port 8000` e adicione a origem do app em `CORS_ORIGENS` se usar endereço personalizado.
   - No app, toque em **Servidor**, informe `http://<IP-DO-COMPUTADOR>:8000`, teste em `/health` e salve.
3. **Túnel HTTPS temporário (ex.: Cloudflare Tunnel):**
   - Exponha `http://127.0.0.1:8000` e configure a URL `https://...` no modal **Servidor**.

## 4. Organização do código

```text
mobile/src/app/
├── core/
│   ├── auth/          # SessionService (token e expiração apenas em RAM)
│   ├── config/        # ApiConfigService (URL configurável + /health)
│   ├── errors/        # ErrorMapperService (códigos da API, 422 por campo, rede)
│   ├── guards/        # authGuard e perfilGuard por perfil autenticado
│   ├── interceptors/  # authInterceptor (Bearer por origem), timeoutInterceptor e errorInterceptor (401)
│   └── types/         # api.generated.ts (OpenAPI) e dominio.types.ts
├── services/          # 8 serviços HTTP cobrindo todas as 33 rotas /api/v1
├── shared/
│   ├── components/    # cabecalho-sessao, cartao-eleicao, cartao-resultado-cargo,
│   │                  # estado-tela, modal-servidor e teclado-urna
│   └── utils/         # validadores de CPF, título, cargo e formatação
└── pages/
    ├── comum/         # login, sobre (integrantes), conta, eleicoes, apuracao
    ├── chefe/         # tabs, cadastros (eleitores/candidatos/partidos), eleicao-form, candidaturas
    ├── eleitor/       # tabs, votacao (urna em 2 etapas + participação)
    └── candidato/     # tabs, minhas-candidaturas
```

## 5. Perfis e telas

| Perfil | Abas e funcionalidades |
| --- | --- |
| **Chefe da Seção** | **Eleições** (criar, editar, candidaturas, abrir, encerrar), **Cadastros** (CRUD completo de eleitores e candidatos com busca/paginação e cadastro de partidos), **Apuração** (parcial e final de todos os cargos), **Conta** |
| **Eleitor** | **Eleições**, **Votar** (cédula, teclado da urna, prévia de 5 min em RAM, confirmação sigilosa e participação), **Apuração** (parcial e final de todos os cargos), **Conta** (`/eleitores/eu`) |
| **Candidato** | **Candidaturas** (`/candidaturas/minhas`), **Eleições**, **Apuração** (parcial restrita ao cargo disputado e resultado final completo), **Conta** (`/candidatos/eu`) |
| **Público** | **Login**, **Configuração do servidor** e **Integrantes do grupo** (`/sobre`) |

## 6. Cenários de erro tratados explicitamente

1. **Erro de autenticação:** `401 CREDENCIAIS_INVALIDAS` exibido na tela de login; `401 TOKEN_INVALIDO` / expiração de 60 minutos encerram a sessão e redirecionam para o login.
2. **Falha de comunicação com a API:** erro de rede (`status 0`) ou timeout exibem tela/banner dedicado com botão **Tentar novamente** e atalho para **Configurar servidor**.
3. **Tentativa de voto com eleição fechada:** o botão **Votar** permanece acessível para o Eleitor; ao abrir a cédula de uma eleição `AGENDADA` ou `ENCERRADA`, a API responde `409 ELEICAO_NAO_ABERTA`, exibido claramente com atalho para o resultado final quando encerrada.
4. **Tentativa de votar novamente:** cargos já votados exibem selo **Já votado** mas continuam acessíveis; ao registrar novamente, a API responde `409 VOTO_JA_REGISTRADO`, exibido na urna.
5. **Dado não encontrado:** busca sem resultados exibe estado vazio claro; consultas diretas por `#ID` (ex.: `#999999`) exibem o erro `404` real da API (`ELEITOR_NAO_ENCONTRADO` / `CANDIDATO_NAO_ENCONTRADO`).

## 7. Testes e verificação

```powershell
cd mobile
npm run lint          # ESLint (TS + templates HTML), typecheck E2E e Prettier
npm run test:unit     # Testes unitários (Vitest)
npm run build         # Compilação de produção Angular/Ionic
npm run test:e2e      # Fluxo E2E no Playwright contra a API real (com banco limpo + seed_demo)
```

Para regenerar os tipos TypeScript a partir do contrato OpenAPI do backend:

```powershell
npm run api:types
```
