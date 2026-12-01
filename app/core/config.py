"""Configuração da aplicação: variáveis de ambiente e `.env`, lidas uma única vez."""

from functools import lru_cache
from urllib.parse import urlsplit

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_ESQUEMAS_CORS_PERMITIDOS = {"http", "https", "capacitor"}


def _validar_origem_cors(origem: str) -> str:
    """Confere que a entrada de CORS_ORIGENS é uma origem explícita válida (sem curinga/path)."""
    if origem == "*" or "*" in origem:
        raise ValueError("CORS_ORIGENS não aceita curinga '*'; informe origens explícitas.")
    partes = urlsplit(origem)
    try:
        porta = partes.port
    except ValueError as erro:
        raise ValueError(f"Porta inválida na origem CORS: {origem!r}.") from erro
    porta_vazia = partes.netloc.endswith(":")
    if (
        partes.scheme not in _ESQUEMAS_CORS_PERMITIDOS
        or not partes.netloc
        or not partes.hostname
        or "@" in partes.netloc
        or any(ch.isspace() for ch in partes.netloc)
        or porta_vazia
        or (porta is not None and not (1 <= porta <= 65535))
        or partes.path
        or partes.query
        or partes.fragment
    ):
        raise ValueError(
            f"Origem CORS inválida: {origem!r}. "
            "Use esquema://host[:porta] (http, https ou capacitor)."
        )
    return origem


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

    @field_validator("cors_origens")
    @classmethod
    def _validar_lista_origens_cors(cls, valor: str) -> str:
        """Valida todas as origens declaradas em CORS_ORIGENS na inicialização da aplicação."""
        origens = [_validar_origem_cors(item.strip()) for item in valor.split(",") if item.strip()]
        return ",".join(origens)

    @property
    def origens_cors(self) -> list[str]:
        """Lista normalizada das origens autorizadas para CORS (sem entradas vazias)."""
        return [origem.strip() for origem in self.cors_origens.split(",") if origem.strip()]


@lru_cache
def obter_configuracao() -> Configuracao:
    """Devolve a configuração da aplicação (lida uma única vez e guardada em cache)."""
    return Configuracao()
