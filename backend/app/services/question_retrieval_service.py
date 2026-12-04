import random
import re
from functools import lru_cache

from app.db.database import SessionLocal
from app.db.models import InterviewQuestion
from app.services.question_generation_service import QuestionGenerationService
from app.services.vector_service import VectorService
from sqlalchemy.orm import Session


@lru_cache(maxsize=1)
def _get_vector_service():
    return VectorService()


class QuestionRetrievalService:

    MAX_INTERVIEW_SKILLS = 4
    MAX_INTERVIEW_QUESTIONS = 10

    def __init__(self, db: Session | None = None):

        self.db = db if db is not None else SessionLocal()
        # Keep question generation usable when Chroma or its embedding model is absent.
        self.vector_service = None
        self.question_generator = QuestionGenerationService()

    def build_profile_interview_set(
        self, extracted_skills, experience_years, candidate_role="", profile_summary=""
    ):
        """Combine curated skill questions with validated, persisted LLM additions."""
        bank_skills = [
            row[0]
            for row in self.db.query(InterviewQuestion.skill).distinct().all()
            if row[0]
        ]
        skill_plan = []
        for extracted_skill in extracted_skills:
            if not isinstance(extracted_skill, str) or not extracted_skill.strip():
                continue
            requested = self._normalize_skill(extracted_skill)
            match = next(
                (
                    skill
                    for skill in bank_skills
                    if self._normalize_skill(skill) == requested
                ),
                None,
            )
            planned_skill = match or extracted_skill.strip()
            if all(
                self._normalize_skill(planned_skill) != self._normalize_skill(item)
                for item, _ in skill_plan
            ):
                skill_plan.append((planned_skill, match))

        # Resume extraction keeps its most relevant skills first; cover those first.
        skill_plan = skill_plan[: self.MAX_INTERVIEW_SKILLS]
        if not skill_plan:
            raise ValueError("No usable skills were extracted from the resume")

        total_target = min(
            self.MAX_INTERVIEW_QUESTIONS,
            max(7, len(skill_plan) * 3),
        )
        base_quota, extra = divmod(total_target, len(skill_plan))
        quotas = [
            base_quota + (1 if index < extra else 0) for index in range(len(skill_plan))
        ]

        experience = self._years_of_experience(experience_years)
        if experience is not None and experience >= 6:
            difficulty_targets = [("easy", 1), ("medium", 2), ("advanced", 2)]
        elif experience is not None and experience >= 3:
            difficulty_targets = [("easy", 1), ("medium", 3), ("advanced", 1)]
        else:
            difficulty_targets = [("easy", 3), ("medium", 2)]

        interview_questions = []
        pending_questions = []
        for (skill, bank_skill), quota in zip(skill_plan, quotas):
            bank_questions = []
            if bank_skill:
                bank_questions = (
                    self.db.query(InterviewQuestion)
                    .filter(InterviewQuestion.skill.ilike(bank_skill))
                    .all()
                )
            skill_examples = []
            seen_skill_questions = set()
            for item in bank_questions:
                question = self._as_question_dict(item)
                normalized = QuestionGenerationService._normalize(question["question"])
                if normalized and normalized not in seen_skill_questions:
                    skill_examples.append(question)
                    seen_skill_questions.add(normalized)

            selected = []
            selected_ids = set()
            # Preserve the existing experience-based mix while reserving room for
            # generated questions. Skills with no bank entries use generation only.
            curated_target = min(len(skill_examples), max(0, quota - min(2, quota)))
            for difficulty, count in difficulty_targets:
                choices = [q for q in skill_examples if q["difficulty"] == difficulty]
                random.shuffle(choices)
                for question in choices[:count]:
                    if len(selected) >= curated_target:
                        break
                    selected.append(question)
                    selected_ids.add(question["question_id"])
            if len(selected) < curated_target:
                remaining = [
                    q for q in skill_examples if q["question_id"] not in selected_ids
                ]
                random.shuffle(remaining)
                selected.extend(remaining[: curated_target - len(selected)])

            accepted_selected = []
            interview_question_texts = {
                QuestionGenerationService._normalize(question["question"])
                for question in interview_questions
            }
            for question in selected:
                normalized = QuestionGenerationService._normalize(question["question"])
                if normalized not in interview_question_texts:
                    accepted_selected.append(question)
                    interview_question_texts.add(normalized)
            interview_questions.extend(accepted_selected)
            generation_count = quota - len(accepted_selected)
            prior_questions = [question["question"] for question in interview_questions]
            duplicate_candidates = [q["question"] for q in skill_examples]
            duplicate_candidates.extend(prior_questions)
            try:
                generated = self.question_generator.generate_questions(
                    skill=skill,
                    experience_years=experience_years,
                    examples=skill_examples[:8],
                    existing_questions=duplicate_candidates,
                    count=generation_count,
                    candidate_role=candidate_role,
                    profile_summary=profile_summary,
                )
            except Exception as error:
                # Keep the curated interview usable when the local LLM is unavailable.
                print(f"Question generation failed for {skill}: {error}")
                generated = []

            accepted_texts = duplicate_candidates[:]
            generated_count = 0
            for generated_question in generated:
                if self._is_semantic_duplicate(
                    generated_question["question"], accepted_texts
                ):
                    continue
                db_question = InterviewQuestion(**generated_question)
                self.db.add(db_question)
                question = self._as_question_dict(db_question)
                pending_questions.append((db_question, question))
                interview_questions.append(question)
                accepted_texts.append(generated_question["question"])
                interview_question_texts.add(
                    QuestionGenerationService._normalize(generated_question["question"])
                )
                generated_count += 1

            remaining = generation_count - generated_count
            if remaining > 0:
                fallback = [
                    question for question in skill_examples
                    if QuestionGenerationService._normalize(question["question"])
                    not in interview_question_texts
                ]
                random.shuffle(fallback)
                interview_questions.extend(fallback[:remaining])

        if not interview_questions:
            raise RuntimeError(
                "No interview questions could be generated for the extracted skills"
            )
        if pending_questions:
            self.db.flush()
            for db_question, question in pending_questions:
                question["question_id"] = db_question.id
        random.shuffle(interview_questions)
        return interview_questions

    @staticmethod
    def _as_question_dict(question):
        return {
            "question_id": question.id,
            "skill": question.skill,
            "difficulty": question.difficulty,
            "question": question.question,
        }

    @staticmethod
    def _normalize_skill(skill):
        return re.sub(r"[^\w+#.%]+", "", str(skill).casefold())

    @staticmethod
    def _years_of_experience(value):
        match = re.search(r"\d+(?:\.\d+)?", str(value or ""))
        return float(match.group()) if match else None

    def _is_semantic_duplicate(self, candidate, existing_questions):
        if not existing_questions:
            return False
        try:
            if self.vector_service is None:
                self.vector_service = _get_vector_service()
            vectors = self.vector_service.model.encode(
                [candidate, *existing_questions], normalize_embeddings=True
            )
            similarities = vectors[0] @ vectors[1:].T
            return float(similarities.max()) >= 0.84
        except Exception as error:
            # The generation service has already applied normalized-text checks.
            print(f"Semantic duplicate check unavailable: {error}")
            return False

    def get_questions(self, skill, difficulty, limit=5):

        questions = (
            self.db.query(InterviewQuestion)
            .filter(InterviewQuestion.skill.ilike(skill))
            .filter(InterviewQuestion.difficulty == difficulty)
            .all()
        )
        print(
            f"Skill: {skill}, " f"Difficulty: {difficulty}, " f"Found: {len(questions)}"
        )

        random.shuffle(questions)

        return questions[:limit]

    def remove_duplicates(self, questions):

        seen = set()

        unique_questions = []

        for question in questions:
            question_text = question["question"]

            if question_text not in seen:

                seen.add(question_text)

                unique_questions.append(question)

        return unique_questions

    def build_interview_set(self, skills):

        final_questions = []

        for skill in skills:

            easy_questions = self.hybrid_question_search(
                skill=skill, difficulty="easy", limit=2
            )

            medium_questions = self.hybrid_question_search(
                skill=skill, difficulty="medium", limit=2
            )

            advanced_questions = self.hybrid_question_search(
                skill=skill, difficulty="advanced", limit=1
            )

            final_questions.extend(easy_questions)

            final_questions.extend(medium_questions)

            final_questions.extend(advanced_questions)

        final_questions = self.remove_duplicates(final_questions)

        random.shuffle(final_questions)

        return final_questions

    def semantic_question_search(self, skill, limit=5):
        if self.vector_service is None:
            self.vector_service = _get_vector_service()
        results = self.vector_service.search_by_skill(skill=skill, limit=limit)

        documents = results.get("documents", [[]])[0]

        metadatas = results.get("metadatas", [[]])[0]

        retrieved_questions = []

        for doc, metadata in zip(documents, metadatas):

            retrieved_questions.append(
                {
                    "question_id": (metadata.get("question_id")),
                    "question": doc,
                    "metadata": metadata,
                }
            )

        return retrieved_questions

    def hybrid_question_search(self, skill, difficulty=None, limit=5):

        semantic_results = self.semantic_question_search(skill=skill, limit=limit * 2)

        filtered_questions = []

        for result in semantic_results:

            metadata = result["metadata"]

            if difficulty:

                if metadata["difficulty"] != difficulty:
                    continue

            filtered_questions.append(result)

        return filtered_questions[:limit]
