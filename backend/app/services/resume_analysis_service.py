from itertools import zip_longest
from textwrap import wrap

from app.utils.json_parser import JSONParser
from app.services.pdf_service import PDFService
from app.services.profile_extraction_service import ProfileExtractionService
from app.services.candidate_profile_service import CandidateProfileService
from app.core.logger import logger


class ResumeAnalysisService:

    def __init__(self):

        self.pdf_service = PDFService()

        self.profile_service = ProfileExtractionService()

        self.candidate_service = CandidateProfileService()

    def analyze_resume(self, file_path):
        logger.info("Starting resume analysis")
        resume_text = self.pdf_service.extract_text(file_path)
        logger.info("Resume text extracted successfully")

        try:
            chunks = wrap(resume_text, width=3000, expand_tabs=False, replace_whitespace=False)
            if not chunks:
                raise ValueError("No text found in the resume")
            profiles = [
                JSONParser.parse_json(self.profile_service.extract_profile(chunk))
                for chunk in chunks
            ]
            if any(not isinstance(profile, dict) for profile in profiles):
                raise ValueError("Expected a profile object from each resume section")
        except ValueError as e:
            logger.exception("Could not parse the profile returned by the language model")
            raise ValueError(
                "The language model returned an incomplete or invalid profile. "
                "Please retry the resume analysis."
            ) from e

        profile_data = self._merge_profiles(profiles)
        profile_data["file_path"] = file_path

        saved_candidate = self.candidate_service.save_profile(profile_data)
        logger.info("Candidate profile saved successfully")

        return {
            "id": saved_candidate.id,
            "name": saved_candidate.name,
            "role": saved_candidate.role,
            "skills": profile_data.get("skills", []),
            "domains": profile_data.get("domains", []),
            "summary": saved_candidate.summary,
        }
    @staticmethod
    def _merge_profiles(profiles):
        merged = {
            field: next((profile[field] for profile in profiles if profile.get(field)), None)
            for field in ("name", "role", "experience_years")
        }
        for field in ("skills", "domains"):
            lists = [profile[field] for profile in profiles if isinstance(profile.get(field), list)]
            values = {}
            for group in zip_longest(*lists):
                for value in group:
                    if isinstance(value, str) and value.strip():
                        values.setdefault(value.strip().casefold(), value.strip())
            merged[field] = list(values.values())

        summaries = (profile.get("summary") for profile in profiles)
        words = " ".join(dict.fromkeys(summary for summary in summaries if isinstance(summary, str)))
        merged["summary"] = " ".join(words.split()[:50])
        return merged
