"""Testes de integração de CORS contra a aplicação FastAPI real."""

from app.main import app


def test_preflight_autoriza_origens_registradas_na_app(cliente):
    """Cada origem registrada na aplicação libera Authorization, Content-Type e métodos da API."""
    origens = sorted(app.state.origens_cors)
    assert origens

    for origem in origens:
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
