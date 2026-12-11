"""ElevenLabs narration for the ZENIX auto-film (PAID, off by default).

Official ElevenLabs REST API only (api.elevenlabs.io), Python standard library only: nothing to install.
The key is read from the environment or from ZENIX's .env file (ELEVENLABS_API_KEY or XI_API_KEY).
The key is never printed, logged, returned or shown.

  * has_key()                      - is a key configured? (True/False, no value)
  * list_voices()                  - FREE: the voices on the account
  * quota()                        - FREE: characters used / limit this month (None if the key may not read it)
  * estimate(plan, model)          - characters and approximate credits, nothing is sent
  * synthesize(plan, out_dir, ...) - PAID: one request per narration line; needs confirm_paid=True.
                                     Lines already made with the same text, voice and model are reused from
                                     a cache, so re-rendering a film does not pay twice.
Returns a directory holding s<i>.mp3, for make.js --voice files (plan.voice.dir).
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import urllib.error
import urllib.request
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent.parent          # .../autofilm
API = os.environ.get("ELEVENLABS_BASE_URL", "https://api.elevenlabs.io").rstrip("/")
KEY_NAMES = ("ELEVENLABS_API_KEY", "XI_API_KEY")

MODELS = {
    # model_id: (label, credits per character, approximately: the exact price depends on the plan)
    "eleven_multilingual_v2": ("Multilingual v2: лучшее качество, русский и английский", 1.0),
    "eleven_flash_v2_5": ("Flash v2.5: быстрее и примерно вдвое дешевле", 0.5),
}
DEFAULT_MODEL = "eleven_multilingual_v2"
# Library voices (like Karti, the voice of the test film) work through the API only on paid plans.
# On the free plan the default is the first of these standard (premade) narrators that the account has.
PREFERRED = ("Brian", "George", "Daniel", "Adam", "Bill", "Eric")
LIBRARY_CATEGORIES = {"professional", "famous", "high_quality"}


class ElevenError(RuntimeError):
    pass


# ----------------------------------------------------------------------------- key (never shown)
def _dotenv_value(names: tuple[str, ...]) -> str | None:
    for folder in (Path.cwd(), ENGINE_DIR.parent, ENGINE_DIR):
        f = folder / ".env"
        if not f.is_file():
            continue
        try:
            for raw in f.read_text(encoding="utf-8-sig").splitlines():
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip().removeprefix("export ").strip()
                if k in names:
                    v = v.split(" #", 1)[0].strip().strip('"').strip("'")
                    if v:
                        return v
        except OSError:
            continue
    return None


def _key() -> str | None:
    for n in KEY_NAMES:
        if os.environ.get(n):
            return os.environ[n].strip()
    return _dotenv_value(KEY_NAMES)


def has_key() -> bool:
    return bool(_key())


# ----------------------------------------------------------------------------- http
def _request(method: str, path: str, body: dict | None = None, accept: str = "application/json", timeout: int = 120) -> bytes:
    key = _key()
    if not key:
        raise ElevenError("Ключ ElevenLabs не найден. Добавьте ELEVENLABS_API_KEY в файл .env (не в чат) и перезапустите ZENIX.")
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method,
                                 headers={"xi-api-key": key, "Accept": accept, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        detail = ""
        try:
            j = json.loads(e.read().decode("utf-8", "replace"))
            d = j.get("detail", j)
            detail = d.get("message", "") if isinstance(d, dict) else str(d)
        except Exception:
            pass
        reason = {
            401: "ключ не принят (проверьте ELEVENLABS_API_KEY в .env и права ключа)",
            402: "не хватает кредитов или тариф не позволяет",
            403: "доступ запрещён для этого ключа",
            404: "голос не найден на этом аккаунте; выберите другой",
            422: "ElevenLabs не принял текст или параметры",
            429: "слишком много запросов или превышена квота; попробуйте позже",
        }.get(e.code, f"ошибка ElevenLabs (HTTP {e.code})")
        detail = detail.replace(key, "***")[:200]
        if "library voices" in detail.lower():
            reason = "на бесплатном тарифе голоса из библиотеки (как Karti) через API недоступны; выберите стандартный голос"
        raise ElevenError(reason + (f": {detail}" if detail else "")) from None
    except urllib.error.URLError as e:
        raise ElevenError(f"нет связи с ElevenLabs: {e.reason}") from None


# ----------------------------------------------------------------------------- free calls
def list_voices() -> list[dict]:
    j = json.loads(_request("GET", "/v1/voices"))
    out = []
    for v in j.get("voices", []):
        labels = v.get("labels") or {}
        extra = ", ".join(x for x in (labels.get("gender"), labels.get("accent"), labels.get("age")) if x)
        out.append({"voice_id": v["voice_id"], "name": v.get("name", v["voice_id"]) + (f" ({extra})" if extra else ""),
                    "category": v.get("category", ""), "library": _is_library(v),
                    "gender": (labels.get("gender") or "").lower(), "preview_url": v.get("preview_url") or "",
                    "description": (v.get("description") or labels.get("description") or labels.get("use_case") or "")[:160]})
    return out


def _is_library(v: dict) -> bool:
    """A voice added from the shared ElevenLabs library (not premade, not the user's own)."""
    cat = v.get("category", "")
    if cat == "premade":
        return False
    sharing = v.get("sharing") or {}
    return (cat in LIBRARY_CATEGORIES or v.get("is_owner") is False
            or (isinstance(sharing, dict) and sharing.get("status") == "copied"))


def usable_voices(voices: list[dict], tier: str | None) -> list[dict]:
    """Voices this plan can use through the API, best narrator first."""
    vs = [v for v in voices if not (tier == "free" and v.get("library"))]
    def rank(v):
        first = v["name"].split(" ")[0].split("-")[0].strip()
        return (PREFERRED.index(first) if first in PREFERRED else len(PREFERRED), v["name"])
    return sorted(vs, key=rank)


def quota() -> dict | None:
    try:
        j = json.loads(_request("GET", "/v1/user/subscription"))
        return {"used": int(j.get("character_count", 0)), "limit": int(j.get("character_limit", 0)), "tier": j.get("tier")}
    except ElevenError:
        return None


# ----------------------------------------------------------------------------- paid
def _lines(plan: dict) -> list[tuple[int, str]]:
    return [(i, (s.get("narration") or "").strip()) for i, s in enumerate(plan.get("scenes", [])) if (s.get("narration") or "").strip()]


def estimate(plan: dict, model: str = DEFAULT_MODEL) -> dict:
    chars = sum(len(t) for _, t in _lines(plan))
    return {"lines": len(_lines(plan)), "chars": chars, "credits": round(chars * MODELS.get(model, ("", 1.0))[1])}


# ----------------------------------------------------------------------------- voice settings
DEFAULT_SETTINGS = {"speed": 1.0, "stability": 0.45, "similarity_boost": 0.8, "style": 0.2, "use_speaker_boost": True}
PRESETS = {
    "Диктор: спокойно и глубоко": {"speed": 0.95, "stability": 0.6, "similarity_boost": 0.8, "style": 0.1, "use_speaker_boost": True},
    "Кино-трейлер: эмоционально": {"speed": 0.92, "stability": 0.3, "similarity_boost": 0.85, "style": 0.55, "use_speaker_boost": True},
    "Мотивация: энергично": {"speed": 1.08, "stability": 0.35, "similarity_boost": 0.8, "style": 0.45, "use_speaker_boost": True},
    "Новости: ровно и чётко": {"speed": 1.0, "stability": 0.75, "similarity_boost": 0.75, "style": 0.0, "use_speaker_boost": True},
}
PREFS_FILE = ENGINE_DIR / "out" / "voice_prefs.json"   # the user's last voice and settings (no secrets)


def clean_settings(st: dict | None) -> dict:
    s = dict(DEFAULT_SETTINGS)
    for k, v in (st or {}).items():
        if k == "use_speaker_boost":
            s[k] = bool(v)
        elif k in s:
            lo, hi = (0.7, 1.2) if k == "speed" else (0.0, 1.0)
            s[k] = round(min(hi, max(lo, float(v))), 2)
    return s


def load_prefs() -> dict:
    try:
        return json.loads(PREFS_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_prefs(prefs: dict) -> None:
    try:
        PREFS_FILE.parent.mkdir(parents=True, exist_ok=True)
        PREFS_FILE.write_text(json.dumps(prefs, ensure_ascii=False, indent=1), encoding="utf-8")
    except OSError:
        pass


def _cache_name(text: str, voice_id: str, model: str, settings: dict | None = None) -> str:
    extra = "" if settings is None else "|" + json.dumps(clean_settings(settings), sort_keys=True)
    return hashlib.sha1(f"{model}|{voice_id}|{text}{extra}".encode("utf-8")).hexdigest()[:20] + ".mp3"


def _tts(text: str, voice_id: str, model: str, settings: dict) -> bytes:
    audio = _request("POST", f"/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128",
                     {"text": text, "model_id": model, "voice_settings": clean_settings(settings)}, accept="audio/mpeg")
    if len(audio) < 1000:
        raise ElevenError("пустой ответ ElevenLabs")
    return audio


def sample(text: str, out_dir: str | Path, *, voice_id: str, model: str = DEFAULT_MODEL, settings: dict | None = None,
           confirm_paid: bool = False) -> Path:
    """PAID (unless cached): one test phrase with these settings, to hear them before the whole film."""
    if not confirm_paid:
        raise PermissionError("Пробная фраза ElevenLabs платная: нужно подтверждение пользователя.")
    text = text.strip()[:300]
    if not text:
        raise ElevenError("пустая фраза")
    cache = Path(out_dir) / "voice_cache"
    cache.mkdir(parents=True, exist_ok=True)
    f = cache / _cache_name(text, voice_id, model, settings)
    if not (f.is_file() and f.stat().st_size > 1000):
        tmp = f.with_suffix(".part")
        tmp.write_bytes(_tts(text, voice_id, model, settings or {}))
        tmp.replace(f)
    return f


def synthesize(plan: dict, out_dir: str | Path, *, voice_id: str, model: str = DEFAULT_MODEL,
               settings: dict | None = None, confirm_paid: bool = False, on_line=None) -> dict:
    """Make s<i>.mp3 for every scene with narration. PAID unless every line is cached."""
    if not confirm_paid:
        raise PermissionError("Озвучка ElevenLabs платная: нужно подтверждение пользователя.")
    if model not in MODELS:
        raise ElevenError(f"неизвестная модель {model}")
    if not voice_id:
        raise ElevenError("не выбран голос")
    out_dir = Path(out_dir)
    cache = out_dir / "voice_cache"
    cache.mkdir(parents=True, exist_ok=True)
    lines = _lines(plan)
    run_id = hashlib.sha1(json.dumps([voice_id, model, lines, settings and clean_settings(settings)], ensure_ascii=False).encode("utf-8")).hexdigest()[:10]
    vo_dir = out_dir / f"vo_{run_id}"
    vo_dir.mkdir(parents=True, exist_ok=True)
    made, reused = 0, 0
    for n, (i, text) in enumerate(lines):
        cached = cache / _cache_name(text, voice_id, model, settings)
        if cached.is_file() and cached.stat().st_size > 1000:
            reused += 1
        else:
            if on_line:
                on_line(n, len(lines), text)
            audio = _tts(text, voice_id, model, settings or DEFAULT_SETTINGS)
            tmp = cached.with_suffix(".part")
            tmp.write_bytes(audio)
            tmp.replace(cached)
            made += 1
        shutil.copyfile(cached, vo_dir / f"s{i}.mp3")
    # files left from an older version of this plan would be read by make.js: remove only those
    for old in vo_dir.glob("s*.mp3"):
        if old.stem[1:].isdigit() and int(old.stem[1:]) not in {i for i, _ in lines}:
            old.unlink()
    return {"dir": str(vo_dir), "made": made, "reused": reused, "lines": len(lines)}
