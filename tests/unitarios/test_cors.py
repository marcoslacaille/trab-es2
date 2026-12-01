"""Testes unitários da configuração e do middleware de CORS, sem depender de PostgreSQL."""

import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Configuracao
from app.core.web import registrar_cors, registrar_tratadores


def _criar_app_teste_cors(origens: list[str]) -> FastAPI:
    roteador = APIRouter()

    @roteador.get("/ok")
    def ok() -> dict:
        return {"status": "ok"}

    @roteador.get("/falha")
    def falhar() -> dict:
        raise RuntimeError("erro simulado")

    app = FastAPI()
    registrar_cors(app, origens)
    registrar_tratadores(app)
    app.include_router(roteador)
    return app


def test_configuracao_normaliza_origens_cors():
    """Origens separadas por vírgula são limpas e entradas vazias são ignoradas."""
    cfg = Configuracao(
        _env_file=None,
        database_url="postgresql+psycopg://u:s@localhost:5432/db",
        jwt_segredo="a" * 32,
        cors_origens=" http://localhost , , https://localhost , http://localhost:8100 ",
    )

    assert cfg.origens_cors == [
        "http://localhost",
        "https://localhost",
        "http://localhost:8100",
    ]


def test_configuracao_padrao_inclui_origens_do_app(monkeypatch):
    """Sem CORS_ORIGENS no ambiente, a lista padrão cobre Capacitor e servidores locais do app."""
    monkeypatch.delenv("CORS_ORIGENS", raising=False)
    cfg = Configuracao(
        _env_file=None,
        database_url="postgresql+psycopg://u:s@localhost:5432/db",
        jwt_segredo="a" * 32,
    )

    assert set(cfg.origens_cors) == {
        "http://localhost",
        "https://localhost",
        "capacitor://localhost",
        "http://localhost:8100",
        "http://127.0.0.1:8100",
        "http://localhost:4200",
        "http://127.0.0.1:4200",
    }


@pytest.mark.parametrize(
    "origens_invalidas",
    [
        "*",
        "http://localhost,*",
        "http://localhost:8100/api",
        "ftp://localhost:8100",
        "localhost:8100",
        "http://user:pass@localhost:8100",
        "http://@localhost",
        "https://:8100",
        "http://localhost:abc",
        "http://localhost:99999",
        "http://localhost:",
    ],
)
def test_configuracao_recusa_curinga_e_origens_malformadas(origens_invalidas):
    """Curinga e entradas que não representam origens válidas são recusados na inicialização."""
    with pytest.raises(ValidationError):
        Configuracao(
            _env_file=None,
            database_url="postgresql+psycopg://u:s@localhost:5432/db",
            jwt_segredo="a" * 32,
            cors_origens=origens_invalidas,
        )


def test_registrar_cors_recusa_curinga():
    """registrar_cors bloqueia curinga mesmo se chamado fora da Configuracao."""
    with pytest.raises(ValueError, match="curinga"):
        registrar_cors(FastAPI(), ["*"])


@pytest.mark.parametrize(
    "origem",
    [
        "http://localhost",
        "https://localhost",
        "capacitor://localhost",
        "http://localhost:8100",
    ],
)
def test_preflight_cors_libera_origem_autorizada(origem):
    """Preflight de origem permitida autoriza Authorization e Content-Type sem credenciais."""
    cliente = TestClient(_criar_app_teste_cors([origem]))

    resposta = cliente.options(
        "/ok",
        headers={
            "Origin": origem,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
    )

    assert resposta.status_code == 200
    assert resposta.headers.get("access-control-allow-origin") == origem
    assert "access-control-allow-credentials" not in resposta.headers
    assert "authorization" in resposta.headers.get("access-control-allow-headers", "").lower()
    assert "content-type" in resposta.headers.get("access-control-allow-headers", "").lower()


def test_cors_recusa_origem_nao_autorizada_e_preserva_cors_em_500():
    """Origem não permitida é recusada; erro 500 mantém CORS apenas para origem autorizada."""
    origem_ok = "http://localhost:8100"
    origem_negada = "https://nao-permitida.example"
    cliente = TestClient(_criar_app_teste_cors([origem_ok]), raise_server_exceptions=False)

    preflight_negado = cliente.options(
        "/ok",
        headers={"Origin": origem_negada, "Access-Control-Request-Method": "GET"},
    )
    assert preflight_negado.status_code == 400
    assert "access-control-allow-origin" not in preflight_negado.headers

    erro_ok = cliente.get("/falha", headers={"Origin": origem_ok})
    assert erro_ok.status_code == 500
    assert erro_ok.json()["erro"]["codigo"] == "ERRO_INTERNO"
    assert erro_ok.headers.get("access-control-allow-origin") == origem_ok
    assert erro_ok.headers.get("vary") == "Origin"

    erro_negado = cliente.get("/falha", headers={"Origin": origem_negada})
    assert erro_negado.status_code == 500
    assert "access-control-allow-origin" not in erro_negado.headers
