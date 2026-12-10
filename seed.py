# seed.py
# Adds the example datasets from the "sample_data" folder to the library.
# app.py runs this automatically when the database is empty,
# or you can run it yourself:  python seed.py

import os
import shutil
import uuid

import analysis
import db

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

SAMPLES = [
    {"file": "english_sentences.txt", "name": "Everyday English Sentences", "language": "English",
     "category": "Text corpus", "tags": "everyday, simple sentences",
     "description": "Twenty short everyday English sentences about school, family and travel."},
    {"file": "hindi_sentences.txt", "name": "Everyday Hindi Sentences", "language": "Hindi",
     "category": "Text corpus", "tags": "everyday, devanagari",
     "description": "Hindi translations of the everyday English sentences, written in Devanagari script."},
    {"file": "english_hindi_parallel.csv", "name": "English-Hindi Parallel Phrases", "language": "English",
     "category": "Parallel corpus", "tags": "translation, hindi, phrases",
     "description": "Common English phrases with their Hindi translations. Useful for machine translation experiments."},
    {"file": "tamil_wordlist.csv", "name": "Basic Tamil Word List", "language": "Tamil",
     "category": "Word list", "tags": "vocabulary, children",
     "description": "Basic Tamil words with English meaning and part of speech."},
    {"file": "sentiment_reviews.json", "name": "English and Hinglish Reviews", "language": "Hinglish",
     "category": "Sentiment", "tags": "code-mixed, reviews, sentiment",
     "description": "Short product and service reviews in English and Hinglish, labelled positive, negative or neutral."},
]


def seed(upload_folder):
    os.makedirs(upload_folder, exist_ok=True)
    for s in SAMPLES:
        file_format = s["file"].rsplit(".", 1)[-1]
        filename = uuid.uuid4().hex + "." + file_format
        path = os.path.join(upload_folder, filename)
        shutil.copy(os.path.join(BASE_DIR, "sample_data", s["file"]), path)

        columns, rows = analysis.read_file(path, file_format)
        text_column = analysis.find_text_column(columns)
        stats = analysis.compute_stats(analysis.get_texts(rows, text_column))

        db.add_dataset({
            "name": s["name"], "description": s["description"], "language": s["language"],
            "category": s["category"], "source": "Sample data (written for this project)",
            "tags": s["tags"], "filename": filename, "file_format": file_format,
            "text_column": text_column,
        }, stats)
        print("Added:", s["name"])


if __name__ == "__main__":
    db.create_table()
    seed(os.path.join(BASE_DIR, "uploads"))
