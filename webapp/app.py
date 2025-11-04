"""
Flask web application for batch PDF renaming.
"""

import os
import sys
from pathlib import Path
from flask import Flask, render_template, request, jsonify, send_file
import json
import tempfile
import shutil
from werkzeug.utils import secure_filename

# Add parent directory to path to import pdfrenamer
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

import pdfrenamer
from pdfrenamer import config

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB max file size
app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(__file__), 'uploads')

# Ensure upload folder exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Available format templates
FORMAT_TEMPLATES = {
    'default': '{YYYY} - {Jabbr} - {A3etal} - {T}',
    'author_year_title': '{AZ} {YYYY} {T}',
    'year_journal_author_title': '{YYYY} - {Jabbr} - {AZ} - {T}',
    'simple': '{Aetal} {YYYY} {T}',
    'detailed': '{YYYY} - {J} - {Aall} - {T}',
    'compact': '{YYYY}_{Jabbr}_{A3etal}',
}

CASE_OPTIONS = {
    'none': 'Normal',
    'camel': 'CamelCase',
    'snake': 'snake_case',
    'kebab': 'kebab-case',
}

@app.route('/')
def index():
    """Render the main page."""
    return render_template('index.html',
                         format_templates=FORMAT_TEMPLATES,
                         case_options=CASE_OPTIONS)

@app.route('/upload', methods=['POST'])
def upload_files():
    """Handle file uploads and return file information."""
    if 'files[]' not in request.files:
        return jsonify({'error': 'No files provided'}), 400

    files = request.files.getlist('files[]')

    if not files or files[0].filename == '':
        return jsonify({'error': 'No files selected'}), 400

    # Create a temporary directory for this upload session
    session_id = tempfile.mktemp(dir=app.config['UPLOAD_FOLDER']).split('/')[-1]
    session_dir = os.path.join(app.config['UPLOAD_FOLDER'], session_id)
    os.makedirs(session_dir, exist_ok=True)

    uploaded_files = []
    for file in files:
        if file and file.filename.lower().endswith('.pdf'):
            filename = secure_filename(file.filename)
            filepath = os.path.join(session_dir, filename)
            file.save(filepath)
            uploaded_files.append({
                'name': filename,
                'path': filepath,
                'size': os.path.getsize(filepath)
            })

    if not uploaded_files:
        shutil.rmtree(session_dir)
        return jsonify({'error': 'No valid PDF files provided'}), 400

    return jsonify({
        'session_id': session_id,
        'files': uploaded_files,
        'count': len(uploaded_files)
    })

@app.route('/preview', methods=['POST'])
def preview_rename():
    """Preview the renaming without actually renaming files."""
    data = request.json
    session_id = data.get('session_id')
    format_str = data.get('format', FORMAT_TEMPLATES['default'])
    max_words_title = int(data.get('max_words_title', 20))
    max_length_authors = int(data.get('max_length_authors', 80))
    max_length_filename = int(data.get('max_length_filename', 250))
    case = data.get('case', 'none')

    if not session_id:
        return jsonify({'error': 'No session ID provided'}), 400

    session_dir = os.path.join(app.config['UPLOAD_FOLDER'], session_id)

    if not os.path.exists(session_dir):
        return jsonify({'error': 'Session not found'}), 404

    # Set configuration
    config.set('format', format_str)
    config.set('max_words_title', max_words_title)
    config.set('max_length_authors', max_length_authors)
    config.set('max_length_filename', max_length_filename)
    config.set('case', case)
    config.set('verbose', False)

    results = []
    pdf_files = [f for f in os.listdir(session_dir) if f.lower().endswith('.pdf')]

    for filename in pdf_files:
        filepath = os.path.join(session_dir, filename)

        try:
            # Use pdfrenamer to get metadata and new filename
            result = pdfrenamer.main.rename(filepath, perform_renaming=False)

            if result.get('path_new'):
                new_name = os.path.basename(result['path_new'])
                status = 'success'
                error = None
                metadata = {
                    'title': result.get('metadata', {}).get('title', 'N/A'),
                    'authors': result.get('metadata', {}).get('author', 'N/A'),
                    'year': result.get('metadata', {}).get('year', 'N/A'),
                    'journal': result.get('metadata', {}).get('journal', 'N/A'),
                    'identifier': result.get('identifier', 'N/A'),
                }
            else:
                new_name = filename
                status = 'failed'
                error = 'Could not extract metadata from PDF'
                metadata = None

        except Exception as e:
            new_name = filename
            status = 'error'
            error = str(e)
            metadata = None

        results.append({
            'original': filename,
            'new': new_name,
            'status': status,
            'error': error,
            'metadata': metadata
        })

    return jsonify({'results': results})

@app.route('/rename', methods=['POST'])
def rename_files():
    """Actually perform the renaming operation."""
    data = request.json
    session_id = data.get('session_id')
    format_str = data.get('format', FORMAT_TEMPLATES['default'])
    max_words_title = int(data.get('max_words_title', 20))
    max_length_authors = int(data.get('max_length_authors', 80))
    max_length_filename = int(data.get('max_length_filename', 250))
    case = data.get('case', 'none')

    if not session_id:
        return jsonify({'error': 'No session ID provided'}), 400

    session_dir = os.path.join(app.config['UPLOAD_FOLDER'], session_id)

    if not os.path.exists(session_dir):
        return jsonify({'error': 'Session not found'}), 404

    # Set configuration
    config.set('format', format_str)
    config.set('max_words_title', max_words_title)
    config.set('max_length_authors', max_length_authors)
    config.set('max_length_filename', max_length_filename)
    config.set('case', case)
    config.set('verbose', False)

    results = []
    pdf_files = [f for f in os.listdir(session_dir) if f.lower().endswith('.pdf')]

    for filename in pdf_files:
        filepath = os.path.join(session_dir, filename)

        try:
            # Use pdfrenamer to rename the file
            result = pdfrenamer.main.rename(filepath, perform_renaming=True)

            if result.get('path_new'):
                new_name = os.path.basename(result['path_new'])
                status = 'success'
                error = None
                # Update the filepath to the new name
                new_filepath = result['path_new']
            else:
                new_name = filename
                status = 'failed'
                error = 'Could not extract metadata from PDF'
                new_filepath = filepath

        except Exception as e:
            new_name = filename
            status = 'error'
            error = str(e)
            new_filepath = filepath

        results.append({
            'original': filename,
            'new': new_name,
            'status': status,
            'error': error,
            'path': new_filepath
        })

    return jsonify({'results': results})

@app.route('/download/<session_id>')
def download_files(session_id):
    """Download all renamed files as a zip archive."""
    import zipfile
    from io import BytesIO

    session_dir = os.path.join(app.config['UPLOAD_FOLDER'], session_id)

    if not os.path.exists(session_dir):
        return jsonify({'error': 'Session not found'}), 404

    # Create zip file in memory
    memory_file = BytesIO()
    with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(session_dir):
            for file in files:
                if file.lower().endswith('.pdf'):
                    file_path = os.path.join(root, file)
                    arcname = file  # Just the filename, not the full path
                    zf.write(file_path, arcname)

    memory_file.seek(0)

    return send_file(
        memory_file,
        mimetype='application/zip',
        as_attachment=True,
        download_name='renamed_pdfs.zip'
    )

@app.route('/cleanup/<session_id>', methods=['POST'])
def cleanup_session(session_id):
    """Clean up uploaded files after download."""
    session_dir = os.path.join(app.config['UPLOAD_FOLDER'], session_id)

    if os.path.exists(session_dir):
        shutil.rmtree(session_dir)
        return jsonify({'status': 'success'})

    return jsonify({'error': 'Session not found'}), 404

@app.route('/health')
def health():
    """Health check endpoint."""
    return jsonify({'status': 'healthy'})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
