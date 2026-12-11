"""Topic -> film plan (JSON) for the ZENIX auto-film engine.

Two planners:
  * template_plan(topic)  - free, offline: picks scenes from keywords; narration is generic. A DEMO plan.
  * claude_plan(topic)    - PAID: one Claude API call writes the script, picks scenes, camera and mood.
                            Runs only when the caller passes confirm_paid=True (the UI asks the user first).
                            Needs the official `anthropic` package and a credential: ANTHROPIC_API_KEY in
                            ZENIX's .env (never typed into a chat), or `ant auth login` on this computer.

Both return a dict that make.js accepts; make.js re-checks every value against catalog.json.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent.parent
CATALOG = json.loads((ENGINE_DIR / "catalog.json").read_text(encoding="utf-8"))

MODEL = "claude-opus-5-5"

# ----------------------------------------------------------------------------- free template planner
_KEYWORDS = [
    (("football", "soccer", "goal", "messi", "ronaldo", "sport", "футбол", "спорт"), ["room", "stadium", "stadium", "stage"]),
    (("music", "singer", "concert", "rapper", "song", "музык", "певец", "концерт"), ["room", "city_night", "stage", "stage"]),
    (("money", "business", "rich", "million", "billion", "startup", "invest", "бизнес", "деньг", "миллион", "богат"), ["room", "office", "chart", "yacht"]),
    (("car", "supercar", "ferrari", "lambo", "машин", "авто"), ["room", "city_night", "showroom", "showroom"]),
    (("travel", "sea", "island", "vacation", "путешеств", "море"), ["city_night", "sunset", "yacht", "mountain"]),
    (("motivation", "success", "discipline", "dream", "мотивац", "успех", "мечт"), ["room", "city_night", "mountain", "sunset"]),
]
_ARC = [  # mood, action, shot, camera, transition, accent, time
    ("mysterious", "typing", "medium", "push_in", "cut", "none", "night"),
    ("inspiring", "walk", "wide", "rise", "dip", "flash", "night"),
    ("epic", "point", "medium", "pan_right", "flash", "growth", "night"),
    ("triumphant", "celebrate", "wide", "pull_out", "whip", "fireworks", "sunset"),
]
_ACTION_FOR = {"stadium": "run", "stage": "cheer", "mountain": "look_up", "showroom": "stand", "sunset": "look_up", "chart": "point", "office": "think"}


def template_plan(topic: str, language: str = "English") -> dict:
    """A free DEMO plan: the story arc is fixed, the places follow the topic's keywords."""
    t = topic.lower()
    locs = ["room", "city_night", "mountain", "sunset"]
    for words, places in _KEYWORDS:
        if any(w in t for w in words):
            locs = places
            break
    short = re.sub(r"\s+", " ", topic).strip().rstrip(".")
    lines = [
        f"Every story starts small. This one is about {short}.",
        "Doubt was loud. The work was louder.",
        "Step by step, the impossible became real.",
        "And this is only the beginning.",
    ]
    if language.lower().startswith("ru"):
        lines = [f"Каждая история начинается с малого. Эта — про {short}.", "Сомнения были громкими. Работа — громче.",
                 "Шаг за шагом невозможное стало реальным.", "И это только начало."]
    scenes = []
    for i, (mood, action, shot, cam, tr, acc, time) in enumerate(_ARC):
        loc = locs[i]
        act = action if i in (0, 3) else _ACTION_FOR.get(loc, action)
        if loc == "chart":
            acc = "growth"
        if loc in ("stadium", "stage") and acc == "none":
            acc = "crowd"
        scenes.append({"location": loc, "time": "sunset" if loc in ("sunset", "yacht") else ("dawn" if loc == "mountain" else time),
                       "action": act, "shot": "wide" if act == "run" else shot, "camera": cam, "mood": mood,
                       "transition": tr, "accent": acc, "narration": lines[i]})
    return {"title": short[:60] or "Auto film", "topic": topic, "format": "9:16", "language": language, "source": "template (free demo)",
            "hero": {"skin": "#C98A62", "hair": "#1C1512", "hairStyle": "quiff", "outfit": "suit", "shirt": "#1E2333", "facialHair": "none", "glasses": "none", "build": "regular"},
            "voice": {"engine": "auto"}, "scenes": scenes}


# ----------------------------------------------------------------------------- Claude planner (paid)
def _schema() -> dict:
    enum = lambda xs: {"type": "string", "enum": list(xs)}
    scene = {
        "type": "object",
        "properties": {
            "location": enum(CATALOG["locations"].keys()), "time": enum(CATALOG["times"]),
            "action": enum(CATALOG["actions"].keys()), "shot": enum(CATALOG["shots"]),
            "camera": enum(CATALOG["cameras"]), "mood": enum(CATALOG["moods"]),
            "transition": enum(CATALOG["transitions"]), "accent": enum(CATALOG["accents"]),
            "narration": {"type": "string"},
        },
        "required": ["location", "time", "action", "shot", "camera", "mood", "transition", "accent", "narration"],
        "additionalProperties": False,
    }
    h = CATALOG["hero"]
    hero = {
        "type": "object",
        "properties": {"skin": enum(h["skin"]), "hair": enum(h["hair"]), "hairStyle": enum(h["hairStyle"]), "outfit": enum(h["outfit"]),
                       "shirt": {"type": "string"}, "facialHair": enum(h["facialHair"]), "glasses": enum(h["glasses"]), "build": enum(h["build"])},
        "required": ["skin", "hair", "hairStyle", "outfit", "shirt", "facialHair", "glasses", "build"],
        "additionalProperties": False,
    }
    return {
        "type": "object",
        "properties": {"title": {"type": "string"}, "hero": hero, "scenes": {"type": "array", "items": scene}},
        "required": ["title", "hero", "scenes"],
        "additionalProperties": False,
    }


def _system_prompt(language: str, n_scenes: int) -> str:
    locs = "\n".join(f"- {k}: {v}" for k, v in CATALOG["locations"].items())
    acts = "\n".join(f"- {k}: {v}" for k, v in CATALOG["actions"].items())
    return f"""You write short vertical films (YouTube Shorts) that a code-drawn 2D animation engine renders.
The engine can only draw what is in these lists, so every scene must be built from them.

Locations:
{locs}

Hero actions:
{acts}

Write exactly {n_scenes} scenes that tell one story with a clear arc: a quiet, intimate start; rising effort;
a big peak; an emotional ending. Each scene lasts about 10 seconds.
- narration: one or two short spoken sentences per scene, at most {CATALOG['limits']['narrationWords']} words, in {language}.
  Cinematic voice-over style. No on-screen text exists, so the narration carries the facts.
- Vary the locations, shot sizes (wide/medium/close) and camera moves so no two neighbouring scenes look alike.
- mood drives the music: start low (mysterious/calm), end high (epic/triumphant) unless the topic is sad.
- accent is the visual hit in the middle of the scene; use it in at least two scenes. 'growth' suits the chart,
  'crowd' suits stadium/stage, 'fireworks' or 'confetti' suit an ending.
- hero: one consistent main character for the whole film; shirt is a hex colour like #1E2333.
- Do not name real brands or use real people's likeness; describe a fictional hero inspired by the topic."""


def claude_plan(topic: str, *, confirm_paid: bool, language: str = "English", n_scenes: int = 4) -> dict:
    """PAID: asks Claude for a film plan. Refuses unless confirm_paid is True."""
    if not confirm_paid:
        raise PermissionError("Claude planning is a paid API call: the user must confirm it first.")
    import anthropic  # official SDK; install only with the user's permission

    client = anthropic.Anthropic()  # credentials: ANTHROPIC_API_KEY from .env, or an `ant auth login` profile
    response = client.beta.messages.create(
        model=MODEL,
        max_tokens=16000,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        output_config={"effort": "medium", "format": {"type": "json_schema", "schema": _schema()}},
        system=_system_prompt(language, n_scenes),
        messages=[{"role": "user", "content": f"Topic of the film: {topic}"}],
    )
    if response.stop_reason == "refusal":
        raise RuntimeError("Claude declined this topic. Try rephrasing it.")
    if response.stop_reason == "max_tokens":
        raise RuntimeError("The plan was cut off; try again with fewer scenes.")
    text = next(b.text for b in response.content if b.type == "text")
    data = json.loads(text)
    data.update({"topic": topic, "format": "9:16", "language": language, "source": f"claude ({MODEL})", "voice": {"engine": "auto"}})
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", data["hero"].get("shirt", "")):
        data["hero"]["shirt"] = "#1E2333"
    usage = getattr(response, "usage", None)
    if usage is not None:
        data["_usage"] = {"input_tokens": usage.input_tokens, "output_tokens": usage.output_tokens}
    return data


if __name__ == "__main__":
    import sys
    print(json.dumps(template_plan(" ".join(sys.argv[1:]) or "a young dreamer builds an empire"), indent=2, ensure_ascii=False))
