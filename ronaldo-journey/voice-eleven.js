// Renders the narration lines in score.js with ElevenLabs text-to-speech → assets/vo/<id>.mp3 (cached).
//   node voice-eleven.js            (VOICE_ID=... to pick another voice, FORCE=1 to re-render)
// The API key is injected by the session's network proxy; set ELEVENLABS_API_KEY only when running elsewhere.
const fs = require('fs');
const path = require('path');
const sc = require('./score');
const VOICE = process.env.VOICE_ID || 'nPczCjzI2devNBz1zQrb'; // "Brian": deep, resonant narrator
const KEY = process.env.ELEVENLABS_API_KEY || 'proxy-injected';
const dir = path.join(__dirname, 'assets', 'vo');
fs.mkdirSync(dir, { recursive: true });
const { spawnSync } = require('child_process');
for (const l of sc.vo) {
  const f = path.join(dir, `${l.id}.mp3`);
  if (fs.existsSync(f) && !process.env.FORCE) { console.log(`cached ${l.id}`); continue; }
  const body = JSON.stringify({ text: l.text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true } });
  // curl honours the session's HTTPS proxy (Node's fetch does not)
  const r = spawnSync('curl', ['-s', '-o', f + '.part', '-w', '%{http_code}', '-X', 'POST',
    '-H', `xi-api-key: ${KEY}`, '-H', 'Content-Type: application/json', '-H', 'Accept: audio/mpeg',
    '--data-binary', '@-', `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_192`], { input: body });
  const code = String(r.stdout).trim();
  if (code !== '200') { console.error(`ElevenLabs ${code}: ${fs.existsSync(f + '.part') ? fs.readFileSync(f + '.part', 'utf8').slice(0, 300) : r.stderr}`); fs.rmSync(f + '.part', { force: true }); process.exit(1); }
  fs.renameSync(f + '.part', f);
  console.log(`wrote ${l.id} (${l.text})`);
}
