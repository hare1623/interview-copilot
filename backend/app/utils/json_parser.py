import json
import re


class JSONParser:

    @staticmethod
    def parse_json(text):

        try:
            return json.loads(text)

        except Exception:

            cleaned_text = text.strip()

            cleaned_text = cleaned_text.replace("```json", "")
            cleaned_text = cleaned_text.replace("```", "")

            match = re.search(r"\{.*\}", cleaned_text, re.DOTALL)

            if match:
                cleaned_text = match.group(0)

            return json.loads(cleaned_text)
