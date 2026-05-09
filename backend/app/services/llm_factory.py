"""
LLMFactory — returns the correct LangChain chat model based on stored/env config.
Env vars always override DB settings.
"""
from typing import Optional
from app.config import settings


def _get_effective_settings(db_settings=None):
    """Merge DB settings with env-var overrides. Env vars win."""
    provider = settings.llm_provider or (db_settings.provider if db_settings else "openai_compatible")
    base_url = settings.llm_base_url or (db_settings.base_url if db_settings else "https://api.openai.com/v1")
    api_key = settings.llm_api_key or (db_settings.api_key if db_settings else None)
    model = settings.llm_model or (db_settings.model if db_settings else "gpt-4o-mini")
    temperature = settings.llm_temperature if settings.llm_temperature is not None else (
        db_settings.temperature if db_settings else 0.3
    )
    return provider, base_url, api_key, model, temperature


def create_llm(db_settings=None):
    """
    Returns a LangChain BaseChatModel instance based on effective configuration.
    Raises ValueError with user-friendly messages on misconfiguration.
    """
    provider, base_url, api_key, model, temperature = _get_effective_settings(db_settings)

    if provider == "openai_compatible":
        try:
            from langchain_openai import ChatOpenAI
        except ImportError:
            raise ImportError("langchain-openai is not installed. Run: pip install langchain-openai")

        if not api_key:
            raise ValueError(
                "No API key configured. Set LLM_API_KEY in environment or configure it in Settings."
            )
        return ChatOpenAI(
            base_url=base_url,
            api_key=api_key,
            model=model,
            temperature=temperature,
        )

    elif provider == "ollama":
        try:
            from langchain_ollama import ChatOllama
        except ImportError:
            try:
                from langchain_community.chat_models import ChatOllama
            except ImportError:
                raise ImportError(
                    "langchain-ollama is not installed. Run: pip install langchain-ollama"
                )
        return ChatOllama(
            base_url=base_url,
            model=model,
            temperature=temperature,
        )

    else:
        raise ValueError(
            f"Unknown LLM provider: '{provider}'. Supported values: 'openai_compatible', 'ollama'."
        )


async def test_llm_connection(db_settings=None) -> dict:
    """
    Test the LLM connection. Returns {"ok": True} or {"ok": False, "error": "..."}.
    """
    try:
        llm = create_llm(db_settings)
        # Send a minimal test message
        from langchain_core.messages import HumanMessage
        response = await llm.ainvoke([HumanMessage(content="Reply with: OK")])
        return {"ok": True, "response": str(response.content)[:200]}
    except Exception as e:
        # Provide user-friendly error messages
        err = str(e)
        if "401" in err or "Unauthorized" in err or "invalid_api_key" in err:
            friendly = "Invalid API key. Please check your key in Settings."
        elif "404" in err or "model_not_found" in err or "not found" in err.lower():
            friendly = f"Model not found. Check that '{db_settings.model if db_settings else '?'}' is available."
        elif "Connection refused" in err or "ConnectError" in err:
            friendly = "Cannot connect to LLM server. Is Ollama running? Check the base URL."
        elif "timeout" in err.lower():
            friendly = "Connection timed out. Check network and base URL."
        else:
            friendly = f"Connection failed: {err}"
        return {"ok": False, "error": friendly, "detail": err}
