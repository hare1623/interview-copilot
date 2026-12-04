import re
from difflib import SequenceMatcher

from app.services.ollama_service import OllamaService
from app.utils.json_parser import JSONParser


class QuestionGenerationService:
    """Generate skill-specific questions from curated examples and reject repeats."""

    def __init__(self):
        self.ollama_service = OllamaService()

    def generate_questions(
        self,
        skill,
        experience_years,
        examples,
        existing_questions,
        count=2,
        candidate_role="",
        profile_summary="",
    ):
        if count <= 0:
            return []
        example_text = "\n".join(
            f"- [{question['difficulty']}] {question['question']}"
            for question in examples
        ) or "No existing questions are available for this skill. Create foundational, practical questions based on the skill itself."
        existing_text = "\n".join(f"- {question}" for question in existing_questions)
        prompt = f"""
You are writing technical interview questions for a candidate's resume-based interview.
Generate exactly {count} new questions about the candidate's skill: {skill}.
When examples are available, use them as a framework for scope and interview style, but do not repeat
or lightly rephrase any existing question. When examples are unavailable, create clear questions
from your knowledge of the skill. Cover different concepts where possible.
Calibrate complexity for {experience_years or 'unspecified'} years of experience.
Candidate role: {candidate_role or 'unspecified'}
Resume summary: {profile_summary or 'not available'}
Return only valid JSON in this format:
{{"questions":[{{"question":"...","difficulty":"easy|medium|advanced","expected_topics":["..."]}}]}}

Existing questions for style and scope:
{example_text}

Questions that must not be repeated:
{existing_text or '- None'}
"""
        response = self.ollama_service.generate(prompt, temperature=0.65, num_predict=900)
        data = JSONParser.parse_json(response)
        candidates = data.get("questions", []) if isinstance(data, dict) else []

        accepted = []
        comparison_questions = list(existing_questions)
        for candidate in candidates:
            if not isinstance(candidate, dict):
                continue
            text = " ".join(str(candidate.get("question", "")).split()).strip()
            if len(text) < 15 or self.is_duplicate(text, comparison_questions):
                continue
            difficulty = str(candidate.get("difficulty", "medium")).lower()
            if difficulty not in {"easy", "medium", "advanced"}:
                difficulty = "medium"
            topics = candidate.get("expected_topics", [])
            if not isinstance(topics, list):
                topics = []
            accepted.append({
                "skill": skill,
                "difficulty": difficulty,
                "question": text,
                "expected_topics": [str(topic) for topic in topics if str(topic).strip()],
                "type": "generated",
                "tags": ["llm-generated"],
            })
            comparison_questions.append(text)
            if len(accepted) >= count:
                break
        return accepted

    @staticmethod
    def is_duplicate(candidate, existing_questions):
        candidate_normalized = QuestionGenerationService._normalize(candidate)
        if not candidate_normalized:
            return True
        candidate_tokens = set(candidate_normalized.split())

        for existing in existing_questions:
            existing_normalized = QuestionGenerationService._normalize(existing)
            if not existing_normalized:
                continue
            if candidate_normalized == existing_normalized:
                return True
            sequence_similarity = SequenceMatcher(None, candidate_normalized, existing_normalized).ratio()
            existing_tokens = set(existing_normalized.split())
            overlap = len(candidate_tokens & existing_tokens) / max(1, len(candidate_tokens | existing_tokens))
            if sequence_similarity >= 0.82 or overlap >= 0.72:
                return True
        return False

    @staticmethod
    def _normalize(value):
        return re.sub(r"[^a-z0-9]+", " ", str(value).lower()).strip()
