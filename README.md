# briefready

Turn messy client messages into a clear project brief before you start working.

Live site: https://briefready-alpha-sand.vercel.app

## Why I built this
If you've ever worked on a freelance or college project, you've probably gotten a message like: *"We need a modern, clean website ASAP. Keep the budget reasonable."*

Starting work off something that vague usually leads to missed expectations and endless revisions later. I built BriefReady so you can paste a raw client message or email, spot what's unclear or missing right away, and send back proper follow-up questions before quoting or writing code.

## What it does
You can paste any client request (up to 8,000 characters), or tap one of the four built-in sample messages to try it out: a Pune coffee roastery website, a college student attendance and notes app, a handmade jewelry store redesign, and an eco-friendly skincare brand.

From there, BriefReady:
- Highlights subjective words like *modern*, *clean*, *ASAP*, *soon*, and *reasonable* as you type. You can add your own custom words to track too (saved in your browser via `localStorage`).
- Reviews the message across 8 areas: Project Goal, Target Users, Pages & Features, Design & Style, Content & Assets, Timeline, Budget, and Definition of Done. Each one gets marked as Confirmed, Unclear, or Missing.
- Shows a readiness score percentage and checks quotes directly against the original text you pasted so it doesn't make up scope details.
- Builds an editable project brief where anything unstated stays as "To be confirmed". If you edit a field yourself, the readiness score updates live.
- Gives you a deliverables checklist where you can add, tick off, or remove items.
- Lists prioritized follow-up questions (High or Medium) with a copy button on each one, plus a button to copy a ready-to-send client email draft.
- Lets you download the brief as Markdown (`BriefReady-Brief.md`) or print/save it as a PDF, and switch between Light and Dark mode.

There are also four templates (General, Web Dev, Mobile App, and Branding) so the review pays closer attention to the details that matter for that type of project.

## How the AI part works
On the screen, the live mode is called **AI Agent Krishna**. Behind the scenes, it calls a Vercel serverless function (`/api/analyze`) that talks to the Google Gemini API (`gemini-3.5-flash-lite`, with `gemini-2.5-flash` as a backup if the first call fails).

Every quote the model marks as Confirmed or Unclear gets verified against the text you pasted. If the API call fails or hits a limit, the app falls back to a built-in client-side Rule-Checker Mode so you still get a usable breakdown instead of a broken page.

## Files
- `index.html`: page layout and UI sections
- `style.css`: styling and light/dark theme rules
- `app.js`: vague word scanner, templates, editable brief logic, exports, and Rule-Checker fallback
- `api/analyze.js`: Vercel serverless endpoint calling Gemini and checking quotes

## Tech stack
- HTML, CSS, vanilla JavaScript
- Vercel Serverless Functions and hosting
- Google Gemini API

## Deploying your own copy
1. Fork or clone this repo and import it into Vercel.
2. Under Project Settings -> Environment Variables, add `GEMINI_API_KEY` with your Google AI Studio key (don't commit your key to GitHub).
3. Deploy (or redeploy after adding the key). If you skip the API key, the app still runs in Rule-Checker Mode.

Built by [sakshibhavale](https://github.com/sakshibhavale).
