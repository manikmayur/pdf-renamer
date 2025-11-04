# PDF Renamer Web Application

A web-based interface for the pdf-renamer tool, allowing batch PDF renaming through your browser.

## Quick Start

1. Install dependencies:
```bash
cd ..
pip install -r requirements.txt
```

2. Run the application:
```bash
python app.py
```

3. Open your browser to:
```
http://localhost:5000
```

## Features

- **Drag & Drop Upload**: Easy file selection interface
- **Multiple Format Templates**: Pre-configured and custom format options
- **Live Preview**: See new filenames before applying changes
- **Batch Processing**: Handle multiple PDFs at once
- **Download Archive**: Get all renamed files as a zip

## Configuration Options

- **Filename Format**: Choose from templates or create custom formats using tags like `{YYYY}`, `{A3etal}`, `{T}`, etc.
- **Text Case**: Normal, camelCase, snake_case, or kebab-case
- **Max Words in Title**: Limit title length (default: 20)
- **Max Author Length**: Limit author string length (default: 80)
- **Max Filename Length**: Limit overall filename length (default: 250)

## API Endpoints

- `GET /` - Main web interface
- `POST /upload` - Upload PDF files
- `POST /preview` - Preview new filenames without renaming
- `POST /rename` - Perform actual file renaming
- `GET /download/<session_id>` - Download renamed files as zip
- `POST /cleanup/<session_id>` - Clean up temporary files
- `GET /health` - Health check endpoint

## How It Works

1. PDFs are uploaded to a temporary session directory
2. Metadata is extracted using pdf2doi and pdf2bib
3. Filenames are generated based on the selected format
4. Users can preview before committing changes
5. Renamed files are available for download
6. Temporary files are cleaned up after download

## Security Notes

- Maximum file upload size: 100MB per request
- Files are stored in temporary session directories
- Session cleanup happens automatically after download
- All filenames are sanitized using secure_filename()

## Development

The webapp is built with:
- **Backend**: Flask (Python)
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **PDF Processing**: pdf2doi, pdf2bib libraries

## Directory Structure

```
webapp/
├── app.py                 # Main Flask application
├── templates/
│   └── index.html        # Main web interface
├── static/
│   ├── css/
│   │   └── style.css     # Styling
│   └── js/
│       └── app.js        # Client-side logic
└── uploads/              # Temporary file storage
```
