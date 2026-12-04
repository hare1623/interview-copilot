import requests
from app.config import settings

OLLAMA_URL = settings.OLLAMA_URL
OLLAMA_MODEL = settings.OLLAMA_MODEL


class OllamaService:

    def generate(self, prompt, model=None, temperature=0.2, num_predict=200):

        response = requests.post(
            OLLAMA_URL,
            json={
                "model": model or OLLAMA_MODEL,
                "prompt": prompt,
                "stream": False,
                "options": {"temperature": temperature, "num_predict": num_predict},
            },
            timeout=180,
        )
        response.raise_for_status()

        data = response.json()

        return data.get("response", "")
