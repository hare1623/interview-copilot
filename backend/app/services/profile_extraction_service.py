from app.services.ollama_service import OllamaService


class ProfileExtractionService:

    def __init__(self):

        self.ollama_service = OllamaService()

    def extract_profile(self, resume_text):

        prompt = f"""
Extract candidate profile from this resume.

Return ONLY valid JSON.

STRICT RULES:
- Extract only information explicitly present in the provided text.
- Leave unknown fields empty.
- No markdown
- No explanations
- No extra text
- Keep summary under 50 words
- Keep skills maximum 8 items
- Order skills by evidence and relevance to the candidate's role, most relevant first
- Keep domains maximum 5 items

Return format:

{{
  "name": "",
  "role": "",
  "experience_years": "",
  "skills": [],
  "domains": [],
  "summary": ""
}}

Resume:
{resume_text}
"""

        # Profile JSON can exceed the shared default output limit of 200 tokens.
        # A truncated response is not valid JSON and causes resume analysis to fail.
        response = self.ollama_service.generate(prompt, num_predict=800)

        return response
