"""ZENIX STUDIO page "Авто-фильм": тема -> план -> готовое MP4 (код-анимация, не ИИ-видео).

Integration: call render(out_dir=...) from a Streamlit page, where out_dir is the project's renders folder,
e.g. output/project_<n>/renders. Needs Node.js, ffmpeg and Chrome/Edge (already on this computer).
Paid features (Claude planning) are OFF unless the user ticks the confirmation box.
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
from planner import CATALOG, claude_plan, template_plan  # noqa: E402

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


def render(out_dir: str | Path) -> None:
    st.header("🎬 Авто-фильм")
    st.caption("Тема → сценарий → готовое видео 9:16. Это **код-анимация** (2D, нарисована программой), **не ИИ-видео**.")
    out_dir = Path(out_dir)

    topic = st.text_area("Тема видео", placeholder="Например: как молодой мечтатель построил бизнес-империю", key="af_topic")

    planner = st.radio("Кто пишет сценарий", ["Бесплатный шаблон (DEMO)", "Claude (платно)"], key="af_planner", horizontal=True)
    paid_ok = False
    if planner.startswith("Claude"):
        if not _has_claude_credentials():
            st.error("Ключ Claude не найден. Добавьте ANTHROPIC_API_KEY в файл .env (не в чат) и перезапустите ZENIX.")
        st.info("Один вызов Claude (модель claude-opus-5-5) стоит обычно несколько центов. Он спишется с вашего API-аккаунта.")
        paid_ok = st.checkbox("Подтверждаю платный вызов Claude API", key="af_paid_ok")
    language = st.selectbox("Язык озвучки", ["English", "Russian"], key="af_lang")
    voice_label = st.selectbox("Голос", ["Голос Windows (бесплатно)", "Без голоса"], key="af_voice")
    voice = {"Голос Windows (бесплатно)": "auto", "Без голоса": "none"}[voice_label]
    draft = st.checkbox("Быстрый черновик (половинное разрешение)", key="af_draft")

    if st.button("1. Написать план", disabled=not topic.strip(), key="af_plan_btn"):
        try:
            if planner.startswith("Claude"):
                if not paid_ok:
                    st.warning("Сначала подтвердите платный вызов.")
                    st.stop()
                with st.spinner("Claude пишет сценарий…"):
                    plan = claude_plan(topic.strip(), confirm_paid=True, language=language)
            else:
                plan = template_plan(topic.strip(), language)
            if language == "Russian":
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
            res = _make_film(plan, out_dir, voice, draft, progress, status)
            if res.get("error"):
                st.error(f"Видео не получилось: {res['error']}")
            else:
                st.success(f"Готово: {res['file']} ({res.get('seconds', 0):.0f} c). Тип: код-анимация, не ИИ-видео.")
                if not res.get("verified"):
                    st.warning("Проверка синхронизации звука и картинки не прошла полностью — см. verify.txt в папке autofilm/out.")
                st.video(res["file"])
