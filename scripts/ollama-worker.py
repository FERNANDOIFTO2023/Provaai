"""Conector local do Provaai. Configuração privada fora do repositório; somente conexões de saída."""
import argparse
import json
import logging
import math
import time
from pathlib import Path
from urllib import error, parse, request


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = request.build_opener(NoRedirect)
LOCAL = "http://127.0.0.1:11434"
LOG = logging.getLogger("provaai.local")


def context_window(payload):
    # Um token não exige mais bytes que o texto UTF-8. Reserva conservadora para
    # o esquema, delimitadores do chat e saída, sem reduzir ou cortar as fontes.
    size = len(json.dumps({"messages": payload["messages"], "format": payload["format"]},
                          ensure_ascii=False).encode("utf-8")) + 2048 + 512
    if size > 32768:
        raise ValueError("Contexto não cabe com segurança no modelo local")
    return max(8192, math.ceil(size / 4096) * 4096)


def exchange(url, data=None, token=None, timeout=20):
    headers = {"Accept": "application/json"}
    if token:
        headers["X-Provaai-Worker-Token"] = token
    body = None if data is None else json.dumps(data, ensure_ascii=False).encode("utf-8")
    if body is not None:
        headers["Content-Type"] = "application/json"
    req = request.Request(url, data=body, headers=headers)
    with OPENER.open(req, timeout=timeout) as response:
        raw = response.read(1024 * 1024 + 1)
        if len(raw) > 1024 * 1024:
            raise ValueError("Resposta grande demais")
        return json.loads(raw) if raw else None


def settings(path):
    value = json.loads(Path(path).read_text(encoding="utf-8-sig"))
    url = parse.urlsplit(value["server"])
    local = url.hostname in {"localhost", "127.0.0.1"}
    if url.scheme != "https" and not (url.scheme == "http" and local):
        raise ValueError("O servidor precisa usar HTTPS")
    if url.username or url.password or url.query or url.fragment or not url.hostname:
        raise ValueError("Endereço do servidor inválido")
    if len(value.get("token", "")) < 32:
        raise ValueError("Token de conexão ausente ou curto")
    model = value.get("model", "qwen3:4b")
    if "cloud" in model.lower() or "/" in model:
        raise ValueError("Use um modelo baixado localmente")
    return value["server"].rstrip("/"), value["token"], model


def generate(task, model):
    payload = task["payload"]
    if payload.get("model") != model:
        raise ValueError("Modelo do servidor diferente do configurado neste computador")
    # Nunca baixa modelos ou ativa serviços de nuvem a partir de uma tarefa remota.
    tags = exchange(LOCAL + "/api/tags")
    if not any(m.get("name") == model and not m.get("remote_host") for m in tags.get("models", [])):
        raise ValueError("Modelo local não instalado")
    if len(json.dumps(payload.get("messages"), ensure_ascii=False).encode("utf-8")) > 28000:
        raise ValueError("O contexto ultrapassa o limite local")
    body = {"model": model, "messages": payload["messages"], "format": payload["format"],
            "stream": False, "think": False, "keep_alive": "5m",
            "options": {"num_ctx": context_window(payload), "num_predict": 2048,
                        "temperature": payload.get("options", {}).get("temperature", 0)}}
    start = time.monotonic()
    response = exchange(LOCAL + "/api/chat", body, timeout=600)
    if response.get("done") is not True or response.get("done_reason") != "stop":
        raise ValueError("Resposta incompleta")
    result = json.loads(response["message"]["content"])
    if not isinstance(result, dict):
        raise ValueError("Formato inválido")
    LOG.info("Modelo local concluiu: entrada=%s tokens; saída=%s tokens; duração=%ss.",
             response.get("prompt_eval_count"), response.get("eval_count"), round(time.monotonic() - start))
    return {"lease": task["lease"], "result": result,
            "input_tokens": response.get("prompt_eval_count"), "output_tokens": response.get("eval_count"),
            "duration_ms": min(720000, round((time.monotonic() - start) * 1000))}


def cycle(server, token, model):
    tags = exchange(LOCAL + "/api/tags")
    if not any(m.get("name") == model and not m.get("remote_host") for m in tags.get("models", [])):
        raise ValueError("Modelo local não instalado")
    task = exchange(server + "/api/local-ai/claim", {}, token)
    if task is None:
        return False
    LOG.info("Preparando uma etapa da prova com o modelo local.")
    base = server + "/api/local-ai/" + task["id"]
    try:
        result = generate(task, model)
    except (error.URLError, TimeoutError, ValueError, KeyError) as exc:
        # O tipo basta para diagnóstico; o texto da exceção pode incluir conteúdo privado.
        LOG.warning("Etapa local interrompida (%s). O servidor preservará o rascunho.", type(exc).__name__)
        exchange(base + "/fail", {"lease": task["lease"]}, token)
        return True
    # Mantém o resultado em memória durante falhas breves de rede, sem refazer a inferência.
    for attempt in range(6):
        try:
            exchange(base + "/complete", result, token)
            LOG.info("Etapa entregue ao servidor para validação.")
            return True
        except error.HTTPError as exc:
            if exc.code in {404, 409}:
                LOG.info("A reserva desta etapa expirou; seguindo para a próxima tarefa.")
                return True
            if exc.code in {401, 403, 422}:
                raise
        except (error.URLError, TimeoutError):
            pass
        time.sleep(5 * (attempt + 1))
    LOG.warning("Entrega adiada por falha de conexão; o servidor recuperará a tarefa.")
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", required=True)
    parser.add_argument("--once", action="store_true")
    parser.add_argument("--log")
    args = parser.parse_args()
    logging.basicConfig(filename=args.log, level=logging.INFO, format="%(asctime)s %(message)s")
    server, token, model = settings(args.config)
    LOG.info("Conector iniciado. Aguardando tarefas do Provaai.")
    while True:
        try:
            cycle(server, token, model)
        except error.HTTPError as exc:
            LOG.warning("Servidor respondeu HTTP %s. Confira se a integração foi publicada e configurada.", exc.code)
            if exc.code in {401, 403, 404}:
                return 1
        except (error.URLError, TimeoutError, ValueError, KeyError):
            LOG.warning("Conexão indisponível. Nova tentativa em alguns instantes.")
        if args.once:
            break
        time.sleep(5)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
