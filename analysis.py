# analysis.py
# Reads dataset files and calculates simple linguistic statistics.
# Works for every language (English, Hindi, Tamil, Arabic, ...) because
# it uses Python's built-in "unicodedata" module.

import csv
import json
import unicodedata
from collections import Counter

ALLOWED_FORMATS = ["txt", "csv", "json"]


# ---------- 1. Reading files ----------

def read_file(path, file_format):
    """Read a dataset file and return (columns, rows).
    rows is a list of dictionaries, one per record."""
    with open(path, "r", encoding="utf-8-sig") as f:
        if file_format == "txt":
            # every non-empty line is one record
            rows = [{"text": line.strip()} for line in f if line.strip()]
            columns = ["text"]

        elif file_format == "csv":
            reader = csv.DictReader(f)
            rows = list(reader)
            columns = reader.fieldnames or []

        elif file_format == "json":
            data = json.load(f)
            rows = []
            for item in data:
                if isinstance(item, dict):
                    rows.append(item)
                else:
                    rows.append({"text": str(item)})
            columns = list(rows[0].keys()) if rows else []

        else:
            raise ValueError("Unsupported format")

    return columns, rows


def find_text_column(columns):
    """Choose which column holds the text we should analyse."""
    for name in ["text", "sentence", "word", "content", "english"]:
        if name in columns:
            return name
    return columns[0]  # otherwise use the first column


def get_texts(rows, column):
    return [str(row.get(column, "")) for row in rows if str(row.get(column, "")).strip()]


# ---------- 2. Tokenizing ----------

def is_word_char(ch):
    # L = letter, M = mark (Hindi matras like ि ा), N = number
    return unicodedata.category(ch)[0] in ("L", "M", "N")


def tokenize(text):
    """Split a sentence into words. Punctuation and spaces are removed.
    Example: "मैं घर जा रहा हूँ।" -> ['मैं', 'घर', 'जा', 'रहा', 'हूँ']"""
    words = []
    current = ""
    for ch in text:
        if is_word_char(ch):
            current += ch
        else:
            if current:
                words.append(current)
            current = ""
    if current:
        words.append(current)
    return words


def script_name(ch):
    """Return the writing system of a letter, e.g. LATIN, DEVANAGARI, TAMIL."""
    try:
        return unicodedata.name(ch).split(" ")[0]
    except ValueError:
        return "UNKNOWN"


# ---------- 3. Statistics ----------

def compute_stats(texts):
    word_counts = Counter()
    script_counts = Counter()
    total_words = 0
    total_letters_in_words = 0

    for text in texts:
        words = tokenize(text)
        total_words += len(words)
        for w in words:
            word_counts[w.lower()] += 1
            total_letters_in_words += len(w)
        for ch in text:
            if ch.isalpha():
                script_counts[script_name(ch)] += 1

    unique_words = len(word_counts)
    total_letters = sum(script_counts.values()) or 1

    return {
        "records": len(texts),
        "tokens": total_words,                       # total words
        "types": unique_words,                       # different words
        "ttr": round(unique_words / total_words, 3) if total_words else 0,  # type-token ratio
        "hapax": sum(1 for c in word_counts.values() if c == 1),  # words used only once
        "avg_words_per_record": round(total_words / len(texts), 2) if texts else 0,
        "avg_word_length": round(total_letters_in_words / total_words, 2) if total_words else 0,
        "top_words": word_counts.most_common(20),
        "scripts": [(name, round(count * 100 / total_letters, 1))
                    for name, count in script_counts.most_common()],
    }


# ---------- 4. Concordance (Keyword In Context) ----------

def kwic(texts, keyword, window=5):
    """Find every place the keyword appears and show the words around it."""
    keyword = keyword.lower().strip()
    results = []
    for text in texts:
        words = tokenize(text)
        for i, w in enumerate(words):
            if w.lower() == keyword:
                left = " ".join(words[max(0, i - window):i])
                right = " ".join(words[i + 1:i + 1 + window])
                results.append((left, w, right))
    return results[:100]
