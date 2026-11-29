# Bol — Don't Type It. Just Say It. Bol Remembers It.

A voice-first personal memory assistant built for the **Build for Bharat** hackathon (*Everyday access for all*) by **B. Dileep Kumar**, **B. Deepika**, and **CH. Chakridar Reddy**.

## Quick Start (One Command with Docker)

No `.env` file or secret API keys are required.

```bash
docker compose up --build
```

Then open **http://localhost:3000** in Google Chrome or Microsoft Edge (required for browser Web Speech API microphone access).

## Features
- **Call Mode (`Call Bol`):** Speak naturally as if on a phone call without shouting a wake word in public. Multi-clause sentences are automatically split into separate structured memories.
- **Multilingual Support:** Supports English (`en-IN`), Telugu (`te-IN`), and mixed Telugu-English (`Tenglish`) speech.
- **Smart Extraction:** Automatically categorizes into *Food & Meals*, *Expenses & Purchases*, *Tasks & Reminders*, *Personal Ideas*, *Daily Activities*, and *General Notes*, separating event dates/times from when the memory was saved.
- **Persistent Storage:** Saved to `/app/data/memories.json` via the Express backend so memories persist across page refreshes and container restarts.
