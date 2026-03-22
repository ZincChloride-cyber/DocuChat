import './style.css';
import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).toString();

// ============================================
// State
// ============================================
let documentText = '';
let isProcessing = false;
let chatHistory = [];

// ============================================
// DOM Elements
// ============================================
const uploadZone = document.getElementById('upload-zone');
const fileInput = document.getElementById('file-input');
const fileInfo = document.getElementById('file-info');
const fileName = document.getElementById('file-name');
const fileSize = document.getElementById('file-size');
const removeFileBtn = document.getElementById('remove-file-btn');
const statusMessage = document.getElementById('status-message');
const statusIcon = document.getElementById('status-icon');
const statusText = document.getElementById('status-text');
const chatMessages = document.getElementById('chat-messages');
const chatEmpty = document.getElementById('chat-empty');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');
const ollamaStatus = document.getElementById('ollama-status');

// ============================================
// Ollama Health Check
// ============================================
async function checkOllama() {
  try {
    const res = await fetch('http://localhost:11434/api/tags');
    if (res.ok) {
      ollamaStatus.textContent = 'running ✓';
      ollamaStatus.className = 'status-running online';
      return true;
    }
  } catch (e) {
    // Ollama not running
  }
  ollamaStatus.textContent = 'not running ✗';
  ollamaStatus.className = 'status-running offline';
  return false;
}

// Check on load and every 10 seconds
checkOllama();
setInterval(checkOllama, 10000);

// ============================================
// Setup Guide Modal
// ============================================
const guideBtn = document.getElementById('guide-btn');
const guideOverlay = document.getElementById('guide-overlay');
const guideCloseBtn = document.getElementById('guide-close-btn');
const guideCheckBtn = document.getElementById('guide-check-btn');
const guideCheckResult = document.getElementById('guide-check-result');
const copyCmdBtn = document.getElementById('copy-cmd-btn');
const guideDetectedOs = document.getElementById('guide-detected-os');

// Open / close
guideBtn.addEventListener('click', () => {
  guideOverlay.classList.remove('hidden');
});

guideCloseBtn.addEventListener('click', () => {
  guideOverlay.classList.add('hidden');
});

guideOverlay.addEventListener('click', (e) => {
  if (e.target === guideOverlay) {
    guideOverlay.classList.add('hidden');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !guideOverlay.classList.contains('hidden')) {
    guideOverlay.classList.add('hidden');
  }
});

// OS auto-detection
function detectOS() {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('win')) return 'windows';
  if (ua.includes('mac')) return 'mac';
  if (ua.includes('linux')) return 'linux';
  return null;
}

const detectedOS = detectOS();
if (detectedOS) {
  const btnId = `download-${detectedOS}`;
  const btn = document.getElementById(btnId);
  if (btn) btn.classList.add('recommended');

  const names = { windows: 'Windows', mac: 'macOS', linux: 'Linux' };
  guideDetectedOs.textContent = `We detected you're on ${names[detectedOS]}.`;
}

// Copy command
copyCmdBtn.addEventListener('click', () => {
  const cmd = document.getElementById('model-command').textContent;
  navigator.clipboard.writeText(cmd).then(() => {
    copyCmdBtn.innerHTML = '✓';
    copyCmdBtn.style.color = 'var(--neon-green)';
    setTimeout(() => {
      copyCmdBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
      copyCmdBtn.style.color = '';
    }, 2000);
  });
});

// Check connection from guide
guideCheckBtn.addEventListener('click', async () => {
  guideCheckResult.textContent = 'Checking...';
  guideCheckResult.className = 'guide-check-result';

  const ok = await checkOllama();
  if (ok) {
    guideCheckResult.textContent = '✓ Connected! Ollama is running.';
    guideCheckResult.className = 'guide-check-result success';
  } else {
    guideCheckResult.textContent = '✗ Not detected. Is Ollama running?';
    guideCheckResult.className = 'guide-check-result fail';
  }
});

// ============================================
// File Upload
// ============================================

// Click to browse
uploadZone.addEventListener('click', () => {
  fileInput.click();
});

// Drag & drop
uploadZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadZone.classList.add('drag-over');
});

uploadZone.addEventListener('dragleave', () => {
  uploadZone.classList.remove('drag-over');
});

uploadZone.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

// File input change
fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) handleFile(file);
});

// Remove file
removeFileBtn.addEventListener('click', () => {
  resetDocument();
});

function resetDocument() {
  documentText = '';
  chatHistory = [];
  fileInput.value = '';
  fileInfo.classList.add('hidden');
  statusMessage.classList.add('hidden');
  uploadZone.classList.remove('hidden');
  chatInput.disabled = true;
  chatInput.placeholder = 'Upload a document first...';
  sendBtn.disabled = true;
  chatMessages.innerHTML = '';
  chatMessages.appendChild(chatEmpty);
  chatEmpty.classList.remove('hidden');
}

// ============================================
// File Handling
// ============================================
async function handleFile(file) {
  // Validate file type
  const validTypes = [
    'application/pdf',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  const ext = file.name.split('.').pop().toLowerCase();
  const validExts = ['pdf', 'txt', 'docx'];

  if (!validExts.includes(ext) && !validTypes.includes(file.type)) {
    showStatus('error', '⚠️ Unsupported file type. Please upload PDF, TXT, or DOCX.');
    return;
  }

  // Validate file size (10MB)
  if (file.size > 10 * 1024 * 1024) {
    showStatus('error', '⚠️ File too large. Maximum size is 10MB.');
    return;
  }

  // Show file info
  fileName.textContent = file.name;
  fileSize.textContent = formatFileSize(file.size);
  fileInfo.classList.remove('hidden');
  uploadZone.classList.add('hidden');

  showStatus('loading', '⏳ Parsing document...');

  try {
    if (ext === 'pdf') {
      documentText = await parsePDF(file);
    } else if (ext === 'docx') {
      documentText = await parseDOCX(file);
    } else {
      documentText = await parseTXT(file);
    }

    if (!documentText || documentText.trim().length === 0) {
      showStatus('error', '⚠️ Could not extract text from this document.');
      return;
    }

    showStatus('success', `✅ Document loaded — ${documentText.split(/\s+/).length} words extracted`);

    // Enable chat
    chatInput.disabled = false;
    chatInput.placeholder = 'Ask a question about your document...';
    sendBtn.disabled = false;
    chatInput.focus();

    // Hide empty state
    chatEmpty.classList.add('hidden');

    // Add welcome message
    addBotMessage(
      `📄 **${file.name}** loaded successfully! I've read through your document. Ask me anything about it — I can answer questions, summarize sections, or explain concepts.`
    );
  } catch (err) {
    console.error('Parse error:', err);
    showStatus('error', `⚠️ Failed to parse document: ${err.message}`);
  }
}

// ============================================
// Document Parsers
// ============================================
async function parsePDF(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let text = '';

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(' ');
    text += pageText + '\n\n';
  }

  return text.trim();
}

async function parseDOCX(file) {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value.trim();
}

async function parseTXT(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result.trim());
    reader.onerror = () => reject(new Error('Failed to read text file'));
    reader.readAsText(file);
  });
}

// ============================================
// Chat
// ============================================
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

sendBtn.addEventListener('click', sendMessage);

async function sendMessage() {
  const question = chatInput.value.trim();
  if (!question || isProcessing || !documentText) return;

  isProcessing = true;
  chatInput.value = '';
  sendBtn.disabled = true;

  // Add user message
  addUserMessage(question);

  // Add typing indicator
  const typingEl = addTypingIndicator();

  try {
    // Check if Ollama is running
    const ollamaReady = await checkOllama();
    if (!ollamaReady) {
      removeElement(typingEl);
      addBotMessage(
        '⚠️ **Ollama is not running.** Please start Ollama first:\n1. Install from [ollama.com](https://ollama.com)\n2. Run `ollama pull llama3.2`\n3. Make sure Ollama is running'
      );
      isProcessing = false;
      sendBtn.disabled = false;
      return;
    }

    // Build the prompt with context
    const contextSnippet = documentText.length > 6000
      ? documentText.substring(0, 6000) + '\n\n[...document truncated for context length...]'
      : documentText;

    const systemPrompt = `You are a helpful study assistant. The user has uploaded a document and is asking questions about it. Answer based ONLY on the document content provided below. If the answer is not in the document, say so. Be clear, concise, and helpful. Format your answers nicely.

DOCUMENT CONTENT:
${contextSnippet}`;

    // Add to chat history
    chatHistory.push({ role: 'user', content: question });

    // Build messages for Ollama
    const messages = [
      { role: 'system', content: systemPrompt },
      ...chatHistory.slice(-10), // Keep last 10 messages for context
    ];

    // Stream response from Ollama
    const response = await fetch('http://localhost:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama3.2',
        messages: messages,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama returned ${response.status}`);
    }

    // Remove typing indicator
    removeElement(typingEl);

    // Create bot message element for streaming
    const botMsgEl = createMessageElement('bot');
    chatMessages.appendChild(botMsgEl);
    const bubbleEl = botMsgEl.querySelector('.message-bubble');

    let fullResponse = '';
    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter((l) => l.trim());

      for (const line of lines) {
        try {
          const json = JSON.parse(line);
          if (json.message && json.message.content) {
            fullResponse += json.message.content;
            bubbleEl.innerHTML = formatMessage(fullResponse);
            scrollToBottom();
          }
        } catch (e) {
          // Skip malformed JSON
        }
      }
    }

    // Add to chat history
    chatHistory.push({ role: 'assistant', content: fullResponse });
  } catch (err) {
    console.error('Chat error:', err);
    removeElement(typingEl);
    addBotMessage(
      `⚠️ **Error:** ${err.message}. Make sure Ollama is running with the \`llama3.2\` model.`
    );
  }

  isProcessing = false;
  sendBtn.disabled = false;
  chatInput.focus();
}

// ============================================
// Message Rendering
// ============================================
function addUserMessage(text) {
  const el = createMessageElement('user');
  el.querySelector('.message-bubble').textContent = text;
  chatMessages.appendChild(el);
  scrollToBottom();
}

function addBotMessage(text) {
  const el = createMessageElement('bot');
  el.querySelector('.message-bubble').innerHTML = formatMessage(text);
  chatMessages.appendChild(el);
  scrollToBottom();
}

function createMessageElement(type) {
  const msg = document.createElement('div');
  msg.className = `message ${type}`;

  const label = document.createElement('div');
  label.className = 'message-label';
  label.textContent = type === 'user' ? 'You' : 'DocuChat';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';

  msg.appendChild(label);
  msg.appendChild(bubble);
  return msg;
}

function addTypingIndicator() {
  const wrapper = document.createElement('div');
  wrapper.className = 'message bot';

  const label = document.createElement('div');
  label.className = 'message-label';
  label.textContent = 'DocuChat';

  const indicator = document.createElement('div');
  indicator.className = 'typing-indicator';
  indicator.innerHTML = '<span></span><span></span><span></span>';

  wrapper.appendChild(label);
  wrapper.appendChild(indicator);
  chatMessages.appendChild(wrapper);
  scrollToBottom();
  return wrapper;
}

function removeElement(el) {
  if (el && el.parentNode) {
    el.parentNode.removeChild(el);
  }
}

function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ============================================
// Simple Markdown Formatter
// ============================================
function formatMessage(text) {
  let html = escapeHtml(text);

  // Bold: **text**
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  // Italic: *text*
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // Inline code: `text`
  html = html.replace(/`(.*?)`/g, '<code>$1</code>');

  // Links: [text](url)
  html = html.replace(
    /\[(.*?)\]\((.*?)\)/g,
    '<a href="$2" target="_blank" class="neon-link">$1</a>'
  );

  // Line breaks
  html = html.replace(/\n/g, '<br>');

  // Numbered lists: lines starting with 1. 2. etc.
  html = html.replace(/^(\d+)\.\s/gm, '<span class="list-num">$1.</span> ');

  // Bullet lists: lines starting with -
  html = html.replace(/^-\s/gm, '• ');

  return html;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ============================================
// Status Helpers
// ============================================
function showStatus(type, message) {
  statusMessage.classList.remove('hidden', 'error', 'success', 'loading');
  statusMessage.classList.add(type);
  statusText.textContent = message;
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
