# LinguaVault: Dataset Library for Linguistic Research

A web application where researchers can upload, search, preview and download
language datasets in any language. When a dataset is uploaded, the app
automatically calculates basic linguistic statistics.

## Features

- **Upload** datasets as `.txt`, `.csv` or `.json`, with name, language, category, source and tags
- **Browse and search** by keyword, language and category
- **Automatic statistics** for every dataset:
  - total words (tokens) and unique words (types)
  - type-token ratio (vocabulary richness)
  - hapax legomena (words that appear only once)
  - average words per record and average word length
  - 20 most frequent words
  - scripts used (Latin, Devanagari, Tamil, ...)
- **Keyword in context (concordance)**: search a word and see the words around it
- **Download** datasets, with a download counter
- **JSON API** so researchers can load datasets from Python scripts
- Works with **any language**, because tokenizing uses Unicode categories

## Tech stack

| Part      | Technology            |
|-----------|-----------------------|
| Backend   | Python, Flask         |
| Database  | SQLite                |
| Frontend  | HTML, CSS, Jinja templates |
| Hosting   | Vercel / Render       |

## Project structure

```
linguavault/
├── app.py            # Flask routes (pages + API)
├── db.py             # SQLite database functions
├── analysis.py       # File reading, tokenizer, statistics, concordance
├── seed.py           # Adds example datasets on first run
├── sample_data/      # Example datasets (English, Hindi, Tamil, Hinglish)
├── templates/        # HTML pages
├── static/style.css  # Styling
├── requirements.txt
└── render.yaml       # Deployment config for Render
```

## Run on your computer

```
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000. On the first run the 5 example datasets are added automatically.

## How the analysis works

1. **Reading:** a `.txt` file gives one record per line; a `.csv` or `.json` file gives one record per row.
   The app picks the text column automatically (`text`, `sentence`, `word`, ... or the first column).
2. **Tokenizing:** text is split into words by keeping letters, numbers and *combining marks*.
   Combining marks are the Hindi/Tamil vowel signs (matras), so `किताब` stays one word.
3. **Counting:** Python's `Counter` counts each word to get frequencies, types and hapax.
4. **Scripts:** `unicodedata.name()` tells which writing system each letter belongs to.

## API

| URL | Returns |
|-----|---------|
| `GET /api/datasets` | all datasets with metadata and statistics (`?q=` and `?language=` filters) |
| `GET /api/datasets/<id>` | one dataset with all its records |

Example in Python:

```python
import requests
data = requests.get("http://127.0.0.1:5000/api/datasets/2").json()
for record in data["records"]:
    print(record["text"])
```

## Deploy on Vercel (free)

1. Push this folder to GitHub.
2. On https://vercel.com click **Add New > Project**, import the repository and click **Deploy**.
   `vercel.json` tells Vercel to run `app.py` with Python.

On Vercel the database and uploads are stored in `/tmp`, which is temporary: uploaded
datasets can disappear after some time, and the 5 example datasets are always loaded again.
That is fine for a demo.

## Deploy on Render (free, alternative)

1. Push this folder to a GitHub repository.
2. On https://render.com choose **New > Blueprint** and select the repository
   (it reads `render.yaml`). Or choose **New > Web Service** with
   build command `pip install -r requirements.txt` and start command `gunicorn app:app`.
3. Render gives you a public URL.

Note: on Render's free plan the disk is reset on every restart, so uploaded datasets
disappear and the 5 example datasets come back. That is fine for a demo.
