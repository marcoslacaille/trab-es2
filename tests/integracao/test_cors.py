"""Testes de CORS: preflight autorizado, origem recusada e cabeçalhos em resposta 500."""

import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient

from app.core.web import registrar_cors, registrar_tratadores


def _criar_app_com_cors(origens: list[str]) -> FastAPI:
    roteador = APIRouter()

    @roteador.get("/falha-cors")
    def falhar() -> dict:
        raise RuntimeError("erro simulado")

    app = FastAPI()
    registrar_cors(app, origens)
    registrar_tratadores(app)
    app.include_router(roteador)
    return app


@pytest.mark.parametrize(
    "origem",
    [
        "http://localhost",
        "https://localhost",
        "capacitor://localhost",
        "http://localhost:8100",
        "http://localhost:4200",
    ],
)
def test_preflight_autoriza_origens_do_app(cliente, origem):
    """Preflight das origens configuradas libera Authorization, Content-Type e métodos da API."""
    resposta = cliente.options(
        "/api/v1/eleicoes",
        headers={
            "Origin": origem,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
    )

    assert resposta.status_code == 200
    assert resposta.headers.get("access-control-allow-origin") == origem
    assert "access-control-allow-credentials" not in resposta.headers
    metodos = resposta.headers.get("access-control-allow-methods", "")
    cabecalhos = resposta.headers.get("access-control-allow-headers", "").lower()
    assert "POST" in metodos
    assert "authorization" in cabecalhos
    assert "content-type" in cabecalhos


def test_origem_nao_autorizada_e_recusada_no_preflight_e_no_get(cliente):
    """Origens fora da lista configurada não recebem cabeçalho Access-Control-Allow-Origin."""
    origem_estranha = "https://origem-nao-autorizada.example"

    preflight = cliente.options(
        "/api/v1/eleicoes",
        headers={
            "Origin": origem_estranha,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight.status_code == 400
    assert "access-control-allow-origin" not in preflight.headers

    consulta = cliente.get("/health", headers={"Origin": origem_estranha})
    assert consulta.status_code == 200
    assert "access-control-allow-origin" not in consulta.headers


def test_resposta_500_mantem_cors_apenas_para_origem_autorizada():
    """Erros inesperados (ServerErrorMiddleware) ainda devolvem CORS só para origens válidas."""
    origem_ok = "http://localhost:8100"
    origem_negada = "https://origem-nao-autorizada.example"
    cliente_cors = TestClient(_criar_app_com_cors([origem_ok]), raise_server_exceptions=False)

    permitida = cliente_cors.get("/falha-cors", headers={"Origin": origem_ok})
    assert permitida.status_code == 500
    assert permitida.json()["erro"]["codigo"] == "ERRO_INTERNO"
    assert permitida.headers.get("access-control-allow-origin") == origem_ok
    assert permitida.headers.get("vary") == "Origin"

    negada = cliente_cors.get("/falha-cors", headers={"Origin": origem_negada})
    assert negada.status_code == 500
    assert "access-control-allow-origin" not in negada.headers
