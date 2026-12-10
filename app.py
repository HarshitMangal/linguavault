# app.py
# LinguaVault - Dataset Library for Linguistic Research
# Run with:  python app.py   and open http://127.0.0.1:5000

import os
import uuid

from flask import Flask, render_template, request, redirect, url_for, flash, send_file, jsonify

import analysis
import db

app = Flask(__name__)
app.secret_key = "minor-project"          # needed for flash messages
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
db.create_table()

# first run: fill the library with example datasets
if not db.search():
    import seed
    seed.seed(UPLOAD_FOLDER)


# ---------- Home page: list + search datasets ----------
@app.route("/")
def home():
    text = request.args.get("q", "")
    language = request.args.get("language", "")
    category = request.args.get("category", "")
    datasets = db.search(text, language, category)
    return render_template("index.html", datasets=datasets,
                           languages=db.all_languages(), categories=db.CATEGORIES,
                           q=text, language=language, category=category)


# ---------- Upload a new dataset ----------
@app.route("/upload", methods=["GET", "POST"])
def upload():
    if request.method == "GET":
        return render_template("upload.html", categories=db.CATEGORIES)

    file = request.files.get("file")
    if not file or file.filename == "":
        flash("Please choose a file.")
        return redirect(url_for("upload"))

    file_format = file.filename.rsplit(".", 1)[-1].lower()
    if file_format not in analysis.ALLOWED_FORMATS:
        flash("Only .txt, .csv and .json files are allowed.")
        return redirect(url_for("upload"))

    # save file with a random unique name
    filename = uuid.uuid4().hex + "." + file_format
    path = os.path.join(UPLOAD_FOLDER, filename)
    file.save(path)

    # read the file and calculate statistics
    try:
        columns, rows = analysis.read_file(path, file_format)
    except Exception:
        os.remove(path)
        flash("Could not read this file. Check that it is valid UTF-8 text/CSV/JSON.")
        return redirect(url_for("upload"))

    if not rows:
        os.remove(path)
        flash("The file is empty.")
        return redirect(url_for("upload"))

    text_column = analysis.find_text_column(columns)
    stats = analysis.compute_stats(analysis.get_texts(rows, text_column))

    info = {
        "name": request.form["name"],
        "description": request.form.get("description", ""),
        "language": request.form["language"].strip().title(),
        "category": request.form["category"],
        "source": request.form.get("source", ""),
        "tags": request.form.get("tags", "").lower(),
        "filename": filename,
        "file_format": file_format,
        "text_column": text_column,
    }
    new_id = db.add_dataset(info, stats)
    flash("Dataset uploaded successfully!")
    return redirect(url_for("dataset", dataset_id=new_id))


# ---------- Dataset detail page ----------
@app.route("/dataset/<int:dataset_id>")
def dataset(dataset_id):
    ds = db.get_dataset(dataset_id)
    if ds is None:
        return "Dataset not found", 404

    columns, rows = analysis.read_file(os.path.join(UPLOAD_FOLDER, ds["filename"]), ds["file_format"])

    # keyword-in-context search inside this dataset
    keyword = request.args.get("keyword", "")
    results = None
    if keyword:
        texts = analysis.get_texts(rows, ds["text_column"])
        results = analysis.kwic(texts, keyword)

    return render_template("dataset.html", ds=ds, columns=columns, preview=rows[:10],
                           keyword=keyword, results=results)


# ---------- Download ----------
@app.route("/dataset/<int:dataset_id>/download")
def download(dataset_id):
    ds = db.get_dataset(dataset_id)
    if ds is None:
        return "Dataset not found", 404
    db.add_download(dataset_id)
    return send_file(os.path.join(UPLOAD_FOLDER, ds["filename"]), as_attachment=True,
                     download_name=ds["name"].replace(" ", "_") + "." + ds["file_format"])


# ---------- Delete ----------
@app.route("/dataset/<int:dataset_id>/delete", methods=["POST"])
def delete(dataset_id):
    ds = db.get_dataset(dataset_id)
    if ds:
        path = os.path.join(UPLOAD_FOLDER, ds["filename"])
        if os.path.exists(path):
            os.remove(path)
        db.delete_dataset(dataset_id)
        flash("Dataset deleted.")
    return redirect(url_for("home"))


# ---------- Simple JSON API (for researchers using Python scripts) ----------
@app.route("/api/datasets")
def api_datasets():
    datasets = db.search(request.args.get("q", ""), request.args.get("language", ""))
    for d in datasets:
        d.pop("filename")
    return jsonify(datasets)


@app.route("/api/datasets/<int:dataset_id>")
def api_dataset(dataset_id):
    ds = db.get_dataset(dataset_id)
    if ds is None:
        return jsonify({"error": "not found"}), 404
    columns, rows = analysis.read_file(os.path.join(UPLOAD_FOLDER, ds["filename"]), ds["file_format"])
    ds.pop("filename")
    ds["records"] = rows
    return jsonify(ds)


if __name__ == "__main__":
    app.run(debug=True, use_reloader=False)
