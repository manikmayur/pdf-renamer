// State management
let uploadedFiles = [];
let sessionId = null;
let previewResults = null;

// DOM elements
const fileInput = document.getElementById('file-input');
const dropZone = document.getElementById('drop-zone');
const fileList = document.getElementById('file-list');
const uploadSection = document.getElementById('upload-section');
const settingsSection = document.getElementById('settings-section');
const resultsSection = document.getElementById('results-section');
const formatSelect = document.getElementById('format-select');
const customFormatGroup = document.getElementById('custom-format-group');
const customFormat = document.getElementById('custom-format');
const previewBtn = document.getElementById('preview-btn');
const renameBtn = document.getElementById('rename-btn');
const downloadBtn = document.getElementById('download-btn');
const resetBtn = document.getElementById('reset-btn');
const loadingSpinner = document.getElementById('loading-spinner');
const resultsTableContainer = document.getElementById('results-table-container');
const resultsTitle = document.getElementById('results-title');
const downloadSection = document.getElementById('download-section');

// Event listeners
fileInput.addEventListener('change', handleFileSelect);
dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', handleDragOver);
dropZone.addEventListener('dragleave', handleDragLeave);
dropZone.addEventListener('drop', handleDrop);
formatSelect.addEventListener('change', handleFormatChange);
previewBtn.addEventListener('click', handlePreview);
renameBtn.addEventListener('click', handleRename);
downloadBtn.addEventListener('click', handleDownload);
resetBtn.addEventListener('click', handleReset);

// File selection handlers
function handleFileSelect(e) {
    const files = Array.from(e.target.files);
    addFiles(files);
}

function handleDragOver(e) {
    e.preventDefault();
    dropZone.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    dropZone.classList.remove('dragover');
}

function handleDrop(e) {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = Array.from(e.dataTransfer.files).filter(f => f.name.toLowerCase().endsWith('.pdf'));
    addFiles(files);
}

function addFiles(files) {
    if (files.length === 0) return;

    uploadedFiles = uploadedFiles.concat(files);
    renderFileList();
    uploadFiles();
}

function renderFileList() {
    if (uploadedFiles.length === 0) {
        fileList.innerHTML = '';
        settingsSection.style.display = 'none';
        return;
    }

    fileList.innerHTML = `
        <div style="margin-bottom: 1rem; font-weight: 500;">
            ${uploadedFiles.length} PDF file(s) selected
        </div>
        ${uploadedFiles.map((file, index) => `
            <div class="file-item">
                <div class="file-info">
                    <span class="file-icon">📄</span>
                    <div>
                        <div class="file-name">${file.name}</div>
                        <div class="file-size">${formatFileSize(file.size)}</div>
                    </div>
                </div>
                <button class="file-remove" onclick="removeFile(${index})" title="Remove">×</button>
            </div>
        `).join('')}
    `;
}

function removeFile(index) {
    uploadedFiles.splice(index, 1);
    renderFileList();
    if (uploadedFiles.length === 0) {
        sessionId = null;
        settingsSection.style.display = 'none';
        resultsSection.style.display = 'none';
    }
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// Upload files to server
async function uploadFiles() {
    const formData = new FormData();
    uploadedFiles.forEach(file => {
        formData.append('files[]', file);
    });

    try {
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Upload failed');
        }

        const data = await response.json();
        sessionId = data.session_id;
        settingsSection.style.display = 'block';
        settingsSection.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        alert('Error uploading files: ' + error.message);
    }
}

// Format change handler
function handleFormatChange() {
    if (formatSelect.value === 'custom') {
        customFormatGroup.style.display = 'block';
    } else {
        customFormatGroup.style.display = 'none';
    }
}

// Get current settings
function getSettings() {
    let format = formatSelect.value;
    if (format === 'custom') {
        format = customFormat.value || '{YYYY} - {A3etal} - {T}';
    }

    return {
        session_id: sessionId,
        format: format,
        case: document.getElementById('case-select').value,
        max_words_title: document.getElementById('max-words-title').value,
        max_length_authors: document.getElementById('max-length-authors').value,
        max_length_filename: document.getElementById('max-length-filename').value
    };
}

// Preview handler
async function handlePreview() {
    if (!sessionId) {
        alert('Please upload files first');
        return;
    }

    resultsSection.style.display = 'block';
    resultsTitle.textContent = 'Step 3: Preview';
    loadingSpinner.style.display = 'block';
    resultsTableContainer.innerHTML = '';
    downloadSection.style.display = 'none';
    renameBtn.disabled = true;
    resultsSection.scrollIntoView({ behavior: 'smooth' });

    try {
        const response = await fetch('/preview', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(getSettings())
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Preview failed');
        }

        const data = await response.json();
        previewResults = data.results;
        renderResults(data.results, false);
        renameBtn.disabled = false;
    } catch (error) {
        alert('Error previewing renames: ' + error.message);
    } finally {
        loadingSpinner.style.display = 'none';
    }
}

// Rename handler
async function handleRename() {
    if (!sessionId) {
        alert('Please upload files first');
        return;
    }

    if (!confirm('Are you sure you want to rename these files?')) {
        return;
    }

    resultsTitle.textContent = 'Step 3: Results';
    loadingSpinner.style.display = 'block';
    resultsTableContainer.innerHTML = '';
    downloadSection.style.display = 'none';
    renameBtn.disabled = true;
    previewBtn.disabled = true;

    try {
        const response = await fetch('/rename', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(getSettings())
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Rename failed');
        }

        const data = await response.json();
        renderResults(data.results, true);
        downloadSection.style.display = 'flex';
    } catch (error) {
        alert('Error renaming files: ' + error.message);
        renameBtn.disabled = false;
        previewBtn.disabled = false;
    } finally {
        loadingSpinner.style.display = 'none';
    }
}

// Render results table
function renderResults(results, isRenamed) {
    const successCount = results.filter(r => r.status === 'success').length;
    const failedCount = results.filter(r => r.status !== 'success').length;

    resultsTableContainer.innerHTML = `
        <div style="margin-bottom: 1rem;">
            <strong>${successCount}</strong> successful,
            <strong>${failedCount}</strong> failed
        </div>
        <div style="overflow-x: auto;">
            <table class="results-table">
                <thead>
                    <tr>
                        <th>Original Filename</th>
                        <th>New Filename</th>
                        <th>Status</th>
                        <th>Details</th>
                    </tr>
                </thead>
                <tbody>
                    ${results.map((result, index) => `
                        <tr>
                            <td>${result.original}</td>
                            <td style="color: ${result.status === 'success' ? '#16a34a' : '#dc2626'}; font-weight: 500;">
                                ${result.new}
                            </td>
                            <td>
                                <span class="status-badge status-${result.status}">
                                    ${result.status.charAt(0).toUpperCase() + result.status.slice(1)}
                                </span>
                            </td>
                            <td>
                                ${result.metadata ? `
                                    <button class="metadata-toggle" onclick="toggleMetadata(${index})">
                                        Show metadata
                                    </button>
                                    <div id="metadata-${index}" style="display: none;" class="metadata-details">
                                        <dl>
                                            <dt>Title:</dt>
                                            <dd>${result.metadata.title}</dd>
                                            <dt>Authors:</dt>
                                            <dd>${result.metadata.authors}</dd>
                                            <dt>Year:</dt>
                                            <dd>${result.metadata.year}</dd>
                                            <dt>Journal:</dt>
                                            <dd>${result.metadata.journal}</dd>
                                            <dt>Identifier:</dt>
                                            <dd>${result.metadata.identifier}</dd>
                                        </dl>
                                    </div>
                                ` : result.error || 'N/A'}
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

// Toggle metadata display
function toggleMetadata(index) {
    const metadataDiv = document.getElementById(`metadata-${index}`);
    const button = metadataDiv.previousElementSibling;

    if (metadataDiv.style.display === 'none') {
        metadataDiv.style.display = 'block';
        button.textContent = 'Hide metadata';
    } else {
        metadataDiv.style.display = 'none';
        button.textContent = 'Show metadata';
    }
}

// Download handler
async function handleDownload() {
    if (!sessionId) {
        alert('No files to download');
        return;
    }

    try {
        window.location.href = `/download/${sessionId}`;

        // Clean up after a short delay
        setTimeout(() => {
            cleanupSession();
        }, 2000);
    } catch (error) {
        alert('Error downloading files: ' + error.message);
    }
}

// Cleanup session
async function cleanupSession() {
    if (!sessionId) return;

    try {
        await fetch(`/cleanup/${sessionId}`, {
            method: 'POST'
        });
    } catch (error) {
        console.error('Error cleaning up session:', error);
    }
}

// Reset handler
function handleReset() {
    uploadedFiles = [];
    sessionId = null;
    previewResults = null;

    fileInput.value = '';
    fileList.innerHTML = '';
    settingsSection.style.display = 'none';
    resultsSection.style.display = 'none';
    downloadSection.style.display = 'none';

    formatSelect.value = formatSelect.options[0].value;
    customFormatGroup.style.display = 'none';
    document.getElementById('case-select').value = 'none';
    document.getElementById('max-words-title').value = '20';
    document.getElementById('max-length-authors').value = '80';
    document.getElementById('max-length-filename').value = '250';

    renameBtn.disabled = true;
    previewBtn.disabled = false;

    uploadSection.scrollIntoView({ behavior: 'smooth' });
}

// Make toggleMetadata available globally
window.toggleMetadata = toggleMetadata;
window.removeFile = removeFile;
