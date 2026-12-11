"""ZENIX STUDIO page "Авто-фильм": тема -> план -> готовое MP4 (код-анимация, не ИИ-видео).

Integration: call render(out_dir=...) from a Streamlit page, where out_dir is the project's renders folder,
e.g. output/project_<n>/renders. Needs Node.js, ffmpeg and Chrome/Edge (already on this computer).
Paid features (Claude planning, ElevenLabs narration) are OFF unless the user ticks their confirmation box.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import streamlit as st

sys.path.insert(0, str(Path(__file__).resolve().parent))
from planner import CATALOG, _find_claude, claude_code_plan, claude_plan, template_plan  # noqa: E402
import eleven  # noqa: E402

ENGINE_DIR = Path(__file__).resolve().parent.parent  # the autofilm folder (make.js lives here)


def _has_claude_credentials() -> bool:
    # never print or show the key itself
    return bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))


def _make_film(plan: dict, out_dir: Path, voice: str, draft: bool, progress, status) -> dict:
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
        json.dump(plan, f, ensure_ascii=False)
        plan_path = f.name
    cmd = ["node", str(ENGINE_DIR / "make.js"), "--plan", plan_path, "--out", str(out_dir), "--voice", voice]
    if draft:
        cmd.append("--draft")
    flags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
    proc = subprocess.Popen(cmd, cwd=str(ENGINE_DIR), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", creationflags=flags)
    result: dict = {}
    warnings: list[str] = []
    for line in proc.stdout:  # type: ignore[union-attr]
        if not line.startswith("@@"):
            continue
        try:
            msg = json.loads(line[2:])
        except json.JSONDecodeError:
            continue
        if "pct" in msg:
            progress.progress(min(100, int(msg["pct"])) / 100, text=f"{msg.get('step', '')}: {msg.get('msg', '')}")
        if msg.get("warn"):
            warnings.append(msg["warn"])
        if msg.get("error"):
            result = {"error": msg["error"]}
        if msg.get("done"):
            result = msg
    proc.wait()
    os.unlink(plan_path)
    for w in warnings:
        status.warning(w)
    if proc.returncode != 0 and "error" not in result:
        result = {"error": f"make.js exited with code {proc.returncode}"}
    return result


def _eleven_settings() -> dict:
    """ElevenLabs block: key check, voice, model, cost estimate, confirmation. Nothing paid happens here."""
    try:
        box = st.container(border=True)
    except TypeError:  # older Streamlit
        box = st.container()
    box.markdown("**Озвучка ElevenLabs** — платно, кредиты спишутся с вашего аккаунта ElevenLabs.")
    if not eleven.has_key():
        box.error("Ключ ElevenLabs не найден. Добавьте строку ELEVENLABS_API_KEY=... в файл .env ZENIX (не в чат) и перезапустите ZENIX.")
        return {"ok": False}
    if "af_el_voices" not in st.session_state or box.button("Обновить список голосов (бесплатно)", key="af_el_load"):
        try:
            st.session_state["af_el_quota"] = eleven.quota()
            st.session_state["af_el_voices"] = eleven.list_voices()
        except Exception as e:
            st.session_state["af_el_voices"] = []
            box.error(f"Не удалось получить голоса: {e}")
    q = st.session_state.get("af_el_quota") or {}
    voices = eleven.usable_voices(st.session_state.get("af_el_voices", []), q.get("tier"))
    if not voices:
        box.warning("Нет доступных голосов. Проверьте ключ (доступ Voices: Read) и нажмите «Обновить список голосов».")
        return {"ok": False}
    if q.get("tier") == "free":
        box.caption("Тариф Free: голоса из библиотеки ElevenLabs (например Karti) через API недоступны, показаны стандартные голоса.")
    names = [v["name"] for v in voices]
    pick = box.selectbox("Голос ElevenLabs", names, key="af_el_voice")
    voice_id = voices[names.index(pick)]["voice_id"]
    model = box.selectbox("Модель", list(eleven.MODELS), format_func=lambda m: eleven.MODELS[m][0], key="af_el_model")
    if q.get("limit"):
        box.caption(f"Использовано в этом месяце: {q['used']:,} из {q['limit']:,} символов".replace(",", " "))
    plan_text = st.session_state.get("af_plan_edit") or st.session_state.get("af_plan_text")
    if plan_text:
        try:
            est = eleven.estimate(json.loads(plan_text), model)
            box.info(f"Озвучка: {est['lines']} фраз, {est['chars']} символов ≈ {est['credits']} кредитов (точная цена зависит от тарифа). "
                     "Уже озвученные фразы берутся из кэша бесплатно.")
        except json.JSONDecodeError:
            pass
    ok = box.checkbox("Подтверждаю платную озвучку ElevenLabs", key="af_el_ok")
    return {"ok": ok, "voice_id": voice_id, "model": model}


def render(out_dir: str | Path) -> None:
    st.header("🎬 Авто-фильм")
    st.caption("Тема → сценарий → готовое видео 9:16. Это **код-анимация** (2D, нарисована программой), **не ИИ-видео**.")
    out_dir = Path(out_dir)

    topic = st.text_area("Тема видео", placeholder="Например: как молодой мечтатель построил бизнес-империю", key="af_topic")

    planner = st.radio("Кто пишет сценарий", ["Claude (через Claude Code, без ключа)", "Бесплатный шаблон (DEMO)", "Claude API (платно, нужен ключ)"],
                       key="af_planner", horizontal=True)
    paid_ok = False
    if planner.startswith("Claude (через"):
        if not _find_claude():
            st.error("Claude Code не найден на этом компьютере.")
        st.info("Сценарий пишет Claude через Claude Code, в котором вы уже вошли. Ключ API не нужен: "
                "расходуется лимит вашей подписки Claude, как обычное сообщение. Занимает 30–90 секунд.")
        paid_ok = st.checkbox("Разрешаю Claude Code написать сценарий", value=True, key="af_cc_ok")
    elif planner.startswith("Claude API"):
        if not _has_claude_credentials():
            st.error("Ключ Claude не найден. Добавьте ANTHROPIC_API_KEY в файл .env (не в чат) и перезапустите ZENIX.")
        st.info("Один вызов Claude (модель claude-opus-5-5) стоит обычно несколько центов. Он спишется с вашего API-аккаунта.")
        paid_ok = st.checkbox("Подтверждаю платный вызов Claude API", key="af_paid_ok")
    language = st.selectbox("Язык озвучки", ["English", "Russian"], key="af_lang")
    voice_label = st.selectbox("Голос", ["Голос Windows (бесплатно)", "ElevenLabs (платно)", "Без голоса"], key="af_voice")
    voice = {"Голос Windows (бесплатно)": "auto", "ElevenLabs (платно)": "eleven", "Без голоса": "none"}[voice_label]
    el = _eleven_settings() if voice == "eleven" else None
    draft = st.checkbox("Быстрый черновик (половинное разрешение)", key="af_draft")

    if st.button("1. Написать план", disabled=not topic.strip(), key="af_plan_btn"):
        try:
            if planner.startswith("Claude (через"):
                if not paid_ok:
                    st.warning("Сначала поставьте галочку разрешения.")
                    st.stop()
                with st.spinner("Claude пишет сценарий через Claude Code…"):
                    plan = claude_code_plan(topic.strip(), confirm=True, language=language)
            elif planner.startswith("Claude API"):
                if not paid_ok:
                    st.warning("Сначала подтвердите платный вызов.")
                    st.stop()
                with st.spinner("Claude пишет сценарий…"):
                    plan = claude_plan(topic.strip(), confirm_paid=True, language=language)
            else:
                plan = template_plan(topic.strip(), language)
            if language == "Russian" and voice != "eleven":
                plan["voice"] = {"engine": voice, "voice": "ru-RU|Female"}
            st.session_state["af_plan_text"] = json.dumps(plan, ensure_ascii=False, indent=2)
        except Exception as e:  # show the reason, keep the page alive
            st.error(f"План не получился: {e}")

    if "af_plan_text" in st.session_state:
        st.subheader("План фильма (можно править)")
        st.caption("Места: " + ", ".join(CATALOG["locations"].keys()))
        text = st.text_area("plan.json", st.session_state["af_plan_text"], height=420, key="af_plan_edit")
        if st.button("2. Сделать видео", type="primary", key="af_make_btn"):
            try:
                plan = json.loads(text)
            except json.JSONDecodeError as e:
                st.error(f"В плане ошибка JSON: {e}")
                st.stop()
            progress = st.progress(0.0, text="старт")
            status = st.container()
            make_voice = voice
            if voice == "eleven":
                if not (el and el["ok"]):
                    st.warning("Сначала подтвердите платную озвучку ElevenLabs (или выберите бесплатный голос).")
                    st.stop()
                try:
                    vo = eleven.synthesize(plan, out_dir, voice_id=el["voice_id"], model=el["model"], confirm_paid=True,
                                           on_line=lambda n, total, text: progress.progress(0.02 + 0.08 * n / max(1, total), text=f"ElevenLabs: фраза {n + 1} из {total}"))
                except Exception as e:
                    st.error(f"Озвучка ElevenLabs не получилась: {e}")
                    st.stop()
                status.info(f"ElevenLabs: новых фраз {vo['made']}, из кэша {vo['reused']} (кэш не оплачивается повторно).")
                plan["voice"] = {"engine": "files", "voice": "", "dir": vo["dir"]}
                make_voice = "files"
            res = _make_film(plan, out_dir, make_voice, draft, progress, status)
            if res.get("error"):
                st.error(f"Видео не получилось: {res['error']}")
            else:
                st.success(f"Готово: {res['file']} ({res.get('seconds', 0):.0f} c). Тип: код-анимация, не ИИ-видео.")
                if not res.get("verified"):
                    st.warning("Проверка синхронизации звука и картинки не прошла полностью — см. verify.txt в папке autofilm/out.")
                st.video(res["file"])
