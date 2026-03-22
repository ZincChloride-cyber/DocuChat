# DocuChat

A local AI-powered document Q&A chatbot. Upload PDF, DOCX, or TXT files and ask questions — answered by a locally running LLM via **Ollama**. Your documents never leave your computer.

![Dark Neon Theme](https://img.shields.io/badge/theme-dark%20neon-00f0ff) ![Ollama](https://img.shields.io/badge/powered%20by-Ollama-blue) ![Vite](https://img.shields.io/badge/built%20with-Vite-646cff)

## Features

- **100% Local & Private** — AI runs on your machine, no data sent anywhere
- **Multi-format Support** — PDF, DOCX, and TXT files (up to 10MB)
- **Streaming Responses** — Real-time token-by-token output
- **Dark Neon UI** — Stunning black theme with cyan, magenta & green neon accents
- **Responsive** — Works on desktop and mobile
- **Chat History** — Maintains context across multiple questions

## Quick Start

### Prerequisites

1. **Install [Ollama](https://ollama.com/download)**
2. Pull the model:
   ```bash
   ollama pull llama3.2
   ```

### Run the App

1. Install the required Node.js dependencies (`pdfjs-dist`, `mammoth`, `vite` - also listed in `requirements.txt`):
   ```bash
   npm install
   ```

2. Start the dev server:
   ```bash
   npm run dev
   ```

Open **http://localhost:5173/** in your browser and start chatting!

## Tech Stack

- **Frontend**: Vanilla JS + Vite
- **PDF Parsing**: pdfjs-dist
- **DOCX Parsing**: mammoth
- **LLM**: Ollama (llama3.2 — runs locally)

## Usage

1. Upload a document (drag & drop or click)
2. Wait for it to be parsed
3. Ask questions in the chat panel
4. Get AI-powered answers based on your document content

## License

MIT
