// Play Stories – interface language system.
// Modes: "en" (English), "zh" (Simplified Chinese / Mandarin), "both" (English + 中文).
// Every visible label lives here so nothing is hard-coded in the views.

export const LANG_MODES = ["en", "zh", "both"];
export const HTML_LANG = { en: "en-GB", zh: "zh-CN" };

const STRINGS = {
  appName:        { en: "Play Stories", zh: "故事乐园" },
  tagline:        { en: "Listen, look and play", zh: "听一听，看一看，玩一玩" },
  stories:        { en: "Stories", zh: "故事" },
  games:          { en: "Games", zh: "游戏" },
  bedtime:        { en: "Bedtime", zh: "睡前" },
  parents:        { en: "Parents", zh: "家长" },
  readToMe:       { en: "Read to Me", zh: "给我讲" },
  readAndPlay:    { en: "Read & Play", zh: "边读边玩" },
  miniGames:      { en: "Mini Games", zh: "小游戏" },
  bedtimeStory:   { en: "Bedtime Story", zh: "睡前故事" },
  bedTitle:       { en: "Bedtime stories", zh: "睡前故事" },
  bedSub:         { en: "Soft voice, gentle pictures, then sweet dreams.", zh: "轻轻的声音，柔和的画面，然后甜甜入梦。" },
  bedPictures:    { en: "Pictures", zh: "看图片" },
  bedListen:      { en: "Listen only", zh: "只听声音" },
  bedAutoTurn:    { en: "Turn pages by itself", zh: "自动翻页" },
  bedTimer:       { en: "Sleep timer", zh: "睡眠定时" },
  bedTimerOff:    { en: "End of story", zh: "讲完为止" },
  bedSubtitles:   { en: "Words on screen", zh: "显示字幕" },
  bedStart:       { en: "Start", zh: "开始" },
  goodNight:      { en: "Good night", zh: "晚安" },
  sweetDreams:    { en: "Sweet dreams", zh: "做个好梦" },
  readAgain:      { en: "Read again", zh: "再讲一遍" },
  bedListening:   { en: "Listening…", zh: "正在讲故事…" },
  timeLeft:       { en: "{n} min left", zh: "还剩 {n} 分钟" },
  comingSoon:     { en: "Coming soon", zh: "即将推出" },
  minutes:        { en: "{n} min", zh: "{n}分钟" },
  pages:          { en: "{n} pages", zh: "{n}页" },
  continueFrom:   { en: "Page {n}", zh: "第{n}页" },
  startAgain:     { en: "Start again", zh: "从头开始" },
  home:           { en: "Home", zh: "主页" },
  back:           { en: "Back", zh: "返回" },
  previous:       { en: "Previous page", zh: "上一页" },
  next:           { en: "Next page", zh: "下一页" },
  replay:         { en: "Listen again", zh: "再听一遍" },
  play:           { en: "Play", zh: "播放" },
  resume:         { en: "Continue", zh: "继续播放" },
  storyCinema:    { en: "Story Cinema", zh: "故事影院" },
  exitCinema:     { en: "Exit", zh: "退出" },
  subtitles:      { en: "Subtitles", zh: "字幕" },
  subAuto:        { en: "Same as narration", zh: "跟朗读一样" },
  subOff:         { en: "Off", zh: "关闭" },
  rotateHint:     { en: "Turn sideways for a bigger picture", zh: "横过来看，画面更大" },
  watchAgain:     { en: "Watch again", zh: "再看一遍" },
  playAgain:      { en: "Play again", zh: "再玩一次" },
  backToStory:    { en: "Back to the story", zh: "回到故事" },
  storyGames:     { en: "Learning games", zh: "学习小游戏" },
  sfxSetting:     { en: "Sound effects", zh: "音效" },
  sfxNote:        { en: "Soft story sounds (footsteps, wind, building, chimes), always quieter than the narrator. Draft sounds – please tell us if any feel too loud.", zh: "轻柔的故事音效（脚步、风声、盖房子、提示音），音量总是比朗读小。目前是草稿音效，如果觉得太大声请告诉我们。" },
  musicSetting:   { en: "Background music", zh: "背景音乐" },
  musicNote:      { en: "No music yet. When added it will be optional and off by default.", zh: "暂时没有音乐。以后加入时可以选择，默认关闭。" },
  pause:          { en: "Pause", zh: "暂停" },
  tapToListen:    { en: "Tap to listen", zh: "点我听故事" },
  theEnd:         { en: "The End", zh: "完" },
  readAgain:      { en: "Read again", zh: "再读一遍" },
  moreStories:    { en: "More stories", zh: "更多故事" },
  language:       { en: "Language", zh: "语言" },
  pageOf:         { en: "Page {n} of {t}", zh: "第{n}页，共{t}页" },
  previewVoice:   { en: "Preview voice", zh: "临时语音" },
  noAudioYet:     { en: "Audio coming soon", zh: "音频即将加入" },
  words:          { en: "Words", zh: "词语" },
  soonTitleGames: { en: "Games are on the way!", zh: "游戏马上就来啦！" },
  soonTitleBed:   { en: "Bedtime stories are on the way!", zh: "睡前故事马上就来啦！" },
  soonBody:       { en: "Let's read a story for now.", zh: "我们先来读一个故事吧。" },
  // Parents area
  gateTitle:      { en: "For grown-ups", zh: "家长专区" },
  gateHint:       { en: "Press and hold the button for 3 seconds", zh: "请按住按钮 3 秒钟" },
  gateHold:       { en: "Hold", zh: "按住" },
  settings:       { en: "Settings", zh: "设置" },
  speed:          { en: "Narration speed", zh: "朗读速度" },
  speedSlow:      { en: "Slow", zh: "慢" },
  speedNormal:    { en: "Normal", zh: "正常" },
  autoTurn:       { en: "Turn pages automatically after narration", zh: "朗读完自动翻页" },
  previewSetting: { en: "Use temporary device voice when narration audio is missing", zh: "缺少朗读音频时，使用设备临时语音" },
  previewNote:    { en: "Device voices vary and are not reviewed. Final release will use recorded MP3 narration.", zh: "设备语音因机型而异，未经审核。正式版将使用录制好的 MP3 朗读。" },
  animLevel:      { en: "Animation", zh: "动画效果" },
  animOff:        { en: "Off", zh: "关闭" },
  animGentle:     { en: "Gentle", zh: "柔和" },
  animInteractive:{ en: "Interactive", zh: "互动" },
  animNote:       { en: "Off: still pictures. Gentle: soft breathing and scenery, plus story actions in time with the narration. Interactive: also characters that react when tapped in Read to Me.",
                    zh: "关闭：静止的图片。柔和：轻轻的呼吸和景物，以及跟着朗读同步的故事动作。互动：另外在「给我讲」里，点一点角色还会有反应。" },
  reducedMotion:  { en: "This device is set to reduce motion, so pictures stay still.", zh: "这台设备开启了“减少动态效果”，所以图片保持静止。" },
  on:             { en: "On", zh: "开" },
  off:            { en: "Off", zh: "关" },
  resetProgress:  { en: "Reset reading progress", zh: "清除阅读进度" },
  resetConfirm:   { en: "Tap again to confirm", zh: "再点一次确认" },
  resetDone:      { en: "Progress cleared", zh: "进度已清除" },
  privacyTitle:   { en: "Privacy", zh: "隐私" },
  privacyBody:    { en: "No ads, no accounts, no tracking. Settings and reading progress are saved only on this device.", zh: "没有广告、没有账号、没有追踪。设置和阅读进度只保存在这台设备上。" },
  laterTitle:     { en: "Coming in later phases", zh: "后续版本加入" },
  laterBody:      { en: "Background music and a session reminder.", zh: "背景音乐和使用时长提醒。" },
  offTitle:       { en: "Use without internet", zh: "离线使用" },
  offReady:       { en: "Ready: works without internet ({mb} MB on this device)", zh: "已就绪：没有网络也能用（本机 {mb} MB）" },
  offWorking:     { en: "Downloading pictures and voices…", zh: "正在下载图片和声音……" },
  offPartial:     { en: "Some files are still missing. Connect to the internet and tap “Download” again.", zh: "还有部分文件没下载好。请连上网络，再点“下载”。" },
  offError:       { en: "Couldn't download. Connect to the internet and tap “Check again”.", zh: "下载失败。请连上网络，再点“重新检查”。" },
  offOff:         { en: "Starts automatically the next time the app opens with internet.", zh: "下次有网络打开时会自动开始。" },
  offNotSupported:{ en: "This browser can't store the stories offline.", zh: "这个浏览器不支持离线保存故事。" },
  offSaving:      { en: "Saving the stories for use without internet…", zh: "正在保存故事，供离线使用……" },
  offSaved:       { en: "Ready to use without internet", zh: "已可离线使用" },
  offNotYet:      { en: "Not downloaded. Pictures and voices need internet until you download them ({mb} MB).", zh: "尚未下载。下载前，图片和声音需要网络（约 {mb} MB）。" },
  offDownload:    { en: "Download for offline ({mb} MB)", zh: "下载离线版（{mb} MB）" },
  offRemove:      { en: "Remove downloaded stories", zh: "删除已下载的故事" },
  close:          { en: "Close", zh: "关闭" },
  installTitle:   { en: "For parents: use without internet", zh: "家长提示：离线使用" },
  installBody:    { en: "1. Tap Share, then “Add to Home Screen”. 2. Open Play Stories from the new icon. 3. Settings (⚙︎) › Use without internet › Download.", zh: "1. 点「分享」，选「添加到主屏幕」。2. 从新图标打开故事乐园。3. 设置（⚙︎）› 离线使用 › 下载。" },
  offCheck:       { en: "Check again", zh: "重新检查" },
  offHint:        { en: "On iPhone and iPad, download inside the Home Screen app (open it from its icon): it keeps its own copy, separate from Safari. After downloading, changed files update by themselves when there is internet.", zh: "在 iPhone / iPad 上，请从主屏幕图标打开后再下载：主屏幕 App 和 Safari 的存储是分开的。下载后，有网络时会自动更新有变动的文件。" },
  version:        { en: "Version", zh: "版本" },
  notFound:       { en: "Oops! Let's go home.", zh: "哎呀！我们回主页吧。" },
  loadError:      { en: "This story could not load. Please try again.", zh: "故事加载失败，请再试一次。" }
};

let mode = "en";

export function setMode(m) {
  mode = LANG_MODES.includes(m) ? m : "en";
  const root = document.documentElement;
  root.lang = mode === "zh" ? HTML_LANG.zh : HTML_LANG.en;
  root.dataset.lang = mode;
}
export const getMode = () => mode;

/** Languages to show/speak, in order. Bilingual = English first, then Mandarin. */
export const activeLangs = (m = mode) => (m === "both" ? ["en", "zh"] : [m]);

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function fill(str, vars) {
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));
}

/** Plain text for one language (used for aria-labels). Bilingual joins with " · ". */
export function t(key, vars = {}, m = mode) {
  const s = STRINGS[key];
  if (!s) return key;
  return activeLangs(m).map(l => fill(s[l], vars)).join(" · ");
}

/** Localised object {en, zh} → HTML with proper lang attributes. */
export function L(obj, { tag = "span", cls = "" } = {}) {
  return activeLangs()
    .map(l => `<${tag} class="${cls} txt-${l}" lang="${HTML_LANG[l]}">${esc(obj?.[l] ?? obj?.en ?? "")}</${tag}>`)
    .join("");
}

/** UI string key → HTML (stacked when bilingual). */
export function T(key, vars = {}, opts) {
  const s = STRINGS[key];
  if (!s) return esc(key);
  return L({ en: fill(s.en, vars), zh: fill(s.zh, vars) }, opts);
}
