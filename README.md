Bol — Don't Type It. Just Say It. Bol Remembers It.
A voice-first personal memory assistant built for the Scaler × Wispr Flow "Build for Bharat" hackathon (Everyday access for all) by B. Dileep Kumar, B. Deepika, and CH. Chakridar Reddy.

Live Demo: https://bol-lky4.onrender.com

Why Bol?
Earlier generations kept daily diaries, tracked every rupee spent, and logged meals for health and allergy awareness. Busy schedules and app fatigue ended that habit because typing into separate trackers feels tedious. Bol brings it back—just speak naturally like talking to a friend, or type a quick note when in quiet spaces.

Key Features
Call Bol Mode: Speak naturally in a discreet phone-call-style interface without shouting a wake word in public. Automatically splits multi-clause speech into structured cards.

Voice + Typing Hybrid: Browser Web Speech API (en-IN and te-IN) with multi-alternative selection, plus an expandable note composer (title, color tints, pin to top) for quiet places.

Multilingual Scoring Parser: Categorizes English, Telugu, and Telugu-English (Tenglish) into Food & Meals, Expenses & Purchases, Tasks & Reminders, Personal Ideas, Daily Activities, and General Notes—separating event date/time from when the note was saved.

Keep-Inspired Organization: Pin notes, Archive/Unarchive, Bin with Restore & Empty Bin, custom user-created Labels, search, date filters, 1-tap category switching, and Collaborator/Share formatting.

Privacy & Zero-Key Architecture: No background recording; mic activates only on user tap. Per-browser isolated JSON storage (/app/data/memories.json). Runs out-of-the-box with zero secret API keys.

Quick Start (Docker — One Command)
No .env file or secret keys are required:

git clone [https://github.com/dileepbethi/Bol.git](https://github.com/dileepbethi/Bol.git)

cd Bol

docker compose up --build

Open http://localhost:3000 in Google Chrome or Microsoft Edge.