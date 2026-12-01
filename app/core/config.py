"""Configuração da aplicação: variáveis de ambiente e `.env`, lidas uma única vez."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Configuracao(BaseSettings):
    """Configurações lidas de variáveis de ambiente ou do arquivo .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ambiente: str = "dev"
    database_url: str
    jwt_segredo: str = Field(min_length=32)
    jwt_expiracao_minutos: int = 60
    cedula_expiracao_minutos: int = 5
    bcrypt_custo: int = 12
    fuso_horario: str = "America/Sao_Paulo"
    # Origens liberadas para o front-end (dev local e WebView Capacitor), separadas por vírgula.
    cors_origens: str = (
        "http://localhost,https://localhost,capacitor://localhost,"
        "http://localhost:8100,http://127.0.0.1:8100,"
        "http://localhost:4200,http://127.0.0.1:4200"
    )
    # usados só pelo script criar_chefe
    chefe_cpf: str | None = None
    chefe_nome: str = "Chefe da Seção"
    chefe_senha: str | None = None

    @property
    def origens_cors(self) -> list[str]:
        """Lista normalizada das origens autorizadas para CORS (sem entradas vazias)."""
        return [origem.strip() for origem in self.cors_origens.split(",") if origem.strip()]


@lru_cache
def obter_configuracao() -> Configuracao:
    """Devolve a configuração da aplicação (lida uma única vez e guardada em cache)."""
    return Configuracao()
