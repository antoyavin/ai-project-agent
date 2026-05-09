"""Tests for LLMFactory — no actual LLM calls made."""
import pytest
from unittest.mock import patch, MagicMock


def test_openai_compatible_creates_chat_openai():
    mock_settings = MagicMock()
    mock_settings.provider = "openai_compatible"
    mock_settings.base_url = "https://api.openai.com/v1"
    mock_settings.api_key = "sk-test"
    mock_settings.model = "gpt-4o-mini"
    mock_settings.temperature = 0.3

    with patch("app.services.llm_factory.settings") as mock_env:
        mock_env.llm_provider = None
        mock_env.llm_base_url = None
        mock_env.llm_api_key = None
        mock_env.llm_model = None
        mock_env.llm_temperature = None

        with patch("langchain_openai.ChatOpenAI") as mock_chat:
            mock_chat.return_value = MagicMock()
            from app.services.llm_factory import create_llm
            llm = create_llm(mock_settings)
            mock_chat.assert_called_once()


def test_missing_api_key_raises():
    mock_settings = MagicMock()
    mock_settings.provider = "openai_compatible"
    mock_settings.base_url = "https://api.openai.com/v1"
    mock_settings.api_key = None
    mock_settings.model = "gpt-4o-mini"
    mock_settings.temperature = 0.3

    with patch("app.services.llm_factory.settings") as mock_env:
        mock_env.llm_provider = None
        mock_env.llm_base_url = None
        mock_env.llm_api_key = None
        mock_env.llm_model = None
        mock_env.llm_temperature = None

        from app.services.llm_factory import create_llm
        with pytest.raises(ValueError, match="No API key"):
            create_llm(mock_settings)


def test_unknown_provider_raises():
    mock_settings = MagicMock()
    mock_settings.provider = "nonexistent"
    mock_settings.api_key = "key"

    with patch("app.services.llm_factory.settings") as mock_env:
        mock_env.llm_provider = None
        mock_env.llm_base_url = None
        mock_env.llm_api_key = None
        mock_env.llm_model = None
        mock_env.llm_temperature = None

        from app.services.llm_factory import create_llm
        with pytest.raises(ValueError, match="Unknown LLM provider"):
            create_llm(mock_settings)


def test_env_overrides_db():
    mock_settings = MagicMock()
    mock_settings.provider = "openai_compatible"
    mock_settings.api_key = "db-key"
    mock_settings.model = "gpt-3.5"
    mock_settings.base_url = "https://api.openai.com/v1"
    mock_settings.temperature = 0.3

    with patch("app.services.llm_factory.settings") as mock_env:
        mock_env.llm_provider = "ollama"
        mock_env.llm_base_url = "http://localhost:11434"
        mock_env.llm_api_key = None
        mock_env.llm_model = "llama3"
        mock_env.llm_temperature = None

        from app.services.llm_factory import _get_effective_settings
        provider, base_url, api_key, model, temp = _get_effective_settings(mock_settings)
        assert provider == "ollama"
        assert base_url == "http://localhost:11434"
        assert model == "llama3"
